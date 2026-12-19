// Garantía legal de un reclamo, por reglas revisables: la IA solo extrae lo que dijo la persona
// (unidad, partida o descripción, señales de mal uso y de riesgo) y aquí se decide qué partida
// es, si la garantía está vigente, quién responde y la urgencia. Cada paso deja una regla en
// texto legible en `reglas`, para mostrarla en el panel y auditarla.
//
// Plazos: art. 18 de la Ley General de Urbanismo y Construcciones (DFL 458, texto de la Ley 20.016).
// Son plazos de prescripción: hasta cuándo el propietario puede reclamar por la falla.
//   - 10 años: fallas o defectos que afecten la estructura soportante (obra gruesa);
//   - 5 años: fallas de los elementos constructivos o de las instalaciones;
//   - 3 años: fallas de las terminaciones o acabados;
//   - 5 años: fallas que no calzan con las anteriores ni se les asimilan («otras»).
// Los de 10 y 5 años se cuentan desde la recepción definitiva de la obra por la Dirección de
// Obras Municipales; el de 3 años, desde la inscripción del inmueble a nombre del comprador en el
// Conservador de Bienes Raíces (el campo `entrega` de cada unidad guarda esa fecha).
//
// Ante el propietario responde siempre la inmobiliaria, como propietario primer vendedor; la
// constructora responde ante ella, también por sus subcontratistas. Que vaya el subcontratista de la
// partida es una coordinación interna: por eso las reglas dicen «va a terreno», no «responde».
//
// El dominio no nombra a nadie: las partidas, las constructoras, las unidades y los
// subcontratistas llegan en `DatosGarantia` (src/datos/garantias.ts en el Worker).

import type { Contraste } from "./aprendizaje.ts";
import { normalizar, partesLocales } from "./tiempo.ts";
import type { Categoria, Reclamo, Urgencia } from "./tipos.ts";

export type TipoGarantia = "terminaciones" | "instalaciones" | "obra_gruesa" | "otras";

/** Años del plazo legal para reclamar, por tipo (art. 18 LGUC). */
export const PLAZOS_ANIOS: Readonly<Record<TipoGarantia, number>> = {
  terminaciones: 3,
  instalaciones: 5,
  obra_gruesa: 10,
  otras: 5,
};

const NOMBRE_TIPO: Readonly<Record<TipoGarantia, string>> = {
  terminaciones: "Terminaciones",
  instalaciones: "Instalaciones y elementos constructivos",
  obra_gruesa: "Estructura (obra gruesa)",
  otras: "Otras fallas, no asimilables a las anteriores",
};

/** Lo que la persona reconoció en la llamada y que puede dejar el problema fuera de la garantía. */
export const SENALES_MAL_USO = [
  "no_ventila",
  "intervencion_propietario",
  "falta_mantencion",
  "dano_accidental",
] as const;
type SenalMalUso = (typeof SENALES_MAL_USO)[number];

/** Señales de riesgo que extrae la IA; varias suben la urgencia. */
export const RIESGOS = [
  "sin_agua",
  "filtracion_activa",
  "riesgo_electrico",
  "olor_a_gas",
  "riesgo_salud",
  "sin_seguridad",
] as const;
type Riesgo = (typeof RIESGOS)[number];

const NOMBRE_RIESGO: Readonly<Record<Riesgo, string>> = {
  sin_agua: "sin agua",
  filtracion_activa: "filtración activa",
  riesgo_electrico: "riesgo eléctrico",
  olor_a_gas: "olor a gas",
  riesgo_salud: "riesgo para la salud",
  sin_seguridad: "la vivienda no se puede cerrar",
};

/** Si la descripción dice esto, la señal de riesgo cuenta aunque la IA no la haya marcado. */
const PALABRAS_RIESGO: Readonly<Record<Riesgo, readonly string[]>> = {
  sin_agua: ["sin agua", "no sale agua", "no hay agua", "no tengo agua", "no tenemos agua"],
  filtracion_activa: ["gotea", "goteando", "chorrea", "inunda", "inundacion", "se esta mojando"],
  riesgo_electrico: [
    "chispa",
    "chispazo",
    "cortocircuito",
    "corto circuito",
    "olor a quemado",
    "electrocut",
  ],
  olor_a_gas: ["olor a gas", "huele a gas", "fuga de gas"],
  riesgo_salud: [],
  sin_seguridad: ["no cierra la puerta de entrada", "puerta principal no cierra"],
};

/** Riesgos que por sí solos hacen la urgencia alta. */
const RIESGOS_ALTA: readonly Riesgo[] = [
  "sin_agua",
  "filtracion_activa",
  "riesgo_electrico",
  "olor_a_gas",
  "riesgo_salud",
  "sin_seguridad",
];

/**
 * Qué hacer cuando, por una señal de mal uso, la garantía podría no cubrirlo (lo dice el agente,
 * sin juicio). Es una evaluación preliminar: nunca un rechazo definitivo ni una culpa.
 */
const CONSEJO_MAL_USO: Readonly<Record<SenalMalUso, string>> = {
  no_ventila:
    "parece condensación: suele mejorar ventilando 10 a 15 minutos al día, sobre todo después de ducharse y de cocinar, " +
    "secando los vidrios en la mañana y limpiando la mancha con agua y un poco de cloro",
  intervencion_propietario:
    "como esa parte habría sido intervenida después de la entrega, podría no estar cubierta por la garantía; puede llamar a un especialista, " +
    "o la constructora le puede cotizar la reparación",
  falta_mantencion:
    "según el manual del propietario, esto correspondería a la mantención periódica de la vivienda",
  dano_accidental:
    "un daño por golpe o accidente podría no estar cubierto por la garantía; la constructora le puede cotizar la reparación",
};

const NOMBRE_MAL_USO: Readonly<Record<SenalMalUso, string>> = {
  no_ventila: "no ventila",
  intervencion_propietario: "intervenido por el propietario",
  falta_mantencion: "falta de mantención",
  dano_accidental: "daño por golpe o accidente",
};

export interface Partida {
  id: string;
  nombre: string;
  tipo: TipoGarantia;
  /** Palabras que la identifican en la descripción del problema. */
  palabras: readonly string[];
  /** Las señales de mal uso que dejan esta partida fuera de la garantía. */
  malUso: readonly SenalMalUso[];
  /** Qué mantención le toca al propietario (para el consejo por falta de mantención). */
  mantencion?: string;
  /** Cada cuántos meses toca la mantención, desde la inscripción (para el aviso de mantención). */
  cadaMeses?: number;
  /** Mes fijo del año en que toca (1 a 12), si no va por período. */
  mes?: number;
}

interface Persona {
  nombre: string;
  telefono: string;
}

interface Subcontratista {
  id: string;
  empresa: string;
  contacto: Persona;
  /** El técnico del equipo (catálogo) que va a terreno por esta empresa y al que llama el agente. */
  tecnico_id?: string;
  /** false si la empresa dejó de operar: responde la constructora. */
  activo: boolean;
}

interface Unidad {
  /** El número de la unidad (solo dígitos: «depto 1204» → "1204"). */
  numero: string;
  /** Inscripción a nombre del comprador en el CBR (YYYY-MM-DD): desde aquí corren las terminaciones. */
  entrega: string;
}

interface Subcontrato {
  partida: string;
  subcontratista: string;
  /** Hasta cuándo responde por contrato (YYYY-MM-DD); después responde la constructora. */
  hasta?: string;
}

export interface ProyectoGarantia {
  proyecto: string;
  constructora: { nombre: string; contacto: Persona; tecnico_id?: string };
  /** Recepción definitiva municipal (YYYY-MM-DD): desde aquí corren instalaciones y obra gruesa. */
  recepcion: string;
  /** Entrega de las unidades que no están en la lista (YYYY-MM-DD). */
  entrega: string;
  unidades: readonly Unidad[];
  subcontratos: readonly Subcontrato[];
}

export interface DatosGarantia {
  partidas: readonly Partida[];
  subcontratistas: readonly Subcontratista[];
  proyectos: readonly ProyectoGarantia[];
  /** La partida que se supone si no se identifica ninguna, según la categoría del reclamo. */
  porCategoria: Readonly<Partial<Record<Categoria, string>>>;
}

/** Lo que la IA extrajo de la conversación: datos crudos, sin decisiones. */
export interface EntradaGarantia {
  proyecto: string;
  unidad: string;
  descripcion: string;
  partida?: string;
  categoria?: Categoria;
  malUso?: readonly string[];
  riesgos?: readonly string[];
}

interface Responsable {
  tipo: "subcontratista" | "constructora" | "propietario";
  nombre: string;
  contacto?: string;
  /** Quién va a terreno (id del catálogo); solo si responde un subcontratista o la constructora. */
  tecnico_id?: string;
}

export interface DecisionGarantia {
  partida: { id: string; nombre: string };
  tipo: TipoGarantia;
  plazoAnios: number;
  /** Fecha desde la que corre el plazo (YYYY-MM-DD). */
  entrega: string;
  vence: string;
  vigente: boolean;
  responsable: Responsable;
  urgencia: Urgencia;
  /** Señales de mal uso que dejaron el problema fuera de la garantía. */
  malUso: SenalMalUso[];
  /** Lo que el agente le recomienda a la persona si la garantía no lo cubre. */
  consejo: string | null;
  reglas: string[];
}

/** La fecha local de Chile como YYYY-MM-DD. */
function hoy(ahora: Date): string {
  const p = partesLocales(ahora);
  return `${String(p.anio)}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}

/** YYYY-MM-DD más `anios` años (un 29 de febrero pasa al 28). */
export function sumarAnios(fecha: string, anios: number): string {
  const [a = 0, m = 1, d = 1] = fecha.split("-").map(Number);
  const anio = a + anios;
  const ultimo = new Date(Date.UTC(anio, m, 0)).getUTCDate();
  return `${String(anio)}-${String(m).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

function contiene(textoNormal: string, palabra: string): boolean {
  return ` ${textoNormal} `.includes(` ${normalizar(palabra)}`);
}

/** Las señales conocidas de una lista que llegó de la IA (ignora las demás). */
function senales<T extends string>(
  lista: readonly string[] | undefined,
  validas: readonly T[],
): T[] {
  const normales = (lista ?? []).map((s) => normalizar(s).replace(/ /g, "_"));
  return validas.filter((v) => normales.includes(v));
}

function identificarPartida(
  entrada: EntradaGarantia,
  datos: DatosGarantia,
): { partida: Partida | undefined; regla: string } {
  const dicha = normalizar(entrada.partida ?? "");
  if (dicha) {
    const exacta = datos.partidas.find(
      (p) => p.id === dicha.replace(/ /g, "_") || normalizar(p.nombre) === dicha,
    );
    if (exacta)
      return { partida: exacta, regla: `Partida: ${exacta.nombre} (indicada en la llamada)` };
  }
  const descripcion = normalizar(`${entrada.partida ?? ""} ${entrada.descripcion}`);
  // Gana la partida con más palabras en la descripción; si empatan, la de la palabra más larga
  // («llave de gas» le gana a «llave»).
  let mejor: { partida: Partida; palabra: string; n: number } | undefined;
  for (const partida of datos.partidas) {
    const encontradas = partida.palabras
      .filter((p) => contiene(descripcion, p))
      .sort((a, b) => b.length - a.length);
    const [larga] = encontradas;
    if (!larga) continue;
    const n = encontradas.length;
    if (!mejor || n > mejor.n || (n === mejor.n && larga.length > mejor.palabra.length))
      mejor = { partida, palabra: larga, n };
  }
  if (mejor)
    return {
      partida: mejor.partida,
      regla: `Partida: ${mejor.partida.nombre} (por «${mejor.palabra}» en la descripción)`,
    };
  const porCategoria = entrada.categoria ? datos.porCategoria[entrada.categoria] : undefined;
  const supuesta = datos.partidas.find((p) => p.id === porCategoria);
  if (supuesta)
    return {
      partida: supuesta,
      regla: `Partida: ${supuesta.nombre} (supuesta por la categoría ${entrada.categoria ?? ""}; la confirma quien visite)`,
    };
  return { partida: undefined, regla: "No se pudo identificar la partida" };
}

/** La frase aparece en el texto y no viene negada justo antes («no gotea», «ya no gotea»). */
function diceSinNegar(textoNormal: string, frase: string): boolean {
  const buscada = normalizar(frase);
  const texto = ` ${textoNormal} `;
  for (let i = texto.indexOf(` ${buscada}`); i >= 0; i = texto.indexOf(` ${buscada}`, i + 1)) {
    if (!/ (no|nunca|ni)$/.test(texto.slice(0, i))) return true;
  }
  return false;
}

function urgenciaPorReglas(
  tipo: TipoGarantia,
  entrada: EntradaGarantia,
): { urgencia: Urgencia; regla: string } {
  const descripcion = normalizar(entrada.descripcion);
  const marcadas = senales(entrada.riesgos, RIESGOS);
  const detectados = RIESGOS.filter(
    (r) => marcadas.includes(r) || PALABRAS_RIESGO[r].some((p) => diceSinNegar(descripcion, p)),
  );
  const altas = detectados.filter((r) => RIESGOS_ALTA.includes(r));
  if (altas.length)
    return {
      urgencia: "alta",
      regla: `Urgencia alta: ${altas.map((r) => NOMBRE_RIESGO[r]).join(", ")}`,
    };
  if (tipo === "terminaciones")
    return {
      urgencia: "baja",
      regla: "Urgencia baja: terminaciones sin riesgo para la vivienda ni las personas",
    };
  return {
    urgencia: "media",
    regla: `Urgencia media: ${NOMBRE_TIPO[tipo].toLowerCase()} sin señales de riesgo inmediato`,
  };
}

function buscarUnidad(proyecto: ProyectoGarantia, unidad: string): Unidad | undefined {
  const numero = unidad.replace(/\D/g, "");
  return numero ? proyecto.unidades.find((u) => u.numero === numero) : undefined;
}

function quienResponde(
  partida: Partida | undefined,
  proyecto: ProyectoGarantia,
  datos: DatosGarantia,
  fecha: string,
): { responsable: Responsable; regla: string } {
  const constructora: Responsable = {
    tipo: "constructora",
    nombre: proyecto.constructora.nombre,
    contacto: `${proyecto.constructora.contacto.nombre}, ${proyecto.constructora.contacto.telefono}`,
    ...(proyecto.constructora.tecnico_id ? { tecnico_id: proyecto.constructora.tecnico_id } : {}),
  };
  const contrato = partida && proyecto.subcontratos.find((s) => s.partida === partida.id);
  const sub = contrato && datos.subcontratistas.find((s) => s.id === contrato.subcontratista);
  if (!partida || !contrato || !sub)
    return {
      responsable: constructora,
      regla: `La partida no tiene subcontratista en este proyecto → va a terreno la constructora ${proyecto.constructora.nombre}`,
    };
  if (!sub.activo)
    return {
      responsable: constructora,
      regla: `El subcontratista ${sub.empresa} ya no opera → va a terreno la constructora ${proyecto.constructora.nombre}`,
    };
  if (contrato.hasta && fecha > contrato.hasta)
    return {
      responsable: constructora,
      regla: `El contrato de ${sub.empresa} cubría hasta ${contrato.hasta} → va a terreno la constructora ${proyecto.constructora.nombre}`,
    };
  return {
    responsable: {
      tipo: "subcontratista",
      nombre: sub.empresa,
      contacto: `${sub.contacto.nombre}, ${sub.contacto.telefono}`,
      ...(sub.tecnico_id ? { tecnico_id: sub.tecnico_id } : {}),
    },
    regla: `Va a terreno el subcontratista de la partida: ${sub.empresa} (contacto: ${sub.contacto.nombre})`,
  };
}

/**
 * Decide la garantía de un reclamo con reglas fijas. Si el proyecto no tiene datos de garantía
 * devuelve null (el reclamo se registra igual, sin decisión).
 */
export function evaluarGarantia(
  entrada: EntradaGarantia,
  datos: DatosGarantia,
  ahora: Date,
): DecisionGarantia | null {
  const proyecto = datos.proyectos.find((p) => p.proyecto === entrada.proyecto);
  if (!proyecto) return null;
  const reglas: string[] = [];
  const fecha = hoy(ahora);

  const { partida, regla: reglaPartida } = identificarPartida(entrada, datos);
  reglas.push(reglaPartida);
  // Sin partida, se usa el plazo más largo y la constructora revisa: mejor ir de más que dejar a alguien sin respuesta.
  const tipo: TipoGarantia = partida?.tipo ?? "obra_gruesa";
  if (!partida)
    reglas.push(
      "Sin partida identificada: se aplica el plazo más largo y revisa la constructora; " +
        "quien visite confirma la partida (si la falla no calza con ninguna categoría, el art. 18 da 5 años)",
    );
  const plazoAnios = PLAZOS_ANIOS[tipo];

  const unidad = buscarUnidad(proyecto, entrada.unidad);
  const entrega =
    tipo === "terminaciones" ? (unidad?.entrega ?? proyecto.entrega) : proyecto.recepcion;
  const desde =
    tipo === "terminaciones"
      ? `la inscripción en el Conservador de la unidad${unidad ? "" : " (fecha general del proyecto)"}`
      : "la recepción definitiva";
  const vence = sumarAnios(entrega, plazoAnios);
  const vigente = fecha <= vence;
  reglas.push(
    `${NOMBRE_TIPO[tipo]}: ${String(plazoAnios)} años desde ${desde} ${entrega} → ` +
      (vigente ? `vigente hasta ${vence}` : `venció el ${vence}`) +
      " (plazo para reclamar, art. 18 LGUC)",
  );

  const { urgencia, regla: reglaUrgencia } = urgenciaPorReglas(tipo, entrada);
  const malUso = partida ? senales(entrada.malUso, partida.malUso) : [];
  const ignoradas = senales(entrada.malUso, SENALES_MAL_USO).filter((s) => !malUso.includes(s));
  if (ignoradas.length)
    reglas.push(
      `No cambia la garantía (no aplica a esta partida): ${ignoradas.map((s) => NOMBRE_MAL_USO[s]).join(", ")}`,
    );

  let responsable: Responsable;
  let consejo: string | null = null;
  if (!vigente) {
    responsable = { tipo: "propietario", nombre: "Propietario (fuera del plazo legal)" };
    reglas.push(
      "Fuera de plazo legal para reclamar → no corresponde reparación en garantía; la constructora puede cotizar la reparación",
    );
    consejo =
      "según las fechas registradas, ya habría pasado el plazo legal para reclamar por esta parte de la vivienda; la constructora le puede cotizar la reparación o recomendarle un especialista";
  } else if (malUso.length) {
    responsable = { tipo: "propietario", nombre: "Propietario (uso o mantención)" };
    reglas.push(
      `Mal uso o mantención reconocidos (${malUso.map((s) => NOMBRE_MAL_USO[s]).join(", ")}) → no lo cubre la garantía`,
    );
    consejo = malUso
      .map((s) =>
        s === "falta_mantencion" && partida?.mantencion
          ? `${CONSEJO_MAL_USO[s]}: ${partida.mantencion}`
          : CONSEJO_MAL_USO[s],
      )
      .join("; ");
  } else {
    const r = quienResponde(partida, proyecto, datos, fecha);
    responsable = r.responsable;
    reglas.push(
      "Ante el propietario responde la inmobiliaria (primer vendedor); la constructora responde ante ella, también por sus subcontratistas (art. 18 LGUC)",
    );
    reglas.push(r.regla);
  }
  reglas.push(reglaUrgencia);

  return {
    partida: partida
      ? { id: partida.id, nombre: partida.nombre }
      : { id: "sin_identificar", nombre: "Sin identificar" },
    tipo,
    plazoAnios,
    entrega,
    vence,
    vigente,
    responsable,
    urgencia,
    malUso,
    consejo,
    reglas,
  };
}

/** El reclamo con lo que decidieron las reglas (campo `decision`); null si el proyecto no tiene datos. */
export type ReclamoConGarantia = Reclamo & {
  decision?: DecisionGarantia | null;
  /** Lo que dicen los cierres parecidos de la partida (antecedente; no cambia la decisión). */
  aprendizaje?: Contraste | null;
};

/** Si la garantía manda a alguien a terreno (subcontratista o constructora). */
export function correspondeVisita(decision: DecisionGarantia): boolean {
  return decision.responsable.tipo !== "propietario";
}
