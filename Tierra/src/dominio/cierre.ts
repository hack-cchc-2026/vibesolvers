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

interface Situacion {
  unidad: Pick<Unidad, 'apta'>;
  inspecciones: Pick<Inspeccion, 'id' | 'estado'>[];
  expedientes: Pick<Expediente, 'estado'>[];
  hallazgos: Pick<Hallazgo, 'estado' | 'bloqueaEntrega'>[];
}

/** El estado se deduce de lo que hay, así no puede quedar desfasado. */
export function estadoUnidad(datos: Situacion): EstadoUnidad {
  if (datos.unidad.apta) return 'apta';
  if (datos.inspecciones.some((i) => i.estado === 'en_curso')) return 'en_inspeccion';
  const hechas = datos.inspecciones.filter((i) => i.estado !== 'programada');
  if (hechas.length === 0) return 'por_inspeccionar';
  // Se está procesando la última visita, o encontró algo y el responsable todavía no lo aprueba.
  if (
    hechas.some((i) => i.estado === 'cerrada') ||
    datos.expedientes.length === 0 ||
    datos.expedientes.some((e) => e.estado !== 'aprobado')
  ) {
    return 'en_revision';
  }
  const pendientes = datos.hallazgos.filter(
    (h) => estaAbierto(h) && h.estado !== 'por_verificar' && h.estado !== 'por_confirmar',
  );
  const porVerificar = datos.hallazgos.some((h) => h.estado === 'por_verificar');
  if (pendientes.length > 0) return porVerificar ? 'por_reinspeccionar' : 'en_reparacion';
  return porVerificar ? 'por_reinspeccionar' : 'por_decidir';
}

/** Qué visita corresponde hacer ahora, o por qué todavía ninguna: el motivo sigue al nombre de la unidad. */
export type VisitaQueToca =
  | { tipo: 'inicial' }
  /** Con cuántas reparaciones avisadas se vuelve, y cuántos hallazgos siguen esperando la suya. */
  | { tipo: 'reinspeccion'; listas: number; faltan: number }
  | { tipo: null; motivo: string };

/**
 * Se vuelve a la vivienda cuando alguien avisó que reparó algo. Una inspección completa se hace al
 * principio, o de nuevo si ya no queda nada abierto.
 */
export function visitaQueToca({ unidad, inspecciones, expedientes, hallazgos }: Situacion): VisitaQueToca {
  const no = (motivo: string): VisitaQueToca => ({ tipo: null, motivo });
  if (unidad.apta) return no('ya está apta');
  const abierta = inspecciones.find((i) => i.estado !== 'consolidada');
  if (abierta) return no(`ya tiene la inspección ${abierta.id} sin terminar`);
  if (expedientes.some((e) => e.estado !== 'aprobado')) return no('tiene un expediente sin aprobar');
  const abiertos = hallazgos.filter(estaAbierto).length;
  const listas = hallazgos.filter((h) => h.estado === 'por_verificar').length;
  if (listas > 0) return { tipo: 'reinspeccion', listas, faltan: abiertos - listas };
  return abiertos > 0 ? no('todavía no tiene reparaciones listas para comprobar') : { tipo: 'inicial' };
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
