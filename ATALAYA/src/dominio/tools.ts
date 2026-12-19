// Las tools que llama el agente de ElevenLabs. Cada respuesta trae un campo
// `para_decir` con el texto listo para que el agente lo diga con sus palabras.
// El `para_decir` solo comunica hechos respaldados por la operación que terminó bien, y distingue
// lo registrado (quedó en el sistema) de lo recibido por una persona y de lo que está en atención.
// Nunca promete plazos, visitas no confirmadas, reparaciones, cobertura, pagos ni compensaciones.

import { consultarManual } from "../conocimiento/tool.ts";
import { type Agenda, ErrorDeDatos } from "./agenda.ts";
import { type Consulta, type Consultas, FINALES, primerNombre } from "./consultas.ts";
import { type DecisionGarantia, correspondeVisita } from "./garantias.ts";
import { type Accion, ErrorDePermiso, exigirPermiso } from "./gobernanza.ts";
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
        `Este reclamo ya estaba registrado en esta llamada con el folio ${numero}; no se creó otro. ` +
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
      ? `Aviso registrado con el folio ${numero} como resuelto en la llamada; no hace falta visita. ` +
        "Dile que si vuelve a pasar llame de nuevo citando ese folio."
      : `Aviso registrado con el folio ${numero}. ${avisoRegistrado(numero)} ${aviso ? `${aviso.frase} ` : ""}${d ? queDecirDeLaGarantia(d) : "Después pregunta qué día le acomoda y busca disponibilidad para la visita de inspección."}`,
    // La regla de patrones que se usó (la traza la anota como regla aplicada).
    ...(aviso ? { patron: aviso.regla } : {}),
  };
};

/** Lo que se dice apenas queda guardado el caso: el folio y que todavía no hay visita confirmada. */
function avisoRegistrado(numero: string): string {
  return (
    `Díselo así: «Registré tu aviso con el folio ${numero}». Si te contó cuándo puede recibir la visita y lo anotaste ` +
    "en la descripción, agrega «Dejé anotada tu disponibilidad». Y aclara: «Por ahora no hay una visita confirmada»."
  );
}

function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Lo que el agente dice según las reglas de garantía. Es una evaluación preliminar: nunca una
 * aceptación ni un rechazo definitivo (la cobertura la confirma la revisión), y no culpa a nadie.
 */
function queDecirDeLaGarantia(d: DecisionGarantia): string {
  const garantia = `${d.partida.nombre}, plazo legal de ${d.plazoAnios} años`;
  if (!d.vigente)
    return (
      `Evaluación preliminar de garantía (${garantia}): según las fechas registradas, el plazo para reclamar venció el ${fechaLarga(d.vence)}, ` +
      "así que, según lo que contó, podría no estar cubierto; queda registrado para revisión. " +
      `Explícaselo con respeto, sin culpar a nadie y sin presentarlo como un rechazo definitivo: ${d.consejo ?? ""}. ` +
      "No busques horario ni agendes."
    );
  if (!correspondeVisita(d))
    return (
      "Evaluación preliminar de garantía: según lo que contó, podría no estar cubierto; queda registrado para revisión. " +
      `${mayuscula(d.consejo ?? "")}. ` +
      "Explícaselo con respeto y sin juicio, como un consejo, sin atribuir culpa ni hacerla sentir culpable, " +
      "y sin presentarlo como un rechazo definitivo. " +
      "Dile que si después de eso sigue igual, llame de nuevo citando el folio. No busques horario ni agendes."
    );
  const quien =
    d.responsable.tipo === "subcontratista"
      ? `la visita de inspección la haría ${d.responsable.nombre}, la empresa que instaló esa partida, y la inmobiliaria sigue a cargo del reclamo` +
        (d.responsable.contacto ? `; si se agenda, va ${primerNombre(d.responsable.contacto)}` : "")
      : "la visita de inspección la haría el equipo de postventa";
  return (
    `Cobertura preliminar (${garantia}, vigente hasta el ${fechaLarga(d.vence)} según las reglas): queda pendiente de revisión; ${quien}. ` +
    "Díselo en una frase, sin prometer cobertura, reparación ni plazos: la cobertura la confirma la revisión. " +
    "Después pregunta qué día le acomoda para buscar disponibilidad."
  );
}

/** Una solicitud registrada no es una solicitud recibida ni en atención: que el agente no lo confunda. */
const SIN_ACUSE =
  "No hay confirmación de que ya la haya recibido: no digas que la vio ni que la está atendiendo, " +
  "y no prometas cuándo lo va a llamar ni un plazo de respuesta o de solución.";

const COMO_AGENDAR =
  "Antes de agendar, repite el día, la hora y quién va, y espera que la persona diga que sí. " +
  "Para agendar usa exactamente el tecnico_id y el inicio de la opción elegida, con confirmado_por_cliente: true.";
const OFRECER_CONTACTO =
  "Además ofrece la otra opción: dejar registrada una solicitud para que un técnico lo contacte y coordine un horario " +
  "(tool solicitar_contacto_tecnico, con el teléfono confirmado dígito por dígito), sin prometer cuándo lo van a llamar.";
const SIN_RESERVA =
  "Son horas libres, no reservadas: ninguna visita queda confirmada hasta que agendar_visita lo confirme.";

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
        `${SIN_RESERVA} ${OFRECER_CONTACTO} ${COMO_AGENDAR}`,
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
      `${SIN_RESERVA} Si ninguna le sirve, busca otro día con fecha_preferida u ` +
      `ofrece dejar registrada una solicitud de contacto con un técnico (solicitar_contacto_tecnico), sin prometer cuándo lo llaman. ${COMO_AGENDAR}`,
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
    // Solo lo que respalda la reserva guardada: la visita de inspección. La cobertura y la
    // solución las define la revisión, así que no se prometen.
    para_decir:
      `${reagendada ? "Quedó reagendada" : "Quedó confirmada"} la visita de inspección para ${cuando}, con una ventana de dos horas: ` +
      `va ${tecnico.nombre}, ${tecnico.cargo}${tecnico.empresa ? ` de ${tecnico.empresa}` : ""}. ` +
      "El técnico va a evaluar el problema. La cobertura y el tipo de solución siguen pendientes de revisión. " +
      "Díselo con esas palabras; no prometas reparación, cobertura, pagos ni plazos de solución.",
  };
};

const solicitarContacto: Tool = async (agenda, body, ahora) => {
  const { contacto, tecnico } = await agenda.solicitarContacto(body.reclamo_id, body, ahora);
  return {
    ok: true,
    contacto_id: contacto.id,
    reclamo_id: contacto.reclamo_id,
    tecnico: tecnico.nombre,
    cargo: tecnico.cargo,
    empresa: tecnico.empresa ?? null,
    telefono: contacto.telefono,
    // Vencimiento del seguimiento interno: no se le dice al cliente.
    seguimiento_interno_hasta: contacto.plazo,
    escalado: Boolean(contacto.escalado),
    para_decir:
      `Quedó registrada la solicitud de contacto para coordinar, con el teléfono ${contacto.telefono}, asignada a ` +
      `${tecnico.nombre}, ${tecnico.cargo}${tecnico.empresa ? ` de ${tecnico.empresa}` : ""}; el detalle del reclamo quedó asociado a la solicitud. ` +
      `Dile que quedó registrada y a quién quedó asignada. ${SIN_ACUSE}`,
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
  const negado = permisoDeTool("/tools/agendar-visita");
  if (negado) return { ok: false, error: aTexto(negado.error) };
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
    "Hubo un problema técnico en el sistema y no hay confirmación de que la operación haya quedado registrada. " +
    "No inventes folios, números de reclamo, horarios ni nombres, y no digas que algo quedó registrado o agendado. " +
    "Discúlpate con naturalidad e intenta una vez más. Si vuelve a fallar, ofrece un canal humano: usa derivar_a_persona " +
    "para dejar registrada una devolución de llamada de una persona de postventa (di que quedó registrada solo si esa tool responde ok: true). " +
    "Si eso también falla, pídele que vuelva a llamar más tarde a este mismo número de postventa, sin prometer plazos.",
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
      "para ofrecer otra hora, o ofrece dejar registrada una solicitud para que un técnico la contacte y coordine " +
      "(solicitar_contacto_tecnico), sin prometer cuándo.",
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
 * Nadie del equipo pudo confirmar: queda registrada una solicitud de contacto asignada a la
 * jefatura (con vencimiento interno, sin plazo prometido al cliente). Sin teléfono, el agente lo
 * pide y deja el contacto con solicitar_contacto_tecnico.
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
        `No se agendó: ${motivo}, y ya van ${String(intentos)} intentos con el equipo. Discúlpate con calma, sin culpar a nadie, ` +
        "y dile que vas a dejar registrado el caso para la jefatura de postventa, sin prometer cuándo la contactan. " +
        "Pídele un teléfono, léelo de vuelta dígito por dígito y usa solicitar_contacto_tecnico con escalar: true.",
    };
  }
  const { contacto, tecnico } = await agenda.solicitarContacto(
    reclamo.id,
    { telefono: reclamo.telefono_contacto, motivo: porque, escalar: true },
    ahora,
  );
  return {
    escalada: true,
    contacto_id: contacto.id,
    para_decir:
      `No se agendó: ${motivo}, y ya van ${String(intentos)} intentos con el equipo, así que el caso quedó escalado: ` +
      `${tecnico.nombre}, ${tecnico.cargo}, tiene asignada la solicitud de contacto al ${contacto.telefono} para coordinar la visita. ` +
      `Discúlpate con calma, sin culpar a nadie, y dile que el caso quedó registrado para la jefatura. ${SIN_ACUSE} ` +
      "Si igual prefiere probar otro día, puedes buscar disponibilidad.",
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
  let c: Consulta | null;
  try {
    c = await consultas.responder(aTexto(body.consulta_id), accion, ahora, comentario);
  } catch (e) {
    if (!(e instanceof ErrorDePermiso)) throw e;
    return errorParaAgente(`${e.message} Dile al técnico que postventa lo va a llamar.`);
  }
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

/** La acción de la tabla de permisos (Gobernanza) que cubre cada tool del agente. */
const ACCION_DE_TOOL: Partial<Record<string, Accion>> = {
  "/tools/registrar-reclamo": "registrar_caso",
  "/tools/buscar-disponibilidad": "coordinar_visita",
  "/tools/agendar-visita": "coordinar_visita",
  "/tools/solicitar-contacto": "coordinar_visita",
};

/**
 * Revisa la tabla de permisos antes de una tool del agente. Devuelve null si el agente puede.
 * Si no puede, devuelve lo que el agente le dice al cliente.
 * Motivo: la tabla es el harness del agente. Una casilla que la jefatura apaga en Gobernanza
 * apaga la tool en la próxima llamada, sin deploy.
 */
export function permisoDeTool(ruta: string): RespuestaTool | null {
  const accion = ACCION_DE_TOOL[ruta];
  if (!accion) return null;
  try {
    exigirPermiso("agente", accion);
    return null;
  } catch (e) {
    if (!(e instanceof ErrorDePermiso)) throw e;
    return errorParaAgente(
      `La jefatura no habilitó esta acción para el agente (${e.message}). Discúlpate con calma y ofrece que una persona de postventa lo llame.`,
    );
  }
}

/** Ejecuta una tool y convierte los errores de datos en una respuesta que el agente sabe manejar. */
export async function ejecutarTool(
  ruta: string,
  agenda: Agenda,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<RespuestaTool> {
  const tool = TOOLS[ruta];
  if (!tool) return errorParaAgente(`No existe la tool ${ruta}.`);
  const negado = permisoDeTool(ruta);
  if (negado) return negado;
  try {
    return await tool(agenda, body, ahora);
  } catch (e) {
    if (e instanceof ErrorDeDatos) return errorParaAgente(e.message);
    throw e;
  }
}
