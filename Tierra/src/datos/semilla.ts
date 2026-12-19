import type { Almacen } from '../almacen/almacen.ts';
import { BASE_CONOCIMIENTO } from './base-conocimiento.ts';
import { COSTOS_DEMO, UF_DEMO } from './costos.ts';
import { PLANTA_A } from './planta.ts';
import { CONTRAPARTES_DEMO, PROYECTO_DEMO, UNIDADES_DEMO } from './proyecto.ts';

/** Deja el proyecto de la demo listo para la primera inspección. No hace nada si ya existe. */
export function sembrar(almacen: Almacen): boolean {
  if (almacen.leer('proyecto', PROYECTO_DEMO.id)) return false;
  almacen.transaccion(() => {
    const poner = <T extends Parameters<Almacen['guardar']>[0]>(
      tabla: T,
      filas: Parameters<typeof almacen.guardar<T>>[1][],
    ) => {
      for (const fila of filas) almacen.guardar(tabla, fila, 'sistema', 'cargar la demo');
    };
    poner('proyecto', [{ ...PROYECTO_DEMO, uf: UF_DEMO }]);
    poner('plantas', [PLANTA_A]);
    poner('unidades', UNIDADES_DEMO);
    poner('puntos', BASE_CONOCIMIENTO);
    poner('costos', COSTOS_DEMO);
    poner('contrapartes', CONTRAPARTES_DEMO);
    // Lo que se agregue después sigue la numeración de lo que ya venía.
    almacen.contarDesde('PR', BASE_CONOCIMIENTO.length);
    almacen.contarDesde('REP', COSTOS_DEMO.length);
    almacen.contarDesde('CON', CONTRAPARTES_DEMO.length);
  });
  return true;
}
