import { estaAbierto } from './hallazgos.ts';
import type { Expediente, Hallazgo, Inspeccion, Unidad } from './tipos.ts';

export type EstadoUnidad =
  | 'por_inspeccionar'
  | 'en_inspeccion'
  | 'en_revision'
  | 'en_reparacion'
  | 'por_reinspeccionar'
  | 'por_decidir'
  | 'apta';

/** Hallazgos abiertos que impiden entregar. Los menores no la detienen (D12). */
export const bloqueos = <T extends Pick<Hallazgo, 'estado' | 'bloqueaEntrega'>>(hallazgos: T[]): T[] =>
  hallazgos.filter((h) => h.bloqueaEntrega && estaAbierto(h));

/** El estado se deduce de lo que hay, así no puede quedar desfasado. */
export function estadoUnidad(datos: {
  unidad: Pick<Unidad, 'apta'>;
  inspecciones: Pick<Inspeccion, 'estado'>[];
  expedientes: Pick<Expediente, 'estado'>[];
  hallazgos: Pick<Hallazgo, 'estado' | 'bloqueaEntrega'>[];
}): EstadoUnidad {
  if (datos.unidad.apta) return 'apta';
  if (datos.inspecciones.some((i) => i.estado === 'en_curso')) return 'en_inspeccion';
  if (!datos.inspecciones.some((i) => i.estado === 'cerrada' || i.estado === 'consolidada')) {
    return 'por_inspeccionar';
  }
  if (!datos.expedientes.some((e) => e.estado === 'aprobado')) return 'en_revision';
  const pendientes = datos.hallazgos.filter(
    (h) => estaAbierto(h) && h.estado !== 'por_verificar' && h.estado !== 'por_confirmar',
  );
  const porVerificar = datos.hallazgos.some((h) => h.estado === 'por_verificar');
  if (pendientes.length > 0) return porVerificar ? 'por_reinspeccionar' : 'en_reparacion';
  return porVerificar ? 'por_reinspeccionar' : 'por_decidir';
}

/** Si el responsable puede darla por apta, y si no, por qué. */
export function puedeQuedarApta(datos: {
  estado: EstadoUnidad;
  hallazgos: Pick<Hallazgo, 'id' | 'titulo' | 'estado' | 'bloqueaEntrega'>[];
}): { puede: boolean; motivo: string | null } {
  if (datos.estado === 'apta') return { puede: false, motivo: 'La unidad ya está apta' };
  if (datos.estado === 'por_inspeccionar' || datos.estado === 'en_inspeccion') {
    return { puede: false, motivo: 'La inspección no ha terminado' };
  }
  if (datos.estado === 'en_revision') {
    return { puede: false, motivo: 'El expediente está sin aprobar' };
  }
  const detienen = bloqueos(datos.hallazgos);
  if (detienen.length > 0) {
    return {
      puede: false,
      motivo: `${detienen.length === 1 ? 'Queda 1 hallazgo que bloquea' : `Quedan ${detienen.length} hallazgos que bloquean`} la entrega: ${detienen.map((h) => h.id).join(', ')}`,
    };
  }
  return { puede: true, motivo: null };
}
