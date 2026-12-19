// Rutas de operación: /gobernanza (modo, pausas, reglas, permisos y bandeja) y su API. Cada POST
// lleva el actor en el encabezado x-actor; el Durable Object revisa el permiso en el servidor.

import { paginaActivacion } from "../paginas/activacion.ts";
import { paginaConstructora } from "../paginas/constructora.ts";
import { paginaGobernanza } from "../paginas/gobernanza.ts";
import { paginaIncidentes } from "../paginas/incidentes.ts";
import { NOMBRE_ESCENARIO } from "./incidencias.ts";
import type { AgendaDO } from "./agenda-do.ts";
import type { ResultadoAccion } from "./operacion.ts";
import { html, json, leerObjeto } from "./http.ts";

/** Las áreas con acciones en POST /api/<área>. */
const AREAS = ["gobernanza", "constructora", "incidentes", "activacion"] as const;
type Area = (typeof AREAS)[number];

function esArea(valor: string): valor is Area {
  return (AREAS as readonly string[]).includes(valor);
}

/** Responde si la ruta es de operación; si no, null (y sigue el resto del Worker). */
export async function rutasOperacion(
  request: Request,
  url: URL,
  env: Env,
  agenda: DurableObjectStub<AgendaDO>,
): Promise<Response | null> {
  if (request.method === "GET") {
    if (url.pathname === "/gobernanza")
      return html(paginaGobernanza(env.NOMBRE_INMOBILIARIA, await agenda.vistaGobernanza()));
    if (url.pathname === "/api/gobernanza") return json(await agenda.vistaGobernanza());
    if (url.pathname === "/constructora")
      return html(paginaConstructora(env.NOMBRE_INMOBILIARIA, await agenda.vistaConstructora()));
    if (url.pathname === "/api/constructora") return json(await agenda.vistaConstructora());
    if (url.pathname === "/incidentes")
      return html(
        paginaIncidentes(env.NOMBRE_INMOBILIARIA, await agenda.vistaIncidentes(), NOMBRE_ESCENARIO),
      );
    if (url.pathname === "/api/incidentes") return json(await agenda.vistaIncidentes());
    if (url.pathname === "/activacion")
      return html(paginaActivacion(env.NOMBRE_INMOBILIARIA, await agenda.vistaActivacion()));
    if (url.pathname === "/api/activacion") return json(await agenda.vistaActivacion());
    return null;
  }
  const area = /^\/api\/([a-z]+)$/.exec(url.pathname)?.[1] ?? "";
  if (request.method !== "POST" || !esArea(area)) return null;
  const body = await leerObjeto(request);
  if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
  // El tipo RPC del stub no sabe serializar `unknown`: se lee como lo que devuelve el DO.
  const r = (await agenda.accion(
    area,
    request.headers.get("x-actor") ?? "",
    body,
    url.host,
  )) as unknown as ResultadoAccion;
  return r.ok ? json(r) : json({ ok: false, error: r.error }, r.status);
}
