// POST /webhooks/twilio: los SMS y WhatsApp que llegan al número de Twilio. Sin la firma
// X-Twilio-Signature válida (HMAC-SHA1 con TWILIO_AUTH_TOKEN) responde 403 y no lee nada más.
// El mensaje se registra en el Durable Object (src/dominio/mensajeria-entrante.ts) y se
// responde TwiML vacío: no se contesta por SMS desde aquí.

import type { Entrante, ResultadoEntrante } from "../dominio/mensajeria-entrante.ts";
import { leerEntrante } from "../dominio/mensajeria-entrante.ts";
import { firmaTwilioValida, tokenTwilio } from "./twilio.ts";

/** Un SMS concatenado o un WhatsApp con sus campos cabe holgado en esto. */
const MAX_CUERPO = 16_000;

const TWIML_VACIO = '<?xml version="1.0" encoding="UTF-8"?><Response/>';

function twiml(status = 200): Response {
  return new Response(status === 200 ? TWIML_VACIO : null, {
    status,
    headers: { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Lo que el webhook necesita del Durable Object (AgendaDO.mensajeEntrante). */
interface DestinoEntrante {
  mensajeEntrante(m: Entrante): Promise<ResultadoEntrante>;
}

/** Responde si la ruta es del webhook de Twilio; si no, null (y sigue el resto del Worker). */
export async function rutasMensajeria(
  request: Request,
  url: URL,
  env: object,
  agenda: DestinoEntrante,
  alRegistrar: (r: ResultadoEntrante | { error: string }) => void,
): Promise<Response | null> {
  if (url.pathname !== "/webhooks/twilio") return null;
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const token = tokenTwilio(env);
  // Sin token no hay cómo verificar la firma: se rechaza igual que una firma inválida.
  if (!token) return twiml(403);
  if (Number(request.headers.get("content-length") ?? "0") > MAX_CUERPO) return twiml(413);
  const crudo = await request.text();
  if (crudo.length > MAX_CUERPO) return twiml(413);
  const parametros = new URLSearchParams(crudo);
  const firma = request.headers.get("x-twilio-signature");
  if (!(await firmaTwilioValida(firma, request.url, [...parametros.entries()], token)))
    return twiml(403);
  const entrante = leerEntrante(parametros);
  if (!entrante) {
    alRegistrar({ error: "webhook de Twilio sin From o MessageSid" });
    return twiml();
  }
  alRegistrar(await agenda.mensajeEntrante(entrante));
  return twiml();
}
