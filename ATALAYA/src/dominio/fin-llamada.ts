// El cierre de una llamada no implica la resolución del reclamo. Cuando llega el webhook
// post-llamada se clasifica cómo terminó (el cliente colgó, el agente cerró, límite de duración,
// silencio, falla técnica) y, por reglas y sin IA, se decide qué queda pendiente mirando la traza
// de esa conversación y el estado del reclamo vinculado:
//   - una emergencia abierta y la llamada cortada (o sin nada en curso): tarea urgente;
//   - un reclamo sin visita, derivación ni resolución en la llamada: sigue abierto, con su tarea;
//   - sin reclamo, pero con intentos (registrar fallido, datos inválidos, error de tool) o una
//     desconexión: tarea para recontactar (si no hay número, queda para revisión);
//   - broma, abuso, manipulación o fuera de alcance cerrados por el agente sin datos: sin tarea.
// Todo queda en un evento `llamada_terminada` sin datos personales; el número que llamó solo
// entra a la tarea, para poder recontactar.

import type { Agenda } from "./agenda.ts";
import type { Derivaciones } from "./derivaciones.ts";
import type { PostLlamada, Termino } from "./postllamada.ts";
import type { Tarea, Tareas } from "./tareas.ts";
import { aTexto } from "./texto.ts";
import type { Evento, Regla } from "./traza.ts";
import type { Trazador } from "./trazador.ts";

type CodigoTermino =
  | "cliente_colgo"
  | "agente_cerro"
  | "limite_duracion"
  | "silencio"
  | "error_tecnico"
  | "desconocido";

export interface MotivoTermino {
  codigo: CodigoTermino;
  texto: string;
  /** El motivo que dio el agente con cerrar_llamada (evento `cierre_llamada`), si lo dio. */
  cierre: string | null;
}

const TEXTOS: Record<CodigoTermino, string> = {
  cliente_colgo: "El cliente colgó",
  agente_cerro: "El agente cerró la llamada",
  limite_duracion: "Se alcanzó la duración máxima de la llamada",
  silencio: "Se cortó por silencio: nadie respondió",
  error_tecnico: "Se cortó por un error técnico o una desconexión",
  desconocido: "ElevenLabs no informó un motivo reconocible",
};

/** Motivos de cierre del agente que, sin datos registrados, no dejan tarea. */
const CIERRES_SIN_TAREA = new Set(["broma", "abuso", "manipulacion", "fuera_de_alcance"]);

const REGLA_FIN_LLAMADA: Regla = {
  id: "R-FIN-LLAMADA",
  texto:
    "El cierre de una llamada no implica la resolución del reclamo. Emergencia abierta con la llamada cortada: tarea urgente. Reclamo sin visita, derivación ni resolución en la llamada: sigue abierto, con tarea. Sin reclamo pero con intentos o una desconexión: tarea para recontactar. Broma, abuso, manipulación o fuera de alcance cerrados por el agente sin datos: sin tarea.",
};

/**
 * Cómo terminó. `termination_reason` es texto libre (ElevenLabs no publica sus valores), así que
 * se lee por patrones y lo que no calza queda «desconocido». El cierre del agente manda.
 */
export function clasificarTermino(t: Termino, cierre: { motivo: string } | null): MotivoTermino {
  const de = (codigo: CodigoTermino): MotivoTermino => ({
    codigo,
    texto: TEXTOS[codigo],
    cierre: null,
  });
  if (cierre)
    return {
      codigo: "agente_cerro",
      texto: `${TEXTOS.agente_cerro} (motivo: ${cierre.motivo || "sin motivo"})`,
      cierre: cierre.motivo || null,
    };
  const r = t.razon.toLowerCase();
  if (t.estado === "failed" || t.error || t.resultado_llamada === "failed")
    return de("error_tecnico");
  if (/max(imum)?[\s_-]*(call[\s_-]*)?duration|duraci[oó]n m[aá]xima|time limit/.test(r))
    return de("limite_duracion");
  if (/silen|inactiv|no (user )?(input|response)/.test(r)) return de("silencio");
  if (
    /\b(1006|1011)\b|error|fail|abnormal|network|websocket|unexpected|timed? ?out|connection (lost|closed)/.test(
      r,
    )
  )
    return de("error_tecnico");
  if (t.end_call || /end[_ ]call|agent (ended|hung)|guardrail/.test(r)) return de("agente_cerro");
  if (/client|user|caller|remote party|hang|hung|colg/.test(r)) return de("cliente_colgo");
  return de("desconocido");
}

/** Lo que importa del reclamo vinculado para saber si quedó encaminado. */
export interface EstadoReclamo {
  id: string;
  urgencia: string;
  resuelto_en_llamada: boolean;
  con_visita: boolean;
  /** Hay una solicitud de contacto de un técnico o una derivación a una persona. */
  derivado: boolean;
  telefono: string | null;
}

/** El estado del reclamo en la agenda; null si no existe (p. ej. el demo se reinició). */
export async function estadoDeReclamo(
  agenda: Agenda,
  derivaciones: Derivaciones,
  id: string,
  ahora: Date,
): Promise<EstadoReclamo | null> {
  let reclamo;
  try {
    reclamo = await agenda.reclamo(id);
  } catch {
    return null;
  }
  const { visitas, contactos } = await agenda.estado(ahora, 0);
  return {
    id: reclamo.id,
    urgencia: reclamo.urgencia,
    resuelto_en_llamada: reclamo.resuelto_en_llamada,
    con_visita: visitas.some((v) => v.reclamo_id === id),
    derivado:
      contactos.some((c) => c.reclamo_id === id) ||
      (await derivaciones.lista()).some((d) => d.reclamo_id === id),
    telefono: reclamo.telefono_contacto,
  };
}

type CasoPendiente =
  | "nada_pendiente"
  | "cerrada_sin_datos"
  | "cortada_antes_de_registrar"
  | "reclamo_abierto"
  | "emergencia_sin_confirmar";

type NuevaTarea = Pick<Tarea, "clave" | "tipo" | "datos" | "responsable" | "siguiente_paso"> & {
  vence: Date;
};

export interface Pendiente {
  caso: CasoPendiente;
  texto: string;
  emergencia: boolean;
  intentos: number;
  tarea: NuevaTarea | null;
}

interface EntradaPendiente {
  conversacion_id: string;
  motivo: MotivoTermino;
  /** Los eventos de la conversación y, si lo hay, de su reclamo (de esta y otras llamadas). */
  eventos: Evento[];
  reclamo_id: string | null;
  reclamo: EstadoReclamo | null;
  telefono: string | null;
  ahora: Date;
}

const RECONTACTAR_H = 2;
const REVISAR_RECLAMO_H = 24;
const EMERGENCIA_MIN = 10;

/**
 * Intentos que no terminaron en reclamo: cada tool fallida (error de tool, datos inválidos o sin
 * confirmar) o cada llamado a registrar_reclamo, más uno si la ficha en vivo alcanzó a anotar
 * datos del problema (solo qué campos, nunca los valores). Una tool cuenta una vez, aunque deje
 * también su evento de error o de regla.
 */
function contarIntentos(eventos: Evento[]): number {
  const tools = eventos.filter(
    (e) =>
      e.tipo === "tool_llamada" && (e.datos.ok === false || e.datos.tool === "registrar_reclamo"),
  ).length;
  const ficha = eventos.some(
    (e) => e.tipo === "dato_extraido" && typeof e.datos.campos === "string",
  );
  return tools + (ficha ? 1 : 0);
}

/** Qué queda pendiente al terminar la llamada. Determinista: solo reglas sobre la traza. */
function decidirPendiente(e: EntradaPendiente): Pendiente {
  const ev = e.eventos;
  const hay = (tipo: Evento["tipo"]) => ev.some((x) => x.tipo === tipo);
  const intentos = contarIntentos(ev);
  const { motivo, reclamo } = e;
  const corteTecnico = motivo.codigo === "error_tecnico" || motivo.cierre === "falla_tecnica";
  const corte =
    motivo.codigo !== "agente_cerro" ||
    motivo.cierre === "falla_tecnica" ||
    motivo.cierre === "limite";
  const filtroDeRiesgo = ev.some(
    (x) =>
      x.tipo === "filtro_aplicado" && (x.datos.ruta === "emergencia" || Boolean(x.datos.riesgo)),
  );
  const emergencia =
    hay("alerta_emergencia") ||
    ev.some((x) => x.tipo === "filtro_aplicado" && x.datos.ruta === "emergencia") ||
    (reclamo?.urgencia === "alta" && filtroDeRiesgo);
  const conVisita =
    reclamo?.con_visita === true || hay("visita_agendada") || hay("visita_confirmada");
  const derivado =
    reclamo?.derivado === true || hay("contacto_solicitado") || hay("solicitud_constructora");
  // Lo que dijo el agente al cerrar («resuelto_en_llamada») no basta: manda el reclamo.
  const resuelto =
    reclamo?.resuelto_en_llamada === true ||
    ev.some((x) => x.tipo === "reclamo_registrado" && x.datos.resuelto_en_llamada === true);
  const encaminado = conVisita || derivado || resuelto;
  const id = e.reclamo_id;
  const fin = motivo.texto.toLowerCase();
  const base = { emergencia, intentos };
  const vence = (ms: number) => new Date(e.ahora.getTime() + ms);
  const datos = { conversacion_id: e.conversacion_id, reclamo_id: id, motivo: motivo.codigo };

  if (emergencia && (corte || !encaminado)) {
    const tel = reclamo?.telefono ?? e.telefono;
    return {
      ...base,
      caso: "emergencia_sin_confirmar",
      texto: `Emergencia abierta${id ? ` (${id})` : ""} y la llamada terminó así: tarea urgente para que una persona confirme`,
      tarea: {
        clave: `fin_llamada:emergencia:${id ?? e.conversacion_id}`,
        tipo: "seguimiento",
        datos: { ...datos, urgente: true, telefono: tel, sin_contacto: !tel },
        responsable: "jefatura",
        siguiente_paso: `Urgente: había una emergencia abierta${id ? ` (reclamo ${id})` : ""} y la llamada terminó (${fin}). Una persona debe llamar ya${tel ? ` al ${tel}` : " (no hay número: revisar la conversación en ElevenLabs)"} para confirmar que el residente está a salvo y que el protocolo sigue en curso`,
        vence: vence(EMERGENCIA_MIN * 60_000),
      },
    };
  }

  if (id) {
    if (encaminado)
      return {
        ...base,
        caso: "nada_pendiente",
        texto: `El reclamo ${id} quedó ${conVisita ? "con visita confirmada" : derivado ? "derivado a una persona" : "resuelto en la llamada"}: sin tarea nueva`,
        tarea: null,
      };
    return {
      ...base,
      caso: "reclamo_abierto",
      texto: `El reclamo ${id} sigue abierto: sin visita confirmada, derivación ni resolución en la llamada. El fin de la llamada no lo resuelve`,
      tarea: {
        clave: `fin_llamada:reclamo:${id}`,
        tipo: "seguimiento",
        datos: { ...datos, urgente: false, telefono: reclamo?.telefono ?? e.telefono },
        responsable: "ejecutivo",
        siguiente_paso: `El reclamo ${id} sigue abierto: la llamada terminó (${fin}) sin visita confirmada, derivación ni resolución. Coordinar la visita con el residente; el fin de la llamada no lo resuelve`,
        vence: vence(REVISAR_RECLAMO_H * 3600_000),
      },
    };
  }

  if (motivo.cierre && CIERRES_SIN_TAREA.has(motivo.cierre))
    return {
      ...base,
      caso: "cerrada_sin_datos",
      texto: `El agente cerró por «${motivo.cierre}» sin datos registrados: sin tarea`,
      tarea: null,
    };
  if (derivado)
    return {
      ...base,
      caso: "nada_pendiente",
      texto: "Sin reclamo, pero quedó una derivación a una persona: ese es el seguimiento",
      tarea: null,
    };
  if (intentos || corteTecnico) {
    const tel = e.telefono;
    return {
      ...base,
      caso: "cortada_antes_de_registrar",
      texto: `Llamada cortada antes de registrar (${intentos} intento(s) sin reclamo${corteTecnico ? ", con falla técnica" : ""}): tarea para recontactar${tel ? "" : "; no hay número, queda para revisión"}`,
      tarea: {
        clave: `fin_llamada:conversacion:${e.conversacion_id}`,
        tipo: "seguimiento",
        datos: { ...datos, urgente: false, telefono: tel, sin_contacto: !tel, intentos },
        responsable: "ejecutivo",
        siguiente_paso: tel
          ? `Llamada cortada antes de registrar: recontactar al ${tel} (${fin})`
          : `Llamada cortada antes de registrar: recontactar. No hay número de contacto en el webhook: queda para revisión (buscar la conversación ${e.conversacion_id} en ElevenLabs)`,
        vence: vence(RECONTACTAR_H * 3600_000),
      },
    };
  }
  return {
    ...base,
    caso: "nada_pendiente",
    texto: "Sin reclamo ni intentos de registrar: nada pendiente",
    tarea: null,
  };
}

export interface DepsFin {
  reclamoDeConsulta: (id: string) => Promise<string | null>;
  estadoReclamo: (id: string) => Promise<EstadoReclamo | null>;
}

const FUENTE = "fin_llamada";

/**
 * El webhook post-llamada completo: duración y costos (Trazador.postLlamada) y, para las
 * llamadas con clientes, el motivo de término y lo pendiente. Idempotente: un webhook repetido no
 * repite el evento ni la tarea (la tarea, además, lleva clave).
 */
export async function registrarFinDeLlamada(
  trazador: Trazador,
  tareas: Tareas,
  datos: PostLlamada,
  deps: DepsFin,
  ahora: Date,
) {
  const r = await trazador.postLlamada(datos, deps.reclamoDeConsulta, ahora);
  if (trazador.esAgenteTecnico(datos.agente_id)) return r;
  // Se llena dentro de `seguro` (una falla de la traza no corta la respuesta al webhook).
  const salida: {
    fin: { motivo: CodigoTermino; pendiente: CasoPendiente; tarea: string | null } | null;
  } = { fin: null };
  await trazador.seguro(async () => {
    const traza = trazador.traza;
    const conv = datos.conversacion_id;
    const ids = new Set([conv, await traza.propia(conv)]);
    const todos = await traza.todos();
    const deLaLlamada = (x: Evento) => x.conversacion_id !== null && ids.has(x.conversacion_id);
    if (todos.some((x) => deLaLlamada(x) && x.datos.fuente === FUENTE)) return;
    const cierreEv = todos.findLast((x) => deLaLlamada(x) && x.tipo === "cierre_llamada");
    const cierre = cierreEv ? { motivo: aTexto(cierreEv.datos.motivo) } : null;
    const motivo = clasificarTermino(datos.termino, cierre);
    const reclamoId =
      aTexto(cierreEv?.datos.reclamo_id) ||
      (await traza.reclamoDeConversacion(conv)) ||
      todos.find((x) => deLaLlamada(x) && x.reclamo_id)?.reclamo_id ||
      null;
    const eventos = todos.filter(
      (x) => deLaLlamada(x) || (reclamoId && x.reclamo_id === reclamoId),
    );
    const pendiente = decidirPendiente({
      conversacion_id: conv,
      motivo,
      eventos,
      reclamo_id: reclamoId,
      reclamo: reclamoId ? await deps.estadoReclamo(reclamoId) : null,
      telefono: datos.telefono,
      ahora,
    });
    const tarea = pendiente.tarea ? (await tareas.programar(pendiente.tarea, ahora)).tarea : null;
    const causa = todos.findLast(
      (x) =>
        deLaLlamada(x) &&
        x.tipo === "llamada_terminada" &&
        x.datos.fuente === "elevenlabs_post_llamada",
    );
    await traza.registrar(
      {
        actor: "regla",
        tipo: "llamada_terminada",
        conversacion_id: conv,
        reclamo_id: reclamoId,
        regla: REGLA_FIN_LLAMADA,
        disparado_por: causa?.id ?? null,
        resumen: `${motivo.texto}. ${pendiente.texto}${tarea ? ` (${tarea.id}, ${tarea.responsable})` : ""}`,
        // Sin el número: solo si había cómo recontactar.
        datos: {
          fuente: FUENTE,
          motivo_termino: motivo.codigo,
          cierre_motivo: motivo.cierre,
          razon_elevenlabs: datos.termino.razon || null,
          estado_elevenlabs: datos.termino.estado,
          error_elevenlabs: datos.termino.error,
          exito: datos.exito,
          pendiente: pendiente.caso,
          emergencia: pendiente.emergencia,
          intentos: pendiente.intentos,
          tarea_id: tarea?.id ?? null,
          con_contacto: Boolean(datos.telefono),
        },
      },
      ahora,
    );
    salida.fin = { motivo: motivo.codigo, pendiente: pendiente.caso, tarea: tarea?.id ?? null };
  }, ahora);
  return salida.fin ? { ...r, fin: salida.fin } : r;
}
