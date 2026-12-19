import { PROYECTO_DEMO } from '../datos/proyecto.ts';
import { sembrar } from '../datos/semilla.ts';
import { proyectoDe } from './datos.ts';
import { Rechazo } from './errores.ts';
import type { Puertos } from './puertos.ts';

/**
 * Deja la demo como nueva, para ensayarla otra vez. Se conserva lo que no está en el repositorio: las
 * personas, las contrapartes con su contacto, y los plazos.
 */
export function reiniciar({ almacen }: Pick<Puertos, 'almacen'>, quien: string): void {
  const antes = proyectoDe({ almacen });
  if (antes.id !== PROYECTO_DEMO.id) throw new Rechazo('Solo se puede reiniciar el proyecto de la demo');
  const personas = almacen.buscar('personas');
  const contrapartes = almacen.buscar('contrapartes');
  const que = 'conservar al reiniciar';
  almacen.transaccion(() => {
    almacen.vaciar();
    sembrar(almacen);
    for (const persona of personas) almacen.guardar('personas', persona, quien, que);
    for (const contraparte of contrapartes) almacen.guardar('contrapartes', contraparte, quien, que);
    almacen.cambiar('proyecto', antes.id, { plazos: antes.plazos, pagaReparaciones: antes.pagaReparaciones }, quien, que);
  });
}
