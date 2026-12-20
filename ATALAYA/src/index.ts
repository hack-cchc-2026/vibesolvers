// Entrada del Worker: rutas HTTP. Las páginas salen de src/paginas/, el estado vive en el
// Durable Object (src/transporte/agenda-do.ts) y la lógica en src/dominio/.

import { FINALES, TODOS } from "./dominio/consultas.ts";
import type { RespuestaTool } from "./dominio/tipos.ts";
import { crisisEnTool, type Control, type Veredicto } from "./dominio/guardian.ts";
import { errorParaAgente, FALLA_TECNICA, sinExcepciones, TOOLS } from "./dominio/tools.ts";
import { paginaAgenda } from "./paginas/agenda.ts";
import { paginaCierre } from "./paginas/cierre.ts";
import { paginaManual } from "./paginas/manual.ts";
import { paginaPanel } from "./paginas/panel.ts";
import { paginaDemo } from "./paginas/inicio.ts";
import { paginaLlamada } from "./paginas/llamada.ts";
import { paginaOrden } from "./paginas/orden.ts";
import { paginaExpediente } from "./paginas/expediente.ts";
import { expedienteEnMarkdown } from "./dominio/expediente.ts";
import { paginaTecnico } from "./paginas/tecnico.ts";
import type { AgendaDO } from "./transporte/agenda-do.ts";
import { nombreAgente } from "./transporte/entorno.ts";
import { juezLlamada } from "./transporte/juez-claude.ts";
import { extractorNotas } from "./transporte/notas-claude.ts";
import type { Respaldo } from "./transporte/mantenimiento.ts";
import { stubConReintentos } from "./transporte/reintentos.ts";
import { descarga, html, json, leerObjeto, mismoSecreto } from "./transporte/http.ts";
import { rutasOperacion } from "./transporte/operacion-rutas.ts";
import { rutasTraza } from "./transporte/traza-rutas.ts";
import { rutasChat } from "./transporte/chat-rutas.ts";
import { ajustarRespuesta, consultasDeAgenda, revisarAcceso } from "./transporte/acceso.ts";
import { rutasMensajeria } from "./transporte/mensajeria-rutas.ts";

export { AgendaDO } from "./transporte/agenda-do.ts";

type Agenda = DurableObjectStub<AgendaDO>;

/** Lo máximo que se espera al técnico: timbre + conversación (la tool de ElevenLabs tiene 60 s de plazo). */
const ESPERA_TECNICO_MS = 52_000;

/** Espera que el técnico conteste y responda (o que venza el plazo), y termina de agendar. */
async function esperarTecnico(
  agenda: Agenda,
  id: string,
  body: Record<string, unknown>,
  dominio: string,
): Promise<RespuestaTool> {
  const hasta = Date.now() + ESPERA_TECNICO_MS;
  while (Date.now() < hasta) {
    const c = await agenda.consulta(id);
    if (!c || FINALES.includes(c.estado)) break;
    await new Promise((r) => setTimeout(r, 600));
  }
  return agenda.terminarConfirmacion(id, body, dominio);
}

/** Un llamado de tool del agente cabe holgado en esto; más grande se rechaza sin leerlo. */
const MAX_CUERPO_TOOL = 32_768;

/**
 * El guardián antes de la tool. Si el guardián mismo falla, la tool sigue (continuidad): los
 * límites duros de ElevenLabs (duración y silencio) siguen activos y el error queda en el log.
 */
async function revisarAntes(agenda: Agenda, ruta: string, body: Record<string, unknown>) {
  try {
    // El stub tipa `unknown` del cuerpo como no serializable: el veredicto es JSON plano.
    return await (agenda.guardianAntes(ruta, body) as unknown as Promise<Veredicto>);
  } catch (e) {
    console.error(JSON.stringify({ guardian: "antes", tool: ruta, falla: String(e) }));
    return null;
  }
}

async function revisarDespues(
  agenda: Agenda,
  ruta: string,
  body: Record<string, unknown>,
  r: RespuestaTool,
  previo: Control | null,
): Promise<RespuestaTool> {
  try {
    return await agenda.guardianDespues(ruta, body, r, r === FALLA_TECNICA, previo);
  } catch (e) {
    console.error(JSON.stringify({ guardian: "despues", tool: ruta, falla: String(e) }));
    return r;
  }
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    // Si el DO se reinicia a mitad de una llamada (un deploy), se reintenta con un stub nuevo.
    const agenda = stubConReintentos(() => env.AGENDA.get(env.AGENDA.idFromName("demo")), {
      alReintentar: (e, intento) => {
        console.warn(
          JSON.stringify({ reintento_do: intento, ruta: url.pathname, error: String(e) }),
        );
      },
    });
    // Cloudflare Access (docs/acceso.md): sin ACCESO_EQUIPO ni ACCESO_AUD pasa todo, como siempre.
    const paso = await revisarAcceso(request, url, env, consultasDeAgenda(agenda));
    if (paso.tipo === "respuesta") return paso.respuesta;
    const respuesta = await ajustarRespuesta(
      await atender(paso.pedido, url, env, ctx, agenda),
      paso,
    );
    return incrustada(request, respuesta);
  },
} satisfies ExportedHandler<Env>;

/**
 * Una página abierta dentro de un iframe (el navegador lo avisa en Sec-Fetch-Dest) va con la clase
 * «incrustada», que esconde el menú (marco.ts).
 */
async function incrustada(request: Request, respuesta: Response): Promise<Response> {
  const tipo = respuesta.headers.get("content-type") ?? "";
  if (request.headers.get("sec-fetch-dest") !== "iframe" || !tipo.startsWith("text/html"))
    return respuesta;
  const pagina = await respuesta.text();
  return new Response(
    pagina.replace('<html lang="es">', '<html lang="es" class="incrustada">'),
    respuesta,
  );
}

/** Las rutas del Worker, con el pedido que ya pasó por el portero de acceso. */
async function atender(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
  agenda: Agenda,
): Promise<Response> {
  // /traza, /api/traza y el webhook post-llamada de ElevenLabs.
  const traza = await rutasTraza(request, url, env, agenda);
  if (traza) return traza;
  // /gobernanza y las acciones de operación, con el permiso del actor revisado en el servidor.
  const operacion = await rutasOperacion(request, url, env, agenda);
  if (operacion) return operacion;
  // /chat estilo WhatsApp (texto, fotos, fichas), su API /api/chat/* y la ficha en Markdown.
  const chat = await rutasChat(request, url, env, ctx, agenda, (e: unknown) => {
    console.error("chat", e);
  });
  if (chat) return chat;
  // SMS y WhatsApp entrantes de Twilio, con la firma X-Twilio-Signature verificada.
  const entrante = await rutasMensajeria(request, url, env, agenda, (r) => {
    console.log(JSON.stringify({ evento: "mensaje_entrante", ...r }));
  });
  if (entrante) return entrante;

  if (request.method === "GET") {
    if (url.pathname === "/") return html(paginaDemo(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
    if (url.pathname === "/agenda")
      return html(
        paginaAgenda(env.NOMBRE_INMOBILIARIA, url.host, (await agenda.catalogoVigente()).equipo),
      );
    if (url.pathname === "/llamada")
      return html(paginaLlamada(env.NOMBRE_INMOBILIARIA, env.AGENT_ID));
    if (url.pathname === "/tecnico") {
      return html(
        paginaTecnico(
          env.NOMBRE_INMOBILIARIA,
          nombreAgente(env),
          url.host,
          env.TECNICO_AGENT_ID,
          (await agenda.catalogoVigente()).equipo,
        ),
      );
    }
    if (url.pathname === "/manual")
      return html(paginaManual(env.NOMBRE_INMOBILIARIA, url.searchParams.get("q") ?? ""));
    if (url.pathname === "/panel") return html(paginaPanel(env.NOMBRE_INMOBILIARIA));
    if (url.pathname === "/api/panel") return json(await agenda.panel());
    // La memoria de patrones (focos, concentraciones, dotación) con sus reglas, en JSON.
    if (url.pathname === "/api/patrones") return json(await agenda.patrones());
    if (url.pathname === "/api/encuesta")
      return json(await agenda.encuestaDe(url.searchParams.get("llamada") ?? ""));
    if (url.pathname === "/cierre") {
      const datos = await agenda.vistaCierres();
      return html(paginaCierre(env.NOMBRE_INMOBILIARIA, datos, url.searchParams.get("reclamo")));
    }
    if (url.pathname === "/api/agenda") return json(await agenda.estado());
    // Documentos para cada actor (docs/integracion-real.md). Públicos como el resto del demo.
    const doc = /^\/(?:orden|api\/orden)\/(VIS-\d+)(\.ics|\.json)?$/.exec(url.pathname);
    if (doc?.[1]) {
      const d = await agenda.documentosVisita(doc[1], url.host);
      if (!d) return json({ ok: false, error: "No existe esa visita" }, 404);
      if (doc[2] === ".ics")
        return descarga(d.ics, "text/calendar; charset=utf-8", `${doc[1]}.ics`);
      if (doc[2] === ".json") return json(d.orden);
      return html(paginaOrden(d.orden));
    }
    // El expediente de recupero de un reclamo: página imprimible, Markdown y JSON.
    const exp = /^\/(?:expediente|api\/expediente)\/(REC-\d+)(\.md|\.json)?$/.exec(url.pathname);
    if (exp?.[1]) {
      const e = await agenda.expediente(exp[1]);
      if (!e) return json({ ok: false, error: "No existe ese reclamo" }, 404);
      if (exp[2] === ".md")
        return descarga(expedienteEnMarkdown(e), "text/markdown; charset=utf-8", `${exp[1]}.md`);
      if (exp[2] === ".json") return json(e);
      return html(paginaExpediente(e));
    }
    if (url.pathname === "/api/reporte.csv")
      return descarga(await agenda.reporte(), "text/csv; charset=utf-8", "reclamos-postventa.csv");
    if (url.pathname === "/api/bandeja") return json(await agenda.bandejaSalida());
    // Las conversaciones vivas y guardadas en D1; con ?id=…, una con su transcripción.
    if (url.pathname === "/api/historial")
      return json(await agenda.historialLlamadas(url.searchParams.get("id")));
    if (url.pathname === "/api/tecnico") {
      const quien = url.searchParams.get("id") ?? TODOS;
      if (!(await agenda.tecnicoConocido(quien)))
        return json({ ok: false, error: "Técnico desconocido" }, 404);
      return json(await agenda.telefono(quien));
    }
  }
  // Disponibilidad para un monitor externo (sin datos de nadie) y el respaldo de la jefatura.
  if (request.method === "GET" && url.pathname === "/salud") return json(await agenda.salud());
  if (request.method === "GET" && url.pathname === "/api/respaldo") {
    // El tipo RPC del stub no sabe serializar `unknown`: se lee como lo que devuelve el DO.
    const r = (await agenda.respaldo(request.headers.get("x-actor") ?? "")) as unknown as
      { ok: true; respaldo: Respaldo } | { ok: false; error: string };
    if (!r.ok) return json(r, 403);
    return new Response(JSON.stringify(r.respaldo), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "content-disposition": `attachment; filename="respaldo-${r.respaldo.hora.slice(0, 10)}.json"`,
      },
    });
  }
  // Datos de prueba: en modo demo cualquiera con la página puede reiniciar; en observación o
  // piloto el reinicio queda deshabilitado (podría haber datos reales).
  if (request.method === "POST" && url.pathname === "/api/reiniciar") {
    if (!(await agenda.reiniciarDemo()))
      return json({ ok: false, error: "El reinicio solo está habilitado en modo demo" }, 403);
    return json({ ok: true });
  }

  // /llamada al colgar: la nota del 1 al 7 si no quedó registrada por voz.
  if (request.method === "POST" && url.pathname === "/api/encuesta") {
    const body = await leerObjeto(request);
    if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
    const r = await agenda.encuestaPagina(body);
    return json(r, r.ok ? 200 : 400);
  }

  // /cierre: quien fue a la visita confirma o corrige lo que dijo el agente.
  if (request.method === "POST" && url.pathname === "/api/cierre") {
    const body = await leerObjeto(request);
    if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);
    // Quien cierra viene en x-actor (con Access, el rol del correo): la tabla decide si puede.
    const r = await agenda.cerrarVisita(request.headers.get("x-actor") ?? "", body);
    return json(r, r.ok ? 200 : "permiso" in r ? 403 : 400);
  }

  // Botón «Llamada de prueba» de /tecnico: hace sonar el teléfono con una visita de ejemplo.
  if (request.method === "POST" && url.pathname === "/api/tecnico/prueba") {
    const body = await leerObjeto(request);
    const quien = typeof body?.id === "string" ? body.id : TODOS;
    if (!(await agenda.tecnicoConocido(quien)))
      return json({ ok: false, error: "Técnico desconocido" }, 404);
    return json({
      ok: true,
      consulta: await agenda.llamadaDePrueba(quien, nombreAgente(env)),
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
    const r = await agenda.responderConsulta(id, accion);
    return r.ok ? json({ ok: true, consulta: r.consulta }) : json(r, 403);
  }

  // Modo prueba de /llamada: agenda llamando al técnico, y responde cuando él contesta.
  if (request.method === "POST" && url.pathname === "/api/llamada/visita") {
    const body = await leerObjeto(request);
    const r = await agenda.simularVisita(
      typeof body?.llamada_id === "string" ? body.llamada_id : "",
    );
    if (!r.ok) return json(r, 409);
    // Depende de la constructora: quedó anotada la preferencia, sin visita confirmada.
    if (r.pendiente) return json({ ok: true, resultado: "pendiente_constructora", tecnico: null });
    const fin = await esperarTecnico(agenda, r.consulta.id, r.body, url.host);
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
    const extraer = extractorNotas(env);
    if (r.ok && r.extraer && extraer) {
      const { id, mensajes, notas: actuales } = r.llamada;
      // Las notas se sacan en segundo plano con Claude: la respuesta al celular no espera a la IA.
      ctx.waitUntil(
        extraer(mensajes, actuales)
          .then((notas) => agenda.guardarNotas(id, mensajes.length, notas))
          .catch(async (e: unknown) => {
            // Claude caído o lento: la ficha sigue con lo confirmado y lo muestra.
            console.error("notas", e);
            await agenda.notasFallaron(id);
          }),
      );
    }
    const juez = juezLlamada(env);
    if (r.ok && r.juzgar && juez) {
      const { id, mensajes } = r.llamada;
      const frase = r.juzgar;
      // Claude juzga el troleo en segundo plano: el aviso llega por /api/llamada/control.
      ctx.waitUntil(
        juez(mensajes)
          .then(async (juicio) => {
            await agenda.juez(id, frase, juicio);
          })
          .catch(async (e: unknown) => {
            // Claude caído o lento: la frase se revisa con las reglas fijas.
            console.error("juez", e);
            await agenda.juez(id, frase, null);
          }),
      );
    }
    // Lo que piden los protocolos (aviso, corte o crisis) vuelve a /llamada en la respuesta.
    return json(r.ok ? { ok: true, control: r.control ?? null } : r, r.ok ? 200 : 409);
  }

  // /llamada pregunta cada 2 s si el juez de troleo dejó un aviso o un corte.
  if (request.method === "GET" && url.pathname === "/api/llamada/control") {
    const id = url.searchParams.get("llamada_id") ?? "";
    return json({ ok: true, control: id ? await agenda.juez(id.slice(0, 64)) : null });
  }

  if (
    url.pathname in TOOLS ||
    url.pathname === "/tools/responder-consulta" ||
    url.pathname === "/tools/derivar-persona" ||
    url.pathname === "/tools/registrar-encuesta" ||
    url.pathname === "/tools/cerrar-llamada" ||
    url.pathname === "/tools/alerta-crisis"
  ) {
    if (request.method !== "POST") return json({ ok: false, error: "Usa POST" }, 405);
    const secreto = request.headers.get("x-tools-secret") ?? "";
    if (!env.TOOLS_SECRET || !mismoSecreto(secreto, env.TOOLS_SECRET)) {
      return json({ ok: false, error: "No autorizado" }, 401);
    }
    // Un cuerpo gigante no es un llamado legítimo del agente: se corta antes de leerlo entero.
    const body = await leerObjeto(request, MAX_CUERPO_TOOL);
    if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON chico" }, 400);
    const ruta = url.pathname;
    if (ruta === "/tools/cerrar-llamada") return json(await agenda.cerrarLlamada(body));
    // Peligro: la alerta de crisis va antes del guardián. Ningún tope de la conversación la frena.
    if (ruta === "/tools/alerta-crisis") return json(await agenda.alertaCrisis(body));
    // Una crisis escrita en el reclamo o la derivación activa el protocolo. La tool sigue igual.
    const enCuerpo = crisisEnTool(ruta, body);
    if (enCuerpo) await agenda.alertaCrisis({ ...enCuerpo, conversation_id: body.conversation_id });
    // El guardián revisa antes (topes sin IA); el agente del técnico queda fuera.
    const guardada = ruta !== "/tools/responder-consulta";
    const veredicto = guardada ? await revisarAntes(agenda, ruta, body) : null;
    if (veredicto && !veredicto.permitir && veredicto.respuesta) {
      console.log(
        JSON.stringify({
          evento: "tool_bloqueada",
          tool: ruta,
          conversacion_id: body.conversation_id ?? null,
        }),
      );
      return json(veredicto.respuesta);
    }
    const cuerpo = veredicto?.body ?? body;
    const ejecutada = await sinExcepciones(
      async (): Promise<RespuestaTool> => {
        // El agente que habla con el técnico registra lo que él respondió.
        if (ruta === "/tools/responder-consulta") return agenda.registrarRespuestaTecnico(cuerpo);
        if (ruta === "/tools/derivar-persona") return agenda.derivar(cuerpo);
        if (ruta === "/tools/registrar-encuesta") return agenda.registrarEncuesta(cuerpo);
        if (ruta !== "/tools/agendar-visita") return agenda.tool(ruta, cuerpo);
        // Antes de agendar, el agente llama al técnico para confirmar la hora.
        const inicio = await agenda.iniciarConfirmacion(cuerpo);
        return inicio.ok
          ? esperarTecnico(agenda, inicio.consulta.id, cuerpo, url.host)
          : errorParaAgente(inicio.error);
      },
      (e) => {
        console.error(JSON.stringify({ tool: ruta, falla: String(e) }));
      },
    );
    const respuesta = guardada
      ? await revisarDespues(agenda, ruta, cuerpo, ejecutada, veredicto?.control ?? null)
      : ejecutada;
    // Log estructurado (Workers Observability), sin datos personales: el detalle está en /traza.
    console.log(
      JSON.stringify({
        evento: "tool",
        tool: ruta,
        ok: respuesta.ok === true,
        reclamo_id: respuesta.reclamo_id ?? body.reclamo_id ?? null,
        conversacion_id: body.conversation_id ?? null,
        error: respuesta.ok === true ? null : (respuesta.error ?? null),
      }),
    );
    return json(respuesta);
  }

  return json({ ok: false, error: "No encontrado" }, 404);
}
