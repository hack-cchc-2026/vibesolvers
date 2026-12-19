// Rutas de la traza: la página /traza, su JSON exportable (/api/traza) y el webhook post-llamada
// de ElevenLabs (/webhooks/elevenlabs), que llega firmado con ELEVENLABS_WEBHOOK_SECRET.

import { normalizarReclamoId } from "../dominio/agenda.ts";
import { leerPostLlamada, verificarFirma } from "../dominio/postllamada.ts";
import { paginaTraza } from "../paginas/traza.ts";
import type { AgendaDO } from "./agenda-do.ts";
import { html, json } from "./http.ts";

const RUTA_WEBHOOK_ELEVENLABS = "/webhooks/elevenlabs";

/** Responde si la ruta es de la traza; si no, null (y sigue el resto del Worker). */
export async function rutasTraza(
  request: Request,
  url: URL,
  env: Env,
  agenda: DurableObjectStub<AgendaDO>,
): Promise<Response | null> {
  const reclamo = normalizarReclamoId(url.searchParams.get("reclamo"));
  if (request.method === "GET" && url.pathname === "/traza") {
    return html(paginaTraza(env.NOMBRE_INMOBILIARIA, await agenda.traza(reclamo)));
  }
  if (request.method === "GET" && url.pathname === "/api/agente")
    return json(await agenda.pasosAgente(url.searchParams.get("desde")));
  if (request.method === "GET" && url.pathname === "/api/traza") {
    const vista = await agenda.traza(reclamo);
    const respuesta = json(vista);
    if (url.searchParams.has("descargar")) {
      const nombre = `traza-${vista.reclamo_id ?? "completa"}.json`;
      respuesta.headers.set("content-disposition", `attachment; filename="${nombre}"`);
    }
    return respuesta;
  }
  if (url.pathname === RUTA_WEBHOOK_ELEVENLABS) {
    if (request.method !== "POST") return json({ ok: false, error: "Usa POST" }, 405);
    // La firma es sobre el cuerpo tal cual llegó: se lee como texto antes de parsearlo.
    const cuerpo = await request.text();
    const firma = await verificarFirma(
      request.headers.get("elevenlabs-signature"),
      cuerpo,
      env.ELEVENLABS_WEBHOOK_SECRET,
      new Date(),
    );
    if (!firma.ok) return json({ ok: false, error: firma.motivo }, 401);
    let payload: unknown;
    try {
      payload = JSON.parse(cuerpo);
    } catch {
      return json({ ok: false, error: "El cuerpo debe ser JSON" }, 400);
    }
    const datos = leerPostLlamada(payload);
    // Otros tipos (post_call_audio, fallas de inicio) se aceptan sin guardar nada.
    if (!datos) return json({ ok: true, ignorado: true });
    return json(await agenda.postLlamada(datos));
  }
  return null;
}
