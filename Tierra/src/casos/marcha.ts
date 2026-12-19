import type { Tarea } from '../dominio/tipos.ts';
import type { Avance } from './consolidacion/trabajo.ts';
import { type EstadoVisita, verVisita } from './estado-visita.ts';
import type { Puertos } from './puertos.ts';
import { Rechazo } from './errores.ts';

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

export function verMarcha(
  p: Pick<Puertos, 'almacen'>,
  id: string,
  servicios: Pick<EstadoVisita, 'guia' | 'voz'>,
): Marcha {
  const visita = verVisita(p, id, servicios);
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
