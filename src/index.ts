import { paginaAgenda } from "./pagina-agenda.ts";
import { paginaLlamada } from "./pagina-llamada.ts";
import { paginaDemo } from "./paginas.ts";
import { TOOLS } from "./tools.ts";

export { AgendaDO } from "./agenda-do.ts";

function json(datos: unknown, status = 200): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function html(cuerpo: string): Response {
  return new Response(cuerpo, { headers: { "content-type": "text/html; charset=utf-8" } });
}

function mismoSecreto(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const agenda = env.AGENDA.get(env.AGENDA.idFromName("demo"));

    if (request.method === "GET") {
      if (url.pathname === "/") return html(paginaDemo(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
      if (url.pathname === "/agenda") return html(paginaAgenda(env.NOMBRE_INMOBILIARIA));
      if (url.pathname === "/llamada") return html(paginaLlamada(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
      if (url.pathname === "/api/agenda") return json(await agenda.estado());
    }
    // Datos de prueba: cualquiera con la página puede reiniciar el demo.
    if (request.method === "POST" && url.pathname === "/api/reiniciar") {
      await agenda.reiniciar();
      return json({ ok: true });
    }

    if (url.pathname in TOOLS) {
      if (request.method !== "POST") return json({ ok: false, error: "Usa POST" }, 405);
      const secreto = request.headers.get("x-tools-secret") ?? "";
      if (!env.TOOLS_SECRET || !mismoSecreto(secreto, env.TOOLS_SECRET)) {
        return json({ ok: false, error: "No autorizado" }, 401);
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "El cuerpo no es JSON" }, 400);
      }
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
      }
      const respuesta = await agenda.tool(url.pathname, body as Record<string, unknown>);
      console.log(JSON.stringify({ tool: url.pathname, body, respuesta }));
      return json(respuesta);
    }

    return json({ ok: false, error: "No encontrado" }, 404);
  },
} satisfies ExportedHandler<Env>;
