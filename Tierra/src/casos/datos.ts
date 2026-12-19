import type { AlmacenBase } from '../almacen/almacen.ts';

/** Los casos de uso que solo leen y escriben datos. También corren en el celular, sobre su copia de la visita. */
export interface SoloDatos {
  almacen: AlmacenBase;
}

/** El proyecto de este almacén. Cada uno guarda uno solo. */
export function proyectoDe(p: SoloDatos) {
  const proyecto = p.almacen.uno('proyecto', {});
  if (!proyecto) throw new Error('El almacén está vacío');
  return proyecto;
}
