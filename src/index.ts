import { extraerNotas } from "./notas-ia.ts";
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

async function leerObjeto(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function mismoSecreto(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    const agenda = env.AGENDA.get(env.AGENDA.idFromName("demo"));

    if (request.method === "GET") {
      if (url.pathname === "/") return html(paginaDemo(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
      if (url.pathname === "/agenda") return html(paginaAgenda(env.NOMBRE_INMOBILIARIA, url.host));
      if (url.pathname === "/llamada") return html(paginaLlamada(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
      if (url.pathname === "/api/agenda") return json(await agenda.estado());
    }
    // Datos de prueba: cualquiera con la página puede reiniciar el demo.
    if (request.method === "POST" && url.pathname === "/api/reiniciar") {
      await agenda.reiniciar();
      return json({ ok: true });
    }

    // La página /llamada (en el celular) manda aquí cada frase de la conversación.
    // Es pública como el resto del demo; los datos son de prueba.
    if (request.method === "POST" && url.pathname === "/api/llamada") {
      const body = await leerObjeto(request);
      if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
      const r = await agenda.eventoLlamada(body);
      if (r.ok && r.extraer) {
        const { id, mensajes } = r.llamada;
        // Las notas se sacan en segundo plano: la respuesta al celular no espera a la IA.
        ctx.waitUntil(
          extraerNotas(env.AI, mensajes)
            .then((notas) => agenda.guardarNotas(id, mensajes.length, notas))
            .catch((e: unknown) => console.error("notas", e)),
        );
      }
      return json(r.ok ? { ok: true } : r, r.ok ? 200 : 409);
    }

    if (url.pathname in TOOLS) {
      if (request.method !== "POST") return json({ ok: false, error: "Usa POST" }, 405);
      const secreto = request.headers.get("x-tools-secret") ?? "";
      if (!env.TOOLS_SECRET || !mismoSecreto(secreto, env.TOOLS_SECRET)) {
        return json({ ok: false, error: "No autorizado" }, 401);
      }
      const body = await leerObjeto(request);
      if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
      const respuesta = await agenda.tool(url.pathname, body);
      console.log(JSON.stringify({ tool: url.pathname, body, respuesta }));
      return json(respuesta);
    }

    return json({ ok: false, error: "No encontrado" }, 404);
  },
} satisfies ExportedHandler<Env>;
