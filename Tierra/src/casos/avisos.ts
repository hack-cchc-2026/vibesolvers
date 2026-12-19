import type { Respuesta } from '../agentes/arnes.ts';
import type { Aviso, Caso } from '../dominio/tipos.ts';
import type { Puertos } from './puertos.ts';

type P = Pick<Puertos, 'almacen'>;

const mismoCaso = (a: Caso, b: Caso) =>
  (['unidad', 'inspeccion', 'hallazgo', 'envio', 'mensaje'] as const).every((k) => a[k] === b[k]);

/**
 * Deja algo esperando a una persona. Si ya hay uno igual sin resolver, se actualiza. Una cuenta que
 * falta se avisa una sola vez, aunque detenga varios casos.
 */
export function avisar(
  p: P,
  nuevo: Pick<Aviso, 'tipo' | 'titulo' | 'detalle' | 'caso'> & { falta?: string | null },
): Aviso {
  const igual = p.almacen
    .buscar('avisos', { tipo: nuevo.tipo, resuelto: null })
    .find((a) =>
      nuevo.tipo === 'falta_acceso' ? a.falta === nuevo.falta : mismoCaso(a.caso, nuevo.caso),
    );
  return p.almacen.guardar(
    'avisos',
    {
      id: igual?.id ?? p.almacen.siguienteId('AVI'),
      tipo: nuevo.tipo,
      titulo: nuevo.titulo,
      detalle: nuevo.detalle,
      caso: nuevo.caso,
      falta: nuevo.falta ?? null,
      creado: igual?.creado ?? p.almacen.ahora().toISOString(),
      resuelto: null,
    },
    'sistema',
    'avisar',
  );
}

export function resolverAviso(p: P, id: string, quien: string, como: string): Aviso {
  const aviso = p.almacen.exigir('avisos', id);
  if (aviso.resuelto) return aviso;
  const resuelto = { por: quien, cuando: p.almacen.ahora().toISOString(), como };
  return p.almacen.guardar('avisos', { ...aviso, resuelto }, quien, 'resolver');
}

/** Cierra los avisos de un caso cuando lo que esperaban ya ocurrió. */
export function resolverAvisosDe(
  p: P,
  caso: Caso,
  tipos: Aviso['tipo'][],
  quien: string,
  como: string,
): void {
  for (const aviso of p.almacen.buscar('avisos', { tipo: tipos, resuelto: null })) {
    if (mismoCaso(aviso.caso, caso)) resolverAviso(p, aviso.id, quien, como);
  }
}

/** La cuenta que faltaba ya funciona. */
export function resolverFalta(p: P, falta: string, como: string): void {
  for (const aviso of p.almacen.buscar('avisos', { tipo: 'falta_acceso', falta, resuelto: null })) {
    resolverAviso(p, aviso.id, 'sistema', como);
  }
}

/** Un agente no pudo terminar: alguien tiene que saberlo y hacerlo a mano. */
export function avisarFallo(
  p: P,
  r: Pick<Respuesta<unknown>, 'error' | 'falta'>,
  titulo: string,
  caso: Caso,
): void {
  avisar(p, {
    tipo: r.falta ? 'falta_acceso' : 'agente_fallo',
    titulo: r.falta ? 'Los agentes no pueden trabajar' : titulo,
    detalle: r.error ?? '',
    caso: r.falta ? {} : caso,
    falta: r.falta,
  });
}
