import type { EstadoHallazgo, Hallazgo } from './tipos.ts';

export type AccionHallazgo =
  | 'dejar_pendiente'
  | 'confirmar'
  | 'descartar'
  | 'recuperar'
  | 'enviar'
  | 'comprometer'
  | 'rechazar'
  | 'insistir'
  | 'reasignar'
  | 'informar_reparacion'
  | 'aprobar_reparacion'
  | 'reabrir';

/**
 * Los únicos cambios de estado que existen. El Coordinador puede pedir algunos; ninguno de los que
 * decide una persona (descartar, reasignar, insistir, aprobar una reparación) está a su alcance.
 */
const CAMBIOS: Record<EstadoHallazgo, Partial<Record<AccionHallazgo, EstadoHallazgo>>> = {
  // Si la visita termina sin que el inspector responda, decide el responsable.
  propuesto: { confirmar: 'confirmado', descartar: 'descartado', dejar_pendiente: 'por_confirmar' },
  por_confirmar: { confirmar: 'confirmado', descartar: 'descartado' },
  // Si el mensaje no pudo salir, se le puede pasar a otra contraparte antes de que lo reciba nadie.
  confirmado: { enviar: 'enviado', reasignar: 'confirmado', descartar: 'descartado' },
  descartado: { recuperar: 'confirmado' },
  enviado: {
    comprometer: 'comprometido',
    rechazar: 'rechazado',
    informar_reparacion: 'por_verificar',
    reasignar: 'confirmado',
    descartar: 'descartado',
  },
  comprometido: {
    comprometer: 'comprometido',
    rechazar: 'rechazado',
    informar_reparacion: 'por_verificar',
    reasignar: 'confirmado',
    descartar: 'descartado',
  },
  rechazado: {
    insistir: 'enviado',
    reasignar: 'confirmado',
    descartar: 'descartado',
    // Quien lo rechazó puede arrepentirse antes de que decida el responsable.
    comprometer: 'comprometido',
    informar_reparacion: 'por_verificar',
  },
  por_verificar: { aprobar_reparacion: 'cerrado', reabrir: 'enviado', descartar: 'descartado' },
  cerrado: { reabrir: 'enviado' },
};

export function cambiarEstado(desde: EstadoHallazgo, accion: AccionHallazgo): EstadoHallazgo | null {
  return CAMBIOS[desde][accion] ?? null;
}

/** Estados en que el hallazgo todavía es un problema de la vivienda. */
const ABIERTOS: EstadoHallazgo[] = [
  'por_confirmar',
  'confirmado',
  'enviado',
  'comprometido',
  'rechazado',
  'por_verificar',
];

export const estaAbierto = (h: Pick<Hallazgo, 'estado'>) => ABIERTOS.includes(h.estado);

/** Los que ya están en manos de una contraparte. */
export const estaEnviado = (h: Pick<Hallazgo, 'estado'>) =>
  ['enviado', 'comprometido', 'rechazado', 'por_verificar', 'cerrado'].includes(h.estado);

export const ORDEN_SEVERIDAD = { grave: 0, media: 1, leve: 2 } as const;

/** Primero lo que bloquea la entrega, después lo más grave. El mismo orden numera los pines. */
export function ordenarHallazgos<T extends Pick<Hallazgo, 'bloqueaEntrega' | 'severidad' | 'id'>>(
  hallazgos: T[],
): T[] {
  return [...hallazgos].sort(
    (a, b) =>
      Number(b.bloqueaEntrega) - Number(a.bloqueaEntrega) ||
      ORDEN_SEVERIDAD[a.severidad] - ORDEN_SEVERIDAD[b.severidad] ||
      a.id.localeCompare(b.id),
  );
}

/**
 * El número de cada hallazgo en la planta y en los documentos. Los ya aprobados (`fijos`) conservan el
 * suyo: si la contraparte responde «el 3», tiene que seguir siendo el mismo.
 */
export function numerar(
  hallazgos: Pick<Hallazgo, 'id' | 'estado' | 'bloqueaEntrega' | 'severidad'>[],
  fijos: string[] = [],
): Map<string, number> {
  const nuevos = hallazgos.filter(
    (h) => h.estado !== 'descartado' && h.estado !== 'propuesto' && !fijos.includes(h.id),
  );
  return new Map([...fijos, ...ordenarHallazgos(nuevos).map((h) => h.id)].map((id, i) => [id, i + 1]));
}

/** Lo que una persona tiene que decidir antes de aprobar el envío. */
export function faltaParaAprobar<T extends Pick<Hallazgo, 'estado' | 'contraparte'>>(
  hallazgos: T[],
): { porConfirmar: T[]; sinContraparte: T[] } {
  return {
    porConfirmar: hallazgos.filter((h) => h.estado === 'por_confirmar' || h.estado === 'propuesto'),
    sinContraparte: hallazgos.filter((h) => h.estado === 'confirmado' && !h.contraparte),
  };
}

type Ubicado = Pick<Hallazgo, 'puntoPlan' | 'elemento' | 'partida'>;

/** Si dos hallazgos hablan seguramente del mismo daño: el mismo punto, o el mismo elemento y especialidad. */
export const pareceElMismo = (a: Ubicado, b: Ubicado): boolean =>
  (a.puntoPlan !== null && a.puntoPlan === b.puntoPlan) ||
  (a.elemento !== null && a.elemento === b.elemento && a.partida === b.partida);

/** Por qué el responsable debería mirar con cuidado este hallazgo antes de aprobar. */
export function motivosDeRevision(datos: {
  hallazgo: Pick<Hallazgo, 'contraparte' | 'cantidad' | 'origen' | 'origenCantidad'>;
  evidencias: number;
  ubicado: boolean;
  confianza: 'alta' | 'media' | 'baja' | null;
  sinPrecio: boolean;
  medicionNoConcluyente: boolean;
}): string[] {
  const motivos: string[] = [];
  if (datos.evidencias === 0) motivos.push('No tiene captura ni medición que lo respalde');
  if (!datos.ubicado) motivos.push('No quedó ubicado en la planta');
  if (datos.confianza === 'baja') motivos.push('El agente lo propuso con confianza baja');
  if (!datos.hallazgo.contraparte) motivos.push('Ninguna contraparte tiene esta partida');
  if (datos.medicionNoConcluyente) motivos.push('La medición no fue concluyente');
  if (datos.sinPrecio) motivos.push('No hay un costo comparable en la base');
  if (datos.hallazgo.origenCantidad === 'tipica') {
    motivos.push('La cantidad es la habitual de la base, no se midió');
  }
  return motivos;
}
