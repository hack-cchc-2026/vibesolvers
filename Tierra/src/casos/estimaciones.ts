import { cantidadAReparar, estimar } from '../dominio/costos.ts';
import type { Estimacion, Hallazgo } from '../dominio/tipos.ts';
import { proyectoDe, type SoloDatos } from './datos.ts';

export type Eleccion = Pick<Estimacion, 'fila' | 'elegidaPor'>;

/** La reparación habitual del punto donde apareció, si la base tiene una. */
function habitual(p: SoloDatos, h: Pick<Hallazgo, 'punto'>): Eleccion {
  const fila = (h.punto && p.almacen.leer('puntos', h.punto)?.reparacion) || null;
  return { fila, elegidaPor: fila ? 'base' : null };
}

/** Lo que mide el daño, si el inspector lo marcó en una foto con la tarjeta al lado. */
function marcado(p: SoloDatos, hallazgo: string): number | null {
  const areas = p.almacen.buscar('capturas', { hallazgo }).map((c) => c.areaM2 ?? 0);
  return Math.max(0, ...areas) || null;
}

/**
 * Calcula el costo de un hallazgo y lo guarda con su origen. Sin `eleccion` conserva la reparación
 * que ya tenía, así que sirve también para rehacer la cuenta cuando cambia la cantidad.
 */
export function estimarHallazgo(
  p: SoloDatos,
  id: string,
  eleccion: Eleccion | null,
  quien: string,
): Estimacion {
  const { almacen } = p;
  const proyecto = proyectoDe(p);
  const h = almacen.exigir('hallazgos', id);
  const previa = almacen.uno('estimaciones', { hallazgo: id });
  const { fila: idFila, elegidaPor } = eleccion ?? previa ?? habitual(p, h);
  const fila = idFila && proyecto.pagaReparaciones ? almacen.exigir('costos', idFila) : null;
  const cantidad = fila && cantidadAReparar(h, marcado(p, id), fila);
  if (cantidad) almacen.guardar('hallazgos', { ...h, ...cantidad }, quien, 'calcular cantidad');
  return almacen.guardar(
    'estimaciones',
    {
      id: previa?.id ?? almacen.siguienteId('EST'),
      hallazgo: id,
      ...estimar(proyecto, cantidad ?? h, fila),
      fila: fila?.id ?? null,
      elegidaPor,
      costoReal: previa?.costoReal ?? null,
    },
    quien,
    'estimar',
  );
}
