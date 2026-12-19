// Las tools que llama el agente de ElevenLabs. Cada respuesta trae un campo
// `para_decir` con el texto listo para que el agente lo diga con sus palabras.

import { consultarManual } from "../conocimiento/tool.ts";
import { type Agenda, ErrorDeDatos, HORAS_PARA_CONTACTAR } from "./agenda.ts";
import { type Consulta, type Consultas, FINALES, primerNombre } from "./consultas.ts";
import { type DecisionGarantia, correspondeVisita } from "./garantias.ts";
import { avisoParaCliente } from "./patrones.ts";
import { aTexto, esVerdadero } from "./texto.ts";
import { cuandoHablado, fechaLarga } from "./tiempo.ts";
import type { RespuestaTool } from "./tipos.ts";

export type Tool = (
  agenda: Agenda,
  body: Record<string, unknown>,
  ahora: Date,
) => Promise<RespuestaTool>;

const registrarReclamo: Tool = async (agenda, body, ahora): Promise<RespuestaTool> => {
  // Un error de transcripción en el nombre, el proyecto o el depto arruina todo lo que sigue.
  if (!esVerdadero(body.datos_confirmados)) {
    throw new ErrorDeDatos(
      "Todavía no registres. Primero lee en voz alta el nombre, el proyecto, la unidad (el número dígito por dígito) " +
        "y un resumen corto del problema, y pregunta si está todo bien. Cuando la persona diga que sí, llama de nuevo con datos_confirmados: true.",
    );
  }
  const { reclamo: r, repetido } = await agenda.registrar(body, ahora);
  const numero = r.id.replace("REC-", "");
  if (repetido) {
    return {
      ok: true,
      reclamo_id: r.id,
      proyecto: r.proyecto,
      unidad: r.unidad,
      categoria: r.categoria,
      urgencia: r.urgencia,
      resuelto_en_llamada: r.resuelto_en_llamada,
      repetido: true,
      para_decir:
        `Este reclamo ya estaba registrado en esta llamada con el número ${numero}; no se creó otro. ` +
        "Sigue desde donde ibas, sin volver a pedir los datos.",
    };
  }
  const d = r.decision ?? null;
  // Si el reclamo cae en un foco del edificio (src/dominio/patrones.ts), el agente puede decir con
  // cuidado que hay casos parecidos y se revisan en conjunto; nunca datos de otros clientes.
  const patrones = agenda.patrones();
  const aviso =
    patrones && d && !r.resuelto_en_llamada && correspondeVisita(d)
      ? avisoParaCliente(patrones, {
          proyecto: r.proyecto,
          unidad: r.unidad,
          partida: d.partida.nombre,
        })
      : null;
  return {
    ok: true,
    reclamo_id: r.id,
    proyecto: r.proyecto,
    unidad: r.unidad,
    categoria: r.categoria,
    urgencia: r.urgencia,
    resuelto_en_llamada: r.resuelto_en_llamada,
    // La decisión completa (con sus reglas) queda en /traza como «decisión de garantía».
    decision: d,
    garantia: d && {
      partida: d.partida.nombre,
      vigente: d.vigente,
      vence: d.vence,
      responde: d.responsable.nombre,
      corresponde_visita: correspondeVisita(d),
    },
    para_decir: r.resuelto_en_llamada
      ? `Reclamo registrado con el número ${numero} como resuelto en la llamada; no hace falta visita. ` +
        "Dile que si vuelve a pasar llame de nuevo citando ese número."
      : `Reclamo registrado con el número ${numero}. ${aviso ? `${aviso.frase} ` : ""}${d ? queDecirDeLaGarantia(d) : "Ahora pregunta qué día le acomoda y busca disponibilidad para la visita técnica."}`,
    // La regla de patrones que se usó (la traza la anota como regla aplicada).
    ...(aviso ? { patron: aviso.regla } : {}),
  };
};

function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Lo que el agente dice según las reglas de garantía: quién va, o por qué no lo cubre. */
function queDecirDeLaGarantia(d: DecisionGarantia): string {
  const garantia = `${d.partida.nombre}, plazo legal de ${d.plazoAnios} años`;
  if (!d.vigente)
    return (
      `Según las reglas de garantía, ${garantia}: el plazo para reclamar venció el ${fechaLarga(d.vence)}, así que no corresponde visita en garantía. ` +
      `Explícaselo con respeto, sin culpar a nadie: ${d.consejo ?? ""}. Dile que el reclamo queda registrado por si quiere cotizar. No busques horario ni agendes.`
    );
  if (!correspondeVisita(d))
    return (
      `Por lo que te contó, esto no lo cubre la garantía. ${mayuscula(d.consejo ?? "")}. ` +
      "Explícaselo con respeto y sin juicio, como un consejo, sin hacerla sentir culpable. " +
      "Dile que si después de eso sigue igual, llame de nuevo citando el número. No busques horario ni agendes."
    );
  const quien =
    d.responsable.tipo === "subcontratista"
      ? `la visita la hace ${d.responsable.nombre}, la empresa que instaló esa partida, y la inmobiliaria sigue a cargo del reclamo` +
        (d.responsable.contacto ? `; va ${primerNombre(d.responsable.contacto)}` : "")
      : `la visita la hace directamente el equipo de postventa de ${d.responsable.nombre}`;
  return (
    `Está en garantía (${garantia}, vigente hasta el ${fechaLarga(d.vence)}): ${quien}. ` +
    "Díselo en una frase y pregunta qué día le acomoda para buscar disponibilidad."
  );
}

const COMO_AGENDAR =
  "Antes de agendar, repite el día, la hora y quién va, y espera que la persona diga que sí. " +
  "Para agendar usa exactamente el tecnico_id y el inicio de la opción elegida, con confirmado_por_cliente: true.";
const OFRECER_CONTACTO =
  `Además ofrece la otra opción: que un técnico lo llame dentro de ${HORAS_PARA_CONTACTAR} horas para coordinar ` +
  "(tool solicitar_contacto_tecnico, con el teléfono confirmado dígito por dígito).";

const buscarDisponibilidad: Tool = async (agenda, body, ahora) => {
  const r = await agenda.disponibilidad(body.reclamo_id, body.preferencia_horario, ahora, {
    fecha: body.fecha_preferida,
  });
  const base = {
    ok: true,
    reclamo_id: r.reclamo.id,
    dia_pedido: r.dia_pedido ?? null,
    opciones: r.opciones,
  };
  if (!r.opciones.length) {
    return {
      ...base,
      para_decir: `No hay horarios libres en las próximas dos semanas. ${OFRECER_CONTACTO}`,
    };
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
  const noEntendi = r.fecha_no_entendida
    ? `No entendí la fecha «${r.fecha_no_entendida}»; estas son las más cercanas, confirma qué día prefiere. `
    : "";
  return {
    ...base,
    para_decir:
      `${noEntendi}${aviso}Ofrece como máximo dos o tres de estas opciones, diciendo el día, la hora y el nombre de quien va. ` +
      "Si ninguna le sirve, busca otro día con fecha_preferida u " +
      `ofrece que un técnico lo llame dentro de ${HORAS_PARA_CONTACTAR} horas. ${COMO_AGENDAR}`,
  };
};

function exigirConfirmacion(body: Record<string, unknown>): void {
  if (!esVerdadero(body.confirmado_por_cliente)) {
    throw new ErrorDeDatos(
      "Todavía no agendes. Repite el día, la hora y el nombre de quien va, y pregunta si le queda bien. " +
        "Cuando diga que sí, llama de nuevo con confirmado_por_cliente: true.",
    );
  }
}

const agendarVisita: Tool = async (agenda, body, ahora) => {
  exigirConfirmacion(body);
  const { visita, tecnico, reagendada, repetida } = await agenda.agendar(
    body.reclamo_id,
    body.tecnico_id,
    body.inicio,
    ahora,
  );
  const cuando = cuandoHablado(new Date(visita.inicio), ahora);
  return {
    ok: true,
    visita_id: visita.id,
    reclamo_id: visita.reclamo_id,
    tecnico: tecnico.nombre,
    cargo: tecnico.cargo,
    empresa: tecnico.empresa ?? null,
    inicio: visita.inicio,
    cuando,
    reagendada,
    ...(repetida ? { repetida: true } : {}),
    para_decir:
      `${reagendada ? "Visita reagendada" : "Visita agendada"}: ${tecnico.nombre}, ${tecnico.cargo}${tecnico.empresa ? ` de ${tecnico.empresa}` : ""}, ` +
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
    empresa: tecnico.empresa ?? null,
    telefono: contacto.telefono,
    plazo: contacto.plazo,
    escalado: Boolean(contacto.escalado),
    para_decir:
      `Listo: ${tecnico.nombre}, ${tecnico.cargo}${tecnico.empresa ? ` de ${tecnico.empresa}` : ""}, lo va a llamar al ${contacto.telefono} dentro de ${HORAS_PARA_CONTACTAR} horas, ` +
      `a más tardar ${plazo}, para coordinar. Ya tiene todo el detalle del reclamo, no va a tener que contarlo de nuevo.`,
  };
};

/**
 * Primer paso de agendar_visita: valida todo y llama al técnico para confirmar la hora.
 * El Worker espera la respuesta (consultas.consulta) y después llama a terminarConfirmacion.
 */
export async function iniciarConfirmacion(
  agenda: Agenda,
  consultas: Consultas,
  body: Record<string, unknown>,
  ahora: Date,
  agente: string,
): Promise<{ ok: true; consulta: Consulta } | { ok: false; error: string }> {
  try {
    exigirConfirmacion(body);
    const { reclamo, tecnico, inicio } = await agenda.validarVisita(
      body.reclamo_id,
      body.tecnico_id,
      body.inicio,
      ahora,
    );
    // Un reintento de la tool mientras el técnico sigue al teléfono se suma a esa misma llamada:
    // crear otra la cortaría y la primera respuesta diría que no contestó.
    const previa = await consultas.reutilizable(reclamo.id, tecnico.id, inicio, ahora);
    return {
      ok: true,
      consulta: previa ?? (await consultas.crear({ tecnico, reclamo, inicio, agente }, ahora)),
    };
  } catch (e) {
    if (e instanceof ErrorDeDatos) return { ok: false, error: e.message };
    throw e;
  }
}

/**
 * Lo que recibe el agente si el Worker falla por algo que no es un dato mal dado (el storage,
 * un reinicio, un bug): nunca un 500 en HTML, sino qué decir sin inventar nada.
 */
export const FALLA_TECNICA: RespuestaTool = {
  ok: false,
  error: "Falla técnica del sistema de postventa.",
  para_decir:
    "Hubo un problema técnico en el sistema. No inventes números de reclamo, horarios ni nombres. " +
    "Discúlpate con naturalidad, intenta una vez más y, si vuelve a fallar, usa derivar_a_persona para que una persona de postventa " +
    `lo llame dentro de ${HORAS_PARA_CONTACTAR} horas.`,
};

/** Corre una tool y, si lanza cualquier error, responde FALLA_TECNICA (y avisa para el log). */
export async function sinExcepciones(
  tool: () => Promise<RespuestaTool>,
  alFallar: (e: unknown) => void,
): Promise<RespuestaTool> {
  try {
    return await tool();
  } catch (e) {
    alFallar(e);
    return FALLA_TECNICA;
  }
}

/** Un error para el agente: el `error` y el mismo texto como `para_decir` (dice qué preguntar u ofrecer). */
export function errorParaAgente(error: string): RespuestaTool {
  return { ok: false, error, para_decir: error };
}

/** Después de tantas llamadas sin confirmar por un mismo reclamo, el caso se escala a la jefatura. */
const INTENTOS_ANTES_DE_ESCALAR = 2;

/**
 * Segundo paso: según lo que respondió el técnico, agenda o explica qué ofrecer. Con
 * `historial` (las llamadas al equipo por este reclamo) propone a otro libre a la misma hora y,
 * si ya van INTENTOS_ANTES_DE_ESCALAR sin confirmar, escala el caso a la jefatura.
 */
export async function terminarConfirmacion(
  agenda: Agenda,
  consulta: Consulta,
  body: Record<string, unknown>,
  ahora: Date,
  historial: readonly Consulta[] = [],
): Promise<RespuestaTool> {
  const nombre = primerNombre(consulta.tecnico);
  const base = {
    consulta_id: consulta.id,
    tecnico: consulta.tecnico,
    resultado_llamada_tecnico: consulta.estado,
  };
  if (consulta.estado === "aceptada") {
    const r = await ejecutarTool(
      "/tools/agendar-visita",
      agenda,
      { ...body, confirmado_por_cliente: true },
      ahora,
    );
    if (!r.ok) return { ...base, ...r };
    return {
      ...r,
      ...base,
      para_decir: `${nombre} confirmó por teléfono que puede. ${aTexto(r.para_decir)} Cuéntale a la persona que acabas de hablar con ${nombre} y que ya va sabiendo el detalle.`,
    };
  }
  if (consulta.estado === "no_puede") await agenda.bloquear(consulta.tecnico_id, consulta.inicio);
  const motivo = !FINALES.includes(consulta.estado)
    ? `${nombre} sigue sin responder`
    : consulta.estado === "no_puede"
      ? `${nombre} contestó pero a esa hora no puede`
      : consulta.estado === "rechazada"
        ? `${nombre} no pudo contestar (cortó la llamada)`
        : `${nombre} no contestó el teléfono`;
  // Lo que dijo el técnico («en la tarde sí podría») le sirve al agente para la próxima opción.
  const dijo =
    consulta.estado === "no_puede" && consulta.respuesta
      ? ` ${nombre} dijo: «${consulta.respuesta}». Si propone otro horario, búscalo primero.`
      : "";
  const fallidas = [...historial.filter((c) => c.id !== consulta.id), consulta].filter(
    (c) => c.reclamo_id === consulta.reclamo_id && c.estado !== "aceptada",
  );
  const noPudieron = [...new Set(fallidas.map((c) => c.tecnico_id))];
  const fallo = {
    ok: false,
    ...base,
    respuesta_tecnico: consulta.respuesta,
    error: `No se agendó: ${motivo}.`,
  };
  if (fallidas.length >= INTENTOS_ANTES_DE_ESCALAR)
    return { ...fallo, ...(await escalar(agenda, consulta, motivo, fallidas.length, ahora)) };
  const alternativa = await agenda.alternativaALaHora(
    consulta.reclamo_id,
    consulta.inicio,
    noPudieron,
    ahora,
  );
  const ofrecer = alternativa
    ? ` ${alternativa.tecnico}, ${alternativa.cargo}, está libre a esa misma hora: ofrécelo primero y, si la persona acepta, ` +
      `usa agendar_visita con tecnico_id ${alternativa.tecnico_id} y el mismo inicio. Si no, busca`
    : " Busca";
  return {
    ...fallo,
    alternativa,
    para_decir:
      `No se agendó: ${motivo}.${dijo} Discúlpate con la persona, sin culpar al técnico.${ofrecer} de nuevo con buscar_disponibilidad ` +
      `para ofrecer otra hora, o ofrece que un técnico la llame dentro de ${HORAS_PARA_CONTACTAR} horas.`,
  };
}

/**
 * terminarConfirmacion con el historial de llamadas al equipo por ese reclamo (para ofrecer a otro
 * o escalar). Devuelve también la consulta, para la traza; null si no existe.
 */
export async function terminarConHistorial(
  agenda: Agenda,
  consultas: Consultas,
  id: string,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<{ consulta: Consulta; respuesta: RespuestaTool } | null> {
  const lista = await consultas.lista(ahora);
  const consulta = lista.find((c) => c.id === id);
  if (!consulta) return null;
  const historial = lista.filter((c) => c.reclamo_id === consulta.reclamo_id);
  return {
    consulta,
    respuesta: await terminarConfirmacion(agenda, consulta, body, ahora, historial),
  };
}

/**
 * Nadie del equipo pudo confirmar: el caso pasa a la jefatura, que llama a la persona dentro del
 * plazo. Sin teléfono, el agente lo pide y deja el contacto con solicitar_contacto_tecnico.
 */
async function escalar(
  agenda: Agenda,
  consulta: Consulta,
  motivo: string,
  intentos: number,
  ahora: Date,
): Promise<RespuestaTool> {
  const reclamo = await agenda.reclamo(consulta.reclamo_id);
  const porque = `Escalado: ${String(intentos)} llamadas al equipo sin confirmar hora (la última: ${motivo}).`;
  if (!reclamo.telefono_contacto) {
    return {
      escalada: true,
      para_decir:
        `No se agendó: ${motivo}, y ya van ${String(intentos)} intentos con el equipo. Discúlpate con calma y dile que vas a dejar el caso ` +
        `a la jefatura de postventa para que lo llamen dentro de ${HORAS_PARA_CONTACTAR} horas. Pídele un teléfono, léelo de vuelta ` +
        "dígito por dígito y usa solicitar_contacto_tecnico con escalar: true.",
    };
  }
  const { contacto, tecnico, plazo } = await agenda.solicitarContacto(
    reclamo.id,
    { telefono: reclamo.telefono_contacto, motivo: porque, escalar: true },
    ahora,
  );
  return {
    escalada: true,
    contacto_id: contacto.id,
    para_decir:
      `No se agendó: ${motivo}, y ya van ${String(intentos)} intentos con el equipo, así que el caso quedó escalado: ` +
      `${tecnico.nombre}, ${tecnico.cargo}, lo va a llamar al ${contacto.telefono} a más tardar ${plazo} para coordinar la visita. ` +
      "Discúlpate con calma, sin culpar a nadie, y díselo. Si igual prefiere probar otro día, puedes buscar disponibilidad.",
  };
}

/**
 * /tools/responder-consulta: el agente que habla con el técnico registra lo que él respondió.
 * Registrar no termina la llamada: el agente sigue hablando con el técnico.
 */
export async function registrarRespuestaTecnico(
  consultas: Consultas,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<RespuestaTool> {
  const accion = esVerdadero(body.puede) ? "puedo" : "no_puedo";
  const comentario = aTexto(body.comentario).slice(0, 200);
  const c = await consultas.responder(aTexto(body.consulta_id), accion, ahora, comentario);
  if (!c) return errorParaAgente("No existe esa llamada. Despídete del técnico con amabilidad.");
  return {
    ok: true,
    estado: c.estado,
    para_decir:
      c.estado === "aceptada"
        ? "Quedó registrado que va. Sigue la conversación con él: contesta lo que te preguntó, corto; despídete y cuelga solo cuando no tenga más preguntas."
        : "Quedó registrado que no puede. Dile que no se preocupe, que le buscas otra hora; contesta si te preguntó algo y despídete cuando no tenga más que decir.",
  };
}

export const TOOLS: Record<string, Tool> = {
  "/tools/registrar-reclamo": registrarReclamo,
  "/tools/buscar-disponibilidad": buscarDisponibilidad,
  "/tools/agendar-visita": agendarVisita,
  "/tools/solicitar-contacto": solicitarContacto,
  // Solo lee la base de conocimiento del manual del propietario (src/conocimiento/).
  "/tools/consultar-manual": (_agenda, body) => Promise.resolve(consultarManual(body)),
};

/** Ejecuta una tool y convierte los errores de datos en una respuesta que el agente sabe manejar. */
export async function ejecutarTool(
  ruta: string,
  agenda: Agenda,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<RespuestaTool> {
  const tool = TOOLS[ruta];
  if (!tool) return errorParaAgente(`No existe la tool ${ruta}.`);
  try {
    return await tool(agenda, body, ahora);
  } catch (e) {
    if (e instanceof ErrorDeDatos) return errorParaAgente(e.message);
    throw e;
  }
}
