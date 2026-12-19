// El adaptador de Twilio: manda SMS y WhatsApp por la API REST de mensajes (sin SDK, con fetch)
// y verifica la firma de los webhooks entrantes (X-Twilio-Signature). Se configura con secretos y
// variables del Worker (docs/mensajeria.md); sin configuración no hay proveedor y todo lo del
// piloto queda en la cola manual, como antes.

import type {
  CanalProveedor,
  EnvioProveedor,
  ProveedorSalida,
  ResultadoProveedor,
} from "../dominio/mensajeria.ts";
import { aE164 } from "../dominio/mensajeria.ts";
import { aTexto, texto } from "../dominio/texto.ts";
import { mismoSecreto } from "./http.ts";

export interface ConfigTwilio {
  sid: string;
  token: string;
  /** Remitente de SMS (número de Twilio en E.164) o, en su lugar, el Messaging Service. */
  smsFrom: string | null;
  servicio: string | null;
  /** Remitente de WhatsApp aprobado por Meta (número en E.164, con o sin «whatsapp:»). */
  whatsappFrom: string | null;
  /** Tipo de aviso → ContentSid de la plantilla aprobada de WhatsApp. */
  plantillas: Record<string, string>;
}

/** Lo que el adaptador necesita del entorno: las variables TWILIO_* (todas opcionales). */
type EntornoTwilio = Partial<Record<`TWILIO_${string}`, unknown>>;

function valor(env: EntornoTwilio, nombre: `TWILIO_${string}`): string | null {
  const v = texto(env[nombre], 400);
  return v || null;
}

/** TWILIO_WHATSAPP_PLANTILLAS: un JSON {"visita_confirmada": "HX…"}; lo que no calza se ignora. */
function leerPlantillas(crudo: string | null): Record<string, string> {
  if (!crudo) return {};
  try {
    const datos: unknown = JSON.parse(crudo);
    if (typeof datos !== "object" || datos === null || Array.isArray(datos)) return {};
    return Object.fromEntries(
      Object.entries(datos as Record<string, unknown>)
        .map(([aviso, sid]) => [texto(aviso, 60), texto(sid, 80)] as const)
        .filter(([aviso, sid]) => aviso && /^HX[0-9a-f]{32}$/i.test(sid)),
    );
  } catch {
    return {};
  }
}

/**
 * La configuración de Twilio, o null si falta la cuenta, el token o algún remitente. El entorno
 * llega tipado como Env (sin estas variables si no están en wrangler.jsonc): se leen como
 * opcionales, igual que ANTHROPIC_API_KEY en entorno.ts.
 */
export function configTwilio(env: object): ConfigTwilio | null {
  const e = env as EntornoTwilio;
  const sid = valor(e, "TWILIO_ACCOUNT_SID");
  const token = valor(e, "TWILIO_AUTH_TOKEN");
  if (!sid || !token) return null;
  const config: ConfigTwilio = {
    sid,
    token,
    smsFrom: valor(e, "TWILIO_SMS_FROM"),
    servicio: valor(e, "TWILIO_MESSAGING_SERVICE_SID"),
    whatsappFrom: valor(e, "TWILIO_WHATSAPP_FROM"),
    plantillas: leerPlantillas(valor(e, "TWILIO_WHATSAPP_PLANTILLAS")),
  };
  return config.smsFrom || config.servicio || config.whatsappFrom ? config : null;
}

/** El token para verificar los webhooks: basta TWILIO_AUTH_TOKEN, aunque no haya remitentes. */
export function tokenTwilio(env: object): string | null {
  return valor(env, "TWILIO_AUTH_TOKEN");
}

/** Corto: el aviso al cliente se manda dentro de la tool de agendar, que tiene su propio plazo. */
const PLAZO_MS = 5_000;

/** El cuerpo form-urlencoded del POST a Messages.json. */
function cuerpoTwilio(config: ConfigTwilio, envio: EnvioProveedor): URLSearchParams {
  const p = new URLSearchParams();
  if (envio.canal === "whatsapp") {
    const desde = (config.whatsappFrom ?? "").replace(/^whatsapp:/, "");
    p.set("To", `whatsapp:${aE164(envio.destino)}`);
    p.set("From", `whatsapp:${aE164(desde)}`);
  } else {
    p.set("To", aE164(envio.destino));
    if (config.servicio) p.set("MessagingServiceSid", config.servicio);
    else p.set("From", aE164(config.smsFrom ?? ""));
  }
  if (envio.plantilla) {
    p.set("ContentSid", envio.plantilla.id);
    p.set("ContentVariables", JSON.stringify(envio.plantilla.variables));
  } else p.set("Body", envio.texto);
  return p;
}

/** 429 y 5xx (o la red) se reintentan; el resto (número inválido, sin plantilla…) no. */
function esReintentable(status: number): boolean {
  return status === 429 || status >= 500;
}

/** El proveedor de Twilio. `fetcher` se cambia en las pruebas por uno simulado. */
export function proveedorTwilio(
  config: ConfigTwilio,
  fetcher: typeof fetch = (entrada, init) => fetch(entrada, init),
): ProveedorSalida {
  const canales: CanalProveedor[] = [];
  if (config.smsFrom || config.servicio) canales.push("sms");
  if (config.whatsappFrom) canales.push("whatsapp");
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.sid)}/Messages.json`;
  const auth = `Basic ${btoa(`${config.sid}:${config.token}`)}`;
  return {
    nombre: "twilio",
    canales,
    plantillaWhatsApp: (aviso) => config.plantillas[aviso] ?? null,
    async enviar(envio): Promise<ResultadoProveedor> {
      let r: Response;
      try {
        r = await fetcher(url, {
          method: "POST",
          headers: {
            authorization: auth,
            "content-type": "application/x-www-form-urlencoded",
            accept: "application/json",
          },
          body: cuerpoTwilio(config, envio).toString(),
          signal: AbortSignal.timeout(PLAZO_MS),
        });
      } catch (e) {
        return {
          ok: false,
          error: `sin respuesta: ${String(e).slice(0, 120)}`,
          reintentable: true,
        };
      }
      let datos: Record<string, unknown> = {};
      try {
        const leido: unknown = await r.json();
        if (typeof leido === "object" && leido !== null) datos = leido as Record<string, unknown>;
      } catch {
        // Sin JSON (un 502 de un proxy, por ejemplo): queda el código HTTP.
      }
      const sid = texto(datos.sid, 64);
      if (r.ok && sid) return { ok: true, id_proveedor: sid };
      const codigo = aTexto(datos.code);
      const mensaje = texto(datos.message, 160);
      return {
        ok: false,
        error: `HTTP ${String(r.status)}${codigo ? `, código ${codigo}` : ""}${mensaje ? `: ${mensaje}` : ""}`,
        reintentable: !r.ok && esReintentable(r.status),
      };
    },
  };
}

// --- Firma de los webhooks ---------------------------------------------------------------------

/**
 * La firma de Twilio: HMAC-SHA1 en base64 de la URL completa (con su query) seguida de cada
 * parámetro POST como nombre+valor, ordenados por nombre (y por valor si se repite).
 */
export async function firmaTwilio(
  url: string,
  parametros: readonly (readonly [string, string])[],
  token: string,
): Promise<string> {
  const ordenados = [...parametros].sort(([a, va], [b, vb]) =>
    a === b ? (va < vb ? -1 : va > vb ? 1 : 0) : a < b ? -1 : 1,
  );
  const datos = url + ordenados.map(([k, v]) => k + v).join("");
  const codificar = new TextEncoder();
  const clave = await crypto.subtle.importKey(
    "raw",
    codificar.encode(token),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", clave, codificar.encode(datos)));
  return btoa(String.fromCharCode(...firma));
}

/** Si la cabecera X-Twilio-Signature calza con la URL y los parámetros, firmados con el token. */
export async function firmaTwilioValida(
  cabecera: string | null,
  url: string,
  parametros: readonly (readonly [string, string])[],
  token: string,
): Promise<boolean> {
  if (!cabecera || !token) return false;
  return mismoSecreto(await firmaTwilio(url, parametros, token), cabecera.trim());
}
