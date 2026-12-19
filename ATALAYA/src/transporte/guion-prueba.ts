// El paso de la visita en /llamada?prueba: hace lo mismo que el agente con la preferencia del
// guion (VISITA_DEL_GUION). Si el caso depende de la constructora, solo queda anotada la
// preferencia; si no, busca la hora del guion y llama al técnico para confirmarla.

import { HORA_LLAMADA_DE_PRUEBA, reclamoDePrueba, VISITA_DEL_GUION } from "../datos/demo.ts";
import type { Agenda } from "../dominio/agenda.ts";
import type { Consultas } from "../dominio/consultas.ts";
import { proximoDiaHabil } from "../dominio/telefono.ts";
import { partesLocales } from "../dominio/tiempo.ts";
import type { RespuestaTool, Tecnico } from "../dominio/tipos.ts";

interface Deps {
  agenda: Agenda;
  tool: (ruta: string, body: Record<string, unknown>) => Promise<RespuestaTool>;
}

/** El cuerpo de agendar_visita con la hora del guion, o si quedó anotada la preferencia. */
export async function visitaDelGuion(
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
