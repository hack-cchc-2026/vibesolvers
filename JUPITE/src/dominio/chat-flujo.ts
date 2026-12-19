// Los pasos del chat que combinan varias piezas: abrir una conversación con su bienvenida,
// contestar por reglas a lo que escribe la persona, recibir una foto, anotar su revisión
// preliminar (en el chat y en la traza) y mandar la ficha de una visita como documento.

import { bienvenida, type ContextoReclamo, relatoDe, respuestaAMensaje } from "./asistente-chat.ts";
import {
  type ActorChat,
  type Chats,
  type Conversacion,
  type DocumentoAdjunto,
  leerFoto,
  leerIdConversacion,
  type Mensaje,
  type Resultado,
} from "./chat.ts";
import { texto } from "./texto.ts";
import type { NuevoEvento } from "./traza.ts";
import { textoValidacion, type ValidacionFoto } from "./vision.ts";

export interface EntornoChat {
  chats: Chats;
  inmobiliaria: string;
  /** El reclamo de una conversación de cliente (null si no existe). */
  reclamo: (id: string) => Promise<ContextoReclamo | null>;
  /** El nombre para el título: del técnico o subcontratista, por su id (null si no existe). */
  persona: (actor: ActorChat, ref: string) => string | null;
  /** Anota un evento en la traza (src/dominio/trazador.ts). */
  trazar: (e: NuevoEvento) => Promise<void>;
}

/** El id del reclamo de la conversación (el del cliente o el de la última ficha). */
function reclamoIdDe(c: Conversacion): string | null {
  if (c.actor === "cliente") return c.reclamo_id;
  return c.mensajes.findLast((m) => m.documento)?.documento?.reclamo_id ?? null;
}

/**
 * El reclamo de la conversación: el del cliente, o el de la última ficha que recibió el técnico o
 * subcontratista (sus fotos del informe se revisan contra ese reclamo y quedan en su traza).
 */
async function reclamoDe(
  e: EntornoChat,
  c: { actor: ActorChat; ref: string; mensajes?: readonly Mensaje[] },
) {
  if (c.actor === "cliente") return e.reclamo(c.ref);
  const ficha = c.mensajes?.findLast((m) => m.documento)?.documento;
  return ficha ? e.reclamo(ficha.reclamo_id) : null;
}

/** Abre (o devuelve) la conversación; los técnicos y subcontratistas deben existir en el equipo. */
export async function abrirConversacion(
  e: EntornoChat,
  id: unknown,
  ahora: Date,
): Promise<Resultado<Conversacion>> {
  const leido = leerIdConversacion(id);
  if (!leido) return { ok: false, error: "Conversación inválida" };
  const idNormal = `${leido.actor}:${leido.ref}`;
  const existente = await e.chats.conversacion(idNormal);
  if (existente) return { ok: true, valor: existente };
  const reclamo = await reclamoDe(e, leido);
  let titulo: string;
  if (leido.actor === "cliente") titulo = `Cliente · ${reclamo?.id ?? leido.ref}`;
  else if (leido.actor === "constructora") titulo = "Constructora";
  else {
    const nombre = e.persona(leido.actor, leido.ref);
    if (!nombre) return { ok: false, error: "No hay nadie del equipo con ese id" };
    titulo = nombre;
  }
  return e.chats.abrir({ id: idNormal, titulo, reclamo_id: reclamo?.id ?? null }, ahora, () =>
    bienvenida(leido.actor, e.inmobiliaria, reclamo),
  );
}

/** La persona o postventa escribe; si escribe la persona, el asistente puede contestar por reglas. */
export async function escribirMensaje(
  e: EntornoChat,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<Resultado<Mensaje[]>> {
  const id = texto(body.conversacion, 60);
  const r = await e.chats.escribir(id, body.de, body.texto, ahora);
  if (!r.ok) return r;
  const nuevos = [r.valor];
  if (r.valor.de !== "persona") return { ok: true, valor: nuevos };
  const c = await e.chats.conversacion(id);
  if (!c) return { ok: true, valor: nuevos };
  const respuesta = respuestaAMensaje(c, await reclamoDe(e, c), r.valor.texto);
  if (respuesta) {
    if (respuesta.pide_foto) await e.chats.marcarFotoPedida(id);
    const a = await e.chats.anotar(id, "asistente", respuesta.texto, ahora);
    if (a.ok) nuevos.push(a.valor);
  }
  return { ok: true, valor: nuevos };
}

/** Guarda la foto (validación pendiente) y devuelve el relato contra el que se revisa. */
export async function recibirFoto(
  e: EntornoChat,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<Resultado<{ mensaje: Mensaje; relato: string }>> {
  const id = texto(body.conversacion, 60);
  const foto = leerFoto(body);
  if (!foto.ok) return foto;
  const c = await e.chats.conversacion(id);
  if (!c) return { ok: false, error: "No existe esa conversación" };
  const pie = texto(body.texto, 1000);
  const relato = relatoDe(c, await reclamoDe(e, c), pie);
  const r = await e.chats.subirFoto(id, body.de, foto.valor, pie, ahora);
  return r.ok ? { ok: true, valor: { mensaje: r.valor, relato } } : r;
}

/**
 * Anota la revisión preliminar en el mensaje de la foto, un aviso honesto en el chat y un evento
 * «inferido» en la traza. Nunca cambia el reclamo: queda para que lo revise una persona.
 */
export async function anotarValidacion(
  e: EntornoChat,
  conversacion: string,
  mensajeId: string,
  v: ValidacionFoto,
  ahora: Date,
): Promise<Mensaje[]> {
  const foto = await e.chats.validacion(conversacion, mensajeId, v);
  if (!foto) return [];
  const aviso = await e.chats.anotar(conversacion, "sistema", textoValidacion(v), ahora);
  const c = await e.chats.conversacion(conversacion);
  await e.trazar({
    actor: v.estado === "sin_validar" && v.proveedor === "ninguno" ? "sistema" : "agente_ia",
    tipo: "validacion_foto",
    reclamo_id: c ? reclamoIdDe(c) : null,
    resumen:
      v.estado === "sin_validar"
        ? `Foto recibida por el chat (${c?.actor ?? "?"}): ${v.nota}`
        : `Revisión preliminar de una foto del chat (${c?.actor ?? "?"}): ${v.estado}; queda para revisión de postventa`,
    datos: {
      conversacion: c?.actor ?? null,
      foto_id: foto.foto?.id ?? null,
      estado: v.estado,
      inferido: true,
      proveedor: v.proveedor,
      coincide_con_relato: v.coincide_con_relato,
      confianza: v.confianza,
      senales: v.senales_de_manipulacion.join("; ") || null,
      costo_tipo: v.costo.tipo,
    },
    costo:
      v.costo.usd && v.costo.usd > 0
        ? { concepto: "llm", usd: v.costo.usd, detalle: `${v.costo.tipo}: ${v.costo.detalle}` }
        : null,
  });
  return aviso.ok ? [foto, aviso.valor] : [foto];
}

/** Manda la ficha de una visita a la conversación de un técnico o subcontratista. */
export async function mandarFicha(
  e: EntornoChat,
  conversacion: string,
  visita: { id: string; reclamo_id: string; tecnico_id: string } | null,
  ahora: Date,
): Promise<Resultado<Mensaje>> {
  const leido = leerIdConversacion(conversacion);
  if (!leido || (leido.actor !== "tecnico" && leido.actor !== "subcontratista"))
    return { ok: false, error: "La ficha se manda a un técnico o a un subcontratista" };
  if (!visita) return { ok: false, error: "No existe esa visita" };
  if (visita.tecnico_id !== leido.ref)
    return { ok: false, error: "Esa visita es de otra persona del equipo" };
  const doc: DocumentoAdjunto = {
    tipo: "ficha",
    visita_id: visita.id,
    reclamo_id: visita.reclamo_id,
    titulo: `Ficha ${visita.id} · reclamo ${visita.reclamo_id}`,
    markdown: `/orden/${visita.id}.md`,
    imprimible: `/orden/${visita.id}`,
  };
  return e.chats.documento(conversacion, doc, ahora);
}
