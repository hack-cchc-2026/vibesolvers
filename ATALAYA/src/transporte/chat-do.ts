// Conecta el chat del dominio (src/dominio/chat*.ts) con los datos del demo: el equipo, los
// reclamos y visitas de la agenda y la traza. AgendaDO solo delega aquí para no crecer.

import { EQUIPO } from "../datos/demo.ts";
import type { ContextoReclamo } from "../dominio/asistente-chat.ts";
import { type ActorChat, Chats, type Resumen } from "../dominio/chat.ts";
import { publicarAviso } from "../dominio/chat-avisos.ts";
import type { EntornoChat } from "../dominio/chat-flujo.ts";
import { LIMITES_POR_DEFECTO, type LimitesChat } from "../dominio/chat-limites.ts";
import { citaRegla } from "../dominio/reglas.ts";
import type { AlEnviar } from "../dominio/salida.ts";
import type { Almacen, Reclamo, Tecnico, Visita } from "../dominio/tipos.ts";
import type { NuevoEvento } from "../dominio/traza.ts";
import { reglasDe } from "./operacion.ts";

interface Estado {
  reclamos: readonly Reclamo[];
  visitas: readonly Visita[];
}

/** Quién es esa persona del equipo, según el tipo de conversación (técnico propio o subcontratista). */
export function personaDelEquipo(
  actor: ActorChat,
  ref: string,
  equipo: readonly Tecnico[] = EQUIPO,
): string | null {
  const t = equipo.find((x) => x.id === ref);
  if (!t) return null;
  if (actor === "tecnico" && !t.empresa) return t.nombre;
  if (actor === "subcontratista" && t.empresa) return `${t.nombre} · ${t.empresa}`;
  return null;
}

/** Los topes del chat según la versión vigente de la regla `limites_conversacion`. */
async function limitesDelChat(almacen: Almacen, ahora: Date): Promise<LimitesChat> {
  const reglas = reglasDe(almacen);
  const id = "limites_conversacion";
  const d = LIMITES_POR_DEFECTO;
  return {
    mensajes_10min: await reglas.parametro(id, "chat_mensajes_10min_max", ahora, d.mensajes_10min),
    largo_max: await reglas.parametro(id, "chat_largo_max", ahora, d.largo_max),
    fotos_conversacion: await reglas.parametro(
      id,
      "chat_fotos_conversacion_max",
      ahora,
      d.fotos_conversacion,
    ),
    validaciones_dia: await reglas.parametro(
      id,
      "validaciones_foto_dia_max",
      ahora,
      d.validaciones_dia,
    ),
    regla: citaRegla(await reglas.vigente(id, ahora)),
  };
}

/** El entorno del chat; `equipo` da el equipo vigente (el del catálogo importado fuera del demo). */
export function entornoChat(
  almacen: Almacen,
  inmobiliaria: string,
  estado: () => Promise<Estado>,
  trazar: (e: NuevoEvento) => Promise<void>,
  equipo: () => readonly Tecnico[] = () => EQUIPO,
): EntornoChat {
  return {
    chats: new Chats(almacen),
    inmobiliaria,
    reclamo: async (id): Promise<ContextoReclamo | null> => {
      const r = (await estado()).reclamos.find((x) => x.id === id);
      return r ? { id: r.id, categoria: r.categoria, descripcion: r.descripcion } : null;
    },
    persona: (actor, ref) => personaDelEquipo(actor, ref, equipo()),
    trazar,
    limites: (ahora) => limitesDelChat(almacen, ahora),
  };
}

/** Un contacto de la lista de /chat: exista o no la conversación todavía. */
export interface Contacto {
  id: string;
  actor: ActorChat;
  titulo: string;
  detalle: string;
  /** La vista del celular de ese actor. */
  enlace: string;
  resumen: Resumen | null;
}

/** Todos con quienes se puede chatear: los clientes con reclamo, el equipo y la constructora. */
export function contactosDelChat(
  estado: Estado,
  conversaciones: readonly Resumen[],
  equipoVigente: readonly Tecnico[] = EQUIPO,
): Contacto[] {
  const de = (id: string) => conversaciones.find((c) => c.id === id) ?? null;
  const clientes = estado.reclamos.map((r) => ({
    id: `cliente:${r.id}`,
    actor: "cliente" as const,
    titulo: `${r.nombre_cliente} · ${r.id}`,
    detalle: `${r.proyecto}, ${r.unidad} · ${r.categoria}`,
    enlace: `/chat/cliente?reclamo=${r.id}`,
  }));
  // Conversaciones de cliente sin reclamo en la agenda (p. ej. después de reiniciar la agenda).
  const sueltas = conversaciones
    .filter((c) => c.actor === "cliente" && !clientes.some((x) => x.id === c.id))
    .map((c) => ({
      id: c.id,
      actor: "cliente" as const,
      titulo: c.titulo,
      detalle: "sin reclamo en la agenda",
      enlace: `/chat/cliente?reclamo=${c.ref}`,
    }));
  const equipo = equipoVigente.map((t) => ({
    id: `${t.empresa ? "subcontratista" : "tecnico"}:${t.id}`,
    actor: t.empresa ? ("subcontratista" as const) : ("tecnico" as const),
    titulo: t.empresa ? `${t.nombre} · ${t.empresa}` : t.nombre,
    detalle: t.cargo,
    enlace: `/chat/tecnico?id=${t.id}`,
  }));
  const constructora = {
    id: "constructora:general",
    actor: "constructora" as const,
    titulo: "Constructora",
    detalle: "postventa y garantías",
    enlace: "/chat/constructora",
  };
  return [...clientes, ...sueltas, ...equipo, constructora].map((c) => ({
    ...c,
    resumen: de(c.id),
  }));
}

/** Publica en el chat del destinatario cada aviso que cuenta como enviado (src/dominio/chat-avisos.ts). */
export function avisosAlChat(entorno: () => EntornoChat): AlEnviar {
  return (m, ahora) => publicarAviso(entorno(), m, ahora);
}

/** Las visitas de esa persona del equipo, para elegir qué ficha mandar. */
export function visitasDe(estado: Estado, tecnicoId: string) {
  return estado.visitas
    .filter((v) => v.tecnico_id === tecnicoId)
    .map((v) => {
      const r = estado.reclamos.find((x) => x.id === v.reclamo_id);
      return {
        id: v.id,
        reclamo_id: v.reclamo_id,
        inicio: v.inicio,
        lugar: r ? `${r.proyecto}, ${r.unidad}` : "",
        categoria: r?.categoria ?? "",
      };
    });
}
