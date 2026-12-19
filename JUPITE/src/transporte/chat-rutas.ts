// Rutas del chat estilo WhatsApp: las páginas (/chat, /chat/cliente, /chat/tecnico,
// /chat/constructora), su API JSON (/api/chat/*) y la ficha en Markdown (/orden/VIS-….md).
// Públicas en el demo; con Cloudflare Access, el portero (acceso.ts) deja entrar al equipo con su
// cuenta y al cliente o subcontratista con un enlace firmado acotado a su conversación.

import { normalizarReclamoId } from "../dominio/agenda.ts";
import { leerFoto, leerIdConversacion, MAX_FOTO_BASE64 } from "../dominio/chat.ts";
import { fichaEnMarkdown } from "../dominio/ficha-md.ts";
import { texto } from "../dominio/texto.ts";
import { revisarConReintento } from "../dominio/vision.ts";
import { paginaChatBandeja, paginaChatCelular } from "../paginas/chat.ts";
import type { AgendaDO } from "./agenda-do.ts";
import { ENCABEZADO_ENLACE, firmarEnlaces } from "./acceso.ts";
import { personaDelEquipo } from "./chat-do.ts";
import { descarga, html, json, leerObjeto } from "./http.ts";
import { validadorDelEntorno } from "./vision-claude.ts";

/** Un pedido con foto no pasa de esto (la foto en base64 más el resto del JSON). */
const MAX_CUERPO_FOTO = MAX_FOTO_BASE64 + 8_000;
/** El resto de los pedidos del chat: el texto ya tiene su tope (regla `limites_conversacion`). */
const MAX_CUERPO = 32_000;

function redirigir(a: string): Response {
  return new Response(null, { status: 302, headers: { location: a } });
}

/** Responde si la ruta es del chat; si no, null (y sigue el resto del Worker). */
export async function rutasChat(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
  agenda: DurableObjectStub<AgendaDO>,
  alFallar: (e: unknown) => void,
): Promise<Response | null> {
  const ruta = url.pathname;
  const inmobiliaria = env.NOMBRE_INMOBILIARIA;
  if (request.method === "GET") {
    if (ruta === "/chat") {
      const abierta = leerIdConversacion(url.searchParams.get("c"))
        ? url.searchParams.get("c")
        : null;
      // Con ENLACES_SECRET, cada contacto lleva su enlace firmado para mandárselo.
      const contactos = await firmarEnlaces(await agenda.chatContactos(), env, new Date());
      return html(paginaChatBandeja(inmobiliaria, contactos, abierta));
    }
    if (ruta === "/chat/cliente") {
      const reclamo = normalizarReclamoId(url.searchParams.get("reclamo"));
      if (!reclamo) return redirigir("/chat");
      return html(
        paginaChatCelular(inmobiliaria, {
          conversacion: `cliente:${reclamo}`,
          dueno: reclamo,
          detalle: `Reclamo ${reclamo} · te lee una persona de postventa`,
          // El mismo flujo de voz de siempre; en modo prueba, la llamada simulada. Quien entra
          // con un enlace firmado no tiene cuenta para /llamada: llama al número de postventa.
          llamar: request.headers.has(ENCABEZADO_ENLACE)
            ? null
            : url.searchParams.has("prueba")
              ? "/llamada?prueba"
              : "/llamada",
        }),
      );
    }
    if (ruta === "/chat/tecnico") {
      const id = texto(url.searchParams.get("id"), 40);
      const { equipo } = await agenda.catalogoVigente();
      const actor = personaDelEquipo("tecnico", id, equipo)
        ? "tecnico"
        : personaDelEquipo("subcontratista", id, equipo)
          ? "subcontratista"
          : null;
      const nombre = actor ? personaDelEquipo(actor, id, equipo) : null;
      if (!actor || !nombre) return redirigir("/chat");
      return html(
        paginaChatCelular(inmobiliaria, {
          conversacion: `${actor}:${id}`,
          dueno: nombre,
          detalle: `${nombre} · fichas de visitas y fotos del informe`,
          llamar: null,
        }),
      );
    }
    if (ruta === "/chat/constructora")
      return html(
        paginaChatCelular(inmobiliaria, {
          conversacion: "constructora:general",
          dueno: "Constructora",
          detalle: "Canal de la constructora",
          llamar: null,
        }),
      );
    if (ruta === "/api/chat/contactos")
      return json({
        ok: true,
        contactos: await firmarEnlaces(await agenda.chatContactos(), env, new Date()),
      });
    if (ruta === "/api/chat/conversacion") {
      const id = url.searchParams.get("id") ?? "";
      const r = await agenda.chatAbrir(id);
      return r.ok ? json({ ok: true, conversacion: r.valor }) : json(r, 404);
    }
    if (ruta === "/api/chat/visitas") {
      const leido = leerIdConversacion(url.searchParams.get("conversacion"));
      if (!leido || (leido.actor !== "tecnico" && leido.actor !== "subcontratista"))
        return json({ ok: false, error: "Solo para técnicos y subcontratistas" }, 400);
      return json({ ok: true, visitas: await agenda.chatVisitas(leido.ref) });
    }
    const foto = /^\/api\/chat\/foto\/(F-\d+)$/.exec(ruta);
    if (foto?.[1]) {
      const f = await agenda.chatFotoDatos(foto[1]);
      if (!f) return json({ ok: false, error: "No existe esa foto" }, 404);
      const bytes = Uint8Array.from(atob(f.datos), (c) => c.charCodeAt(0));
      return new Response(bytes, {
        headers: { "content-type": f.media_type, "cache-control": "private, max-age=3600" },
      });
    }
    // La ficha en Markdown: los mismos datos que /orden/VIS-… (imprimible) y su .json.
    const md = /^\/(?:orden|api\/orden)\/(VIS-\d+)\.md$/.exec(ruta);
    if (md?.[1]) {
      const d = await agenda.documentosVisita(md[1], url.host);
      if (!d) return json({ ok: false, error: "No existe esa visita" }, 404);
      return descarga(fichaEnMarkdown(d.orden), "text/markdown; charset=utf-8", `${md[1]}.md`);
    }
    return null;
  }
  if (request.method !== "POST" || !ruta.startsWith("/api/chat/")) return null;

  // Lo que pase del tope ni se lee: un bot no hace que el Worker parsee megas de JSON.
  const largo = Number(request.headers.get("content-length") ?? "0");
  if (ruta === "/api/chat/foto" && largo > MAX_CUERPO_FOTO)
    return json(
      {
        ok: false,
        error: `La foto es demasiado grande: el máximo es ${MAX_FOTO_BASE64 / 1000} KB en base64`,
      },
      413,
    );
  if (ruta !== "/api/chat/foto" && largo > MAX_CUERPO)
    return json({ ok: false, error: "El mensaje es demasiado largo" }, 413);
  const body = await leerObjeto(request);
  if (!body) return json({ ok: false, error: "El cuerpo debe ser un objeto JSON" }, 400);

  if (ruta === "/api/chat/abrir") {
    const r = await agenda.chatAbrir(texto(body.conversacion, 60));
    return r.ok ? json({ ok: true, conversacion: r.valor }) : json(r, 400);
  }
  if (ruta === "/api/chat/mensaje") {
    const r = await agenda.chatMensaje(body);
    return r.ok ? json({ ok: true, mensajes: r.valor }) : json(r, r.status ?? 400);
  }
  if (ruta === "/api/chat/ficha") {
    const r = await agenda.chatFicha(texto(body.conversacion, 60), texto(body.visita_id, 20));
    return r.ok ? json({ ok: true, mensaje: r.valor }) : json(r, 400);
  }
  if (ruta === "/api/chat/foto") {
    const foto = leerFoto(body);
    if (!foto.ok) return json(foto, 400);
    const validador = validadorDelEntorno(env);
    const conProveedor = validador.proveedor !== "ninguno";
    // Con proveedor, el DO reserva un cupo del tope diario; sin cupo la foto ya quedó sin validar.
    const r = await agenda.chatFoto(body, conProveedor ? validador.proveedor : null);
    if (!r.ok) return json(r, r.status ?? 400);
    if (!r.valor.revisar)
      return json({ ok: true, mensaje: r.valor.mensaje, proveedor: validador.proveedor });
    const conversacion = texto(body.conversacion, 60);
    // Plazo por intento y un solo reintento: nunca lanza ni deja el chat esperando para siempre.
    const revisar = revisarConReintento(validador, foto.valor, r.valor.relato).then((v) =>
      agenda.chatValidacion(conversacion, r.valor.mensaje.id, v),
    );
    // Sin proveedor el resultado es inmediato; con Claude, la revisión sigue después de responder.
    if (!conProveedor) await revisar;
    else ctx.waitUntil(revisar.catch(alFallar));
    return json({ ok: true, mensaje: r.valor.mensaje, proveedor: validador.proveedor });
  }
  return json({ ok: false, error: "No encontrado" }, 404);
}
