// Después de que la constructora acepta: buscar la hora que el residente ya eligió con el técnico
// de la constructora. Solo si es exactamente esa hora se pide la aceptación del técnico y se
// confirma; si cambia la hora, hay que volver a preguntarle al residente (no se confirma nada).

import type { Agenda } from "./agenda.ts";
import type { Solicitud } from "./constructora.ts";
import { partesLocales } from "./tiempo.ts";
import type { Opcion } from "./tipos.ts";

export type HoraTrasAceptar =
  { ok: true; opcion: Opcion } | { ok: false; motivo: string; alternativa: Opcion | null };

export async function horaTrasAceptar(
  agenda: Agenda,
  solicitud: Solicitud,
  ahora: Date,
): Promise<HoraTrasAceptar> {
  const pref = solicitud.preferencia;
  if (!pref)
    return {
      ok: false,
      motivo: "Falta la preferencia del residente: el ejecutivo le pregunta qué día le acomoda",
      alternativa: null,
    };
  const { opciones } = await agenda.disponibilidad(solicitud.reclamo_id, pref.preferencia, ahora, {
    fecha: pref.fecha,
    max: 8,
  });
  const delTecnico = opciones.filter((o) => o.tecnico_id === solicitud.tecnico_id);
  if (!delTecnico.length)
    return {
      ok: false,
      motivo:
        "La constructora aceptó pero su técnico no tiene horas disponibles: seguimiento del ejecutivo",
      alternativa: null,
    };
  const igual =
    pref.hora === null
      ? undefined
      : delTecnico.find((o) => partesLocales(new Date(o.inicio)).hora === pref.hora);
  if (!igual)
    return {
      ok: false,
      motivo:
        "La hora que eligió el residente ya no está libre: hay que proponerle otra y esperar que acepte",
      alternativa: delTecnico[0] ?? null,
    };
  return { ok: true, opcion: igual };
}
