import { createContext, useCallback, useContext, useState, useSyncExternalStore } from 'react';
import useSWR, { type KeyedMutator, mutate } from 'swr';
import { type Permiso, puede } from '../../src/acceso/permisos.ts';
import type { Yo } from '../entrada/Portada.tsx';
import { type ErrorApi, pedir, type Pedido } from '../compartido/api.ts';

export type Proyecto = Yo['proyectos'][number];

/** Muestra un mensaje breve abajo. */
type Mostrar = (texto: string, tono?: 'bien' | 'grave') => void;

/** Lo que usan todas las pantallas del proyecto abierto. */
export function armarPanel(proyecto: Proyecto, mostrar: Mostrar) {
  const direccion = (camino: string) => `/api/p/${proyecto.proyecto}${camino}`;
  return {
    proyecto,
    mostrar,
    puede: (permiso: Permiso) => puede(proyecto.rol, [permiso]),
    /** Dirección de algo del proyecto, para una imagen o una descarga. */
    direccion,
    /** De un archivo de una visita. Se guardan por proyecto e inspección, y así se revisa el permiso. */
    archivo(clave: string) {
      const [, inspeccion, ...resto] = clave.split('/');
      return direccion(`/inspecciones/${inspeccion}/archivos/${resto.join('/')}`);
    },
    /** De un archivo que mandó una contraparte: «MEN-0004/1» es el primero de ese mensaje. */
    adjunto(ref: string) {
      const [mensaje, n] = ref.split('/');
      return direccion(`/mensajes/${mensaje}/adjuntos/${n}`);
    },
  };
}

export const ContextoPanel = createContext<ReturnType<typeof armarPanel> | null>(null);

export const usePanel = () => useContext(ContextoPanel)!;

/** Datos del proyecto. Se piden solos de nuevo cuando algo cambia en el servidor. */
export function useDatos<T>(camino: string | null): { data?: T; error?: ErrorApi; mutate: KeyedMutator<T> } {
  const { proyecto } = usePanel();
  return useSWR<T, ErrorApi>(camino && `/p/${proyecto.proyecto}${camino}`, pedir, { keepPreviousData: true });
}

/** Vuelve a pedir lo que se está mirando del proyecto. */
export const refrescar = (proyecto: string) =>
  mutate((clave) => typeof clave === 'string' && clave.startsWith(`/p/${proyecto}/`));

/** Manda un cambio al servidor. Si no sale, muestra por qué y devuelve `null`. */
export function useHacer() {
  const { proyecto, mostrar } = usePanel();
  const [ocupado, ponerOcupado] = useState(false);
  const hacer = useCallback(
    async <T>(
      metodo: Pedido['metodo'],
      camino: string,
      datos?: unknown,
      listo?: string,
    ): Promise<T | null> => {
      ponerOcupado(true);
      try {
        const r = await pedir<T>(`/p/${proyecto.proyecto}${camino}`, { metodo, ...(datos !== undefined && { datos }) });
        await refrescar(proyecto.proyecto);
        if (listo) mostrar(listo);
        return r ?? ({} as T);
      } catch (e) {
        mostrar((e as Error).message, 'grave');
        return null;
      } finally {
        ponerOcupado(false);
      }
    },
    [proyecto.proyecto, mostrar],
  );
  return { hacer, ocupado };
}

// ─── El último cuadro de cada cámara, para refrescar su imagen sin volver a pedir todo lo demás

const cuadros = new Map<string, string>();
const oyentes = new Set<() => void>();

export function llegoCuadro(inspeccion: string, cuadro: string): void {
  cuadros.set(inspeccion, cuadro);
  for (const avisar of oyentes) avisar();
}

export const useUltimoCuadro = (inspeccion: string) =>
  useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    () => cuadros.get(inspeccion) ?? null,
  );
