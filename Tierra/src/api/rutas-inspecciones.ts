import * as z from 'zod';
import { alcanza } from '../acceso/permisos.ts';
import { reconsolidar } from '../casos/consolidacion/consolidar.ts';
import {
  cancelarInspeccion,
  crearEnlaceInspector,
  programarInspeccion,
  revocarEnlace,
} from '../casos/inspecciones.ts';
import { dia, texto } from './formas.ts';
import { ruta } from './ruta.ts';

export const rutasInspecciones = [
  ruta(
    'POST',
    '/inspecciones',
    {
      permiso: 'gestionar',
      entrada: z.object({
        unidad: texto(40),
        modo: z.enum(['guiada', 'lista']).default('guiada'),
        inspector: z.union([z.object({ persona: texto(20) }), z.object({ nombre: texto(80) })]),
        programadaPara: dia.nullable().default(null),
      }),
    },
    ({ p, entrada, quien }) => programarInspeccion(p, entrada, quien.id),
  ),
  ruta('DELETE', '/inspecciones/:id', { permiso: 'gestionar' }, ({ p, de, quien }) => {
    cancelarInspeccion(p, de('id'), quien.id);
  }),
  ruta('POST', '/inspecciones/:id/enlace', { permiso: 'gestionar' }, async ({ p, de, quien }) => {
    const { enlace, url } = await crearEnlaceInspector(p, de('id'), quien.id);
    return { id: enlace.id, para: enlace.para, vence: enlace.vence, url };
  }),
  ruta('POST', '/inspecciones/:id/consolidar', { permiso: 'gestionar' }, ({ p, de, quien }) => {
    reconsolidar(p, de('id'), quien.id);
  }),
  ruta('POST', '/enlaces/:id/revocar', { permiso: 'gestionar' }, ({ p, de, quien }) => {
    revocarEnlace(p, de('id'), quien.id);
  }),
  ruta('GET', '/mis-inspecciones', { permiso: 'inspeccionar' }, ({ p, quien }) =>
    p.almacen
      .buscar('inspecciones', {}, { descendente: true })
      .filter((i) => (quien.rol === 'inspector' ? alcanza(quien, i) : i.inspector.persona === quien.id))
      .map((i) => ({ ...i, unidad: p.almacen.exigir('unidades', i.unidad).nombre })),
  ),
];
