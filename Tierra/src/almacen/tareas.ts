import type { Tarea } from '../dominio/tipos.ts';
import type { Almacen, AlmacenBase } from './almacen.ts';

/**
 * Trabajo para más tarde: insistir a una contraparte, revisar un lote de cuadros, leer una respuesta.
 * El Durable Object tiene una sola alarma; aquí se guarda qué hacer cuando suene.
 */

const QUIEN = 'sistema';
const INTENTOS = 4;

/** Espera antes de reintentar: 10 s, 40 s, 160 s. */
const espera = (intentos: number) => 10_000 * 4 ** (intentos - 1);

export type Manejador = (datos: Record<string, unknown>, tarea: Tarea) => Promise<void> | void;

/** Programa una tarea. Con la misma clave se reprograma, no se duplica. */
export function programar(
  almacen: AlmacenBase,
  tipo: string,
  clave: string,
  cuando: Date,
  datos: Record<string, unknown> = {},
): void {
  const id = `${tipo}:${clave}`;
  almacen.guardar(
    'tareas',
    { id, tipo, clave, cuando: cuando.toISOString(), datos, intentos: 0, estado: 'pendiente', error: null },
    QUIEN,
    'programar',
  );
}

export function cancelar(almacen: Almacen, tipo: string, clave: string): void {
  const tarea = almacen.leer('tareas', `${tipo}:${clave}`);
  if (tarea && tarea.estado !== 'hecha') {
    almacen.guardar('tareas', { ...tarea, estado: 'hecha' }, QUIEN, 'cancelar');
  }
}

export function proximaTarea(almacen: Almacen): Date | null {
  const tarea = almacen.uno('tareas', { estado: 'pendiente' }, { orden: 'cuando' });
  return tarea ? new Date(tarea.cuando) : null;
}

/** Lo que estaba a medias cuando el servidor se reinició vuelve a la fila. */
export function rescatarTareas(almacen: Almacen): void {
  for (const tarea of almacen.buscar('tareas', { estado: 'corriendo' })) {
    almacen.guardar('tareas', { ...tarea, estado: 'pendiente' }, QUIEN, 'retomar');
  }
}

/**
 * Corre lo que ya venció. Un error se reintenta con espera creciente; si se agotan los intentos, la
 * tarea queda fallida y `alFallar` avisa a una persona.
 */
export async function correrTareas(
  almacen: Almacen,
  manejadores: Record<string, Manejador>,
  alFallar: (tarea: Tarea, error: string) => void,
): Promise<number> {
  const ahora = almacen.ahora();
  const vencidas = almacen
    .buscar('tareas', { estado: 'pendiente' }, { orden: 'cuando' })
    .filter((t) => new Date(t.cuando) <= ahora);
  await Promise.all(
    vencidas.map(async (tarea) => {
      const actual: Tarea = { ...tarea, estado: 'corriendo', intentos: tarea.intentos + 1 };
      almacen.guardar('tareas', actual, QUIEN, 'correr');
      let error: string | null = null;
      try {
        const manejador = manejadores[tarea.tipo];
        if (!manejador) throw new Error(`No hay quien corra la tarea «${tarea.tipo}»`);
        await manejador(tarea.datos, actual);
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
        console.error(`tarea ${tarea.id}:`, e);
      }
      // Si el propio trabajo se volvió a programar (el lote siguiente, la próxima insistencia), manda eso.
      if (almacen.leer('tareas', tarea.id)?.estado !== 'corriendo') return;
      if (!error) {
        almacen.guardar('tareas', { ...actual, estado: 'hecha', error: null }, QUIEN, 'terminar');
      } else if (actual.intentos < INTENTOS) {
        const cuando = new Date(almacen.ahora().getTime() + espera(actual.intentos)).toISOString();
        almacen.guardar('tareas', { ...actual, estado: 'pendiente', cuando, error }, QUIEN, 'reintentar');
      } else {
        almacen.guardar('tareas', { ...actual, estado: 'fallida', error }, QUIEN, 'fallar');
        alFallar(actual, error);
      }
    }),
  );
  return vencidas.length;
}
