// Panel de la constructora: agrega los reclamos (los pasados y los de la demo en vivo) para
// decidir con datos. Fallas repetidas por partida y subcontratista, cuántas cubre la garantía y
// cuántas son mal uso, cuántas corrigió el técnico (acierto del agente), cuántas se resolvieron en
// la llamada y el tiempo de primera respuesta. Las recomendaciones salen de reglas fijas y
// revisables (REGLAS), no de la IA.

import { aplicarCierre, type Causa, type Partida, type ReclamoConDecision } from "./cierre.ts";
import type { DatosGarantia } from "./garantias.ts";
import type { Categoria } from "./tipos.ts";

/** Un reclamo como lo cuenta el panel, venga del historial o de la demo en vivo. */
export interface CasoPanel {
  id: string;
  creado: string;
  proyecto: string;
  partida: string;
  /** Quién ejecutó la partida; null si no se sabe o es de la constructora. */
  subcontratista: string | null;
  /** Por dónde llegó: el agente de voz o el correo/formulario de antes. */
  canal: "voz" | "correo";
  /** Minutos hasta la primera respuesta a la persona. */
  primera_respuesta_min: number;
  resuelto_en_llamada: boolean;
  /** La causa que dejó quien fue a la visita; null si no hay cierre. */
  causa: Causa | null;
  /** El técnico corrigió al agente; null si no hay cierre. */
  corregido: boolean | null;
  /** La garantía legal de la partida seguía vigente. */
  vigente: boolean;
  /** La nota de la encuesta al final de la llamada (1 a 7); null si no contestó. */
  nota: number | null;
}

/** Las reglas de las recomendaciones: están aquí para que cualquiera las revise y las cambie. */
export const REGLAS = {
  /** Fallas de construcción de un subcontratista en una partida para revisar su retención… */
  retencionFallas: 5,
  /** …si además se repiten en al menos esta cantidad de proyectos. */
  retencionProyectos: 2,
  /** Fallas de construcción para pedir al subcontratista que revise la partida. */
  revisionFallas: 3,
  /** Casos mínimos para decir que una partida es sobre todo mal uso o mantención… */
  usoCasos: 3,
  /** …cuando las fallas de construcción no llegan a esta fracción. */
  usoFraccion: 1 / 3,
} as const;

export type Nivel = "retencion" | "revision" | "uso";

export interface Alerta {
  nivel: Nivel;
  subcontratista: string;
  partida: string;
  fallas: number;
  casos: number;
  proyectos: string[];
  /** La frase para la constructora, p. ej. «X: 7 fallas de grifería en 2 proyectos». */
  texto: string;
  /** Qué hacer. */
  accion: string;
  /** La regla que la disparó, para que se pueda revisar. */
  regla: string;
}

interface FilaSubcontratista {
  nombre: string;
  casos: number;
  fallas: number;
  malUsoOMantencion: number;
  corregidas: number;
  partidas: string[];
  proyectos: string[];
  /** La alerta más fuerte que tiene, o null si no tiene fallas repetidas. */
  nivel: Nivel | null;
}

interface FilaProyecto {
  proyecto: string;
  casos: number;
  resueltosEnLlamada: number;
  fallas: number;
  /** Las partidas con más reclamos, de mayor a menor. */
  partidas: { partida: string; casos: number }[];
  encuesta: Promedio;
}

/** Cuántas notas hay y su promedio (null si no hay ninguna). */
export interface Promedio {
  n: number;
  promedio: number | null;
}

export interface ResumenEncuesta extends Promedio {
  /** Cuántas notas hubo de cada valor: [notas 1, notas 2, …, notas 7]. */
  distribucion: number[];
  resueltosEnLlamada: Promedio;
  conVisita: Promedio;
}

export interface Panel {
  total: number;
  enVivo: number;
  resueltosEnLlamada: { n: number; deVoz: number };
  conCierre: number;
  /** Cierres en que el técnico no corrigió nada. */
  acierto: { n: number; de: number };
  garantia: {
    cubiertas: number;
    fueraDePlazo: number;
    malUso: number;
    mantencion: number;
    sinCerrar: number;
  };
  /** Mediana de minutos a la primera respuesta, por canal (null si no hay casos). */
  primeraRespuesta: { voz: number | null; correo: number | null };
  encuesta: ResumenEncuesta;
  alertas: Alerta[];
  subcontratistas: FilaSubcontratista[];
  proyectos: FilaProyecto[];
}

function mediana(valores: readonly number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? (v[m] ?? null) : ((v[m - 1] ?? 0) + (v[m] ?? 0)) / 2;
}

/** El promedio de las notas, con un decimal. */
function promedio(notas: readonly number[]): Promedio {
  if (!notas.length) return { n: 0, promedio: null };
  return {
    n: notas.length,
    promedio: Math.round((notas.reduce((s, x) => s + x, 0) / notas.length) * 10) / 10,
  };
}

const notasDe = (casos: readonly CasoPanel[]) =>
  casos.flatMap((c) => (c.nota === null ? [] : [c.nota]));

/**
 * La encuesta de todas las llamadas. `sueltas` son notas de llamadas sin reclamo (cuentan en el
 * total y la distribución, no por proyecto).
 */
export function resumenEncuesta(
  casos: readonly CasoPanel[],
  sueltas: readonly number[] = [],
): ResumenEncuesta {
  const todas = [...notasDe(casos), ...sueltas];
  return {
    ...promedio(todas),
    distribucion: [1, 2, 3, 4, 5, 6, 7].map((v) => todas.filter((x) => x === v).length),
    resueltosEnLlamada: promedio(notasDe(casos.filter((c) => c.resuelto_en_llamada))),
    conVisita: promedio(notasDe(casos.filter((c) => !c.resuelto_en_llamada))),
  };
}

const esFalla = (c: CasoPanel) => c.causa === "falla_construccion";
const unicos = (valores: Iterable<string>) => [...new Set(valores)].sort();

function agrupar<T>(items: readonly T[], clave: (item: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of items) {
    const k = clave(item);
    grupos.set(k, [...(grupos.get(k) ?? []), item]);
  }
  return grupos;
}

const ORDEN_NIVEL: Record<Nivel, number> = { retencion: 0, revision: 1, uso: 2 };

/** La alerta de un subcontratista en una partida, según REGLAS; null si no corresponde. */
export function alertaPara(
  subcontratista: string,
  partida: string,
  casos: readonly CasoPanel[],
): Alerta | null {
  const fallas = casos.filter(esFalla);
  const cerrados = casos.filter((c) => c.causa !== null);
  const proyectos = unicos(fallas.map((c) => c.proyecto));
  const base = { subcontratista, partida, fallas: fallas.length, casos: casos.length, proyectos };
  const enProyectos = `${proyectos.length} proyecto${proyectos.length === 1 ? "" : "s"}`;
  const nombrePartida = partida.toLowerCase();
  if (fallas.length >= REGLAS.retencionFallas && proyectos.length >= REGLAS.retencionProyectos)
    return {
      ...base,
      nivel: "retencion",
      texto: `${subcontratista}: ${fallas.length} fallas de ${nombrePartida} en ${enProyectos}`,
      accion: "Revisar antes de liquidar la retención y evaluar si sigue en el próximo proyecto.",
      regla: `≥ ${REGLAS.retencionFallas} fallas de construcción en ≥ ${REGLAS.retencionProyectos} proyectos`,
    };
  if (fallas.length >= REGLAS.revisionFallas)
    return {
      ...base,
      nivel: "revision",
      texto: `${subcontratista}: ${fallas.length} fallas de ${nombrePartida} en ${enProyectos}`,
      accion: "Pedirle que revise la partida en el proyecto antes de que lleguen más reclamos.",
      regla: `≥ ${REGLAS.revisionFallas} fallas de construcción`,
    };
  if (cerrados.length >= REGLAS.usoCasos && fallas.length < cerrados.length * REGLAS.usoFraccion)
    return {
      ...base,
      proyectos: unicos(casos.map((c) => c.proyecto)),
      nivel: "uso",
      texto: `${subcontratista}: ${cerrados.length - fallas.length} de ${cerrados.length} reclamos de ${nombrePartida} son mal uso o mantención`,
      accion:
        "No es falla del subcontratista: reforzar el manual del propietario y que el agente lo explique en la llamada.",
      regla: `≥ ${REGLAS.usoCasos} cerrados y menos de 1 de cada 3 es falla de construcción`,
    };
  return null;
}

/** Todo lo que muestra /panel. */
export function armarPanel(
  casos: readonly CasoPanel[],
  enVivo = 0,
  notasSinReclamo: readonly number[] = [],
): Panel {
  const cerrados = casos.filter((c) => c.causa !== null);
  const conCierre = casos.filter((c) => c.corregido !== null);
  const voz = casos.filter((c) => c.canal === "voz");

  const conSub = casos.filter((c): c is CasoPanel & { subcontratista: string } =>
    Boolean(c.subcontratista),
  );
  const alertas: Alerta[] = [];
  for (const grupo of agrupar(conSub, (c) => `${c.subcontratista}|${c.partida}`).values()) {
    const [primero] = grupo;
    if (!primero) continue;
    const alerta = alertaPara(primero.subcontratista, primero.partida, grupo);
    if (alerta) alertas.push(alerta);
  }
  alertas.sort((a, b) => ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel] || b.fallas - a.fallas);

  const subcontratistas = [...agrupar(conSub, (c) => c.subcontratista)].map(
    ([nombre, grupo]): FilaSubcontratista => {
      const suyas = alertas.filter((a) => a.subcontratista === nombre);
      return {
        nombre,
        casos: grupo.length,
        fallas: grupo.filter(esFalla).length,
        malUsoOMantencion: grupo.filter((c) => c.causa === "mal_uso" || c.causa === "mantencion")
          .length,
        corregidas: grupo.filter((c) => c.corregido === true).length,
        partidas: unicos(grupo.map((c) => c.partida)),
        proyectos: unicos(grupo.map((c) => c.proyecto)),
        nivel: suyas[0]?.nivel ?? null,
      };
    },
  );
  subcontratistas.sort((a, b) => b.fallas - a.fallas || a.nombre.localeCompare(b.nombre));

  const proyectos = [...agrupar(casos, (c) => c.proyecto)].map(
    ([proyecto, grupo]): FilaProyecto => ({
      proyecto,
      casos: grupo.length,
      resueltosEnLlamada: grupo.filter((c) => c.resuelto_en_llamada).length,
      fallas: grupo.filter(esFalla).length,
      partidas: [...agrupar(grupo, (c) => c.partida)]
        .map(([partida, g]) => ({ partida, casos: g.length }))
        .sort((a, b) => b.casos - a.casos || a.partida.localeCompare(b.partida)),
      encuesta: promedio(notasDe(grupo)),
    }),
  );
  proyectos.sort((a, b) => a.proyecto.localeCompare(b.proyecto));

  return {
    total: casos.length,
    enVivo,
    resueltosEnLlamada: {
      n: voz.filter((c) => c.resuelto_en_llamada).length,
      deVoz: voz.length,
    },
    conCierre: conCierre.length,
    acierto: { n: conCierre.filter((c) => c.corregido === false).length, de: conCierre.length },
    garantia: {
      cubiertas: cerrados.filter((c) => esFalla(c) && c.vigente).length,
      fueraDePlazo: cerrados.filter((c) => esFalla(c) && !c.vigente).length,
      malUso: cerrados.filter((c) => c.causa === "mal_uso").length,
      mantencion: cerrados.filter((c) => c.causa === "mantencion").length,
      sinCerrar: casos.filter((c) => c.causa === null && !c.resuelto_en_llamada).length,
    },
    primeraRespuesta: {
      voz: mediana(voz.map((c) => c.primera_respuesta_min)),
      correo: mediana(
        casos.filter((c) => c.canal === "correo").map((c) => c.primera_respuesta_min),
      ),
    },
    encuesta: resumenEncuesta(casos, notasSinReclamo),
    alertas,
    subcontratistas,
    proyectos,
  };
}

/**
 * Quién ejecutó una partida en un proyecto según los subcontratos (null: la constructora). Es a
 * quien se le cuentan las fallas, aunque la garantía ya haya vencido o el contrato terminado.
 */
export function ejecutorDe(
  datos: DatosGarantia,
  proyecto: string,
  partidaId: string,
): string | null {
  const contrato = datos.proyectos
    .find((p) => p.proyecto === proyecto)
    ?.subcontratos.find((s) => s.partida === partidaId);
  return datos.subcontratistas.find((s) => s.id === contrato?.subcontratista)?.empresa ?? null;
}

/** La partida que se supone para una categoría cuando el reclamo no trae decisión de garantía. */
export function partidaPorCategoria(datos: DatosGarantia, categoria: Categoria): Partida | null {
  const p = datos.partidas.find((x) => x.id === datos.porCategoria[categoria]);
  return p ? { id: p.id, nombre: p.nombre } : null;
}

/** Lo que el panel lee de la decisión de garantía, además de lo que lee el cierre. */
type ReclamoPanel = ReclamoConDecision & { decision?: { vigente?: boolean } | null };

/**
 * Un reclamo de la demo en vivo como caso del panel. Llegó por el agente de voz, que contesta al
 * tiro (primera respuesta: 0 minutos). Lo corregido en el cierre manda: si el técnico cambió la
 * partida, la falla se le cuenta a quien ejecutó la partida corregida.
 */
export function casoDeReclamo(
  reclamo: ReclamoPanel,
  cierre: Parameters<typeof aplicarCierre>[1],
  datos: DatosGarantia,
  nota: number | null = null,
): CasoPanel {
  const r = aplicarCierre(reclamo, cierre);
  const partida =
    r.cierre?.partida ?? r.decision?.partida ?? partidaPorCategoria(datos, r.categoria);
  return {
    id: r.id,
    creado: r.creado,
    proyecto: r.proyecto,
    partida: partida?.nombre ?? r.categoria,
    subcontratista: partida ? ejecutorDe(datos, r.proyecto, partida.id) : null,
    canal: "voz",
    primera_respuesta_min: 0,
    resuelto_en_llamada: r.resuelto_en_llamada,
    causa: r.cierre?.causa ?? null,
    corregido: r.cierre ? !r.cierre.acierto : null,
    vigente: reclamo.decision?.vigente ?? true,
    nota,
  };
}
