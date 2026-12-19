// Rutas de operación: /gobernanza (modo, pausas, reglas, permisos y bandeja) y su API. Cada POST
// lleva el actor en el encabezado x-actor; el Durable Object revisa el permiso en el servidor.

import { paginaActivacion } from "../paginas/activacion.ts";
import { paginaConstructora } from "../paginas/constructora.ts";
import { paginaConversaciones } from "../paginas/conversaciones.ts";
import { paginaGobernanza } from "../paginas/gobernanza.ts";
import { paginaProactivo } from "../paginas/proactivo.ts";
import { ESCENARIOS_CLIMA, type EscenarioClima } from "../datos/proactivo.ts";
import { desdeLocal, partesLocales } from "../dominio/tiempo.ts";
import { paginaIncidentes } from "../paginas/incidentes.ts";
import { NOMBRE_ESCENARIO } from "./incidencias.ts";
import type { AgendaDO } from "./agenda-do.ts";
import type { ResultadoAccion } from "./operacion.ts";
import { html, json, leerObjeto } from "./http.ts";

/** Las áreas con acciones en POST /api/<área>. */
const AREAS = [
  "gobernanza",
  "constructora",
  "incidentes",
  "activacion",
  "proactivo",
  "conversaciones",
  "edificios",
  "permisos",
  "protocolos",
] as const;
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
    if (url.pathname === "/conversaciones")
      return html(
        paginaConversaciones(env.NOMBRE_INMOBILIARIA, await agenda.vistaConversaciones()),
      );
    if (url.pathname === "/api/conversaciones") return json(await agenda.vistaConversaciones());
    if (url.pathname === "/activacion")
      return html(paginaActivacion(env.NOMBRE_INMOBILIARIA, await agenda.vistaActivacion()));
    if (url.pathname === "/api/activacion") return json(await agenda.vistaActivacion());
    if (url.pathname === "/proactivo") {
      const { local, instante } = relojDePrueba(url.searchParams.get("reloj"));
      const e = url.searchParams.get("escenario") ?? "";
      const escenario: EscenarioClima = (ESCENARIOS_CLIMA as readonly string[]).includes(e)
        ? (e as EscenarioClima)
        : "lluvia_pronosticada";
      const d = await agenda.vistaProactivo(instante.toISOString(), escenario);
      return html(paginaProactivo(env.NOMBRE_INMOBILIARIA, { ...d, relojLocal: local }));
    }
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

/** El reloj de prueba: «AAAA-MM-DDTHH:MM» en hora de Chile; sin él, ahora. */
function relojDePrueba(texto: string | null): { local: string; instante: Date } {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(texto ?? "");
  const instante = m
    ? new Date(
        desdeLocal(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])).getTime() +
          Number(m[5]) * 60_000,
      )
    : new Date();
  const p = partesLocales(instante);
  const dos = (n: number) => String(n).padStart(2, "0");
  return {
    local: `${String(p.anio)}-${dos(p.mes)}-${dos(p.dia)}T${dos(p.hora)}:${dos(p.minuto)}`,
    instante,
  };
}
