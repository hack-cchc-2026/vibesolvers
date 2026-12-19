// Lo que comparten las pruebas.

import type { Almacen } from "../src/dominio/tipos.ts";

/** Un almacén en memoria: copia al guardar y al leer, como el storage del Durable Object. */
export function almacenEnMemoria(): Almacen {
  const m = new Map<string, unknown>();
  return {
    get: <T>(k: string) => Promise.resolve(structuredClone(m.get(k)) as T | undefined),
    put: (k: string, v: unknown) => {
      m.set(k, structuredClone(v));
      return Promise.resolve();
    },
    guardar: (entradas: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(entradas)) m.set(k, structuredClone(v));
      return Promise.resolve();
    },
  };
}
