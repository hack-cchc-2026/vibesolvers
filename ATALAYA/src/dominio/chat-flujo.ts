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
import {
  type AccionControl,
  avisoRafaga,
  ERROR_RAFAGA,
  errorFotos,
  errorLargo,
  esEmergencia,
  eventoControl,
  fotosDe,
  largoDe,
  type LimitesChat,
  MOTIVO_TOPE_DIARIO,
  recientesDeLaPersona,
  sanear,
  yaAnotado,
} from "./chat-limites.ts";
import { aTexto, texto } from "./texto.ts";
import type { NuevoEvento } from "./traza.ts";
import { sinValidar, textoValidacion, type ValidacionFoto } from "./vision.ts";

export interface EntornoChat {
  chats: Chats;
  inmobiliaria: string;
  /** El reclamo de una conversación de cliente (null si no existe). */
  reclamo: (id: string) => Promise<ContextoReclamo | null>;
  /** El nombre para el título: del técnico o subcontratista, por su id (null si no existe). */
  persona: (actor: ActorChat, ref: string) => string | null;
  /** Anota un evento en la traza (src/dominio/trazador.ts). */
  trazar: (e: NuevoEvento) => Promise<void>;
  /** Los topes vigentes (regla `limites_conversacion`); los lee el transporte. */
  limites: (ahora: Date) => Promise<LimitesChat>;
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

/**
 * Anota un tope aplicado en la traza. Con `unaVez`, solo la primera vez en la ventana de 10
 * minutos de esa conversación (una ráfaga no llena la traza); devuelve si lo anotó.
 */
async function controlar(
  e: EntornoChat,
  c: Conversacion,
  limites: LimitesChat,
  d: { accion: AccionControl; motivo: string; limite: number; valor: number },
  ahora: Date,
  unaVez = true,
): Promise<boolean> {
  if (unaVez && yaAnotado(c, d.accion, ahora)) return false;
  if (unaVez) await e.chats.marcarControl(c.id, d.accion, ahora);
  await e.trazar(eventoControl(c, reclamoIdDe(c), limites, d));
  return true;
}

/**
 * El tope de mensajes de la persona en 10 minutos. Al pasarlo, el mensaje no se guarda ni dispara
 * al asistente ni la revisión de la foto, y la conversación recibe un solo aviso por ventana. Una
 * emergencia (la excepción de la regla) se guarda igual para que la lea una persona.
 */
async function frenarRafaga(
  e: EntornoChat,
  c: Conversacion,
  limites: LimitesChat,
  escrito: string,
  ahora: Date,
): Promise<{ bloqueo: Resultado<never> | null; emergencia: boolean }> {
  const recientes = recientesDeLaPersona(c.mensajes, ahora);
  const limite = limites.mensajes_10min;
  if (recientes < limite) return { bloqueo: null, emergencia: false };
  if (escrito && esEmergencia(escrito)) {
    await controlar(
      e,
      c,
      limites,
      {
        accion: "emergencia_sobre_tope",
        motivo: "posible emergencia sobre el tope de mensajes: se guarda para una persona",
        limite,
        valor: recientes + 1,
      },
      ahora,
    );
    return { bloqueo: null, emergencia: true };
  }
  const primera = await controlar(
    e,
    c,
    limites,
    {
      accion: "rafaga_mensajes",
      motivo: "muchos mensajes seguidos: no se procesan por unos minutos",
      limite,
      valor: recientes + 1,
    },
    ahora,
  );
  if (primera) await e.chats.anotar(c.id, "asistente", avisoRafaga(c.actor === "cliente"), ahora);
  return { bloqueo: { ok: false, error: ERROR_RAFAGA, status: 429 }, emergencia: false };
}

/** El largo máximo: lo que se pasa se rechaza con aviso (no se guarda ni se corta en silencio). */
async function frenarLargo(
  e: EntornoChat,
  c: Conversacion,
  limites: LimitesChat,
  valor: unknown,
  ahora: Date,
): Promise<Resultado<never> | null> {
  const largo = largoDe(valor);
  if (largo <= limites.largo_max) return null;
  await controlar(
    e,
    c,
    limites,
    {
      accion: "rechazar_largo",
      motivo: "texto más largo que el máximo: no se guardó",
      limite: limites.largo_max,
      valor: largo,
    },
    ahora,
  );
  return { ok: false, error: errorLargo(largo, limites.largo_max), status: 413 };
}

/** La persona o postventa escribe; si escribe la persona, el asistente puede contestar por reglas. */
export async function escribirMensaje(
  e: EntornoChat,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<Resultado<Mensaje[]>> {
  const id = texto(body.conversacion, 60);
  const previa = await e.chats.conversacion(id);
  if (!previa) return { ok: false, error: "No existe esa conversación" };
  const limites = sanear(await e.limites(ahora));
  const largo = await frenarLargo(e, previa, limites, body.texto, ahora);
  if (largo) return largo;
  let emergencia = false;
  if (body.de === "persona") {
    const rafaga = await frenarRafaga(e, previa, limites, aTexto(body.texto), ahora);
    if (rafaga.bloqueo) return rafaga.bloqueo;
    emergencia = rafaga.emergencia;
  }
  const r = await e.chats.escribir(id, body.de, body.texto, ahora);
  if (!r.ok) return r;
  const nuevos = [r.valor];
  // Sobre el tope (una emergencia que se guardó igual) el asistente no contesta.
  if (r.valor.de !== "persona" || emergencia) return { ok: true, valor: nuevos };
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

/**
 * Guarda la foto (validación pendiente) y devuelve el relato contra el que se revisa y si hay que
 * revisarla. Con `proveedor` (el de visión, si lo hay) reserva un cupo del tope diario; sin cupo,
 * la foto queda «sin validar» con el motivo y no se llama al proveedor.
 */
export async function recibirFoto(
  e: EntornoChat,
  body: Record<string, unknown>,
  ahora: Date,
  proveedor: string | null = null,
): Promise<Resultado<{ mensaje: Mensaje; relato: string; revisar: boolean }>> {
  const id = texto(body.conversacion, 60);
  const foto = leerFoto(body);
  if (!foto.ok) return foto;
  const c = await e.chats.conversacion(id);
  if (!c) return { ok: false, error: "No existe esa conversación" };
  const limites = sanear(await e.limites(ahora));
  const largo = await frenarLargo(e, c, limites, body.texto, ahora);
  if (largo) return largo;
  if (body.de === "persona") {
    // Una foto no pasa como emergencia: el aviso de emergencia llega por texto.
    const rafaga = await frenarRafaga(e, c, limites, "", ahora);
    if (rafaga.bloqueo) return rafaga.bloqueo;
  }
  const fotos = fotosDe(c);
  if (fotos >= limites.fotos_conversacion) {
    await controlar(
      e,
      c,
      limites,
      {
        accion: "tope_fotos",
        motivo: "tope de fotos de la conversación: no se guardó ni se revisó",
        limite: limites.fotos_conversacion,
        valor: fotos + 1,
      },
      ahora,
    );
    return { ok: false, error: errorFotos(limites.fotos_conversacion), status: 429 };
  }
  const pie = texto(body.texto, limites.largo_max);
  const relato = relatoDe(c, await reclamoDe(e, c), pie);
  const r = await e.chats.subirFoto(id, body.de, foto.valor, pie, ahora);
  if (!r.ok) return r;
  if (!proveedor) return { ok: true, valor: { mensaje: r.valor, relato, revisar: true } };
  const cupo = await e.chats.reservarValidacion(ahora, limites.validaciones_dia);
  if (cupo.ok) return { ok: true, valor: { mensaje: r.valor, relato, revisar: true } };
  // Cada foto sin cupo queda en la traza (ya están acotadas por el tope de fotos).
  await controlar(
    e,
    c,
    limites,
    {
      accion: "tope_validaciones_dia",
      motivo: MOTIVO_TOPE_DIARIO,
      limite: limites.validaciones_dia,
      valor: cupo.usadas + 1,
    },
    ahora,
    false,
  );
  const v = sinValidar(proveedor, MOTIVO_TOPE_DIARIO, {
    tipo: "medido",
    usd: 0,
    detalle: "no se llamó al proveedor: tope diario de revisiones alcanzado",
  });
  const [mensaje] = await anotarValidacion(e, id, r.valor.id, v, ahora);
  return { ok: true, valor: { mensaje: mensaje ?? r.valor, relato, revisar: false } };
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
    // Sin proveedor o sin cupo no miró la foto ninguna IA.
    actor:
      v.estado === "sin_validar" && (v.proveedor === "ninguno" || v.nota === MOTIVO_TOPE_DIARIO)
        ? "sistema"
        : "agente_ia",
    tipo: "validacion_foto",
    reclamo_id: c ? reclamoIdDe(c) : null,
    resumen:
      v.estado === "sin_validar"
        ? `Foto recibida por el chat (${c?.actor ?? "?"}): ${v.nota}`
        : `Revisión preliminar de una foto del chat (${c?.actor ?? "?"}): ${v.estado}; queda para revisión de postventa`,
    datos: {
      conversacion: c?.actor ?? null,
      chat: conversacion,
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

/** La ficha de una visita como documento del chat: Markdown e imprimible. */
export function fichaDe(visita: { id: string; reclamo_id: string }): DocumentoAdjunto {
  return {
    tipo: "ficha",
    visita_id: visita.id,
    reclamo_id: visita.reclamo_id,
    titulo: `Ficha ${visita.id} · reclamo ${visita.reclamo_id}`,
    markdown: `/orden/${visita.id}.md`,
    imprimible: `/orden/${visita.id}`,
  };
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
  return e.chats.documento(conversacion, fichaDe(visita), ahora);
}
