import { canalesDe } from './contrapartes.ts';
import { sumarHorasHabiles } from './tiempo.ts';
import type { Contraparte, Envio, NombreCanal, Plazos } from './tipos.ts';

/** Hasta cuándo se espera antes de volver a escribir. */
export function vence(desde: Date, plazos: Plazos): Date {
  return plazos.soloHorarioHabil
    ? sumarHorasHabiles(desde, plazos.respuestaHoras)
    : new Date(desde.getTime() + plazos.respuestaHoras * 3_600_000);
}

export type Insistencia =
  | { accion: 'insistir'; canal: NombreCanal; numero: number }
  | { accion: 'escalar'; motivo: string };

/**
 * Qué hacer cuando se cumple el plazo sin respuesta: insistir por el mismo canal, después por el
 * otro, y si se agotan los intentos, pasarlo al responsable.
 */
export function siguienteInsistencia(
  envio: Pick<Envio, 'canal' | 'insistencias'>,
  contraparte: Contraparte,
  plazos: Plazos,
): Insistencia {
  if (envio.insistencias >= plazos.maximoInsistencias) {
    const veces = envio.insistencias === 1 ? 'una vez' : `${envio.insistencias} veces`;
    return { accion: 'escalar', motivo: `No respondió después de insistir ${veces}` };
  }
  const canales = canalesDe(contraparte);
  const otro = canales.find((c) => c !== envio.canal);
  const canal = envio.insistencias === 0 ? envio.canal : (otro ?? envio.canal);
  return { accion: 'insistir', canal, numero: envio.insistencias + 1 };
}
