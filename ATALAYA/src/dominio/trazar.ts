// Qué eventos deja en la traza cada acción: las tools del agente, la llamada al técnico y su
// respuesta. Funciones puras: reciben lo que entró y lo que salió y devuelven la cadena de
// eventos (el Durable Object la guarda con Traza.cadena). Así se ve quién decidió cada cosa:
// la IA (clasificó, propuso), una regla (en código, con su texto) o una persona.

import { HORAS_SEGUIMIENTO_INTERNO } from "./agenda.ts";
import type { Cierre } from "./cierre.ts";
import { type Consulta, primerNombre } from "./consultas.ts";
import type { DecisionGarantia } from "./garantias.ts";
import { aTexto, esVerdadero } from "./texto.ts";
import type { NuevoEvento, Regla } from "./traza.ts";
import type { RespuestaTool } from "./tipos.ts";

/** Las reglas de negocio que hoy viven en el código, con el texto que ve la constructora. */
export const REGLAS = {
  confirmarDatos: {
    id: "R-CONFIRMAR-DATOS",
    texto:
      "No se registra un reclamo hasta que el agente lea los datos en voz alta y el cliente diga que están bien (datos_confirmados).",
  },
  urgenciaPorDefecto: {
    id: "R-URGENCIA-DEFECTO",
    texto: "Si la urgencia no es alta, media o baja, queda «media».",
  },
  categoriaPorDefecto: {
    id: "R-CATEGORIA-DEFECTO",
    texto: "Si la categoría no es una de las conocidas, queda «otro».",
  },
  ventanaYEspecialidad: {
    id: "R-AGENDA",
    texto:
      "Urgencia alta: horas desde hoy; media y baja: desde mañana, hasta 14 días. Solo técnicos con la especialidad de la categoría (si nadie la tiene, todo el equipo). Bloques de 2 horas; sábado solo en la mañana.",
  },
  confirmarHora: {
    id: "R-CONFIRMAR-HORA",
    texto:
      "No se agenda hasta que el cliente acepte el día, la hora y quién va (confirmado_por_cliente), y el técnico confirme por teléfono.",
  },
  horaBloqueada: {
    id: "R-HORA-BLOQUEADA",
    texto: "Si el técnico dice que no puede, esa hora no se vuelve a ofrecer.",
  },
  alternativa: {
    id: "R-OTRO-TECNICO",
    texto: "Si el técnico no puede, se ofrece primero a otro técnico libre a esa misma hora.",
  },
  escalar: {
    id: "R-ESCALAR",
    texto: `Tras dos llamadas al equipo sin confirmar hora, queda una solicitud de contacto asignada a la jefatura (seguimiento interno de ${HORAS_SEGUIMIENTO_INTERNO} horas; al cliente no se le promete plazo).`,
  },
  contacto: {
    id: "R-CONTACTO",
    texto: `Si ninguna hora sirve, queda una solicitud de contacto asignada a un técnico de la especialidad (seguimiento interno de ${HORAS_SEGUIMIENTO_INTERNO} horas; al cliente no se le promete plazo).`,
  },
} satisfies Record<string, Regla>;

const NOMBRES_TOOL: Record<string, string> = {
  "/tools/registrar-reclamo": "registrar_reclamo",
  "/tools/buscar-disponibilidad": "buscar_disponibilidad",
  "/tools/agendar-visita": "agendar_visita",
  "/tools/solicitar-contacto": "solicitar_contacto_tecnico",
  "/tools/responder-consulta": "responder_consulta",
  "/tools/consultar-manual": "consultar_manual",
  "/tools/derivar-persona": "derivar_a_persona",
};

export function nombreTool(ruta: string): string {
  return NOMBRES_TOOL[ruta] ?? ruta.replace("/tools/", "");
}

function llamadaTool(ruta: string, r: RespuestaTool, datos: Record<string, unknown> = {}) {
  return {
    actor: "agente_ia",
    tipo: "tool_llamada",
    resumen: `El agente llamó a ${nombreTool(ruta)}${r.ok ? "" : " (no resultó)"}`,
    datos: { tool: nombreTool(ruta), ok: r.ok === true, ...datos },
  } satisfies NuevoEvento;
}

/** Un error devuelto al agente: si es una regla conocida, la nombra. */
function rechazo(r: RespuestaTool): NuevoEvento {
  const error = aTexto(r.error);
  if (error.startsWith("Todavía no registres"))
    return {
      actor: "regla",
      tipo: "regla_aplicada",
      regla: REGLAS.confirmarDatos,
      resumen: "Se pidió confirmar los datos con el cliente antes de registrar",
    };
  if (error.startsWith("Todavía no agendes"))
    return {
      actor: "regla",
      tipo: "regla_aplicada",
      regla: REGLAS.confirmarHora,
      resumen: "Se pidió que el cliente confirme la hora antes de agendar",
    };
  return { actor: "sistema", tipo: "error", resumen: error || "La tool no resultó" };
}

/**
 * Los eventos de una tool del agente del cliente (menos agendar_visita, que pasa por la
 * llamada al técnico: ver eventosDeConsulta y eventosDeRespuesta).
 */
export function eventosDeTool(
  ruta: string,
  body: Record<string, unknown>,
  r: RespuestaTool,
): NuevoEvento[] {
  const reclamo_id = typeof r.reclamo_id === "string" ? r.reclamo_id : null;
  const conReclamo = (e: NuevoEvento): NuevoEvento => ({ reclamo_id, ...e });
  if (!r.ok) return [llamadaTool(ruta, r), rechazo(r)].map(conReclamo);

  if (ruta === "/tools/registrar-reclamo") {
    const pedidaUrgencia = aTexto(body.urgencia).toLowerCase();
    const pedidaCategoria = aTexto(body.categoria).toLowerCase();
    const decision = leerDecision(r.decision);
    const partida = aTexto(body.partida);
    // Con garantía, la urgencia la decide la regla (el evento decision_garantia): la IA solo extrae.
    const eventos: NuevoEvento[] = [
      llamadaTool(ruta, r),
      {
        actor: "agente_ia",
        tipo: "dato_extraido",
        resumen: decision
          ? `La IA extrajo los datos del problema: ${aTexto(r.categoria)}, ${decision.partida.nombre.toLowerCase()}. ` +
            "La urgencia y la garantía las deciden las reglas"
          : `La IA clasificó el problema: ${aTexto(r.categoria)}, urgencia ${aTexto(r.urgencia)}`,
        datos: decision
          ? {
              categoria: r.categoria,
              partida: partida || null,
              riesgos: aTexto(body.riesgos) || null,
              mal_uso: aTexto(body.mal_uso) || null,
              urgencia_propuesta: pedidaUrgencia || null,
              con_diagnostico: Boolean(aTexto(body.diagnostico)),
            }
          : {
              categoria: r.categoria,
              urgencia: r.urgencia,
              con_diagnostico: Boolean(aTexto(body.diagnostico)),
            },
      },
    ];
    if (pedidaCategoria !== r.categoria)
      eventos.push({
        actor: "regla",
        tipo: "regla_aplicada",
        regla: REGLAS.categoriaPorDefecto,
        resumen: `Categoría «${pedidaCategoria || "vacía"}» no reconocida: queda «${aTexto(r.categoria)}»`,
      });
    if (!decision && pedidaUrgencia !== r.urgencia)
      eventos.push({
        actor: "regla",
        tipo: "regla_aplicada",
        regla: REGLAS.urgenciaPorDefecto,
        resumen: `Urgencia «${pedidaUrgencia || "vacía"}» no reconocida: queda «${aTexto(r.urgencia)}»`,
      });
    eventos.push({
      actor: "sistema",
      tipo: "reclamo_registrado",
      resumen: `Reclamo ${reclamo_id ?? ""} registrado con los datos que confirmó el cliente`,
      datos: {
        proyecto: r.proyecto,
        categoria: r.categoria,
        urgencia: r.urgencia,
        resuelto_en_llamada: r.resuelto_en_llamada,
      },
    });
    if (decision) eventos.push(eventoDeDecision(decision));
    if (r.resuelto_en_llamada === true)
      eventos.push({
        actor: "agente_ia",
        tipo: "cierre",
        resumen: "Resuelto en la llamada con la guía del agente: no necesita visita",
      });
    return eventos.map(conReclamo);
  }

  if (ruta === "/tools/buscar-disponibilidad") {
    const opciones = Array.isArray(r.opciones) ? r.opciones.length : 0;
    const pedido = r.dia_pedido as { cuando?: string; motivo?: string } | null;
    const llamada = llamadaTool(ruta, r, { preferencia: aTexto(body.preferencia_horario) || null });
    // Con la solicitud sin aceptar no se busca en la agenda: solo queda anotada la preferencia.
    if (r.preferencia_anotada === true)
      return [
        llamada,
        {
          actor: "sistema" as const,
          tipo: "disponibilidad_consultada" as const,
          resumen:
            "Quedó anotada la hora que prefiere el residente; no se reserva hasta que la constructora acepte",
          datos: { opciones: 0, preferencia_anotada: true },
        },
      ].map(conReclamo);
    const eventos: NuevoEvento[] = [
      llamada,
      {
        actor: "regla",
        tipo: "regla_aplicada",
        regla: REGLAS.ventanaYEspecialidad,
        resumen: pedido?.motivo
          ? `${pedido.cuando ?? "El día pedido"}: ${pedido.motivo}`
          : "Horas filtradas por urgencia y especialidad",
      },
      {
        actor: "sistema",
        tipo: "disponibilidad_consultada",
        resumen: opciones
          ? `${opciones} horas posibles para ofrecer`
          : "Sin horas libres en las próximas dos semanas",
        datos: { opciones, dia_pedido: pedido?.cuando ?? null },
      },
    ];
    return eventos.map(conReclamo);
  }

  if (ruta === "/tools/solicitar-contacto") {
    const eventos: NuevoEvento[] = [
      llamadaTool(ruta, r),
      {
        actor: "regla",
        tipo: "regla_aplicada",
        regla: REGLAS.contacto,
        resumen: `Se asignó a ${primerNombre(aTexto(r.tecnico))} por especialidad`,
      },
      {
        actor: "cliente",
        tipo: "contacto_solicitado",
        resumen: `El cliente prefirió que lo contacten; seguimiento interno hasta ${aTexto(r.seguimiento_interno_hasta)}`,
        datos: { seguimiento_interno_hasta: r.seguimiento_interno_hasta },
      },
    ];
    return eventos.map(conReclamo);
  }

  if (ruta === "/tools/consultar-manual") {
    const [ficha] = Array.isArray(r.fichas) ? (r.fichas as Record<string, unknown>[]) : [];
    // La consulta y la ficha usada mueven la flecha del agente en /manual (pasos-agente.ts).
    const eventos: NuevoEvento[] = [
      llamadaTool(ruta, r, {
        encontradas: r.encontradas,
        consulta: aTexto(body.pregunta) || null,
        ficha: ficha?.id ?? null,
      }),
    ];
    if (ficha)
      eventos.push({
        actor: "agente_ia",
        tipo: "dato_extraido",
        resumen: `El manual del propietario sugiere: «${aTexto(ficha.titulo)}» (${aTexto(ficha.tipo_tipico)})`,
        datos: {
          ficha: ficha.id,
          tipo_tipico: ficha.tipo_tipico,
          urgente: ficha.urgente,
          partida: ficha.partida,
          plazo_legal: ficha.plazo_legal,
        },
      });
    return eventos.map(conReclamo);
  }

  if (ruta === "/tools/derivar-persona") {
    const eventos: NuevoEvento[] = [
      llamadaTool(ruta, r),
      {
        actor: "agente_ia",
        tipo: "contacto_solicitado",
        resumen: `Solicitud de devolución de llamada registrada para una persona de postventa (seguimiento interno de ${HORAS_SEGUIMIENTO_INTERNO} horas)`,
        datos: {
          motivo: aTexto(body.motivo) || null,
          seguimiento_interno_hasta: r.seguimiento_interno_hasta,
          derivacion_id: r.derivacion_id,
        },
      },
    ];
    return eventos.map((e) => ({ reclamo_id: aTexto(body.reclamo_id) || null, ...e }));
  }

  return [llamadaTool(ruta, r)].map(conReclamo);
}

/** La decisión de garantía si viene en la respuesta (src/dominio/garantias.ts); si no, null. */
function leerDecision(valor: unknown): DecisionGarantia | null {
  if (typeof valor !== "object" || valor === null) return null;
  const d = valor as Partial<DecisionGarantia>;
  return d.partida && Array.isArray(d.reglas) && d.responsable ? (d as DecisionGarantia) : null;
}

/** La garantía la decide una regla en código (art. 18 LGUC), no la IA: queda con su texto. */
export function eventoDeDecision(d: DecisionGarantia): NuevoEvento {
  return {
    actor: "regla",
    tipo: "decision_garantia",
    resumen:
      `Garantía ${d.vigente ? "vigente" : "vencida"}: ${d.partida.nombre}, ${d.plazoAnios} años (vence ${d.vence}); ` +
      `responde ${d.responsable.tipo === "propietario" ? "el propietario" : d.responsable.nombre}`,
    regla: {
      id: `R-GARANTIA-${d.tipo.toUpperCase()}`,
      texto: d.reglas.join(" · ") || "Plazos de garantía del art. 18 de la LGUC.",
    },
    datos: {
      partida: d.partida.id,
      tipo: d.tipo,
      vigente: d.vigente,
      vence: d.vence,
      responsable: d.responsable.tipo,
      urgencia: d.urgencia,
      mal_uso: d.malUso.join(",") || null,
    },
  };
}

/** agendar_visita, primer paso: el cliente aceptó una hora y el agente llama al técnico. */
export function eventosDeConsulta(
  body: Record<string, unknown>,
  r: { ok: true; consulta: Consulta } | { ok: false; error: string },
): NuevoEvento[] {
  const ruta = "/tools/agendar-visita";
  const reclamo_id = r.ok ? r.consulta.reclamo_id : null;
  if (!r.ok) {
    const respuesta = { ok: false, error: r.error };
    return [llamadaTool(ruta, respuesta), rechazo(respuesta)];
  }
  const c = r.consulta;
  return [
    { ...llamadaTool(ruta, { ok: true }), reclamo_id },
    {
      reclamo_id,
      actor: "cliente",
      tipo: "visita_propuesta",
      resumen: `El cliente aceptó la hora propuesta con ${primerNombre(c.tecnico)}`,
      regla: esVerdadero(body.confirmado_por_cliente) ? REGLAS.confirmarHora : null,
      datos: { inicio: c.inicio, tecnico_id: c.tecnico_id },
    },
    {
      reclamo_id,
      actor: "agente_ia",
      tipo: "llamada_tecnico",
      resumen: `El agente llama a ${primerNombre(c.tecnico)} para confirmar la hora${c.simulada ? " (contesta simulado: nadie tenía /tecnico abierto)" : ""}`,
      datos: { consulta_id: c.id, tecnico_id: c.tecnico_id, simulada: c.simulada },
    },
  ];
}

/** agendar_visita, segundo paso: qué respondió el técnico y qué se hizo con eso. */
export function eventosDeRespuesta(c: Consulta, r: RespuestaTool): NuevoEvento[] {
  const reclamo_id = c.reclamo_id;
  const nombre = primerNombre(c.tecnico);
  const actor = c.simulada ? "sistema" : "tecnico";
  const datos = { consulta_id: c.id, estado: c.estado, respuesta: c.respuesta };
  if (c.estado === "aceptada") {
    const eventos: NuevoEvento[] = [
      {
        reclamo_id,
        actor,
        tipo: "visita_confirmada",
        resumen: `${nombre} confirmó que puede${c.simulada ? " (simulado)" : ""}`,
        datos,
      },
    ];
    if (r.ok)
      eventos.push({
        reclamo_id,
        actor: "sistema",
        tipo: "visita_agendada",
        resumen: `Visita agendada: ${aTexto(r.cuando)}`,
        datos: { visita_id: r.visita_id, inicio: r.inicio, reagendada: r.reagendada },
      });
    else eventos.push({ reclamo_id, ...rechazo(r) });
    return eventos;
  }
  const motivo =
    c.estado === "no_puede"
      ? "contestó que no puede"
      : c.estado === "rechazada"
        ? "cortó la llamada"
        : "no contestó";
  const eventos: NuevoEvento[] = [
    {
      reclamo_id,
      actor: c.estado === "sin_respuesta" ? "sistema" : actor,
      tipo: "visita_rechazada",
      resumen: `${nombre} ${motivo}: no se agendó y el agente ofrece otra hora`,
      datos,
    },
  ];
  if (c.estado === "no_puede")
    eventos.push({
      reclamo_id,
      actor: "regla",
      tipo: "regla_aplicada",
      regla: REGLAS.horaBloqueada,
      resumen: "Esa hora queda bloqueada para este técnico",
    });
  const alternativa = r.alternativa as { tecnico?: string; tecnico_id?: string } | null | undefined;
  if (r.escalada === true)
    eventos.push({
      reclamo_id,
      actor: "regla",
      tipo: "regla_aplicada",
      regla: REGLAS.escalar,
      resumen: r.contacto_id
        ? "Caso escalado: la jefatura llama al cliente para coordinar"
        : "Caso escalado: falta el teléfono del cliente para que lo llamen",
      datos: { contacto_id: r.contacto_id ?? null },
    });
  else if (alternativa?.tecnico)
    eventos.push({
      reclamo_id,
      actor: "regla",
      tipo: "regla_aplicada",
      regla: REGLAS.alternativa,
      resumen: `Se ofrece a ${primerNombre(alternativa.tecnico)} a esa misma hora`,
      datos: { tecnico_id: alternativa.tecnico_id ?? null },
    });
  return eventos;
}

/** El cierre de la visita: quien fue confirma o corrige lo que dijo el agente (src/dominio/cierre.ts). */
export function eventosDeCierre(c: Cierre): NuevoEvento[] {
  const actor = c.por.tipo;
  const quien = primerNombre(c.por.nombre);
  return [
    {
      reclamo_id: c.reclamo_id,
      actor,
      tipo: "cierre",
      resumen:
        `${quien} cerró la visita: ${c.resuelto ? "resuelto" : "no quedó resuelto, se reabre"}` +
        (c.acierto ? "; el agente acertó" : `; corrigió ${String(c.correcciones.length)} dato(s)`),
      datos: {
        cierre_id: c.id,
        resuelto: c.resuelto,
        acierto: c.acierto,
        causa: c.causa,
        categoria: c.categoria,
        partida: c.partida?.nombre ?? null,
      },
    },
    ...c.correcciones.map((k): NuevoEvento => ({
      reclamo_id: c.reclamo_id,
      actor,
      tipo: "correccion",
      resumen: `${quien} corrigió ${k.campo}: «${k.agente ?? "—"}» → «${k.corregido}»`,
      datos: { campo: k.campo, agente: k.agente, corregido: k.corregido },
    })),
  ];
}

/** /tools/responder-consulta: el agente del técnico registra lo que entendió de su respuesta. */
export function eventoRespuestaTecnico(
  c: Consulta | null,
  body: Record<string, unknown>,
): NuevoEvento {
  const puede = esVerdadero(body.puede);
  return {
    reclamo_id: c?.reclamo_id ?? null,
    actor: "agente_ia",
    tipo: "dato_extraido",
    resumen: `El agente del técnico registró: ${puede ? "puede" : "no puede"}`,
    datos: {
      tool: "responder_consulta",
      consulta_id: aTexto(body.consulta_id),
      puede,
      comentario: aTexto(body.comentario).slice(0, 200) || null,
    },
  };
}
