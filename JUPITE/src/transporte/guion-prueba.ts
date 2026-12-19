// El paso de la visita en /llamada?prueba: hace lo mismo que el agente con la preferencia del
// guion (VISITA_DEL_GUION). Si el caso depende de la constructora, solo queda anotada la
// preferencia; si no, busca la hora del guion y llama al técnico para confirmarla.

import { VISITA_DEL_GUION } from "../datos/demo.ts";
import type { Agenda } from "../dominio/agenda.ts";
import { partesLocales } from "../dominio/tiempo.ts";
import type { RespuestaTool } from "../dominio/tipos.ts";

interface Deps {
  agenda: Agenda;
  tool: (ruta: string, body: Record<string, unknown>) => Promise<RespuestaTool>;
}

/** El cuerpo de agendar_visita con la hora del guion, o si quedó anotada la preferencia. */
export async function visitaDelGuion(
  d: Deps,
  reclamoId: string,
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
      };
    }
> {
  const { fecha, preferencia, hora } = VISITA_DEL_GUION;
  const buscada = await d.tool("/tools/buscar-disponibilidad", {
    reclamo_id: reclamoId,
    fecha_preferida: fecha,
    preferencia_horario: preferencia,
    hora_preferida: hora,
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
    },
  };
}
