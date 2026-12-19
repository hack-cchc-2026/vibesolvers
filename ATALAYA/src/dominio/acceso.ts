// Acceso por rol con Cloudflare Access (docs/acceso.md). Access autentica a la persona en el
// borde (correo con Google, Microsoft 365 o un código por correo) y le pasa al Worker un JWT
// firmado con RS256 en el encabezado Cf-Access-Jwt-Assertion. Aquí, sin red ni runtime: leer la
// configuración, verificar el JWT con las claves que se le den y la hora, sacar el rol del correo
// (ACCESO_ROLES) y decidir qué rutas ve cada rol. Las claves se bajan y guardan en caché en
// src/transporte/acceso.ts. Sin ACCESO_EQUIPO ni ACCESO_AUD no hay Access: el demo sigue igual.

import { ACTORES, type ActorGobernanza } from "./gobernanza.ts";
import { aTexto } from "./texto.ts";

/** Holgura de reloj al revisar exp y nbf. */
const HOLGURA_S = 60;

/** Las reglas de rol: correo exacto o «@dominio» → actor. Las claves van en minúsculas. */
export type ReglasRoles = ReadonlyMap<string, ActorGobernanza>;

interface ConfigAcceso {
  /** El equipo de Zero Trust, p. ej. «miempresa.cloudflareaccess.com» (sin https://). */
  equipo: string;
  /** El AUD de la aplicación de Access. */
  aud: string;
  roles: ReglasRoles;
  /** Lo que no se pudo leer de ACCESO_ROLES (esas entradas no dan rol: falla cerrado). */
  errores: string[];
}

/** demo: sin Access (como siempre). activo: se exige identidad. incompleto: falta una variable. */
export type EstadoAcceso =
  | { tipo: "demo" }
  | { tipo: "activo"; config: ConfigAcceso }
  | { tipo: "incompleto"; motivo: string };

export interface VariablesAcceso {
  ACCESO_EQUIPO?: unknown;
  ACCESO_AUD?: unknown;
  ACCESO_ROLES?: unknown;
}

function esActor(valor: unknown): valor is ActorGobernanza {
  return typeof valor === "string" && (ACTORES as readonly string[]).includes(valor);
}

/** «https://miempresa.cloudflareaccess.com/» → «miempresa.cloudflareaccess.com»; null si no es un host. */
function normalizarEquipo(valor: string): string | null {
  const host = valor
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null;
}

/**
 * ACCESO_ROLES: un objeto JSON (o el texto JSON de wrangler vars) con correos exactos o
 * «@dominio.cl» y el actor de cada uno. Lo que no calza queda en `errores` y no da rol.
 */
export function leerRoles(valor: unknown): { roles: ReglasRoles; errores: string[] } {
  const roles = new Map<string, ActorGobernanza>();
  const errores: string[] = [];
  let objeto: unknown = valor;
  if (typeof valor === "string") {
    if (!valor.trim()) return { roles, errores };
    try {
      objeto = JSON.parse(valor);
    } catch {
      return { roles, errores: ["ACCESO_ROLES no es JSON válido"] };
    }
  }
  if (objeto == null) return { roles, errores };
  if (typeof objeto !== "object" || Array.isArray(objeto))
    return { roles, errores: ["ACCESO_ROLES debe ser un objeto { correo o @dominio: actor }"] };
  for (const [crudo, actor] of Object.entries(objeto)) {
    const clave = crudo.trim().toLowerCase();
    const valida = /^[^\s@]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(clave);
    if (!valida) errores.push(`«${crudo}» no es un correo ni un @dominio`);
    else if (!esActor(actor))
      errores.push(`«${crudo}»: «${aTexto(actor)}» no es un actor (${ACTORES.join(", ")})`);
    else roles.set(clave, actor);
  }
  return { roles, errores };
}

/** Lee las variables del Worker. Sin ACCESO_EQUIPO ni ACCESO_AUD: demo, como siempre. */
export function estadoAcceso(v: VariablesAcceso): EstadoAcceso {
  const equipoCrudo = aTexto(v.ACCESO_EQUIPO).trim();
  const aud = aTexto(v.ACCESO_AUD).trim();
  if (!equipoCrudo && !aud) return { tipo: "demo" };
  if (!equipoCrudo || !aud)
    return {
      tipo: "incompleto",
      motivo: `Falta ${equipoCrudo ? "ACCESO_AUD" : "ACCESO_EQUIPO"}: Access necesita las dos`,
    };
  const equipo = normalizarEquipo(equipoCrudo);
  if (!equipo)
    return {
      tipo: "incompleto",
      motivo: "ACCESO_EQUIPO debe ser un host como miempresa.cloudflareaccess.com",
    };
  const { roles, errores } = leerRoles(v.ACCESO_ROLES);
  return { tipo: "activo", config: { equipo, aud, roles, errores } };
}

/** El actor del correo: el correo exacto gana al dominio; null si no tiene rol. */
export function resolverRol(correo: string, roles: ReglasRoles): ActorGobernanza | null {
  const c = correo.trim().toLowerCase();
  const arroba = c.lastIndexOf("@");
  if (arroba < 1) return null;
  return roles.get(c) ?? roles.get(c.slice(arroba)) ?? null;
}

// --- JWT de Access (RS256) ------------------------------------------------------------------

/** Una clave pública de https://<equipo>/cdn-cgi/access/certs (formato JWK). */
export interface ClaveJwk {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
}

export type ResultadoJwt =
  | { ok: true; correo: string; vence: number }
  | { ok: false; motivo: string; claveDesconocida?: boolean };

function desdeBase64Url(texto: string): Uint8Array<ArrayBuffer> {
  const b64 = texto.replace(/-/g, "+").replace(/_/g, "/");
  const binario = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

function jsonBase64Url(texto: string): Record<string, unknown> | null {
  try {
    const valor: unknown = JSON.parse(new TextDecoder().decode(desdeBase64Url(texto)));
    return typeof valor === "object" && valor !== null && !Array.isArray(valor)
      ? (valor as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Las claves que vienen en la respuesta de /cdn-cgi/access/certs (lo demás se ignora). */
export function leerClaves(respuesta: unknown): ClaveJwk[] {
  const keys = (respuesta as { keys?: unknown } | null)?.keys;
  if (!Array.isArray(keys)) return [];
  return keys.filter(
    (k): k is ClaveJwk =>
      typeof k === "object" &&
      k !== null &&
      typeof (k as ClaveJwk).kid === "string" &&
      (k as ClaveJwk).kty === "RSA" &&
      typeof (k as ClaveJwk).n === "string" &&
      typeof (k as ClaveJwk).e === "string",
  );
}

/**
 * Verifica el JWT de Access con las claves dadas: firma RS256 con la clave de su `kid`, `aud`
 * (texto o lista) igual al de la aplicación, `iss` igual a https://<equipo>, `exp` y `nbf`
 * con un minuto de holgura, y un correo. Si el `kid` no está en las claves lo dice
 * (`claveDesconocida`) para que quien llama baje las claves de nuevo (rotación).
 */
export async function verificarJwt(
  token: string,
  claves: readonly ClaveJwk[],
  esperado: { aud: string; equipo: string },
  ahora: Date,
): Promise<ResultadoJwt> {
  const partes = token.trim().split(".");
  const [h, p, f] = partes;
  if (partes.length !== 3 || !h || !p || !f) return { ok: false, motivo: "JWT mal formado" };
  const cabecera = jsonBase64Url(h);
  const datos = jsonBase64Url(p);
  if (!cabecera || !datos) return { ok: false, motivo: "JWT mal formado" };
  if (cabecera.alg !== "RS256") return { ok: false, motivo: "El JWT no viene firmado con RS256" };
  const clave = claves.find((c) => c.kid === cabecera.kid);
  if (!clave) return { ok: false, motivo: "Clave del JWT desconocida", claveDesconocida: true };
  let valida: boolean;
  try {
    const publica = await crypto.subtle.importKey(
      "jwk",
      { kty: "RSA", n: clave.n, e: clave.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    valida = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publica,
      desdeBase64Url(f),
      new TextEncoder().encode(`${h}.${p}`),
    );
  } catch {
    valida = false;
  }
  if (!valida) return { ok: false, motivo: "Firma del JWT inválida" };
  const auds = Array.isArray(datos.aud) ? datos.aud : [datos.aud];
  if (!auds.includes(esperado.aud))
    return { ok: false, motivo: "El JWT es de otra aplicación (aud)" };
  if (datos.iss !== `https://${esperado.equipo}`)
    return { ok: false, motivo: "El JWT es de otro equipo (iss)" };
  const s = ahora.getTime() / 1000;
  if (typeof datos.exp !== "number" || datos.exp + HOLGURA_S < s)
    return { ok: false, motivo: "El JWT venció" };
  if (typeof datos.nbf === "number" && datos.nbf - HOLGURA_S > s)
    return { ok: false, motivo: "El JWT todavía no vale (nbf)" };
  const correo = aTexto(datos.email).trim().toLowerCase();
  if (!correo.includes("@")) return { ok: false, motivo: "El JWT no trae correo" };
  return { ok: true, correo, vence: datos.exp };
}

// --- Qué rutas ve cada rol ------------------------------------------------------------------

/**
 * Las rutas de cada rol con Access activo. La jefatura y los ejecutivos ven todo; los demás,
 * solo lo suyo (una ruta que termina en «/» abarca lo que cuelga de ella). El permiso de cada
 * acción lo sigue revisando el servidor con la tabla de permisos vigente (gobernanza.ts). El agente (la IA) no entra
 * por páginas: usa /tools/* con TOOLS_SECRET.
 */
const RUTAS_POR_ROL: Readonly<Record<ActorGobernanza, "todas" | readonly string[]>> = {
  jefatura: "todas",
  ejecutivo: "todas",
  administracion: ["/", "/manual", "/incidentes", "/api/incidentes"],
  constructora: ["/", "/manual", "/constructora", "/api/constructora", "/chat/constructora"],
  tecnico: [
    "/",
    "/manual",
    "/tecnico",
    "/api/tecnico",
    "/api/tecnico/prueba",
    "/cierre",
    "/api/cierre",
    "/orden/",
    "/api/orden/",
    "/incidentes",
    "/api/incidentes",
  ],
  agente: [],
};

/** Las conversaciones del chat que un rol puede leer y escribir (además de sus rutas). */
export const CHAT_POR_ROL: Readonly<Partial<Record<ActorGobernanza, readonly string[]>>> = {
  constructora: ["constructora:general"],
};

/** Si el rol entra a esa ruta (sin contar el chat acotado, que revisa enlaces.ts). */
export function rutaDelRol(actor: ActorGobernanza, ruta: string): boolean {
  const rutas = RUTAS_POR_ROL[actor];
  if (rutas === "todas") return true;
  return rutas.some((r) => r === ruta || (r.endsWith("/") && r !== "/" && ruta.startsWith(r)));
}
