// Las tools que llama el agente de ElevenLabs. Cada respuesta trae un campo
// `para_decir` con el texto listo para que el agente lo diga con sus palabras.

import { type Agenda, ErrorDeDatos, HORAS_PARA_CONTACTAR } from "./agenda.ts";
import { cuandoHablado } from "./tiempo.ts";

export type Tool = (agenda: Agenda, body: Record<string, unknown>, ahora: Date) => Promise<Record<string, unknown>>;

const confirmado = (valor: unknown) => valor === true || valor === "true";

const registrarReclamo: Tool = async (agenda, body, ahora) => {
  // Un error de transcripción en el nombre, el proyecto o el depto arruina todo lo que sigue.
  if (!confirmado(body.datos_confirmados)) {
    throw new ErrorDeDatos(
      "Todavía no registres. Primero lee en voz alta el nombre, el proyecto, la unidad (el número dígito por dígito) " +
        "y un resumen corto del problema, y pregunta si está todo bien. Cuando la persona diga que sí, llama de nuevo con datos_confirmados: true.",
    );
  }
  const r = await agenda.registrarReclamo(body, ahora);
  const numero = r.id.replace("REC-", "");
  return {
    ok: true,
    reclamo_id: r.id,
    proyecto: r.proyecto,
    unidad: r.unidad,
    categoria: r.categoria,
    urgencia: r.urgencia,
    resuelto_en_llamada: r.resuelto_en_llamada,
    para_decir: r.resuelto_en_llamada
      ? `Reclamo registrado con el número ${numero} como resuelto en la llamada; no hace falta visita. ` +
        "Dile que si vuelve a pasar llame de nuevo citando ese número."
      : `Reclamo registrado con el número ${numero}. Ahora pregunta qué día le acomoda y busca disponibilidad para la visita técnica.`,
  };
};

const COMO_AGENDAR =
  "Antes de agendar, repite el día, la hora y quién va, y espera que la persona diga que sí. " +
  "Para agendar usa exactamente el tecnico_id y el inicio de la opción elegida, con confirmado_por_cliente: true.";
const OFRECER_CONTACTO =
  `Además ofrece la otra opción: que un técnico lo llame dentro de ${HORAS_PARA_CONTACTAR} horas para coordinar ` +
  "(tool solicitar_contacto_tecnico, con el teléfono confirmado dígito por dígito).";

const buscarDisponibilidad: Tool = async (agenda, body, ahora) => {
  const r = await agenda.disponibilidad(body.reclamo_id, body.preferencia_horario, ahora, { fecha: body.fecha_preferida });
  const base = { ok: true, reclamo_id: r.reclamo.id, dia_pedido: r.dia_pedido ?? null, opciones: r.opciones };
  if (!r.opciones.length) {
    return { ...base, para_decir: `No hay horarios libres en las próximas dos semanas. ${OFRECER_CONTACTO}` };
  }
  const pedido = r.dia_pedido;
  if (pedido && !pedido.hay_horas) {
    return {
      ...base,
      para_decir:
        `${pedido.cuando} no se puede: ${pedido.motivo}. Díselo con empatía y ofrece estas alternativas, que son las más cercanas a ese día. ` +
        `${OFRECER_CONTACTO} ${COMO_AGENDAR}`,
    };
  }
  const aviso = pedido?.motivo ? `Ojo: ${pedido.motivo}. ` : "";
  const noEntendi = r.fecha_no_entendida ? `No entendí la fecha «${r.fecha_no_entendida}»; estas son las más cercanas, confirma qué día prefiere. ` : "";
  return {
    ...base,
    para_decir:
      `${noEntendi}${aviso}Ofrece como máximo dos o tres de estas opciones, diciendo el día, la hora y el nombre de quien va. ` +
      "Si ninguna le sirve, busca otro día con fecha_preferida u " +
      `ofrece que un técnico lo llame dentro de ${HORAS_PARA_CONTACTAR} horas. ${COMO_AGENDAR}`,
  };
};

const agendarVisita: Tool = async (agenda, body, ahora) => {
  if (!confirmado(body.confirmado_por_cliente)) {
    throw new ErrorDeDatos(
      "Todavía no agendes. Repite el día, la hora y el nombre de quien va, y pregunta si le queda bien. " +
        "Cuando diga que sí, llama de nuevo con confirmado_por_cliente: true.",
    );
  }
  const { visita, tecnico, reagendada } = await agenda.agendar(body.reclamo_id, body.tecnico_id, body.inicio, ahora);
  const cuando = cuandoHablado(new Date(visita.inicio), ahora);
  return {
    ok: true,
    visita_id: visita.id,
    reclamo_id: visita.reclamo_id,
    tecnico: tecnico.nombre,
    cargo: tecnico.cargo,
    inicio: visita.inicio,
    cuando,
    reagendada,
    para_decir:
      `${reagendada ? "Visita reagendada" : "Visita agendada"}: ${tecnico.nombre}, ${tecnico.cargo}, ` +
      `va ${cuando}, con una ventana de dos horas. Al cliente le llegará un mensaje de confirmación.`,
  };
};

const solicitarContacto: Tool = async (agenda, body, ahora) => {
  const { contacto, tecnico, plazo } = await agenda.solicitarContacto(body.reclamo_id, body, ahora);
  return {
    ok: true,
    contacto_id: contacto.id,
    reclamo_id: contacto.reclamo_id,
    tecnico: tecnico.nombre,
    cargo: tecnico.cargo,
    telefono: contacto.telefono,
    plazo: contacto.plazo,
    para_decir:
      `Listo: ${tecnico.nombre}, ${tecnico.cargo}, lo va a llamar al ${contacto.telefono} dentro de ${HORAS_PARA_CONTACTAR} horas, ` +
      `a más tardar ${plazo}, para coordinar. Ya tiene todo el detalle del reclamo, no va a tener que contarlo de nuevo.`,
  };
};

export const TOOLS: Record<string, Tool> = {
  "/tools/registrar-reclamo": registrarReclamo,
  "/tools/buscar-disponibilidad": buscarDisponibilidad,
  "/tools/agendar-visita": agendarVisita,
  "/tools/solicitar-contacto": solicitarContacto,
};

/** Ejecuta una tool y convierte los errores de datos en una respuesta que el agente sabe manejar. */
export async function ejecutarTool(
  ruta: string,
  agenda: Agenda,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<Record<string, unknown>> {
  const tool = TOOLS[ruta];
  if (!tool) return { ok: false, error: `No existe la tool ${ruta}` };
  try {
    return await tool(agenda, body, ahora);
  } catch (e) {
    if (e instanceof ErrorDeDatos) return { ok: false, error: e.message };
    throw e;
  }
}
