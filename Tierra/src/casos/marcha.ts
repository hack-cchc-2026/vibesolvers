import type { Tarea } from '../dominio/tipos.ts';
import type { Avance } from './consolidacion/trabajo.ts';
import { disponible, type EstadoVisita, verVisita } from './estado-visita.ts';
import type { Puertos } from './puertos.ts';
import { Rechazo } from './errores.ts';
import { reparacionesDe } from './reinspeccion.ts';

/** La visita, con lo que solo sabe el servidor: si hay agente y voz, y qué reparaciones se comprueban. */
export const abrirVisita = (p: Pick<Puertos, 'almacen' | 'arnes' | 'voz'>, id: string): EstadoVisita =>
  verVisita(p, id, {
    guia: disponible(p.arnes.falta),
    voz: disponible(p.voz.falta),
    reparaciones: reparacionesDe(p, id),
  });

/** Una visita vista desde el panel mientras ocurre, y después, mientras se arma su expediente. */
export interface Marcha {
  visita: EstadoVisita;
  /** En qué va el expediente. Nulo si la visita sigue, o si ya está listo. */
  armado: {
    estado: Tarea['estado'];
    /** Partes del video. Nulo mientras no se sabe cuántas son. */
    tramos: number | null;
    revisados: number;
  } | null;
  expediente: string | null;
}

export function verMarcha(p: Pick<Puertos, 'almacen' | 'arnes' | 'voz'>, id: string): Marcha {
  const visita = abrirVisita(p, id);
  const tarea = visita.inspeccion.estado === 'cerrada' ? p.almacen.leer('tareas', `consolidar:${id}`) : null;
  const avance = tarea?.datos as Partial<Avance> | undefined;
  return {
    visita,
    armado: tarea && {
      estado: tarea.estado,
      tramos: avance?.tramos?.length ?? null,
      revisados: avance?.revisados?.length ?? 0,
    },
    expediente: p.almacen.uno('expedientes', { inspeccion: id })?.id ?? null,
  };
}

/** Lo último que mostró la cámara. */
export async function ultimaImagen(p: Pick<Puertos, 'almacen' | 'archivos'>, id: string): Promise<Response> {
  const cuadro = p.almacen.uno('cuadros', { inspeccion: id }, { orden: 'ms', descendente: true });
  const imagen = cuadro && (await p.archivos.servir(cuadro.clave, null));
  if (!imagen) throw new Rechazo('Todavía no llega ninguna imagen', 404);
  return imagen;
}
