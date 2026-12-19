import type { Manejador } from '../almacen/tareas.ts';
import type { Tarea } from '../dominio/tipos.ts';
import { avisar } from './avisos.ts';
import { consolidar } from './consolidacion/consolidar.ts';
import { cobrarVoz } from './cuenta-voz.ts';
import type { Puertos } from './puertos.ts';

/** Lo que el servidor hace solo, cuando llega la hora. */
export const manejadores = (p: Puertos): Record<string, Manejador> => ({
  consolidar: (_, tarea) => consolidar(p, tarea),
  cuenta_voz: ({ inspeccion }, tarea) => cobrarVoz(p, tarea.clave, String(inspeccion)),
});

/** Se agotaron los intentos. Si alguien tiene que hacer algo al respecto, se le avisa. */
export const alFallar =
  (p: Puertos) =>
  (tarea: Tarea, error: string): void => {
    if (tarea.tipo !== 'consolidar') return;
    const { unidad } = p.almacen.exigir('inspecciones', tarea.clave);
    avisar(p, {
      tipo: 'agente_fallo',
      titulo: `No se pudo armar el expediente de ${p.almacen.exigir('unidades', unidad).nombre}`,
      detalle: error,
      caso: { inspeccion: tarea.clave },
    });
  };
