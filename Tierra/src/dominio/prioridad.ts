import { sumarHabiles } from './tiempo.ts';
import type { Plazos, PuntoRevision, Severidad } from './tipos.ts';

/** Un hallazgo bloquea la entrega si su punto lo dice, o si es grave. El responsable puede cambiarlo. */
export function bloquea(severidad: Severidad, punto: PuntoRevision | null): boolean {
  return severidad === 'grave' || (punto?.bloqueaEntrega === true && severidad !== 'leve');
}

/** Hasta cuándo debería estar reparado: el plazo de su severidad, sin pasarse de la entrega. */
export function plazoObjetivo(
  severidad: Severidad,
  bloqueaEntrega: boolean,
  hoy: string,
  entregaEl: string | null,
  plazos: Plazos,
): string {
  const plazo = sumarHabiles(hoy, plazos.reparacionDias[severidad]);
  if (bloqueaEntrega && entregaEl && entregaEl > hoy && entregaEl < plazo) return entregaEl;
  return plazo;
}
