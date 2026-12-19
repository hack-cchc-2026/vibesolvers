import { extraerNotas } from "./notas-ia.ts";
import { paginaAgenda } from "./pagina-agenda.ts";
import { paginaLlamada } from "./pagina-llamada.ts";
import { paginaTecnico } from "./pagina-tecnico.ts";
import { FINALES } from "./consultas.ts";
import { EQUIPO } from "./agenda.ts";
import { paginaDemo } from "./paginas.ts";
import { TOOLS } from "./tools.ts";

export { AgendaDO } from "./agenda-do.ts";

type Agenda = DurableObjectStub<import("./agenda-do.ts").AgendaDO>;

/** Lo máximo que se espera al técnico: timbre + conversación (la tool de ElevenLabs tiene 60 s de plazo). */
const ESPERA_TECNICO_MS = 52_000;

/** Espera que el técnico conteste y responda (o que venza el plazo), y termina de agendar. */
async function esperarTecnico(
  agenda: Agenda,
  id: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const hasta = Date.now() + ESPERA_TECNICO_MS;
  while (Date.now() < hasta) {
    const c = await agenda.consulta(id);
    if (!c || FINALES.includes(c.estado)) break;
    await new Promise((r) => setTimeout(r, 600));
  }
  return agenda.terminarConfirmacion(id, body);
}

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
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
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
      if (url.pathname === "/llamada")
        return html(paginaLlamada(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
      if (url.pathname === "/tecnico") {
        return html(
          paginaTecnico(
            env.NOMBRE_INMOBILIARIA,
            env.NOMBRE_AGENTE || "Javi",
            url.host,
            env.TECNICO_AGENT_ID,
          ),
        );
      }
      if (url.pathname === "/api/agenda") return json(await agenda.estado());
      if (url.pathname === "/api/tecnico") {
        const quien = url.searchParams.get("id") ?? "todos";
        if (quien !== "todos" && !EQUIPO.some((t) => t.id === quien))
          return json({ ok: false, error: "Técnico desconocido" }, 404);
        return json(await agenda.telefono(quien));
      }
    }
    // Datos de prueba: cualquiera con la página puede reiniciar el demo.
    if (request.method === "POST" && url.pathname === "/api/reiniciar") {
      await agenda.reiniciar();
      return json({ ok: true });
    }

    // Botón «Llamada de prueba» de /tecnico: hace sonar el teléfono con una visita de ejemplo.
    if (request.method === "POST" && url.pathname === "/api/tecnico/prueba") {
      const body = await leerObjeto(request);
      const quien = typeof body?.id === "string" ? body.id : "todos";
      if (quien !== "todos" && !EQUIPO.some((t) => t.id === quien))
        return json({ ok: false, error: "Técnico desconocido" }, 404);
      return json({
        ok: true,
        consulta: await agenda.llamadaDePrueba(quien, env.NOMBRE_AGENTE || "Javi"),
      });
    }

    // /tecnico: contestar, rechazar, «sí, puedo», «no puedo», y cada frase de la conversación.
    if (request.method === "POST" && url.pathname === "/api/tecnico") {
      const body = await leerObjeto(request);
      const id = typeof body?.consulta_id === "string" ? body.consulta_id : "";
      const accion = typeof body?.accion === "string" ? body.accion : "";
      if (!body || !id || !accion)
        return json({ ok: false, error: "Faltan consulta_id y accion" }, 400);
      if (accion === "mensaje")
        return json({ ok: await agenda.mensajeConsulta(id, body.fuente, body.texto) });
      return json({ ok: true, consulta: await agenda.responderConsulta(id, accion) });
    }

    // Modo prueba de /llamada: agenda llamando al técnico, y responde cuando él contesta.
    if (request.method === "POST" && url.pathname === "/api/llamada/visita") {
      const body = await leerObjeto(request);
      const r = await agenda.simularVisita(
        typeof body?.llamada_id === "string" ? body.llamada_id : "",
      );
      if (!r.ok) return json(r, 409);
      const fin = await esperarTecnico(agenda, r.consulta.id, r.body);
      return json({
        ok: true,
        resultado: fin.resultado_llamada_tecnico,
        tecnico: r.consulta.tecnico,
      });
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

    if (url.pathname in TOOLS || url.pathname === "/tools/responder-consulta") {
      if (request.method !== "POST") return json({ ok: false, error: "Usa POST" }, 405);
      const secreto = request.headers.get("x-tools-secret") ?? "";
      if (!env.TOOLS_SECRET || !mismoSecreto(secreto, env.TOOLS_SECRET)) {
        return json({ ok: false, error: "No autorizado" }, 401);
      }
      const body = await leerObjeto(request);
      if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
      let respuesta: Record<string, unknown>;
      if (url.pathname === "/tools/responder-consulta") {
        // El agente que habla con el técnico registra lo que él respondió.
        const puede = body.puede === true || body.puede === "true";
        const c = await agenda.responderConsulta(
          String(body.consulta_id ?? ""),
          puede ? "puedo" : "no_puedo",
          String(body.comentario ?? ""),
        );
        respuesta = !c
          ? { ok: false, error: "No existe esa llamada." }
          : {
              ok: true,
              estado: c.estado,
              // Registrar no termina la llamada: el agente sigue hablando con el técnico.
              para_decir:
                c.estado === "aceptada"
                  ? "Quedó registrado que va. Sigue la conversación con él: contesta lo que te preguntó, corto; despídete y cuelga solo cuando no tenga más preguntas."
                  : "Quedó registrado que no puede. Dile que no se preocupe, que le buscas otra hora; contesta si te preguntó algo y despídete cuando no tenga más que decir.",
            };
      } else if (url.pathname === "/tools/agendar-visita") {
        // Antes de agendar, el agente llama al técnico para confirmar la hora.
        const inicio = await agenda.iniciarConfirmacion(body);
        respuesta = inicio.ok
          ? await esperarTecnico(agenda, inicio.consulta.id, body)
          : { ok: false, error: inicio.error };
      } else {
        respuesta = await agenda.tool(url.pathname, body);
      }
      console.log(JSON.stringify({ tool: url.pathname, body, respuesta }));
      return json(respuesta);
    }

    return json({ ok: false, error: "No encontrado" }, 404);
  },
} satisfies ExportedHandler<Env>;
