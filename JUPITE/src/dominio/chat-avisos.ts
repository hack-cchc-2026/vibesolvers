// Los avisos de la salida controlada, en el chat estilo WhatsApp de quien los recibe. Cada aviso
// que cuenta como enviado (en el demo, el que quedó en la bandeja; en el piloto, el que aceptó el
// proveedor) se publica una sola vez en la conversación del destinatario, como un mensaje de
// postventa con su asunto: el cliente en la de su reclamo; la persona del equipo (técnico propio,
// subcontratista o jefatura) en la suya, con la ficha de la visita si el aviso la trae; la
// constructora en la suya. Lo que no tiene chat en el demo (administración, guardia, ejecutivo,
// vecinos) queda solo en la bandeja. Lo bloqueado, pausado o en cola manual nunca llega aquí:
// SalidaControlada (src/dominio/salida.ts) solo llama con lo que cuenta como enviado.

import type { Mensaje, Resultado } from "./chat.ts";
import { abrirConversacion, type EntornoChat, fichaDe } from "./chat-flujo.ts";
import type { Enviado } from "./salida.ts";

export type AvisoPublicable = Pick<
  Enviado,
  "id" | "para" | "canal" | "asunto" | "texto" | "reclamo_id" | "tecnico_id" | "visita_id"
>;

/** La conversación del destinatario («cliente:REC-1001», «subcontratista:rodrigo»…); null si no tiene chat. */
export function conversacionDelAviso(
  m: Pick<AvisoPublicable, "para" | "reclamo_id" | "tecnico_id">,
  persona: EntornoChat["persona"],
): string | null {
  if (m.para === "cliente") return m.reclamo_id ? `cliente:${m.reclamo_id}` : null;
  if (m.para === "constructora") return "constructora:general";
  if ((m.para === "subcontratista" || m.para === "jefatura") && m.tecnico_id) {
    if (persona("subcontratista", m.tecnico_id)) return `subcontratista:${m.tecnico_id}`;
    if (persona("tecnico", m.tecnico_id)) return `tecnico:${m.tecnico_id}`;
  }
  return null;
}

/**
 * Publica el aviso en el chat del destinatario (abre la conversación con su bienvenida si no
 * existía). Si ya estaba publicado (mismo id de la bandeja), no lo repite; la ficha de la visita
 * tampoco se repite si esa conversación ya la tiene. Devuelve los mensajes nuevos.
 */
export async function publicarAviso(
  e: EntornoChat,
  m: AvisoPublicable,
  ahora: Date,
): Promise<Resultado<Mensaje[]>> {
  const id = conversacionDelAviso(m, e.persona);
  if (!id) return { ok: true, valor: [] };
  const abierta = await abrirConversacion(e, id, ahora);
  if (!abierta.ok) return abierta;
  const c = abierta.valor;
  const nuevos: Mensaje[] = [];
  if (!c.mensajes.some((x) => x.aviso?.id === m.id)) {
    const aviso = { id: m.id, asunto: m.asunto, canal: m.canal };
    const r = await e.chats.aviso(c.id, aviso, m.texto, ahora);
    if (!r.ok) return r;
    nuevos.push(r.valor);
  }
  const visita = m.visita_id;
  const delEquipo = c.actor === "tecnico" || c.actor === "subcontratista";
  if (visita && delEquipo && !c.mensajes.some((x) => x.documento?.visita_id === visita)) {
    const ficha = fichaDe({ id: visita, reclamo_id: m.reclamo_id });
    const r = await e.chats.documento(c.id, ficha, ahora);
    if (r.ok) nuevos.push(r.valor);
  }
  return { ok: true, valor: nuevos };
}
