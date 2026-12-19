// Enlaces firmados para quien no tiene cuenta en Access: el subcontratista o técnico externo
// (su orden /orden/VIS-… y su chat /chat/tecnico?id=…) y el cliente (/chat/cliente?reclamo=…).
// La firma es HMAC-SHA256 con el secreto ENLACES_SECRET sobre el recurso (la ruta y su id) y el
// vencimiento; con Access activo, un enlace firmado vale solo para su recurso y para la API que
// usa esa vista, acotada a SU conversación u orden. Sin red ni runtime: el secreto y la hora
// llegan por parámetro. Rotar ENLACES_SECRET invalida todos los enlaces enviados (docs/acceso.md).

import { normalizarReclamoId } from "./agenda.ts";
import { aTexto } from "./texto.ts";

/** Cuánto vale un enlace firmado si no se dice otra cosa. */
const DURACION_ENLACE_S = 30 * 24 * 3600;

export const PARAM_VENCE = "vence";
export const PARAM_FIRMA = "firma";

/**
 * El recurso que identifica una ruta firmable: «orden:VIS-501» (la orden en cualquier formato),
 * «tecnico:rodrigo» (su chat) o «cliente:REC-1001» (el chat del reclamo); null si no es firmable.
 */
export function recursoDe(ruta: string, params: URLSearchParams): string | null {
  const orden = /^\/(?:api\/)?orden\/(VIS-\d+)(?:\.(?:md|ics|json))?$/.exec(ruta);
  if (orden?.[1]) return `orden:${orden[1]}`;
  if (ruta === "/chat/tecnico") {
    const id = params.get("id") ?? "";
    return /^[A-Za-z0-9_-]{1,40}$/.test(id) ? `tecnico:${id}` : null;
  }
  if (ruta === "/chat/cliente") {
    const reclamo = normalizarReclamoId(params.get("reclamo"));
    return reclamo ? `cliente:${reclamo}` : null;
  }
  return null;
}

/** Las conversaciones del chat que abre un recurso (la orden no abre ninguna). */
function conversacionesDe(recurso: string): string[] {
  const [tipo, ref] = recurso.split(":");
  if (!ref) return [];
  if (tipo === "tecnico") return [`tecnico:${ref}`, `subcontratista:${ref}`];
  if (tipo === "cliente") return [`cliente:${ref}`];
  return [];
}

function aBase64Url(bytes: ArrayBuffer): string {
  let binario = "";
  for (const b of new Uint8Array(bytes)) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** La firma de un recurso hasta `vence` (segundos Unix), en base64url. */
async function firmarRecurso(recurso: string, vence: number, secreto: string): Promise<string> {
  const codificar = new TextEncoder();
  const clave = await crypto.subtle.importKey(
    "raw",
    codificar.encode(secreto),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return aBase64Url(
    await crypto.subtle.sign(
      "HMAC",
      clave,
      codificar.encode(`atalaya|${recurso}|${String(vence)}`),
    ),
  );
}

function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type ResultadoEnlace = { ok: true; vence: number } | { ok: false; motivo: string };

/** Revisa la firma de un recurso y que no haya vencido. */
export async function verificarEnlace(
  recurso: string,
  vence: string,
  firma: string,
  secreto: string,
  ahora: Date,
): Promise<ResultadoEnlace> {
  if (!secreto) return { ok: false, motivo: "Los enlaces firmados no están habilitados" };
  if (!/^\d{1,12}$/.test(vence) || !firma) return { ok: false, motivo: "Enlace incompleto" };
  const esperada = await firmarRecurso(recurso, Number(vence), secreto);
  if (!iguales(esperada, firma)) return { ok: false, motivo: "El enlace no es válido" };
  if (Number(vence) * 1000 < ahora.getTime())
    return { ok: false, motivo: "El enlace venció: pide uno nuevo a postventa" };
  return { ok: true, vence: Number(vence) };
}

/**
 * La ruta (o URL completa) con su firma y vencimiento. Si no es una ruta firmable o no hay
 * secreto, vuelve tal cual.
 */
export async function firmarRuta(
  ruta: string,
  secreto: string,
  ahora: Date,
  duracionS = DURACION_ENLACE_S,
): Promise<string> {
  if (!secreto) return ruta;
  const absoluta = /^https?:\/\//.test(ruta);
  let u: URL;
  try {
    u = new URL(ruta, "https://enlace.invalid");
  } catch {
    return ruta;
  }
  const recurso = recursoDe(u.pathname, u.searchParams);
  if (!recurso) return ruta;
  const vence = Math.floor(ahora.getTime() / 1000) + duracionS;
  u.searchParams.set(PARAM_VENCE, String(vence));
  u.searchParams.set(PARAM_FIRMA, await firmarRecurso(recurso, vence, secreto));
  return absoluta ? u.toString() : `${u.pathname}${u.search}`;
}

/** Firma cada URL firmable de un texto (p. ej. la orden en el correo al subcontratista). */
export async function firmarEnlacesDelTexto(
  texto: string,
  secreto: string,
  ahora: Date,
): Promise<string> {
  if (!secreto) return texto;
  const urls = [...new Set(texto.match(/https?:\/\/[^\s"'<>]+/g) ?? [])];
  let resultado = texto;
  for (const cruda of urls) {
    const url = cruda.replace(/[.,;:)]+$/, "");
    const firmada = await firmarRuta(url, secreto, ahora);
    if (firmada !== url) resultado = resultado.split(url).join(firmada);
  }
  return resultado;
}

// --- Qué puede pedir quien llega con un enlace ------------------------------------------------

export interface PedidoAcotado {
  metodo: string;
  ruta: string;
  params: URLSearchParams;
  /** El cuerpo JSON de un POST (null si no hay o no es un objeto). */
  cuerpo: Record<string, unknown> | null;
}

/**
 * si / no, o lo que falta mirar en los datos: que la foto sea de una de sus conversaciones, o
 * que la visita sea de ese técnico (la ficha que le llegó por el chat).
 */
export type Alcance =
  | { tipo: "si" }
  | { tipo: "no" }
  | { tipo: "foto"; foto: string; conversaciones: string[] }
  | { tipo: "visita"; visita: string; tecnico: string };

const NO: Alcance = { tipo: "no" };
const SI: Alcance = { tipo: "si" };

/**
 * La API del chat acotada a unas conversaciones: leerla, sus visitas, sus fotos, abrirla y
 * escribir o mandar fotos como la persona (nunca como postventa ni mandar fichas).
 */
export function alcanceDelChat(conversaciones: readonly string[], p: PedidoAcotado): Alcance {
  if (!conversaciones.length) return NO;
  const propia = (valor: unknown) => conversaciones.includes(aTexto(valor).trim());
  if (p.metodo === "GET") {
    if (p.ruta === "/api/chat/conversacion") return propia(p.params.get("id")) ? SI : NO;
    if (p.ruta === "/api/chat/visitas") return propia(p.params.get("conversacion")) ? SI : NO;
    const foto = /^\/api\/chat\/foto\/(F-\d+)$/.exec(p.ruta)?.[1];
    return foto ? { tipo: "foto", foto, conversaciones: [...conversaciones] } : NO;
  }
  if (p.metodo !== "POST" || !p.cuerpo || !propia(p.cuerpo.conversacion)) return NO;
  if (p.ruta === "/api/chat/abrir") return SI;
  if (p.ruta === "/api/chat/mensaje" || p.ruta === "/api/chat/foto")
    return p.cuerpo.de === "persona" ? SI : NO;
  return NO;
}

/** Lo que permite un enlace firmado de `recurso` (ya verificado) para este pedido. */
export function alcanceDeEnlace(recurso: string, p: PedidoAcotado): Alcance {
  const pedido = p.metodo === "GET" ? recursoDe(p.ruta, p.params) : null;
  if (pedido === recurso) return SI;
  const [tipo, ref] = recurso.split(":");
  // La ficha que el técnico recibió en su chat abre la orden, si la visita es suya.
  if (tipo === "tecnico" && ref && pedido?.startsWith("orden:"))
    return { tipo: "visita", visita: pedido.slice("orden:".length), tecnico: ref };
  return alcanceDelChat(conversacionesDe(recurso), p);
}
