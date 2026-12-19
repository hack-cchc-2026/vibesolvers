import type { Tarea } from '../dominio/tipos.ts';
import type { Almacen, AlmacenBase } from './almacen.ts';

/**
 * Trabajo para más tarde: insistir a una contraparte, revisar un lote de cuadros, leer una respuesta.
 * El Durable Object tiene una sola alarma; aquí se guarda qué hacer cuando suene.
 */

const QUIEN = 'sistema';
export const INTENTOS = 4;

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

type AlFallar = (tarea: Tarea, error: string) => void;

/** Un error se reintenta con espera creciente. Sin más intentos, la tarea queda fallida y se avisa. */
async function correr(
  almacen: Almacen,
  tarea: Tarea,
  manejador: Manejador | undefined,
  alFallar: AlFallar,
): Promise<void> {
  const partida: Tarea = { ...tarea, estado: 'corriendo', intentos: tarea.intentos + 1 };
  almacen.guardar('tareas', partida, QUIEN, 'correr');
  let error: string | null = null;
  try {
    if (!manejador) throw new Error(`No hay quien corra la tarea «${tarea.tipo}»`);
    await manejador(tarea.datos, partida);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    console.error(`tarea ${tarea.id}:`, e);
  }
  // Se lee de nuevo: mientras corría pudo guardar su avance, o volver a programarse (el lote
  // siguiente, la próxima insistencia). En ese caso manda lo programado.
  const actual = almacen.leer('tareas', tarea.id);
  if (actual?.estado !== 'corriendo') return;
  if (!error) {
    almacen.guardar('tareas', { ...actual, estado: 'hecha', error: null }, QUIEN, 'terminar');
  } else if (actual.intentos < INTENTOS) {
    const cuando = new Date(almacen.ahora().getTime() + espera(actual.intentos)).toISOString();
    almacen.guardar('tareas', { ...actual, estado: 'pendiente', cuando, error }, QUIEN, 'reintentar');
  } else {
    almacen.guardar('tareas', { ...actual, estado: 'fallida', error }, QUIEN, 'fallar');
    alFallar(actual, error);
  }
}

/** Una alarma puede durar 15 minutos. Pasado este rato no se parte nada más: sigue en la próxima. */
const JORNADA = 10 * 60_000;

/** Cada cuánto se mira si venció algo, mientras corre un trabajo largo. */
const RONDA = 2000;

async function esperarAlguna(promesas: Iterable<Promise<void>>): Promise<void> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const ronda = new Promise<void>((listo) => {
    reloj = setTimeout(listo, RONDA);
  });
  await Promise.race([...promesas, ronda]);
  clearTimeout(reloj);
}

/**
 * Corre lo que ya venció y lo que venza mientras tanto: la alarma es una sola, y una respuesta que
 * llega no puede esperar a que termine de revisarse un video. Devuelve cuántas corrió.
 */
export async function correrTareas(
  almacen: Almacen,
  manejadores: Record<string, Manejador>,
  alFallar: AlFallar,
): Promise<number> {
  const limite = almacen.ahora().getTime() + JORNADA;
  const enCurso = new Map<string, Promise<void>>();
  let corridas = 0;
  for (;;) {
    const ahora = almacen.ahora();
    const vencidas = almacen
      .buscar('tareas', { estado: 'pendiente' }, { orden: 'cuando' })
      .filter((t) => new Date(t.cuando) <= ahora && !enCurso.has(t.id));
    for (const tarea of ahora.getTime() < limite ? vencidas : []) {
      corridas++;
      const propia = correr(almacen, tarea, manejadores[tarea.tipo], alFallar);
      enCurso.set(tarea.id, propia.finally(() => enCurso.delete(tarea.id)));
    }
    if (enCurso.size === 0) return corridas;
    await esperarAlguna(enCurso.values());
  }
}
