// Memoria de patrones por proyecto: lo que dejan los reclamos pasados (y sus cierres) para
// recomendar. Qué condominio tiene más problemas de electricidad y cuál de agua, focos de casos
// parecidos en pisos vecinos (posible causa común), unidades que reclaman de nuevo, cuánto falla
// cada subcontratista en el proyecto y cuánta gente de cada especialidad hace falta.
//
// Todo sale de reglas revisables: los umbrales y los rubros llegan como datos (ConfigPatrones,
// en src/datos/patrones.ts), no de la IA. Cada recomendación dice en texto qué regla la disparó.
// Cuenta lo que corrigió el técnico al cerrar (casoDeReclamo ya lo aplica) y reutiliza las
// agregaciones de panel.ts (armarPanel por proyecto).

import { armarPanel, type CasoPanel } from "./panel.ts";
import { mesSiguiente } from "./tiempo.ts";

/** Un caso con su unidad (depto o casa), para ubicar focos por piso y unidades repetidas. */
export type CasoPatron = CasoPanel & { unidad?: string };

/** Cómo se lee cada partida: a qué rubro pertenece, quién la atiende, qué revisar y qué llevar. */
export interface RubroPartida {
  /** El nombre de la partida, como queda en el caso (CasoPanel.partida). */
  partida: string;
  /** El rubro que se compara entre proyectos: «agua y humedad», «electricidad»… */
  rubro: string;
  /** Quién atiende la visita: «gasfíter», «electricista»… */
  especialidad: string;
  /** Qué revisar cuando hay antecedentes, p. ej. «el shaft y la montante». */
  revisar: string;
  /** Qué llevar, p. ej. «medidor de humedad y cámara de inspección». */
  llevar: string;
}

/** Los umbrales de las reglas: datos, para que cualquiera los revise y los cambie. */
interface UmbralesPatrones {
  /** Días de la ventana reciente (tendencia: últimos N días contra los N anteriores). */
  ventanaDias: number;
  /** Casos del mismo rubro, en pisos vecinos, para hablar de un foco… */
  focoCasos: number;
  /** …dentro de esta cantidad de días… */
  focoDias: number;
  /** …y en a lo más esta cantidad de pisos seguidos. */
  focoPisos: number;
  /** Reclamos de una misma unidad para marcarla como repetida… */
  repetidaCasos: number;
  /** …dentro de esta cantidad de días. */
  repetidaDias: number;
  /** Fracción de los reclamos de un rubro que tiene que tener un proyecto para «concentrarlo»… */
  concentracion: number;
  /** …si el rubro tiene al menos estos casos en total. */
  concentracionMinimo: number;
  /** La tendencia «sube» si los recientes son al menos este múltiplo de los anteriores… */
  tendenciaFactor: number;
  /** …y al menos esta cantidad. */
  tendenciaMinimo: number;
  /** Semanas de historia para estimar la demanda de visitas. */
  dotacionSemanas: number;
  /** Horas que toma una visita (con traslado). */
  horasPorVisita: number;
  /** Horas de una jornada. */
  horasJornada: number;
}

export interface ConfigPatrones {
  umbrales: UmbralesPatrones;
  rubros: readonly RubroPartida[];
}

type Tendencia = "sube" | "baja" | "estable";

interface RubroEnProyecto {
  rubro: string;
  casos: number;
  /** Qué parte de los reclamos del proyecto es de este rubro (0 a 1). */
  fraccion: number;
  recientes: number;
  anteriores: number;
  tendencia: Tendencia;
}

interface Foco {
  proyecto: string;
  rubro: string;
  pisos: { desde: number; hasta: number };
  /** El final del número de depto si todos están en la misma vertical (p. ej. «05»); si no, null. */
  columna: string | null;
  casos: number;
  /** Días desde el primer caso del foco hasta hoy. */
  dias: number;
  unidades: string[];
  texto: string;
}

interface UnidadRepetida {
  unidad: string;
  casos: number;
  partidas: string[];
}

interface Dotacion {
  especialidad: string;
  /** Visitas por semana esperadas (la mayor entre lo reciente y lo de las últimas semanas). */
  visitasSemana: number;
  /** Jornadas al mes que hacen falta para atender esas visitas. */
  jornadasMes: number;
}

interface ProyectoPatrones {
  proyecto: string;
  casos: number;
  rubros: RubroEnProyecto[];
  focos: Foco[];
  repetidas: UnidadRepetida[];
  subcontratistas: { nombre: string; casos: number; fallas: number }[];
  dotacion: Dotacion[];
}

interface Concentracion {
  rubro: string;
  proyecto: string;
  casos: number;
  total: number;
  fraccion: number;
}

type TipoRecomendacion = "concentracion" | "foco" | "tendencia" | "repetida" | "dotacion";

interface Recomendacion {
  /** A quién le sirve: a la inmobiliaria (dotación, contratos) o al técnico (qué revisar, qué llevar). */
  para: "inmobiliaria" | "tecnico";
  tipo: TipoRecomendacion;
  proyecto: string;
  texto: string;
  /** La regla que la disparó, en texto legible. */
  regla: string;
}

export interface Patrones {
  proyectos: ProyectoPatrones[];
  concentraciones: Concentracion[];
  recomendaciones: Recomendacion[];
  /** Jornadas al mes por especialidad, sumando todos los proyectos. */
  dotacion: Dotacion[];
  /** Con qué reglas se calculó: va con el resultado para leer los antecedentes y mostrarlas. */
  config: ConfigPatrones;
}

const DIA_MS = 86_400_000;

function agrupar<T>(items: readonly T[], clave: (item: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of items) grupos.set(clave(item), [...(grupos.get(clave(item)) ?? []), item]);
  return grupos;
}

const porcentaje = (x: number) => `${String(Math.round(x * 100))} %`;
const unDecimal = (x: number) => Math.round(x * 10) / 10;
const conComa = (x: number) => String(unDecimal(x)).replace(".", ",");
const plural = (n: number, una: string, varias: string) => `${String(n)} ${n === 1 ? una : varias}`;

/** El más frecuente (en empate, el primero en orden alfabético); null si no hay. */
function masFrecuente(valores: readonly (string | null)[]): string | null {
  const conteo = [
    ...agrupar(
      valores.filter((v): v is string => Boolean(v)),
      (v) => v,
    ),
  ];
  conteo.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  return conteo[0]?.[0] ?? null;
}

/** Piso y vertical de un depto numerado piso × 100 + n (1204 → piso 12, «04»); null si es casa. */
export function ubicacion(unidad: string | undefined): { piso: number; columna: string } | null {
  const n = Number((unidad ?? "").replace(/\D/g, ""));
  if (!Number.isInteger(n) || n < 100) return null;
  return { piso: Math.floor(n / 100), columna: String(n % 100).padStart(2, "0") };
}

/** Lector de la configuración: el rubro y la especialidad de cada partida (por nombre). */
function lector(config: ConfigPatrones) {
  const de = new Map(config.rubros.map((r) => [r.partida, r]));
  return {
    rubro: (partida: string) => de.get(partida)?.rubro ?? partida.toLowerCase(),
    especialidad: (partida: string) => de.get(partida)?.especialidad ?? "maestro de postventa",
    partida: (partida: string) => de.get(partida) ?? null,
    /** La partida del rubro con más casos, para saber qué revisar y qué llevar. */
    principal: (rubro: string, casos: readonly CasoPatron[]) => {
      const nombre = masFrecuente(
        casos.filter((c) => de.get(c.partida)?.rubro === rubro).map((c) => c.partida),
      );
      return nombre ? (de.get(nombre) ?? null) : null;
    },
  };
}

const diasAtras = (c: CasoPanel, ahora: Date) => (ahora.getTime() - Date.parse(c.creado)) / DIA_MS;

/** El foco más grande de un rubro en un proyecto: casos recientes en pisos seguidos. */
function focoDe(
  proyecto: string,
  rubro: string,
  casos: readonly CasoPatron[],
  u: UmbralesPatrones,
  ahora: Date,
): Foco | null {
  const ubicados = casos
    .filter((c) => diasAtras(c, ahora) <= u.focoDias)
    .flatMap((c) => {
      const lugar = ubicacion(c.unidad);
      return lugar ? [{ caso: c, ...lugar }] : [];
    })
    .sort((a, b) => a.piso - b.piso);
  let mejor: typeof ubicados = [];
  for (let i = 0; i < ubicados.length; i++) {
    const desde = ubicados[i]?.piso ?? 0;
    const tramo = ubicados.slice(i).filter((x) => x.piso - desde < u.focoPisos);
    if (tramo.length > mejor.length) mejor = tramo;
  }
  const [primero] = mejor;
  const ultimo = mejor.at(-1);
  if (mejor.length < u.focoCasos || !primero || !ultimo) return null;
  const columnas = new Set(mejor.map((x) => x.columna));
  const columna = columnas.size === 1 ? primero.columna : null;
  const dias = Math.ceil(Math.max(...mejor.map((x) => diasAtras(x.caso, ahora))));
  const pisos = { desde: primero.piso, hasta: ultimo.piso };
  const tramo =
    pisos.desde === pisos.hasta
      ? `piso ${String(pisos.desde)}`
      : `pisos ${String(pisos.desde)}–${String(pisos.hasta)}`;
  const causa = columna
    ? `misma vertical (deptos terminados en ${columna}) → posible causa común en el shaft o la montante`
    : "posible causa común en instalaciones compartidas de esos pisos";
  return {
    proyecto,
    rubro,
    pisos,
    columna,
    casos: mejor.length,
    dias,
    unidades: [...new Set(mejor.map((x) => x.caso.unidad ?? ""))],
    texto: `${proyecto}, ${tramo}: ${plural(mejor.length, "caso", "casos")} de ${rubro} en ${String(dias)} días; ${causa}`,
  };
}

function tendenciaDe(recientes: number, anteriores: number, u: UmbralesPatrones): Tendencia {
  if (recientes >= u.tendenciaMinimo && recientes >= anteriores * u.tendenciaFactor) return "sube";
  if (anteriores >= u.tendenciaMinimo && anteriores >= recientes * u.tendenciaFactor) return "baja";
  return "estable";
}

function proyectoDe(
  proyecto: string,
  casos: readonly CasoPatron[],
  config: ConfigPatrones,
  ahora: Date,
): ProyectoPatrones {
  const u = config.umbrales;
  const leer = lector(config);
  // Las cuentas por subcontratista son las del panel, filtradas a este proyecto.
  const panel = armarPanel(casos);
  const rubros = [...agrupar(casos, (c) => leer.rubro(c.partida))]
    .map(([rubro, grupo]): RubroEnProyecto => {
      const recientes = grupo.filter((c) => diasAtras(c, ahora) <= u.ventanaDias).length;
      const anteriores = grupo.filter((c) => {
        const d = diasAtras(c, ahora);
        return d > u.ventanaDias && d <= 2 * u.ventanaDias;
      }).length;
      return {
        rubro,
        casos: grupo.length,
        fraccion: grupo.length / casos.length,
        recientes,
        anteriores,
        tendencia: tendenciaDe(recientes, anteriores, u),
      };
    })
    .sort((a, b) => b.casos - a.casos || a.rubro.localeCompare(b.rubro));
  const focos = rubros
    .map((r) =>
      focoDe(
        proyecto,
        r.rubro,
        casos.filter((c) => leer.rubro(c.partida) === r.rubro),
        u,
        ahora,
      ),
    )
    .filter((f): f is Foco => f !== null)
    .sort((a, b) => b.casos - a.casos);
  const repetidas = [
    ...agrupar(
      casos.filter((c) => c.unidad && diasAtras(c, ahora) <= u.repetidaDias),
      (c) => c.unidad ?? "",
    ),
  ]
    .filter(([, grupo]) => grupo.length >= u.repetidaCasos)
    .map(([unidad, grupo]) => ({
      unidad,
      casos: grupo.length,
      partidas: [...new Set(grupo.map((c) => c.partida))].sort(),
    }))
    .sort((a, b) => b.casos - a.casos || a.unidad.localeCompare(b.unidad));
  return {
    proyecto,
    casos: casos.length,
    rubros,
    focos,
    repetidas,
    subcontratistas: panel.subcontratistas.map((s) => ({
      nombre: s.nombre,
      casos: s.casos,
      fallas: s.fallas,
    })),
    dotacion: dotacionDe(casos, config, ahora),
  };
}

const SEMANAS_POR_MES = 52 / 12;

/** Demanda de visitas (lo que no se resolvió en la llamada) por especialidad, en jornadas al mes. */
function dotacionDe(casos: readonly CasoPatron[], config: ConfigPatrones, ahora: Date): Dotacion[] {
  const u = config.umbrales;
  const leer = lector(config);
  const visitas = casos.filter((c) => !c.resuelto_en_llamada);
  return [...agrupar(visitas, (c) => leer.especialidad(c.partida))]
    .map(([especialidad, grupo]): Dotacion => {
      const largo =
        grupo.filter((c) => diasAtras(c, ahora) <= u.dotacionSemanas * 7).length /
        u.dotacionSemanas;
      const corto =
        grupo.filter((c) => diasAtras(c, ahora) <= u.ventanaDias).length / (u.ventanaDias / 7);
      // Si subió hace poco, manda lo reciente.
      const visitasSemana = unDecimal(Math.max(largo, corto));
      return {
        especialidad,
        visitasSemana,
        jornadasMes: Math.ceil(
          (visitasSemana * SEMANAS_POR_MES * u.horasPorVisita) / u.horasJornada,
        ),
      };
    })
    .filter((d) => d.visitasSemana > 0)
    .sort(
      (a, b) => b.visitasSemana - a.visitasSemana || a.especialidad.localeCompare(b.especialidad),
    );
}

/** Los textos de las reglas, armados con los umbrales vigentes. */
function textosDeReglas(u: UmbralesPatrones): Record<TipoRecomendacion, string> {
  return {
    concentracion: `un proyecto con ≥ ${porcentaje(u.concentracion)} de los reclamos de un rubro (mínimo ${String(u.concentracionMinimo)} en total)`,
    foco: `≥ ${String(u.focoCasos)} casos del mismo rubro en ≤ ${String(u.focoPisos)} pisos seguidos en ${String(u.focoDias)} días`,
    tendencia: `≥ ${String(u.tendenciaMinimo)} reclamos de un rubro en ${String(u.ventanaDias)} días y al menos ${String(u.tendenciaFactor)} veces los ${String(u.ventanaDias)} días anteriores`,
    repetida: `≥ ${String(u.repetidaCasos)} reclamos de la misma unidad en ${String(u.repetidaDias)} días`,
    dotacion: `visitas sin resolver en la llamada por semana (lo mayor entre los últimos ${String(u.ventanaDias)} días y las últimas ${String(u.dotacionSemanas)} semanas) × ${conComa(u.horasPorVisita)} h por visita, en jornadas de ${String(u.horasJornada)} h`,
  };
}

function recomendaciones(
  proyectos: readonly ProyectoPatrones[],
  concentraciones: readonly Concentracion[],
  casos: readonly CasoPatron[],
  config: ConfigPatrones,
  ahora: Date,
): Recomendacion[] {
  const leer = lector(config);
  const reglas = textosDeReglas(config.umbrales);
  const lista: Recomendacion[] = [];
  for (const c of concentraciones) {
    const suyos = casos.filter(
      (x) => x.proyecto === c.proyecto && leer.rubro(x.partida) === c.rubro,
    );
    const especialidad =
      masFrecuente(suyos.map((x) => leer.especialidad(x.partida))) ?? "especialistas";
    const sub = masFrecuente(suyos.map((x) => x.subcontratista));
    lista.push({
      para: "inmobiliaria",
      tipo: "concentracion",
      proyecto: c.proyecto,
      texto:
        `${c.proyecto} concentra ${porcentaje(c.fraccion)} de los reclamos de ${c.rubro} (${String(c.casos)} de ${String(c.total)}) → ` +
        `priorizar ${especialidad} en la dotación de ${mesSiguiente(ahora)}` +
        (sub ? `, o pedir a ${sub} una revisión general de la partida en el proyecto.` : "."),
      regla: reglas.concentracion,
    });
  }
  for (const p of proyectos) {
    for (const f of p.focos) {
      const principal = leer.principal(
        f.rubro,
        casos.filter((c) => f.unidades.includes(c.unidad ?? "") && c.proyecto === p.proyecto),
      );
      lista.push({
        para: "tecnico",
        tipo: "foco",
        proyecto: p.proyecto,
        texto: `${f.texto}. Revisar ${principal?.revisar ?? "la causa común"} antes de reparar depto por depto.`,
        regla: reglas.foco,
      });
    }
    for (const r of p.rubros.filter((x) => x.tendencia === "sube"))
      lista.push({
        para: "inmobiliaria",
        tipo: "tendencia",
        proyecto: p.proyecto,
        texto: `${p.proyecto}: los reclamos de ${r.rubro} subieron a ${String(r.recientes)} en los últimos ${String(config.umbrales.ventanaDias)} días (antes, ${String(r.anteriores)}).`,
        regla: reglas.tendencia,
      });
    for (const r of p.repetidas)
      lista.push({
        para: "tecnico",
        tipo: "repetida",
        proyecto: p.proyecto,
        texto: `${p.proyecto}, unidad ${r.unidad}: ${String(r.casos)} reclamos en ${String(config.umbrales.repetidaDias)} días (${r.partidas.join(", ").toLowerCase()}) → la próxima visita busca el origen, no solo el síntoma.`,
        regla: reglas.repetida,
      });
  }
  const total = dotacionDe(casos, config, ahora);
  if (total.length)
    lista.push({
      para: "inmobiliaria",
      tipo: "dotacion",
      proyecto: "todos",
      texto:
        `Dotación sugerida para ${mesSiguiente(ahora)}, según la demanda de visitas: ` +
        total
          .slice(0, 4)
          .map(
            (d) =>
              `${d.especialidad} ${plural(d.jornadasMes, "jornada", "jornadas")} al mes (~${conComa(d.visitasSemana)} visitas a la semana)`,
          )
          .join("; ") +
        ".",
      regla: reglas.dotacion,
    });
  const orden: Record<TipoRecomendacion, number> = {
    foco: 0,
    concentracion: 1,
    tendencia: 2,
    repetida: 3,
    dotacion: 4,
  };
  return lista.sort((a, b) => orden[a.tipo] - orden[b.tipo]);
}

/** Todo lo que deja el historial: por proyecto, entre proyectos y las recomendaciones. */
export function armarPatrones(
  casos: readonly CasoPatron[],
  config: ConfigPatrones,
  ahora: Date,
): Patrones {
  const leer = lector(config);
  const u = config.umbrales;
  const pasados = casos.filter((c) => Date.parse(c.creado) <= ahora.getTime());
  const proyectos = [...agrupar(pasados, (c) => c.proyecto)]
    .map(([proyecto, grupo]) => proyectoDe(proyecto, grupo, config, ahora))
    .sort((a, b) => a.proyecto.localeCompare(b.proyecto));
  const concentraciones: Concentracion[] = [];
  for (const [rubro, grupo] of agrupar(pasados, (c) => leer.rubro(c.partida))) {
    if (grupo.length < u.concentracionMinimo) continue;
    for (const [proyecto, suyos] of agrupar(grupo, (c) => c.proyecto)) {
      const fraccion = suyos.length / grupo.length;
      if (fraccion >= u.concentracion)
        concentraciones.push({
          rubro,
          proyecto,
          casos: suyos.length,
          total: grupo.length,
          fraccion,
        });
    }
  }
  concentraciones.sort((a, b) => b.fraccion - a.fraccion || a.rubro.localeCompare(b.rubro));
  return {
    proyectos,
    concentraciones,
    recomendaciones: recomendaciones(proyectos, concentraciones, pasados, config, ahora),
    dotacion: dotacionDe(pasados, config, ahora),
    config,
  };
}

/** Para quién se busca el antecedente: el reclamo nuevo (proyecto, unidad y partida). */
interface Pedido {
  proyecto: string;
  unidad: string;
  partida: string;
}

/** Un antecedente que se usó: la frase y la regla, para dejarlo en la traza. */
export interface Antecedente {
  frase: string;
  regla: { id: string; texto: string };
}

/** El foco del mismo rubro que alcanza el piso de la unidad (un piso de margen a cada lado). */
function focoQueLaIncluye(p: Patrones, pedido: Pedido): Foco | null {
  const lugar = ubicacion(pedido.unidad);
  if (!lugar) return null;
  const rubro = lector(p.config).rubro(pedido.partida);
  return (
    p.proyectos
      .find((x) => x.proyecto === pedido.proyecto)
      ?.focos.find(
        (f) =>
          f.rubro === rubro && lugar.piso >= f.pisos.desde - 1 && lugar.piso <= f.pisos.hasta + 1,
      ) ?? null
  );
}

/**
 * Lo que conviene que sepa el técnico del edificio antes de ir, en una sola frase, o null si no
 * hay nada relevante para este reclamo: un foco que lo incluye, otros reclamos de la misma unidad
 * o un proyecto que concentra ese rubro. Dice qué revisar y qué llevar.
 */
export function antecedenteParaTecnico(p: Patrones, pedido: Pedido): Antecedente | null {
  const leer = lector(p.config);
  const reglas = textosDeReglas(p.config.umbrales);
  const datos = leer.partida(pedido.partida);
  const rubro = leer.rubro(pedido.partida);
  const consejo = datos ? `: revisa ${datos.revisar} y lleva ${datos.llevar}` : "";
  const foco = focoQueLaIncluye(p, pedido);
  if (foco)
    return {
      frase:
        `Antecedente del edificio: ${plural(foco.casos, "caso", "casos")} de ${rubro} en los pisos ${String(foco.pisos.desde)} a ${String(foco.pisos.hasta)} en los últimos ${String(foco.dias)} días` +
        `${foco.columna ? ", en la misma vertical (posible causa común)" : ""}${consejo}.`,
      regla: { id: "patron_foco", texto: reglas.foco },
    };
  const repetida = p.proyectos
    .find((x) => x.proyecto === pedido.proyecto)
    ?.repetidas.find((r) => r.unidad === pedido.unidad);
  if (repetida)
    return {
      frase: `Antecedente: esta unidad ya tiene ${plural(repetida.casos, "reclamo", "reclamos")} en los últimos ${String(p.config.umbrales.repetidaDias)} días (${repetida.partidas.join(", ").toLowerCase()}); busca el origen, no solo el síntoma${consejo}.`,
      regla: { id: "patron_repetida", texto: reglas.repetida },
    };
  const concentra = p.concentraciones.find(
    (c) => c.proyecto === pedido.proyecto && c.rubro === rubro,
  );
  if (concentra)
    return {
      frase: `Antecedente del proyecto: concentra ${porcentaje(concentra.fraccion)} de los reclamos de ${rubro} de la constructora${consejo}.`,
      regla: { id: "patron_concentracion", texto: reglas.concentracion },
    };
  return null;
}

/**
 * Lo que el agente puede decirle al cliente si su reclamo cae en un foco: que hay casos parecidos
 * en el edificio y se están viendo en conjunto. Nunca cuántos, dónde ni de quién (Ley 19.628).
 */
export function avisoParaCliente(p: Patrones, pedido: Pedido): Antecedente | null {
  if (!focoQueLaIncluye(p, pedido)) return null;
  return {
    frase:
      "Tenemos otros casos parecidos en el edificio y los estamos revisando en conjunto, así que el técnico va a mirar también si hay una causa común.",
    regla: { id: "patron_foco", texto: textosDeReglas(p.config.umbrales).foco },
  };
}
