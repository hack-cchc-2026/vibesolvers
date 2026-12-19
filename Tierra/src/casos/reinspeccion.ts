import { puntoDeReparacion } from '../dominio/reinspeccion.ts';
import type { Inspeccion } from '../dominio/tipos.ts';
import { cancelarInspeccion } from './inspecciones.ts';
import type { Puertos } from './puertos.ts';
import { avanzar } from './visita.ts';

/**
 * Qué reparaciones se van a comprobar en la visita que ya está programada, o que alguien está haciendo.
 * Si se avisa de otra mientras tanto se mira en esa misma ida, y la que deja de importar sale de ella.
 */

type P = Pick<Puertos, 'almacen'>;

const pendienteEn = ({ almacen }: P, unidad: string): Inspeccion | undefined =>
  almacen
    .buscar('inspecciones', { unidad, estado: ['programada', 'en_curso'] })
    .find((i) => i.tipo === 'reinspeccion');

export function sumarReparacion(p: P, hallazgo: string, quien: string): void {
  const { almacen } = p;
  const h = almacen.exigir('hallazgos', hallazgo);
  const visita = pendienteEn(p, h.unidad);
  if (!visita) return;
  const plan = almacen.buscar('plan', { inspeccion: visita.id });
  if (plan.some((x) => x.reparacion === h.id)) return;
  const ultimo = Math.max(0, ...plan.map((x) => x.orden));
  almacen.guardar('plan', puntoDeReparacion(visita.id, h, ultimo + 1), quien, 'planificar');
  if (visita.estado === 'en_curso' && !visita.puntoActual) avanzar(p, visita.id, quien);
}

export function quitarReparacion(p: P, hallazgo: string, quien: string): void {
  const { almacen } = p;
  const visita = pendienteEn(p, almacen.exigir('hallazgos', hallazgo).unidad);
  if (!visita) return;
  const plan = almacen.buscar('plan', { inspeccion: visita.id });
  const punto = plan.find((x) => x.reparacion === hallazgo && x.estado === 'pendiente');
  if (!punto) return;
  // Sin nada más que mirar, no hay para qué ir.
  if (visita.estado === 'programada' && plan.length === 1) return cancelarInspeccion(p, visita.id, quien);
  almacen.borrar('plan', punto.id, quien, 'quitar');
  if (visita.puntoActual === punto.id) avanzar(p, visita.id, quien);
}
