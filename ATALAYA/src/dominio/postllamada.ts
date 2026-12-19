// El webhook post-llamada de ElevenLabs (post_call_transcription): cuando termina una
// conversación, ElevenLabs manda la transcripción, la duración y el costo. Aquí se verifica la
// firma y se saca lo que va a la traza: duración, costo, uso del LLM y un resumen corto.
// La transcripción completa no entra a la traza (datos personales). Va al historial de llamadas
// en D1 (src/dominio/historial-llamadas.ts), que leen solo las rutas de operación.
// Motivo: una llamada por el widget o el teléfono no pasa por /llamada. Sin este guardado, esa
// llamada no deja transcripción en ATALAYA. También se lee cómo terminó
// (motivo, estado, error) para decidir qué queda pendiente (src/dominio/fin-llamada.ts).

import { texto } from "./texto.ts";

/** ElevenLabs firma «timestamp.cuerpo»; se rechaza lo firmado hace más de esto (reenvíos). */
const TOLERANCIA_S = 30 * 60;

async function hmacHex(secreto: string, mensaje: string): Promise<string> {
  const datos = new TextEncoder();
  const clave = await crypto.subtle.importKey(
    "raw",
    datos.encode(secreto),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const firma = await crypto.subtle.sign("HMAC", clave, datos.encode(mensaje));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Verifica la cabecera `ElevenLabs-Signature: t=<unix>,v0=<hex>`: v0 es el HMAC-SHA256 de
 * `${t}.${cuerpo}` con el secreto del webhook. Puede traer varios v0 (rotación del secreto) y
 * espacios después de las comas, como en el SDK oficial. Devuelve el motivo si no vale.
 */
export async function verificarFirma(
  cabecera: string | null,
  cuerpo: string,
  secreto: string,
  ahora: Date,
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  if (!secreto) return { ok: false, motivo: "Falta ELEVENLABS_WEBHOOK_SECRET" };
  if (!cabecera) return { ok: false, motivo: "Falta la firma" };
  const partes = cabecera.split(",").map((p) => {
    const i = p.indexOf("=");
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const;
  });
  const t = partes.find(([k]) => k === "t")?.[1] ?? "";
  const firmas = partes.filter(([k, v]) => k === "v0" && v).map(([, v]) => v);
  if (!/^\d+$/.test(t) || !firmas.length) return { ok: false, motivo: "Firma mal formada" };
  if (Math.abs(ahora.getTime() / 1000 - Number(t)) > TOLERANCIA_S)
    return { ok: false, motivo: "Firma vencida" };
  const esperada = await hmacHex(secreto, `${t}.${cuerpo}`);
  return firmas.some((v0) => iguales(esperada, v0))
    ? { ok: true }
    : { ok: false, motivo: "Firma inválida" };
}

export interface PostLlamada {
  conversacion_id: string;
  agente_id: string;
  duracion_s: number;
  /** Lo que ElevenLabs dice que costó, en créditos (si lo informa). */
  costo_creditos: number | null;
  /** Tokens del LLM si ElevenLabs los informa; si no, null y se estiman. */
  llm: { entrada: number; salida: number } | null;
  resumen: string;
  exito: string | null;
  /** Cada frase; `segundo` es el momento en la llamada (time_in_call_secs), si viene. */
  turnos: { rol: "agente" | "cliente"; texto: string; segundo?: number }[];
  /** Cuándo empezó (metadata.start_time_unix_secs), si viene. */
  inicio?: string | null;
  /** Ids de reclamo y de llamada al técnico que aparecen en las tools de la conversación. */
  reclamos: string[];
  consultas: string[];
  /** Cómo terminó, tal como lo informa ElevenLabs (todo opcional: se lee de forma tolerante). */
  termino: Termino;
  /**
   * El número que llamó (`metadata.phone_call.external_number` o la variable dinámica
   * `system__caller_id`). Solo sirve para recontactar en una tarea: nunca entra a la traza.
   */
  telefono: string | null;
}

/** Lo que ElevenLabs dice del fin de la conversación. */
export interface Termino {
  /** `metadata.termination_reason`: texto libre, sin lista publicada de valores ("" si no viene). */
  razon: string;
  /** `data.status`: initiated, in-progress, processing, done o failed. */
  estado: string | null;
  /** `metadata.error` ({ code, reason }), como texto corto; null si no hubo. */
  error: string | null;
  /** `metadata.phone_call.call_result`: answered, voicemail, busy, no_answer o failed. */
  resultado_llamada: string | null;
  /** El agente usó la tool de sistema `end_call` (aparece en la transcripción). */
  end_call: boolean;
}

const objeto = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const numero = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const textoONulo = (v: unknown, max: number): string | null =>
  typeof v === "string" || typeof v === "number" ? texto(v, max) || null : null;

/** El fin según ElevenLabs; cualquier campo raro o ausente queda vacío, sin romper. */
function leerTermino(
  data: Record<string, unknown>,
  metadata: Record<string, unknown>,
  transcript: unknown[],
): Termino {
  const error = objeto(metadata.error);
  const detalleError = [textoONulo(error.code, 12), textoONulo(error.reason, 160)]
    .filter(Boolean)
    .join(": ");
  const end_call = transcript.some((t) => {
    const llamadas = objeto(t).tool_calls;
    return (
      Array.isArray(llamadas) &&
      llamadas.some((c) => objeto(c).tool_name === "end_call" || objeto(c).name === "end_call")
    );
  });
  return {
    razon: textoONulo(metadata.termination_reason, 200) ?? "",
    estado: textoONulo(data.status, 30),
    error: detalleError || (typeof metadata.error === "string" ? texto(metadata.error, 160) : null),
    resultado_llamada: textoONulo(objeto(metadata.phone_call).call_result, 30),
    end_call,
  };
}

/** El número que llamó, si la conversación fue telefónica. */
function leerTelefono(data: Record<string, unknown>, metadata: Record<string, unknown>) {
  const variables = objeto(objeto(data.conversation_initiation_client_data).dynamic_variables);
  const numero = textoONulo(objeto(metadata.phone_call).external_number, 30);
  const llamante = textoONulo(variables.system__caller_id, 30);
  const valido = (n: string | null) => (n && /\d{6,}/.test(n.replace(/\D/g, "")) ? n : null);
  return valido(numero) ?? valido(llamante);
}

/**
 * Suma los tokens de `charging.llm_usage.initiated_generation.model_usage` ({modelo: {input:
 * {tokens}, output_total: {tokens}}}; también se acepta sin `initiated_generation`). null si no
 * viene o viene en cero (con un custom LLM, ElevenLabs puede no medirlo).
 */
function usoLlm(metadata: Record<string, unknown>): { entrada: number; salida: number } | null {
  const usos = [objeto(metadata.charging).llm_usage, metadata.llm_usage].map(objeto);
  const candidatos = usos.flatMap((u) => [
    objeto(u.initiated_generation).model_usage,
    u.model_usage,
  ]);
  for (const c of candidatos) {
    const modelos = objeto(c);
    let entrada = 0;
    let salida = 0;
    for (const uso of Object.values(modelos)) {
      const u = objeto(uso);
      entrada +=
        (numero(objeto(u.input).tokens) ?? 0) + (numero(objeto(u.input_cache_read).tokens) ?? 0);
      salida += numero(objeto(u.output_total).tokens) ?? 0;
    }
    if (entrada || salida) return { entrada, salida };
  }
  return null;
}

/** Lo que importa del payload; null si no es un post_call_transcription. */
export function leerPostLlamada(payload: unknown): PostLlamada | null {
  const raiz = objeto(payload);
  if (raiz.type !== "post_call_transcription") return null;
  const data = objeto(raiz.data);
  const conversacion_id = texto(data.conversation_id, 80);
  if (!conversacion_id) return null;
  const metadata = objeto(data.metadata);
  const analysis = objeto(data.analysis);
  const transcript = Array.isArray(data.transcript) ? data.transcript : [];
  const turnos = transcript
    .map((t) => objeto(t))
    .filter((t) => typeof t.message === "string" && t.message)
    .map((t) => {
      const segundo = numero(t.time_in_call_secs);
      return {
        rol: t.role === "agent" ? ("agente" as const) : ("cliente" as const),
        texto: texto(t.message, 2000),
        ...(segundo === null ? {} : { segundo }),
      };
    });
  const inicioUnix = numero(metadata.start_time_unix_secs);
  // Las tools llevan reclamo_id / consulta_id en sus parámetros o respuestas.
  const herramientas = JSON.stringify(
    transcript.map((t) => [objeto(t).tool_calls, objeto(t).tool_results]),
  );
  const unicos = (re: RegExp) => [...new Set(herramientas.match(re) ?? [])];
  return {
    conversacion_id,
    agente_id: texto(data.agent_id, 80),
    duracion_s: numero(metadata.call_duration_secs) ?? 0,
    inicio: inicioUnix === null ? null : new Date(inicioUnix * 1000).toISOString(),
    costo_creditos: numero(metadata.cost),
    llm: usoLlm(metadata),
    resumen: texto(analysis.transcript_summary, 600),
    exito: typeof analysis.call_successful === "string" ? analysis.call_successful : null,
    turnos,
    reclamos: unicos(/REC-\d+/g),
    consultas: unicos(/TEL-\d+/g),
    termino: leerTermino(data, metadata, transcript),
    telefono: leerTelefono(data, metadata),
  };
}
