// Lo que comparten las pruebas.

import { CATALOGO } from "../src/datos/demo.ts";
import type { Almacen, Catalogo } from "../src/dominio/tipos.ts";

/**
 * El catálogo del demo sin reglas de garantía ni subcontratistas: solo el equipo de postventa
 * de la constructora. Para probar la mecánica de la agenda y de las llamadas al técnico sin que
 * la garantía decida quién va (eso lo prueba test/flujo-garantia.test.ts).
 */
export const CATALOGO_BASE: Catalogo = {
  equipo: CATALOGO.equipo.filter((t) => !t.empresa),
  proyectos: CATALOGO.proyectos,
  direcciones: CATALOGO.direcciones,
  ...(CATALOGO.unidades ? { unidades: CATALOGO.unidades } : {}),
  ...(CATALOGO.jefatura ? { jefatura: CATALOGO.jefatura } : {}),
};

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
