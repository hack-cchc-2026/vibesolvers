// El paso de la visita en /llamada?prueba: hace lo mismo que el agente con la preferencia del
// guion (VISITA_DEL_GUION). Si el caso depende de la constructora, solo queda anotada la
// preferencia; si no, busca la hora del guion y llama al técnico para confirmarla.

import {
  CONSULTA_PRUEBA,
  HORA_LLAMADA_DE_PRUEBA,
  RECLAMO_PRUEBA,
  reclamoDePrueba,
  VISITA_DEL_GUION,
} from "../datos/demo.ts";
import type { Agenda } from "../dominio/agenda.ts";
import type { Consulta, Consultas } from "../dominio/consultas.ts";
import { proximoDiaHabil } from "../dominio/telefono.ts";
import { partesLocales } from "../dominio/tiempo.ts";
import type { RespuestaTool, Tecnico } from "../dominio/tipos.ts";

interface Deps {
  agenda: Agenda;
  tool: (ruta: string, body: Record<string, unknown>) => Promise<RespuestaTool>;
}

/**
 * El paso del reclamo en /llamada?prueba, como el agente: antes de registrar, busca en el manual
 * lo que contó el cliente.
 * Motivo: manda el id de la llamada como conversation_id, igual que ElevenLabs. La traza une
 * cada prueba a su reclamo y varias pruebas a la vez no se mezclan.
 */
export async function reclamoDelGuion(tool: Deps["tool"], conversation_id: string): Promise<void> {
  await tool("/tools/consultar-manual", { ...CONSULTA_PRUEBA, conversation_id });
  await tool("/tools/registrar-reclamo", { ...RECLAMO_PRUEBA, conversation_id });
}

/** El cuerpo de agendar_visita con la hora del guion, o si quedó anotada la preferencia. */
async function visitaDelGuion(
  d: Deps,
  reclamoId: string,
  conversacionId: string,
  ahora: Date,
): Promise<
  | { tipo: "pendiente" }
  | { tipo: "sin_horas" }
  | {
      tipo: "agendar";
      body: {
        reclamo_id: string;
        tecnico_id: string;
        inicio: string;
        confirmado_por_cliente: true;
        conversation_id: string;
      };
    }
> {
  const { fecha, preferencia, hora } = VISITA_DEL_GUION;
  const buscada = await d.tool("/tools/buscar-disponibilidad", {
    reclamo_id: reclamoId,
    fecha_preferida: fecha,
    preferencia_horario: preferencia,
    hora_preferida: hora,
    // Con N llamadas a la vez, cada tool dice de qué llamada viene (la traza la une a su reclamo).
    conversation_id: conversacionId,
  });
  if (buscada.preferencia_anotada === true) return { tipo: "pendiente" };
  const { opciones } = await d.agenda.disponibilidad(reclamoId, preferencia, ahora, { fecha });
  const opcion =
    opciones.find((o) => partesLocales(new Date(o.inicio)).hora === hora) ?? opciones[0];
  if (!opcion) return { tipo: "sin_horas" };
  return {
    tipo: "agendar",
    body: {
      reclamo_id: reclamoId,
      tecnico_id: opcion.tecnico_id,
      inicio: opcion.inicio,
      confirmado_por_cliente: true,
      conversation_id: conversacionId,
    },
  };
}

interface DepsSimulacion extends Deps {
  llamada: (id: string) => Promise<{ prueba: boolean } | null>;
  iniciar: (
    body: Record<string, unknown>,
  ) => Promise<{ ok: true; consulta: Consulta } | { ok: false; error: string }>;
}

/**
 * Modo prueba de /llamada: el cliente del guion pide la hora de VISITA_DEL_GUION y el agente llama
 * al técnico.
 * Motivo: usa el reclamo de esta llamada, no el último del sistema. Puede haber varias a la vez.
 */
export async function simularVisitaDelGuion(
  d: DepsSimulacion,
  llamada: { id: string; reclamo: string | null },
  ahora: Date,
) {
  if (!(await d.llamada(llamada.id))?.prueba)
    return { ok: false as const, error: "Solo en llamadas de prueba" };
  if (!llamada.reclamo) return { ok: false as const, error: "Esta llamada no tiene reclamo" };
  const v = await visitaDelGuion(d, llamada.reclamo, llamada.id, ahora);
  if (v.tipo === "pendiente") return { ok: true as const, pendiente: true as const };
  if (v.tipo === "sin_horas") return { ok: false as const, error: "Sin horas" };
  const r = await d.iniciar(v.body);
  return r.ok
    ? { ok: true as const, pendiente: false as const, consulta: r.consulta, body: v.body }
    : r;
}

/**
 * Botón «Llamada de prueba» de /tecnico: el agente llama al técnico por una visita de ejemplo
 * (el próximo día hábil a las 11), sin cliente en línea y sin agendar nada.
 */
export async function llamadaDeEjemplo(
  consultas: Consultas,
  equipo: readonly Tecnico[],
  quien: string,
  agente: string,
  ahora: Date,
) {
  const tecnico = equipo.find((t) => t.id === quien) ?? equipo[0];
  if (!tecnico) return null;
  const inicio = proximoDiaHabil(ahora, HORA_LLAMADA_DE_PRUEBA);
  await consultas.enLinea(quien, ahora);
  return consultas.crear({ tecnico, reclamo: reclamoDePrueba(ahora), inicio, agente }, ahora);
}
