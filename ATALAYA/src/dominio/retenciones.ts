// Retenciones y decisiones: lleva los reclamos a la plata. Por cada subcontrato (un
// subcontratista en un proyecto) junta el contrato y su retención, los reclamos de su partida y
// el costo de postventa que se le puede imputar, y sugiere qué hacer con la retención: retener,
// retener todo y cobrar la diferencia, cobrar o liberar.
//
// Solo cuentan los reclamos que quien fue a la visita confirmó como falla de construcción en
// /cierre: lo que dijo el agente en la llamada no basta. Las reglas están en REGLAS_RETENCION para
// que cualquiera las revise; los montos y costos son datos (src/datos/retenciones.ts).

import { sumarAnios } from "./garantias.ts";
import type { CasoPanel } from "./panel.ts";
import { partesLocales } from "./tiempo.ts";
import type { NuevoEvento } from "./traza.ts";

/** El contrato de un subcontratista en un proyecto. Montos en pesos chilenos. */
export interface Contrato {
  proyecto: string;
  /** La empresa, como la nombra el panel. */
  subcontratista: string;
  monto: number;
  /** Fracción retenida de cada estado de pago (0,05 = 5 %). */
  retencion: number;
  /** Fecha de recepción del proyecto (AAAA-MM-DD). */
  recepcion: string;
  /** Años desde la recepción en que se libera la retención. */
  libera_anios: number;
}

/** Lo que cuesta atender un reclamo confirmado de una partida: la visita y la reparación. */
export interface CostoUnitario {
  visita: number;
  reparacion: number;
}

export interface ConfigRetenciones {
  contratos: readonly Contrato[];
  /** Por nombre de partida (como la muestra el panel). */
  costos: Readonly<Record<string, CostoUnitario>>;
  /** Para una partida sin costo configurado. */
  costoPorDefecto: CostoUnitario;
}

/** Las reglas de la imputación: aquí, para revisarlas y cambiarlas. */
export const REGLAS_RETENCION = {
  /** Solo se imputa lo que el técnico confirmó como falla de construcción en /cierre. */
  causaImputable: "falla_construccion",
  /** Una falla con la garantía legal vencida no se le cobra al subcontratista. */
  soloVigentes: true,
} as const;

type TipoDecision = "retener" | "retener_y_cobrar" | "cobrar" | "liberar" | "nada";

interface Decision {
  tipo: TipoDecision;
  /** Cuánto retener de la liquidación (nunca más que la retención disponible). */
  retener: number;
  /** Cuánto cobrar aparte porque el costo supera la retención disponible. */
  cobrar: number;
  /** Lo que queda de la retención para liberar en su fecha. */
  liberar: number;
  /** La frase para la constructora, con los números. */
  texto: string;
  /** Por qué: qué cuenta y qué no. */
  porque: string;
}

interface Conteo {
  reclamos: number;
  /** Confirmados como falla de construcción en /cierre. */
  confirmados: number;
  /** De los confirmados, los que se imputan (garantía vigente). */
  imputables: number;
  fueraDePlazo: number;
  /** Descartados en /cierre por mal uso o falta de mantención. */
  descartados: number;
  /** Con visita pero todavía sin cierre: lo que dijo el agente aún no cuenta. */
  sinCerrar: number;
  resueltosEnLlamada: number;
}

export interface EstadoContrato extends Conteo {
  proyecto: string;
  subcontratista: string;
  monto: number;
  retencion: number;
  /** Lo retenido según el contrato. */
  retenido: number;
  /** Cuándo se libera (AAAA-MM-DD). */
  libera: string;
  liberada: boolean;
  /** Lo que todavía se puede retener: lo retenido si no se ha liberado. */
  disponible: number;
  /** Costo imputable estimado: visita + reparación de cada reclamo imputable. */
  costo: number;
  decision: Decision;
}

interface EstadoSubcontratista extends Conteo {
  subcontratista: string;
  contratos: EstadoContrato[];
  retenido: number;
  disponible: number;
  costo: number;
  decision: Decision;
}

export interface Retenciones {
  subcontratistas: EstadoSubcontratista[];
  totales: { retenido: number; disponible: number; costo: number; retener: number; cobrar: number };
}

/** Pesos chilenos: $1.240.000. */
export function clp(n: number): string {
  const entero = Math.round(Math.abs(n)).toString();
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${n < 0 ? "-" : ""}$${miles}`;
}

const plural = (n: number, uno: string, varios: string) => `${String(n)} ${n === 1 ? uno : varios}`;

function contar(casos: readonly CasoPanel[]): Conteo {
  const confirmados = casos.filter((c) => c.causa === REGLAS_RETENCION.causaImputable);
  const imputables = confirmados.filter((c) => c.vigente || !REGLAS_RETENCION.soloVigentes);
  return {
    reclamos: casos.length,
    confirmados: confirmados.length,
    imputables: imputables.length,
    fueraDePlazo: confirmados.length - imputables.length,
    descartados: casos.filter((c) => c.causa === "mal_uso" || c.causa === "mantencion").length,
    sinCerrar: casos.filter((c) => c.causa === null && !c.resuelto_en_llamada).length,
    resueltosEnLlamada: casos.filter((c) => c.resuelto_en_llamada).length,
  };
}

/** Los casos que se le imputan (confirmados en /cierre y, si la regla lo pide, en garantía). */
function imputables(casos: readonly CasoPanel[]): CasoPanel[] {
  return casos.filter(
    (c) =>
      c.causa === REGLAS_RETENCION.causaImputable && (c.vigente || !REGLAS_RETENCION.soloVigentes),
  );
}

/** El costo imputable: visita + reparación de cada caso imputable, según su partida. */
export function costoImputable(casos: readonly CasoPanel[], config: ConfigRetenciones): number {
  return imputables(casos).reduce((total, c) => {
    const u = config.costos[c.partida] ?? config.costoPorDefecto;
    return total + u.visita + u.reparacion;
  }, 0);
}

/** Qué hacer con la retención: el costo se retiene hasta lo disponible y el resto se cobra. */
export function decidir(costo: number, disponible: number): Montos {
  const retener = Math.min(costo, disponible);
  const cobrar = Math.max(0, costo - disponible);
  return {
    tipo: tipoDe(costo, disponible, retener, cobrar),
    retener,
    cobrar,
    liberar: disponible - retener,
  };
}

function tipoDe(costo: number, disponible: number, retener: number, cobrar: number): TipoDecision {
  if (costo === 0) return disponible > 0 ? "liberar" : "nada";
  if (cobrar === 0) return "retener";
  return retener > 0 ? "retener_y_cobrar" : "cobrar";
}

/** Qué cuenta y qué no, en una frase. */
function porque(n: Conteo): string {
  const partes = [
    `Solo cuenta lo confirmado por el técnico en /cierre: ${plural(n.confirmados, "falla confirmada", "fallas confirmadas")}`,
  ];
  if (n.fueraDePlazo) partes.push(`${String(n.fueraDePlazo)} fuera de plazo (no se imputa)`);
  if (n.descartados)
    partes.push(`${plural(n.descartados, "descartado", "descartados")} por mal uso o mantención`);
  if (n.sinCerrar)
    partes.push(`${String(n.sinCerrar)} sin cerrar (lo que dijo el agente aún no cuenta)`);
  if (n.resueltosEnLlamada)
    partes.push(`${plural(n.resueltosEnLlamada, "resuelto", "resueltos")} en la llamada`);
  return partes.join("; ") + ".";
}

/** «7 reclamos de su partida, 5 confirmados como falla en /cierre». */
function base(n: Conteo): string {
  if (!n.reclamos) return "sin reclamos de su partida";
  return `${plural(n.reclamos, "reclamo", "reclamos")} de su partida, ${String(n.confirmados)} confirmado${n.confirmados === 1 ? "" : "s"} como falla en /cierre`;
}

type Montos = Omit<Decision, "texto" | "porque">;

/** La frase de un contrato: el costo se compara con la retención de ese mismo proyecto. */
function frase(
  quien: string,
  d: Montos,
  n: Conteo,
  costo: number,
  disponible: number,
  retenido: number,
): string {
  switch (d.tipo) {
    case "retener":
      return `Retener ${clp(d.retener)} de la liquidación de ${quien}: ${base(n)}; costo imputable estimado ${clp(costo)} ≤ retención disponible ${clp(disponible)}.`;
    case "retener_y_cobrar":
      return `Retener toda la retención de ${quien} (${clp(d.retener)}) y cobrarle ${clp(d.cobrar)} de diferencia: ${base(n)}; costo imputable estimado ${clp(costo)} > retención disponible ${clp(disponible)}.`;
    case "cobrar":
      return `Cobrar ${clp(d.cobrar)} a ${quien}: ${base(n)}; la retención ya se liberó, no queda nada que retener.`;
    case "liberar":
      return `Liberar la retención de ${quien} (${clp(d.liberar)}): ${base(n)}; no hay costo que imputarle.`;
    case "nada":
      return `Sin movimiento para ${quien}: ${base(n)}; la retención (${clp(retenido)}) ya se liberó.`;
  }
}

/**
 * La frase del total de un subcontratista. La retención de un proyecto no paga el costo de otro:
 * por eso compara contra la retención de los proyectos con costo y nombra dónde no alcanza.
 */
function fraseTotal(quien: string, d: Montos, n: Conteo, contratos: readonly EstadoContrato[]) {
  const conCosto = contratos.filter((c) => c.costo > 0);
  const costo = sumar(conCosto, (c) => c.costo);
  const disponible = sumar(conCosto, (c) => c.disponible);
  const noAlcanza = conCosto
    .filter((c) => c.decision.cobrar > 0)
    .map(
      (c) =>
        `en ${c.proyecto} el costo (${clp(c.costo)}) supera la retención disponible (${clp(c.disponible)})`,
    )
    .join("; ");
  switch (d.tipo) {
    case "retener":
    case "liberar":
    case "nada":
      return frase(
        quien,
        d,
        n,
        costo,
        disponible,
        sumar(contratos, (c) => c.retenido),
      );
    case "retener_y_cobrar":
      return `Retener ${clp(d.retener)} de la liquidación de ${quien} y cobrarle ${clp(d.cobrar)} de diferencia: ${base(n)}; costo imputable estimado ${clp(costo)}, y ${noAlcanza}.`;
    case "cobrar":
      return `Cobrar ${clp(d.cobrar)} a ${quien}: ${base(n)}; costo imputable estimado ${clp(costo)}, y la retención de ${conCosto.map((c) => c.proyecto).join(" y ")} ya se liberó.`;
  }
}

function conDecision(
  quien: string,
  n: Conteo,
  costo: number,
  disponible: number,
  retenido: number,
): Decision {
  const d = decidir(costo, disponible);
  return {
    ...d,
    texto: frase(quien, d, n, costo, disponible, retenido),
    porque: porque(n),
  };
}

function sumar<T>(items: readonly T[], f: (x: T) => number): number {
  return items.reduce((s, x) => s + f(x), 0);
}

function sumarConteos(conteos: readonly Conteo[]): Conteo {
  const claves: (keyof Conteo)[] = [
    "reclamos",
    "confirmados",
    "imputables",
    "fueraDePlazo",
    "descartados",
    "sinCerrar",
    "resueltosEnLlamada",
  ];
  return Object.fromEntries(claves.map((k) => [k, sumar(conteos, (c) => c[k])])) as Record<
    keyof Conteo,
    number
  >;
}

/** El estado de un contrato con sus reclamos, a la fecha `ahora`. */
export function estadoContrato(
  contrato: Contrato,
  casos: readonly CasoPanel[],
  config: ConfigRetenciones,
  ahora: Date,
): EstadoContrato {
  const retenido = Math.round(contrato.monto * contrato.retencion);
  const libera = sumarAnios(contrato.recepcion, contrato.libera_anios);
  const hoy = partesLocales(ahora);
  const fecha = [hoy.anio, hoy.mes, hoy.dia].map((x) => String(x).padStart(2, "0")).join("-");
  const liberada = fecha >= libera;
  const disponible = liberada ? 0 : retenido;
  const n = contar(casos);
  const costo = costoImputable(casos, config);
  return {
    ...contrato,
    ...n,
    retenido,
    libera,
    liberada,
    disponible,
    costo,
    decision: conDecision(
      `${contrato.subcontratista} en ${contrato.proyecto}`,
      n,
      costo,
      disponible,
      retenido,
    ),
  };
}

/**
 * Todo lo de la sección «Retenciones y decisiones»: un estado por contrato y el total por
 * subcontratista. Los casos de un subcontratista en un proyecto sin contrato no se imputan.
 */
export function armarRetenciones(
  casos: readonly CasoPanel[],
  config: ConfigRetenciones,
  ahora: Date,
): Retenciones {
  const porSub = new Map<string, EstadoContrato[]>();
  for (const contrato of config.contratos) {
    const suyos = casos.filter(
      (c) => c.subcontratista === contrato.subcontratista && c.proyecto === contrato.proyecto,
    );
    const estado = estadoContrato(contrato, suyos, config, ahora);
    porSub.set(contrato.subcontratista, [...(porSub.get(contrato.subcontratista) ?? []), estado]);
  }
  const subcontratistas = [...porSub].map(([subcontratista, contratos]): EstadoSubcontratista => {
    const n = sumarConteos(contratos);
    const retenido = sumar(contratos, (c) => c.retenido);
    const disponible = sumar(contratos, (c) => c.disponible);
    const costo = sumar(contratos, (c) => c.costo);
    // El total suma lo de cada contrato: la retención de un proyecto no paga el costo de otro.
    const retener = sumar(contratos, (c) => c.decision.retener);
    const cobrar = sumar(contratos, (c) => c.decision.cobrar);
    const liberar = sumar(contratos, (c) => c.decision.liberar);
    const d = { tipo: tipoDe(costo, disponible, retener, cobrar), retener, cobrar, liberar };
    return {
      subcontratista,
      contratos: contratos.sort((a, b) => a.proyecto.localeCompare(b.proyecto)),
      ...n,
      retenido,
      disponible,
      costo,
      decision: { ...d, texto: fraseTotal(subcontratista, d, n, contratos), porque: porque(n) },
    };
  });
  subcontratistas.sort(
    (a, b) =>
      b.decision.retener + b.decision.cobrar - (a.decision.retener + a.decision.cobrar) ||
      a.subcontratista.localeCompare(b.subcontratista),
  );
  return {
    subcontratistas,
    totales: {
      retenido: sumar(subcontratistas, (s) => s.retenido),
      disponible: sumar(subcontratistas, (s) => s.disponible),
      costo: sumar(subcontratistas, (s) => s.costo),
      retener: sumar(subcontratistas, (s) => s.decision.retener),
      cobrar: sumar(subcontratistas, (s) => s.decision.cobrar),
    },
  };
}

/** El contrato de un caso (su subcontratista en su proyecto), o null si no tiene. */
export function contratoDe(r: Retenciones, caso: CasoPanel): EstadoContrato | null {
  return (
    r.subcontratistas
      .find((s) => s.subcontratista === caso.subcontratista)
      ?.contratos.find((c) => c.proyecto === caso.proyecto) ?? null
  );
}

/** Las columnas de retención del reporte CSV de un caso, o null si no tiene contrato. */
export function columnasDeContrato(c: EstadoContrato | null) {
  if (!c) return null;
  const { texto, retener, cobrar } = c.decision;
  return { subcontratista: c.subcontratista, texto, retener, cobrar };
}

const ETIQUETA_DECISION: Record<TipoDecision, string> = {
  retener: "retener",
  retener_y_cobrar: "retener todo y cobrar la diferencia",
  cobrar: "cobrar aparte",
  liberar: "liberar",
  nada: "sin movimiento",
};

/**
 * El evento de la traza cuando un cierre recalcula la decisión de retención de un subcontrato:
 * así se ve que la llamada del propietario terminó moviendo una decisión de plata.
 */
export function eventoRetencion(c: EstadoContrato, reclamoId: string): NuevoEvento {
  return {
    actor: "regla",
    tipo: "decision_retencion",
    reclamo_id: reclamoId,
    resumen: `Retención de ${c.subcontratista} en ${c.proyecto}: ${ETIQUETA_DECISION[c.decision.tipo]} (costo imputable ${clp(c.costo)}, retención disponible ${clp(c.disponible)})`,
    regla: {
      id: "retencion_imputacion",
      texto:
        "Solo se imputa lo confirmado como falla en /cierre con la garantía vigente; se retiene hasta la retención disponible del proyecto y la diferencia se cobra aparte.",
    },
    datos: {
      subcontratista: c.subcontratista,
      proyecto: c.proyecto,
      decision: c.decision.tipo,
      retener_clp: c.decision.retener,
      cobrar_clp: c.decision.cobrar,
      costo_imputable_clp: c.costo,
      fallas_confirmadas: c.confirmados,
    },
  };
}
