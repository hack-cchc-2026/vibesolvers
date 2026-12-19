import type { Comprobacion } from '../dominio/reinspeccion.ts';
import type { EstadoPunto } from '../dominio/tipos.ts';
import type { SoloDatos } from './datos.ts';

const RESULTADO: Partial<Record<EstadoPunto, Comprobacion['resultado']>> = {
  conforme: 'quedo_bien',
  hallazgo: 'sigue_mal',
  no_revisado: 'sin_revisar',
};

/** Cada vez que se volvió a mirar una reparación, de la primera a la última. */
export const comprobacionesDe = ({ almacen }: SoloDatos, hallazgo: string): Comprobacion[] =>
  almacen.buscar('plan', { reparacion: hallazgo }).flatMap(({ inspeccion, estado, motivo }) => {
    const { id, fin, inspector } = almacen.exigir('inspecciones', inspeccion);
    const resultado = RESULTADO[estado];
    // Mientras la visita siga abierta, se puede cambiar lo que se anotó.
    return fin && resultado ? [{ inspeccion: id, cuando: fin, inspector: inspector.nombre, resultado, motivo }] : [];
  });
