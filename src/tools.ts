// Las tres tools que llama el agente de ElevenLabs. Cada respuesta trae un campo
// `para_decir` con el texto listo para que el agente lo diga con sus palabras.

import { type Agenda, ErrorDeDatos } from "./agenda.ts";
import { cuandoHablado } from "./tiempo.ts";

export type Tool = (agenda: Agenda, body: Record<string, unknown>, ahora: Date) => Promise<Record<string, unknown>>;

const registrarReclamo: Tool = async (agenda, body, ahora) => {
  const r = await agenda.registrarReclamo(body, ahora);
  return {
    ok: true,
    reclamo_id: r.id,
    categoria: r.categoria,
    urgencia: r.urgencia,
    para_decir: `Reclamo registrado con el número ${r.id.replace("REC-", "")}. Ahora busca disponibilidad para la visita técnica.`,
  };
};

const buscarDisponibilidad: Tool = async (agenda, body, ahora) => {
  const { reclamo, opciones } = await agenda.disponibilidad(body.reclamo_id, body.preferencia_horario, ahora);
  if (!opciones.length) {
    return {
      ok: true,
      reclamo_id: reclamo.id,
      opciones: [],
      para_decir: "No hay horarios libres en las próximas dos semanas. Ofrece que una persona del equipo lo llame para coordinar.",
    };
  }
  return {
    ok: true,
    reclamo_id: reclamo.id,
    opciones,
    para_decir:
      "Ofrece como máximo dos o tres de estas opciones, diciendo el día, la hora y el nombre de quien va. " +
      "Para agendar usa exactamente el tecnico_id y el inicio de la opción que elija la persona.",
  };
};

const agendarVisita: Tool = async (agenda, body, ahora) => {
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

export const TOOLS: Record<string, Tool> = {
  "/tools/registrar-reclamo": registrarReclamo,
  "/tools/buscar-disponibilidad": buscarDisponibilidad,
  "/tools/agendar-visita": agendarVisita,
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
