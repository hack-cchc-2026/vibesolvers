// El proveedor de visión del chat: Claude (Messages API de Anthropic) revisa la foto contra el
// relato. Solo se arma si existe el secreto ANTHROPIC_API_KEY; si no, SIN_PROVEEDOR deja la foto
// «sin validar». Cualquier falla (red, HTTP, respuesta ilegible) también queda «sin validar».

import { leerPrecios, type Precios } from "../dominio/costos.ts";
import {
  leerRespuestaVision,
  MODELO_VISION,
  pedidoVision,
  SIN_PROVEEDOR,
  sinValidar,
  type ValidadorFoto,
} from "../dominio/vision.ts";
import { claveAnthropic } from "./entorno.ts";

const URL_MENSAJES = "https://api.anthropic.com/v1/messages";
const PLAZO_MS = 30_000;

export function validadorClaude(
  clave: string,
  precios: Precios,
  pedir: typeof fetch = fetch,
): ValidadorFoto {
  const proveedor = `anthropic:${MODELO_VISION}`;
  return {
    proveedor,
    async validar(foto, relato) {
      try {
        const r = await pedir(URL_MENSAJES, {
          method: "POST",
          headers: {
            "x-api-key": clave,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify(pedidoVision(foto, relato)),
          signal: AbortSignal.timeout(PLAZO_MS),
        });
        if (!r.ok) return sinValidar(proveedor, `el proveedor respondió HTTP ${String(r.status)}`);
        return leerRespuestaVision(await r.json(), proveedor, precios);
      } catch {
        return sinValidar(proveedor, "no se pudo conectar con el proveedor de visión");
      }
    },
  };
}

/** Claude si hay ANTHROPIC_API_KEY; si no, ninguno (la foto queda sin validar). */
export function validadorDelEntorno(env: Env): ValidadorFoto {
  const clave = claveAnthropic(env);
  return clave ? validadorClaude(clave, leerPrecios(env.PRECIOS)) : SIN_PROVEEDOR;
}
