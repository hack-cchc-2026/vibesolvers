// Cuánto cuesta atender un reclamo: la tabla de precios (configurable con la variable PRECIOS)
// y los totales por reclamo, por día y por reclamo resuelto, a partir de los costos que trae
// cada evento de la traza. Los precios son de lista y en dólares; ver docs/trazabilidad.md.

import { partesLocales } from "./tiempo.ts";
import { type Costo, type Evento, type TipoCosto, tipoDeCosto } from "./traza.ts";

export interface Precios {
  /** ElevenLabs Agents: minuto de conversación (voz + transcripción + turnos). */
  voz_usd_por_minuto: number;
  /** El LLM que piensa (Claude), por millón de tokens. */
  llm_usd_por_millon_entrada: number;
  llm_usd_por_millon_salida: number;
  /** Tokens del prompt del agente que se mandan en cada turno (para estimar si no hay medición). */
  llm_tokens_prompt: number;
  /** Workers AI (la ficha en vivo): dólares por 1.000 neuronas y neuronas por 1.000 tokens. */
  workers_ai_usd_por_mil_neuronas: number;
  workers_ai_neuronas_por_mil_entrada: number;
  workers_ai_neuronas_por_mil_salida: number;
  /** Para mostrar los totales también en pesos chilenos. */
  clp_por_usd: number;
}

/**
 * Precios de lista a diciembre de 2026 (fuentes y fecha en docs/trazabilidad.md). Se cambian
 * sin tocar el código con la variable PRECIOS (JSON con los campos a reemplazar).
 */
export const PRECIOS_POR_DEFECTO: Precios = {
  // ElevenLabs Agents: minuto adicional, igual en todos los planes (el LLM se cobra aparte).
  voz_usd_por_minuto: 0.08,
  // Claude Sonnet 5.5, el LLM de .env.example. Atención: con otro LLM, estos dos precios van en PRECIOS.
  // Motivo: el Worker no sabe qué LLM usa el agente; scripts/crear-agente.mjs avisa si no calza.
  llm_usd_por_millon_entrada: 2,
  llm_usd_por_millon_salida: 10,
  llm_tokens_prompt: 4000,
  workers_ai_usd_por_mil_neuronas: 0.011,
  // @cf/mistralai/mistral-small-3.1-24b-instruct (src/dominio/notas-ia.ts).
  workers_ai_neuronas_por_mil_entrada: 31.876,
  workers_ai_neuronas_por_mil_salida: 50.488,
  clp_por_usd: 950,
};

/** La tabla por defecto con lo que traiga PRECIOS; ignora campos desconocidos o inválidos. */
export function leerPrecios(json: string | undefined): Precios {
  const precios = { ...PRECIOS_POR_DEFECTO };
  if (!json) return precios;
  let crudo: unknown;
  try {
    crudo = JSON.parse(json);
  } catch {
    return precios;
  }
  if (typeof crudo !== "object" || crudo === null) return precios;
  for (const clave of Object.keys(precios) as (keyof Precios)[]) {
    const valor = (crudo as Record<string, unknown>)[clave];
    if (typeof valor === "number" && Number.isFinite(valor) && valor >= 0) precios[clave] = valor;
  }
  return precios;
}

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

export function costoVoz(segundos: number, p: Precios, medido = "duración de ElevenLabs"): Costo {
  const minutos = Math.max(0, segundos) / 60;
  return {
    concepto: "voz",
    usd: minutos * p.voz_usd_por_minuto,
    detalle: `${minutos.toFixed(1)} min × US$${p.voz_usd_por_minuto}/min (${medido}, tarifa de lista)`,
    tipo: "medido",
  };
}

export function costoLlm(entrada: number, salida: number, p: Precios, como: string): Costo {
  return {
    concepto: "llm",
    usd:
      (entrada * p.llm_usd_por_millon_entrada + salida * p.llm_usd_por_millon_salida) / 1_000_000,
    detalle: `${miles(entrada)} tokens de entrada + ${miles(salida)} de salida (${como})`,
    tipo: /estimad/i.test(como) ? "estimado" : "medido",
  };
}

export function costoWorkersAi(
  uso: { llamadas: number; entrada: number; salida: number },
  p: Precios,
): Costo {
  const neuronas =
    (uso.entrada / 1000) * p.workers_ai_neuronas_por_mil_entrada +
    (uso.salida / 1000) * p.workers_ai_neuronas_por_mil_salida;
  return {
    concepto: "workers_ai",
    usd: (neuronas / 1000) * p.workers_ai_usd_por_mil_neuronas,
    detalle: `${uso.llamadas} fichas en vivo, ~${miles(uso.entrada + uso.salida)} tokens ≈ ${miles(neuronas)} neuronas (estimado)`,
    tipo: "estimado",
  };
}

/** Un texto en tokens, a ojo: unos 4 caracteres por token en español. */
export function tokensDe(texto: string): number {
  return Math.ceil(texto.length / 4);
}

/**
 * Tokens del LLM en una conversación cuando no hay medición: en cada turno del agente el
 * modelo lee el prompt y toda la conversación hasta ahí, y escribe su respuesta.
 */
export function estimarTokensLlm(
  turnos: { rol: "agente" | "cliente"; texto: string }[],
  tokensPrompt: number,
): { entrada: number; salida: number } {
  let historia = 0;
  let entrada = 0;
  let salida = 0;
  for (const t of turnos) {
    const n = tokensDe(t.texto);
    if (t.rol === "agente") {
      entrada += tokensPrompt + historia;
      salida += n;
    }
    historia += n;
  }
  return { entrada, salida };
}

/** Un reclamo está resuelto si se agendó la visita, se cerró o se arregló en la llamada. */
const RESOLUTIVOS = new Set(["visita_agendada", "cierre"]);

export function resuelto(eventos: readonly Evento[]): boolean {
  return eventos.some(
    (e) =>
      RESOLUTIVOS.has(e.tipo) ||
      (e.tipo === "reclamo_registrado" && e.datos.resuelto_en_llamada === true),
  );
}

const redondear = (n: number) => Math.round(n * 1e6) / 1e6;

type PorConcepto = Record<Costo["concepto"], number>;
const vacio = (): PorConcepto => ({ voz: 0, llm: 0, workers_ai: 0 });

export interface ResumenCostos {
  total_usd: number;
  por_concepto: PorConcepto;
  reclamos: number;
  reclamos_resueltos: number;
  /** Todo lo gastado (incluso en lo no resuelto) dividido por los reclamos resueltos. */
  por_reclamo_resuelto_usd: number | null;
  por_reclamo: { reclamo_id: string; total_usd: number; resuelto: boolean }[];
  por_dia: { dia: string; total_usd: number }[];
  /** Costos de conversaciones que no terminaron en reclamo (consultas, cortes). */
  sin_reclamo_usd: number;
  /** Cuánto del total es medido y cuánto estimado. */
  por_tipo: { medido: number; estimado: number };
  /** Intentos de tools cuyo costo no se puede medir por intento (no suman al total). */
  intentos_sin_costo: number;
  /** El tipo del total: desconocido si no hay costos, estimado si alguna parte lo es. */
  tipo: TipoCosto;
}

/** El tipo de una suma: basta una parte estimada para que el total sea estimado. */
export function tipoDeSuma(porTipo: { medido: number; estimado: number }, partes: number) {
  if (!partes) return "desconocido" as const;
  return porTipo.estimado > 0 ? ("estimado" as const) : ("medido" as const);
}

function dia(hora: string): string {
  const p = partesLocales(new Date(hora));
  return `${p.anio}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}

export function resumirCostos(eventos: Evento[]): ResumenCostos {
  const porConcepto = vacio();
  const porReclamo = new Map<string, Evento[]>();
  const porDia = new Map<string, number>();
  const porTipo = { medido: 0, estimado: 0 };
  let total = 0;
  let sinReclamo = 0;
  let partes = 0;
  let sinCosto = 0;
  for (const e of eventos) {
    if (e.reclamo_id) porReclamo.set(e.reclamo_id, [...(porReclamo.get(e.reclamo_id) ?? []), e]);
    if (e.intento?.costo.usd === null) sinCosto++;
    if (!e.costo) continue;
    partes++;
    total += e.costo.usd;
    porTipo[tipoDeCosto(e.costo)] += e.costo.usd;
    porConcepto[e.costo.concepto] += e.costo.usd;
    porDia.set(dia(e.hora), (porDia.get(dia(e.hora)) ?? 0) + e.costo.usd);
    if (!e.reclamo_id) sinReclamo += e.costo.usd;
  }
  const filas = [...porReclamo].map(([reclamo_id, evs]) => ({
    reclamo_id,
    total_usd: redondear(evs.reduce((s, e) => s + (e.costo?.usd ?? 0), 0)),
    resuelto: resuelto(evs),
  }));
  const resueltos = filas.filter((f) => f.resuelto).length;
  return {
    total_usd: redondear(total),
    por_concepto: {
      voz: redondear(porConcepto.voz),
      llm: redondear(porConcepto.llm),
      workers_ai: redondear(porConcepto.workers_ai),
    },
    reclamos: filas.length,
    reclamos_resueltos: resueltos,
    por_reclamo_resuelto_usd: resueltos ? redondear(total / resueltos) : null,
    por_reclamo: filas,
    por_dia: [...porDia]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, usd]) => ({ dia: d, total_usd: redondear(usd) })),
    sin_reclamo_usd: redondear(sinReclamo),
    por_tipo: { medido: redondear(porTipo.medido), estimado: redondear(porTipo.estimado) },
    intentos_sin_costo: sinCosto,
    tipo: tipoDeSuma(porTipo, partes),
  };
}
