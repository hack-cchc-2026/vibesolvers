// Cada intento de tool con sus tiempos y su costo: lo arma el Trazador alrededor de la ejecución
// en el Durable Object. Funciones puras: reciben lo que entró, lo que salió y el reloj medido.
//
// Reintentos sin doble conteo: la misma tool, en la misma conversación y con los mismos datos (o
// el mismo id de llamada, si ElevenLabs lo manda) tiene la misma clave. La segunda entrega queda
// como un intento más (con sus tiempos), pero no repite los eventos del caso ni suma costo.

import { aTexto, texto } from "./texto.ts";
import type { Actor, Intento } from "./traza.ts";
import { nombreTool } from "./trazar.ts";
import type { RespuestaTool } from "./tipos.ts";

/** El reloj alrededor de la ejecución; `espera_humana_ms` es lo que se esperó a una persona. */
export interface Medida {
  inicio: Date;
  fin: Date;
  espera_humana_ms?: number;
}

export interface ContextoIntento {
  conversacion_id: string | null;
  clave: string | null;
  version_agente: string;
  reglas: string[];
  fuente: string;
  reintentos: number;
  reintento_de: string | null;
  actor?: Actor;
}

/** El costo de ejecutar una tool no se mide por intento: lo de la conversación llega en el webhook. */
const COSTO_DE_TOOL = {
  tipo: "desconocido",
  usd: null,
  detalle:
    "No se mide por intento: la voz y el LLM de la conversación llegan en el webhook post-llamada (medidos o estimados) y el Worker no informa consumo por llamada",
} as const satisfies Intento["costo"];

/** JSON con las claves ordenadas: el mismo objeto da siempre el mismo texto. */
function estable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(estable).join(",")}]`;
  if (typeof v === "object" && v !== null)
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${estable((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return v === undefined || typeof v === "function" ? "null" : JSON.stringify(v);
}

/** Huella FNV-1a de 32 bits en hexadecimal: corta y estable (no es criptográfica). */
function huella(t: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * La clave que identifica un mismo llamado: sin conversación no hay cómo saber si es una
 * repetición (null). Con el id de la llamada de tool, manda ese id; si no, los datos.
 */
export function claveIntento(
  ruta: string,
  body: Record<string, unknown>,
  conversacion: string | null,
): string | null {
  if (!conversacion) return null;
  const idLlamada = texto(body.tool_call_id, 80);
  if (idLlamada) return `${conversacion}:${ruta}:id:${idLlamada}`;
  const { conversation_id: _c, conversacion_id: _p, ...datos } = body;
  return `${conversacion}:${ruta}:${huella(estable(datos))}`;
}

/** El intento listo para guardar en la traza (Traza lo vuelve a validar al registrar). */
export function armarIntento(
  ruta: string,
  body: Record<string, unknown>,
  r: RespuestaTool,
  medida: Medida | null,
  ctx: ContextoIntento,
): Intento {
  const total = medida ? Math.max(0, medida.fin.getTime() - medida.inicio.getTime()) : null;
  const espera =
    total === null ? null : Math.min(total, Math.max(0, medida?.espera_humana_ms ?? 0));
  const ok = r.ok === true;
  const incidente = aTexto(r.incidente_id) || aTexto(body.incidente_id);
  return {
    tool: nombreTool(ruta),
    clave: ctx.clave,
    reclamo_id: aTexto(r.reclamo_id) || aTexto(body.reclamo_id) || null,
    conversacion_id: ctx.conversacion_id,
    incidente_id: incidente || null,
    actor: ctx.actor ?? "agente_ia",
    version_agente: ctx.version_agente,
    reglas: ctx.reglas,
    fuente: ctx.fuente,
    inicio: medida ? medida.inicio.toISOString() : null,
    fin: medida ? medida.fin.toISOString() : null,
    duracion_ms: total,
    espera_humana_ms: espera,
    procesamiento_ms: total === null || espera === null ? null : total - espera,
    resultado: ok ? "ok" : "error",
    error: ok ? null : aTexto(r.error) || "La tool no resultó",
    reintentos: ctx.reintentos,
    reintento_de: ctx.reintento_de,
    costo: ctx.reintento_de
      ? { ...COSTO_DE_TOOL, detalle: "Entrega repetida del mismo llamado: no suma costo" }
      : COSTO_DE_TOOL,
  };
}
