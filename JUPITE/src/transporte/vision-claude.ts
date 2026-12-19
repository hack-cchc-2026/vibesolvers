// El proveedor de visión del chat: Claude (Messages API de Anthropic) revisa la foto contra el
// relato. Solo se arma si existe el secreto ANTHROPIC_API_KEY; si no, SIN_PROVEEDOR deja la foto
// «sin validar». Las fallas pasajeras (red, demora, HTTP 429 o 5xx) se lanzan como FallaProveedor
// para que revisarConReintento (src/dominio/vision.ts) reintente una vez; el resto (otro HTTP,
// respuesta ilegible) queda «sin validar» de inmediato.

import { leerPrecios, type Precios } from "../dominio/costos.ts";
import {
  FallaProveedor,
  leerRespuestaVision,
  MODELO_VISION,
  PLAZO_VISION_MS,
  pedidoVision,
  SIN_PROVEEDOR,
  sinValidar,
  type ValidadorFoto,
} from "../dominio/vision.ts";
import { claveAnthropic } from "./entorno.ts";

const URL_MENSAJES = "https://api.anthropic.com/v1/messages";

export function validadorClaude(
  clave: string,
  precios: Precios,
  pedir: typeof fetch = fetch,
): ValidadorFoto {
  const proveedor = `anthropic:${MODELO_VISION}`;
  return {
    proveedor,
    async validar(foto, relato) {
      let r: Response;
      try {
        r = await pedir(URL_MENSAJES, {
          method: "POST",
          headers: {
            "x-api-key": clave,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify(pedidoVision(foto, relato)),
          signal: AbortSignal.timeout(PLAZO_VISION_MS),
        });
      } catch (e) {
        throw new FallaProveedor(
          e instanceof Error && e.name === "TimeoutError"
            ? "el proveedor no respondió a tiempo"
            : "no se pudo conectar con el proveedor de visión",
        );
      }
      const http = `el proveedor respondió HTTP ${String(r.status)}`;
      if (r.status === 429 || r.status >= 500) throw new FallaProveedor(http);
      if (!r.ok) return sinValidar(proveedor, http);
      try {
        return leerRespuestaVision(await r.json(), proveedor, precios);
      } catch {
        return sinValidar(proveedor, "no se pudo leer la respuesta del proveedor");
      }
    },
  };
}

/** Claude si hay ANTHROPIC_API_KEY; si no, ninguno (la foto queda sin validar). */
export function validadorDelEntorno(env: Env): ValidadorFoto {
  const clave = claveAnthropic(env);
  return clave ? validadorClaude(clave, leerPrecios(env.PRECIOS)) : SIN_PROVEEDOR;
}
