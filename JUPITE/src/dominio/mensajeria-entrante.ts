// Los SMS y WhatsApp que llegan por el webhook del proveedor (POST /webhooks/twilio, con la firma
// ya verificada en el transporte). Si el teléfono calza con un reclamo, el mensaje entra al chat
// de ese cliente como un mensaje de la persona, por la misma vía y con los mismos topes del chat
// (largo, ráfagas). Si no calza con ninguno, o el chat no lo guardó, queda una tarea para el
// ejecutivo: nunca se crea un reclamo desde aquí. Un reenvío del proveedor (mismo id) se ignora.

import { abrirConversacion, escribirMensaje, type EntornoChat } from "./chat-flujo.ts";
import { telefonoOculto, type CanalProveedor } from "./mensajeria.ts";
import { anotarEntranteWhatsApp } from "./salida.ts";
import { Tareas } from "./tareas.ts";
import { texto } from "./texto.ts";
import { guardarJuntas, type Almacen, type Reclamo } from "./tipos.ts";
import { normalizarTelefono } from "./validacion.ts";

export interface Entrante {
  /** El teléfono tal como llega («+56987654321», sin el «whatsapp:»). */
  de: string;
  canal: CanalProveedor;
  texto: string;
  /** El id del proveedor (MessageSid): evita registrar dos veces un reenvío. */
  id: string;
  /** Fotos o archivos adjuntos (no se descargan). */
  medios: number;
}

/** Lo que manda Twilio (From, Body, MessageSid, NumMedia); null si falta el remitente o el id. */
export function leerEntrante(p: URLSearchParams): Entrante | null {
  const from = texto(p.get("From"), 60);
  const id = texto(p.get("MessageSid") ?? p.get("SmsSid"), 64);
  if (!from || !id) return null;
  const whatsapp = from.startsWith("whatsapp:");
  return {
    de: whatsapp ? from.slice("whatsapp:".length) : from,
    canal: whatsapp ? "whatsapp" : "sms",
    // El tope real lo pone el chat; esto solo evita cargar textos absurdos en memoria.
    texto: texto(p.get("Body"), 5000),
    id,
    medios: Math.max(0, Math.min(10, Number.parseInt(texto(p.get("NumMedia"), 3), 10) || 0)),
  };
}

export interface EntornoEntrante {
  almacen: Almacen;
  chat: EntornoChat;
  reclamos: () => Promise<readonly Pick<Reclamo, "id" | "telefono_contacto">[]>;
}

export type ResultadoEntrante =
  | { resultado: "chat"; conversacion: string; reclamo_id: string }
  | { resultado: "tarea"; tarea_id: string; motivo: string }
  | { resultado: "repetido" };

const CLAVE_VISTOS = "entrantes_vistos";
const MAX_VISTOS = 200;

/** El texto que entra al chat: lo escrito y, si trajo adjuntos, una nota (no se descargan). */
function textoDe(m: Entrante): string {
  const nombre = m.canal === "whatsapp" ? "WhatsApp" : "MMS";
  const nota = m.medios
    ? `(Mandó ${String(m.medios)} archivo${m.medios === 1 ? "" : "s"} por ${nombre}; no se descargan: pídelos por este chat.)`
    : "";
  return [m.texto, nota].filter(Boolean).join(" ") || "(mensaje vacío)";
}

/** Registra el mensaje entrante en el chat del cliente o, si no calza, como tarea del ejecutivo. */
export async function recibirEntrante(
  e: EntornoEntrante,
  m: Entrante,
  ahora: Date,
): Promise<ResultadoEntrante> {
  const vistos = (await e.almacen.get<string[]>(CLAVE_VISTOS)) ?? [];
  if (vistos.includes(m.id)) return { resultado: "repetido" };
  await guardarJuntas(e.almacen, { [CLAVE_VISTOS]: [...vistos, m.id].slice(-MAX_VISTOS) });
  if (m.canal === "whatsapp") await anotarEntranteWhatsApp(e.almacen, m.de, ahora);

  const telefono = normalizarTelefono(m.de);
  const reclamo = telefono
    ? (await e.reclamos()).findLast((r) => r.telefono_contacto === telefono)
    : undefined;
  const escrito = textoDe(m);
  let motivo = telefono
    ? "el teléfono no calza con ningún reclamo"
    : "el número no es un teléfono chileno";
  if (reclamo) {
    const conversacion = `cliente:${reclamo.id}`;
    const abierta = await abrirConversacion(e.chat, conversacion, ahora);
    const r = abierta.ok
      ? await escribirMensaje(e.chat, { conversacion, de: "persona", texto: escrito }, ahora)
      : abierta;
    if (r.ok) return { resultado: "chat", conversacion, reclamo_id: reclamo.id };
    // Sobre un tope del chat (largo, ráfaga) no se pierde: queda para una persona.
    motivo = `el chat de ${reclamo.id} no lo guardó: ${r.error}`;
  }
  const quien = telefono ?? m.de;
  const { tarea } = await new Tareas(e.almacen).programar(
    {
      // Una tarea pendiente por teléfono: una ráfaga no llena la lista.
      clave: `entrante:${quien}`,
      tipo: "mensaje_entrante",
      datos: {
        canal: m.canal,
        telefono: quien,
        reclamo_id: reclamo?.id ?? null,
        texto: texto(escrito, 300),
      },
      responsable: "ejecutivo",
      siguiente_paso: `Llegó un ${m.canal === "whatsapp" ? "WhatsApp" : "SMS"} de ${telefonoOculto(quien)} y ${motivo}. Revisarlo y contactar a la persona; no se creó ningún reclamo`,
      vence: ahora,
    },
    ahora,
  );
  return { resultado: "tarea", tarea_id: tarea.id, motivo };
}
