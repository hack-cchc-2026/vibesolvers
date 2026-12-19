import { createContext, useCallback, useContext, useState, useSyncExternalStore } from 'react';
import useSWR, { type KeyedMutator, mutate } from 'swr';
import { type Permiso, puede } from '../../src/acceso/permisos.ts';
import type { Yo } from '../entrada/Portada.tsx';
import { type ErrorApi, pedir, type Pedido } from '../compartido/api.ts';

export type Proyecto = Yo['proyectos'][number];

interface EnPanel {
  proyecto: Proyecto;
  /** Muestra un mensaje breve abajo. */
  mostrar(texto: string, tono?: 'bien' | 'grave'): void;
}

export const ContextoPanel = createContext<EnPanel | null>(null);

export function usePanel() {
  const { proyecto, mostrar } = useContext(ContextoPanel)!;
  return {
    proyecto,
    mostrar,
    puede: (permiso: Permiso) => puede(proyecto.rol, [permiso]),
    /** Dirección de algo del proyecto, para una imagen o una descarga. */
    direccion: (camino: string) => `/api/p/${proyecto.proyecto}${camino}`,
  };
}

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
