// El portero del Worker con Cloudflare Access (docs/acceso.md). Sin ACCESO_EQUIPO ni ACCESO_AUD
// deja pasar todo, como siempre (demo). Con Access: verifica el JWT (encabezado
// Cf-Access-Jwt-Assertion o, en rutas con bypass, la cookie CF_Authorization) con las claves de
// https://<equipo>/cdn-cgi/access/certs, que guarda en memoria y vuelve a bajar si llega un kid
// que no conoce; saca el rol del correo y pone ese actor en x-actor (lo que mande el navegador
// se ignora). Quien no tiene cuenta entra con un enlace firmado, acotado a su orden o su chat.
// /tools/* (TOOLS_SECRET) y el webhook post-llamada (firma HMAC) quedan fuera: tienen lo suyo.

import {
  CHAT_POR_ROL,
  estadoAcceso,
  leerClaves,
  resolverRol,
  rutaDelRol,
  verificarJwt,
  type ClaveJwk,
} from "../dominio/acceso.ts";
import {
  alcanceDeEnlace,
  alcanceDelChat,
  firmarEnlacesDelTexto,
  firmarRuta,
  PARAM_FIRMA,
  PARAM_VENCE,
  recursoDe,
  verificarEnlace,
  type Alcance,
  type PedidoAcotado,
} from "../dominio/enlaces.ts";
import { NOMBRE_ACTOR, type ActorGobernanza } from "../dominio/gobernanza.ts";
import { aTexto } from "../dominio/texto.ts";
import { conIdentidad, paginaSinAcceso } from "../paginas/acceso.ts";
import type { AgendaDO } from "./agenda-do.ts";
import { json } from "./http.ts";

/** Lo marca el portero en un pedido que entró con enlace firmado (sin cuenta). */
export const ENCABEZADO_ENLACE = "x-atalaya-enlace";

/** Rutas con su propia protección (o sin datos, como /salud): no pasan por Access. */
function rutaLibre(ruta: string): boolean {
  return (
    ruta.startsWith("/tools/") ||
    ruta === "/webhooks/elevenlabs" ||
    ruta === "/webhooks/twilio" ||
    ruta === "/salud"
  );
}

interface Identidad {
  correo: string;
  actor: ActorGobernanza;
}

/** Lo que el portero mira en los datos para el chat acotado y la ficha que llegó por el chat. */
export interface ConsultasAcceso {
  fotoEn(conversaciones: readonly string[], foto: string): Promise<boolean>;
  visitaDe(tecnico: string, visita: string): Promise<boolean>;
}

/** Las consultas del portero contra el Durable Object. */
export function consultasDeAgenda(agenda: DurableObjectStub<AgendaDO>): ConsultasAcceso {
  return {
    async fotoEn(conversaciones, foto) {
      for (const id of conversaciones) {
        const r = await agenda.chatAbrir(id);
        if (r.ok && r.valor.mensajes.some((m) => m.foto?.id === foto)) return true;
      }
      return false;
    },
    async visitaDe(tecnico, visita) {
      return (await agenda.chatVisitas(tecnico)).some((v) => v.id === visita);
    },
  };
}

export type Paso =
  | { tipo: "respuesta"; respuesta: Response }
  | { tipo: "pasa"; pedido: Request; identidad: Identidad | null; cookie: string | null };

// --- Claves de Access, en memoria del isolate -----------------------------------------------

/** Las claves se usan una hora; un kid desconocido las baja de nuevo, a lo más cada 30 s. */
const VIGENCIA_CLAVES_MS = 60 * 60_000;
const ENTRE_BAJADAS_MS = 30_000;

interface ClavesEnCache {
  claves: ClaveJwk[];
  bajadas: number;
  intento: number;
}
const CLAVES = new Map<string, ClavesEnCache>();

/** Solo para las pruebas: parte sin claves guardadas. */
export function olvidarClavesDeAcceso(): void {
  CLAVES.clear();
}

async function bajarClaves(equipo: string, buscar: typeof fetch): Promise<ClaveJwk[] | null> {
  try {
    const r = await buscar(`https://${equipo}/cdn-cgi/access/certs`);
    if (!r.ok) return null;
    const claves = leerClaves(await r.json());
    return claves.length ? claves : null;
  } catch {
    return null;
  }
}

async function clavesDe(
  equipo: string,
  ahoraMs: number,
  buscar: typeof fetch,
  forzar: boolean,
): Promise<ClaveJwk[]> {
  const e = CLAVES.get(equipo);
  if (e?.claves.length && !forzar && ahoraMs - e.bajadas < VIGENCIA_CLAVES_MS) return e.claves;
  if (e && ahoraMs - e.intento < ENTRE_BAJADAS_MS) return e.claves;
  const nuevas = await bajarClaves(equipo, buscar);
  const guardar = nuevas
    ? { claves: nuevas, bajadas: ahoraMs, intento: ahoraMs }
    : { claves: e?.claves ?? [], bajadas: e?.bajadas ?? 0, intento: ahoraMs };
  CLAVES.set(equipo, guardar);
  return guardar.claves;
}

// --- Cookies --------------------------------------------------------------------------------

function cookies(request: Request): Map<string, string> {
  const m = new Map<string, string>();
  for (const parte of (request.headers.get("cookie") ?? "").split(";")) {
    const i = parte.indexOf("=");
    if (i > 0) m.set(parte.slice(0, i).trim(), parte.slice(i + 1).trim());
  }
  return m;
}

const TIPOS_ENLACE = ["orden", "tecnico", "cliente"] as const;

function cookieDeEnlace(recurso: string, vence: number, firma: string, ahora: Date): string {
  const tipo = recurso.split(":")[0] ?? "enlace";
  const edad = Math.max(0, vence - Math.floor(ahora.getTime() / 1000));
  const valor = encodeURIComponent(`${recurso}|${String(vence)}|${firma}`);
  return `atalaya_${tipo}=${valor}; Path=/; Max-Age=${String(edad)}; HttpOnly; Secure; SameSite=Lax`;
}

// --- El portero -----------------------------------------------------------------------------

function conEncabezados(request: Request, cambios: Record<string, string | null>): Request {
  const h = new Headers(request.headers);
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) h.delete(k);
    else h.set(k, v);
  }
  return new Request(request, { headers: h });
}

function rechazo(
  ruta: string,
  status: 401 | 403 | 500,
  inmobiliaria: string,
  titulo: string,
  detalle: string,
  quePuedoHacer: string,
): Paso {
  const respuesta = ruta.startsWith("/api/")
    ? json({ ok: false, error: `${titulo}: ${detalle}` }, status)
    : new Response(paginaSinAcceso(inmobiliaria, titulo, detalle, quePuedoHacer), {
        status,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      });
  return { tipo: "respuesta", respuesta };
}

async function cuerpoJson(request: Request): Promise<Record<string, unknown> | null> {
  if (request.method !== "POST") return null;
  if (Number(request.headers.get("content-length") ?? "0") > 200_000) return null;
  try {
    const crudo = await request.clone().text();
    if (crudo.length > 200_000) return null;
    const v: unknown = JSON.parse(crudo);
    return typeof v === "object" && v !== null && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function resolverAlcance(a: Alcance, consultas: ConsultasAcceso): Promise<boolean> {
  if (a.tipo === "si") return true;
  if (a.tipo === "foto") return consultas.fotoEn(a.conversaciones, a.foto);
  if (a.tipo === "visita") return consultas.visitaDe(a.tecnico, a.visita);
  return false;
}

/**
 * Decide si el pedido pasa. Con Access, el pedido que sigue lleva el actor del rol en x-actor
 * (o ninguno si entró con enlace) y, si entró por un enlace en la URL, la cookie que lo recuerda
 * para la API que usa esa vista.
 */
export async function revisarAcceso(
  request: Request,
  url: URL,
  env: Env,
  consultas: ConsultasAcceso,
  opciones: { ahora?: Date; buscar?: typeof fetch } = {},
): Promise<Paso> {
  const ruta = url.pathname;
  const estado = estadoAcceso(env);
  if (estado.tipo === "demo" || rutaLibre(ruta)) {
    // Nadie de afuera puede hacerse pasar por un enlace firmado.
    const pedido = request.headers.has(ENCABEZADO_ENLACE)
      ? conEncabezados(request, { [ENCABEZADO_ENLACE]: null })
      : request;
    return { tipo: "pasa", pedido, identidad: null, cookie: null };
  }
  const inmobiliaria = env.NOMBRE_INMOBILIARIA;
  if (estado.tipo === "incompleto")
    return rechazo(
      ruta,
      500,
      inmobiliaria,
      "Acceso mal configurado",
      estado.motivo,
      "TI debe completar ACCESO_EQUIPO y ACCESO_AUD (docs/acceso.md).",
    );
  const { config } = estado;
  const ahora = opciones.ahora ?? new Date();
  const buscar = opciones.buscar ?? fetch;
  const cuerpo = ruta.startsWith("/api/chat/") ? await cuerpoJson(request) : null;
  const pedidoAcotado: PedidoAcotado = {
    metodo: request.method,
    ruta,
    params: url.searchParams,
    cuerpo,
  };

  // 1. Quien tiene cuenta: el JWT de Access.
  const token =
    request.headers.get("cf-access-jwt-assertion") ?? cookies(request).get("CF_Authorization");
  let motivo = "Entra con tu cuenta de la empresa";
  if (token) {
    const esperado = { aud: config.aud, equipo: config.equipo };
    let r = await verificarJwt(
      token,
      await clavesDe(config.equipo, ahora.getTime(), buscar, false),
      esperado,
      ahora,
    );
    if (!r.ok && r.claveDesconocida)
      r = await verificarJwt(
        token,
        await clavesDe(config.equipo, ahora.getTime(), buscar, true),
        esperado,
        ahora,
      );
    if (r.ok) {
      const actor = resolverRol(r.correo, config.roles);
      if (!actor)
        return rechazo(
          ruta,
          403,
          inmobiliaria,
          "Tu correo no tiene rol",
          `Entraste como ${r.correo}, pero ese correo no tiene un rol asignado en ATALAYA.`,
          "Pide a la jefatura de postventa que agregue tu correo o tu dominio a ACCESO_ROLES.",
        );
      const delChat = CHAT_POR_ROL[actor] ?? [];
      const entra =
        rutaDelRol(actor, ruta) ||
        (await resolverAlcance(alcanceDelChat(delChat, pedidoAcotado), consultas));
      if (!entra)
        return rechazo(
          ruta,
          403,
          inmobiliaria,
          "Esta página no es para tu rol",
          `Entraste como ${r.correo} (${NOMBRE_ACTOR[actor]}); esta página no está entre las de tu rol.`,
          "Si la necesitas, pide a la jefatura de postventa que revise tu rol.",
        );
      return {
        tipo: "pasa",
        pedido: conEncabezados(request, { "x-actor": actor, [ENCABEZADO_ENLACE]: null }),
        identidad: { correo: r.correo, actor },
        cookie: null,
      };
    }
    motivo = r.motivo;
  }

  // 2. Quien no tiene cuenta: un enlace firmado (en la URL o recordado en su cookie).
  const secreto = secretoEnlaces(env);
  const candidatos: { recurso: string; vence: string; firma: string; deUrl: boolean }[] = [];
  const recursoUrl = recursoDe(ruta, url.searchParams);
  const venceUrl = url.searchParams.get(PARAM_VENCE);
  const firmaUrl = url.searchParams.get(PARAM_FIRMA);
  if (recursoUrl && venceUrl && firmaUrl)
    candidatos.push({ recurso: recursoUrl, vence: venceUrl, firma: firmaUrl, deUrl: true });
  const galletas = cookies(request);
  for (const tipo of TIPOS_ENLACE) {
    const crudo = galletas.get(`atalaya_${tipo}`);
    if (!crudo) continue;
    let partes: string[];
    try {
      partes = decodeURIComponent(crudo).split("|");
    } catch {
      continue;
    }
    const [recurso, vence, firma] = partes;
    if (recurso?.startsWith(`${tipo}:`) && vence && firma)
      candidatos.push({ recurso, vence, firma, deUrl: false });
  }
  for (const c of candidatos) {
    const v = await verificarEnlace(c.recurso, c.vence, c.firma, secreto, ahora);
    if (!v.ok) {
      motivo = v.motivo;
      continue;
    }
    if (!(await resolverAlcance(alcanceDeEnlace(c.recurso, pedidoAcotado), consultas))) continue;
    return {
      tipo: "pasa",
      pedido: conEncabezados(request, { "x-actor": null, [ENCABEZADO_ENLACE]: c.recurso }),
      identidad: null,
      cookie: c.deUrl ? cookieDeEnlace(c.recurso, v.vence, c.firma, ahora) : null,
    };
  }
  return rechazo(
    ruta,
    401,
    inmobiliaria,
    "Hace falta identificarse",
    motivo,
    "El equipo entra con su cuenta de la empresa; contratistas y clientes, con el enlace que les mandó postventa.",
  );
}

/** Ajusta la respuesta de un pedido que pasó: la cookie del enlace y quién entró en la cabecera. */
export async function ajustarRespuesta(respuesta: Response, paso: Paso): Promise<Response> {
  if (paso.tipo !== "pasa" || (!paso.cookie && !paso.identidad)) return respuesta;
  const esHtml = (respuesta.headers.get("content-type") ?? "").startsWith("text/html");
  const cuerpo =
    paso.identidad && esHtml
      ? conIdentidad(await respuesta.text(), paso.identidad)
      : respuesta.body;
  const nueva = new Response(cuerpo, respuesta);
  if (paso.cookie) nueva.headers.append("set-cookie", paso.cookie);
  return nueva;
}

/** Lo que /activacion necesita saber del acceso (requisito «Acceso por rol configurado»). */
export function resumenAcceso(env: Env): { configurado: boolean; detalle: string } {
  const estado = estadoAcceso(env);
  if (estado.tipo === "demo")
    return { configurado: false, detalle: "Sin ACCESO_EQUIPO ni ACCESO_AUD" };
  if (estado.tipo === "incompleto") return { configurado: false, detalle: estado.motivo };
  const { roles, errores, equipo } = estado.config;
  const reglas = `${String(roles.size)} regla${roles.size === 1 ? "" : "s"} de rol`;
  const conErrores = errores.length ? `; ACCESO_ROLES con errores: ${errores.join("; ")}` : "";
  return {
    configurado: roles.size > 0 && errores.length === 0,
    detalle: `Cloudflare Access del equipo ${equipo} con ${reglas}${conErrores}`,
  };
}

/** El secreto de los enlaces firmados; vacío si no está (los enlaces salen sin firma). */
function secretoEnlaces(env: Env): string {
  return aTexto(env.ENLACES_SECRET).trim();
}

/** Firma los enlaces de los avisos que salen (la orden en el correo al subcontratista). */
export async function firmarAvisos<T extends { texto: string }>(
  avisos: readonly T[],
  env: Env,
  ahora: Date,
): Promise<T[]> {
  const secreto = secretoEnlaces(env);
  return Promise.all(
    avisos.map(async (m) => ({
      ...m,
      texto: await firmarEnlacesDelTexto(m.texto, secreto, ahora),
    })),
  );
}

/** Firma el enlace de cada contacto de /chat (la vista de celular que postventa le manda). */
export async function firmarEnlaces<T extends { enlace: string }>(
  lista: readonly T[],
  env: Env,
  ahora: Date,
): Promise<T[]> {
  const secreto = secretoEnlaces(env);
  if (!secreto) return [...lista];
  return Promise.all(
    lista.map(async (c) => ({ ...c, enlace: await firmarRuta(c.enlace, secreto, ahora) })),
  );
}
