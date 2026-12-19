// El filtro antes de llegar a la constructora: tres decisiones independientes. (1) ¿Hay riesgo
// inmediato? (2) ¿Hace falta presencia física? (3) ¿Qué antecedentes hay sobre cobertura y
// responsable? La IA solo extrae hechos (lo que dijo la persona, `riesgos`, `mal_uso`); estas
// reglas deciden la ruta. Cada hecho dice si es declarado, comprobado o inferido, y de dónde salió.
// La falta de datos, por sí sola, nunca califica para derivar: se pregunta lo que falta.

import { correspondeVisita, type ReclamoConGarantia } from "./garantias.ts";
import { aTexto } from "./texto.ts";
import type { Tecnico } from "./tipos.ts";

type TipoHecho = "declarado" | "comprobado" | "inferido";

interface Hecho {
  dato: string;
  tipo: TipoHecho;
  fuente: string;
}

export type Ruta =
  | "emergencia"
  | "constructora"
  | "equipo_propio"
  | "administracion"
  | "orientacion"
  | "pedir_datos"
  | "revision";

export const NOMBRE_RUTA: Readonly<Record<Ruta, string>> = {
  emergencia: "Ruta de emergencia del edificio",
  constructora: "Solicitud a la constructora",
  equipo_propio: "Agenda automática del equipo propio",
  administracion: "Cola de administración del edificio",
  orientacion: "Orientación documentada, sin visita",
  pedir_datos: "Pedir lo que falta antes de decidir",
  revision: "Revisión humana con una pregunta concreta",
};

export interface Filtro {
  riesgo: { inmediato: boolean; tipo: "gas" | "electrico" | "agua_activa" | null; motivo: string };
  presencia: { requiere: boolean; motivo: string };
  antecedentes: {
    cobertura: string;
    especialidad: string;
    destinatario: {
      tipo: "constructora" | "equipo_propio";
      tecnico_id: string;
      empresa: string | null;
    } | null;
    faltantes: string[];
    fuentes: string[];
  };
  ruta: Ruta;
  /** Por qué esta ruta, en una frase. */
  motivo: string;
  hechos: Hecho[];
  /** Lo que hay que preguntar porque cambia la decisión. */
  preguntas: string[];
}

/** Lo que dijo la persona y lo que extrajo la IA al registrar (`riesgos`, `mal_uso`). */
export interface ExtraidoDeLaLlamada {
  riesgos?: unknown;
  mal_uso?: unknown;
}

function lista(valor: unknown): string[] {
  return aTexto(valor)
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function normal(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Indicios físicos o de persistencia que justifican ir a terreno (la pauta acordada). */
const INDICIOS: readonly [RegExp, string][] = [
  [/gotea|cae agua|filtra|chorrea|escurre/, "agua activa observada por la persona"],
  [/crece|ha crecido|aumenta|se agranda/, "la falla avanza con el tiempo"],
  [
    /no se (le )?va|persiste|sigue igual|volvio|se repite|ventila a diario/,
    "persiste después de la orientación aplicable",
  ],
  [/grieta|fisura|se suelta|se desprende|hundid/, "daño visible en la vivienda"],
  [
    /no funciona|no prende|no enciende|sin agua|no calienta|salta el automatico/,
    "una instalación no funciona",
  ],
  [/hongo|moho/, "presencia de hongos"],
];

/** Instalaciones comunes: el alcance lo delimita administración, no la constructora a ciegas. */
const COMUNES =
  /pasillo|ascensor|shaft|sala de bombas|area comun|estacionamiento|azotea|fachada|caja escala/;

/** Las tres decisiones y la ruta para un reclamo recién registrado. */
export function filtrar(
  reclamo: ReclamoConGarantia,
  extraido: ExtraidoDeLaLlamada,
  equipo: readonly Tecnico[],
): Filtro {
  const riesgos = lista(extraido.riesgos);
  // «No gotea» no es agua activa: las negaciones se sacan antes de buscar indicios.
  const relato = normal(`${reclamo.descripcion} ${reclamo.diagnostico ?? ""}`).replace(
    /\b(no|nunca|ya no|sin) (gotea|cae agua|filtra|chorrea|escurre|esta mojad[ao]|huele a gas|crece)\b/g,
    "",
  );
  const hechos: Hecho[] = [
    { dato: `Síntoma: ${reclamo.descripcion}`, tipo: "declarado", fuente: "llamada" },
    {
      dato: `Ubicación: ${reclamo.proyecto}, unidad ${reclamo.unidad}`,
      tipo: "comprobado",
      fuente: "lectura de vuelta confirmada por la persona",
    },
  ];
  if (reclamo.diagnostico)
    hechos.push({
      dato: `Pruebas en la llamada: ${reclamo.diagnostico}`,
      tipo: "declarado",
      fuente: "llamada",
    });
  for (const r of riesgos)
    hechos.push({
      dato: `Riesgo: ${r.replaceAll("_", " ")}`,
      tipo: "declarado",
      fuente: "extracción de la IA",
    });

  // 1. Riesgo inmediato: no espera fotos, garantía, aprobación ni vecinos.
  const gas = riesgos.includes("olor_a_gas") || /olor a gas|fuga de gas|huele a gas/.test(relato);
  const electrico =
    riesgos.includes("riesgo_electrico") && /humo|chispa|quemado|fuego/.test(relato);
  const aguaActiva = riesgos.includes("filtracion_activa") || /gotea|cae agua|chorrea/.test(relato);
  const riesgo: Filtro["riesgo"] = gas
    ? { inmediato: true, tipo: "gas", motivo: "Posible fuga de gas declarada" }
    : electrico
      ? {
          inmediato: true,
          tipo: "electrico",
          motivo: "Riesgo eléctrico con humo, chispa o quemado",
        }
      : aguaActiva
        ? {
            inmediato: false,
            tipo: "agua_activa",
            motivo: "Agua activa: urgente, abre un incidente",
          }
        : { inmediato: false, tipo: null, motivo: "Sin riesgo inmediato declarado" };

  // 2. Presencia física: un indicio concreto, no la falta de datos.
  const indicios = INDICIOS.filter(([re]) => re.test(relato)).map(([, t]) => t);
  for (const i of indicios)
    hechos.push({ dato: i, tipo: "inferido", fuente: "pauta de inspección física" });
  const presencia = reclamo.resuelto_en_llamada
    ? { requiere: false, motivo: "Resuelto en la llamada con la confirmación de la persona" }
    : indicios.length
      ? { requiere: true, motivo: `Indicio para inspección presencial: ${indicios.join("; ")}` }
      : {
          requiere: false,
          motivo: "Todavía no hay un indicio físico ni persistencia después de la orientación",
        };

  // 3. Antecedentes: cobertura preliminar (nunca definitiva), especialidad y destinatario.
  const d = reclamo.decision ?? null;
  const faltantes: string[] = [];
  const fuentes = d ? ["Reglas de garantía (art. 18 LGUC)", ...d.reglas.slice(0, 2)] : [];
  if (d?.partida.id === "sin_identificar")
    faltantes.push("¿En qué parte exacta de la vivienda está la falla?");
  const tecnico = d?.responsable.tecnico_id
    ? equipo.find((t) => t.id === d.responsable.tecnico_id)
    : equipo.find((t) => !t.empresa && t.especialidades.includes(reclamo.categoria));
  const destinatario = tecnico
    ? {
        tipo: tecnico.empresa ? ("constructora" as const) : ("equipo_propio" as const),
        tecnico_id: tecnico.id,
        empresa: tecnico.empresa ?? null,
      }
    : null;
  const cobertura = !d
    ? "Sin datos de garantía del proyecto"
    : !d.vigente
      ? `Preliminar: fuera del plazo legal (venció ${d.vence}); pendiente de revisión`
      : d.malUso.length
        ? "Preliminar: posible uso o mantención, reconocido por la persona; pendiente de revisión"
        : `Preliminar: ${d.partida.nombre}, dentro del plazo hasta ${d.vence}; pendiente de revisión en terreno`;
  if (d)
    hechos.push({
      dato: `Cobertura ${cobertura.toLowerCase()}`,
      tipo: "inferido",
      fuente: "reglas de garantía",
    });
  const antecedentes: Filtro["antecedentes"] = {
    cobertura,
    especialidad: d?.partida.nombre ?? reclamo.categoria,
    destinatario,
    faltantes,
    fuentes,
  };

  const base = { riesgo, presencia, antecedentes, hechos };
  const preguntas = [...faltantes];
  if (riesgo.inmediato)
    return { ...base, ruta: "emergencia", motivo: riesgo.motivo, preguntas: [] };
  if (COMUNES.test(relato))
    return {
      ...base,
      ruta: "administracion",
      motivo: "Instalación común: administración delimita el alcance",
      preguntas,
    };
  if (reclamo.resuelto_en_llamada)
    return { ...base, ruta: "orientacion", motivo: presencia.motivo, preguntas };
  if (!d)
    return {
      ...base,
      ruta: "revision",
      motivo: "Faltan datos de garantía del proyecto",
      preguntas: ["¿El proyecto tiene sus datos de garantía cargados?"],
    };
  // Contradicción: la persona reconoce uso o mantención (lo que el manual orienta), pero cuenta
  // que la falla sigue o avanza pese a eso. No se decide sola: revisión con una pregunta concreta.
  const persiste = indicios.some((i) => i !== "presencia de hongos");
  if (!correspondeVisita(d) && d.vigente && d.malUso.length && persiste)
    return {
      ...base,
      ruta: "revision",
      motivo:
        "Contradicción: la persona reconoce uso o mantención, pero la falla sigue o avanza después de la orientación",
      preguntas: [
        ...preguntas,
        `¿La falla en ${d.partida.nombre.toLowerCase()} sigue aunque se aplicó lo que indica el manual, o corresponde a la mantención reconocida?`,
      ],
    };
  if (!correspondeVisita(d))
    return { ...base, ruta: "orientacion", motivo: `Sin derivación: ${cobertura}`, preguntas };
  if (!presencia.requiere)
    return {
      ...base,
      ruta: "pedir_datos",
      motivo: presencia.motivo,
      preguntas: [
        ...preguntas,
        "¿Desde cuándo pasa y si ha cambiado (crece, gotea, se repite)?",
        "¿Qué se probó y qué pasó?",
      ],
    };
  if (faltantes.length || !destinatario)
    return {
      ...base,
      ruta: destinatario ? "pedir_datos" : "revision",
      motivo: destinatario
        ? "Faltan antecedentes mínimos de la partida"
        : "No hay destinatario identificado",
      preguntas,
    };
  return {
    ...base,
    ruta: destinatario.tipo,
    motivo:
      destinatario.tipo === "constructora"
        ? `Inspección física necesaria, destinatario identificado (${destinatario.empresa ?? ""}) y antecedentes completos`
        : "Inspección física necesaria con el equipo propio: la regla ya autoriza la visita",
    preguntas,
  };
}
