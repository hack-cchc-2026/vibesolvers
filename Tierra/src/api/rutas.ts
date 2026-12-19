import type { Ruta } from './ruta.ts';
import { rutasConfiguracion } from './rutas-configuracion.ts';
import { rutasCoordinacion } from './rutas-coordinacion.ts';
import { rutasInspecciones } from './rutas-inspecciones.ts';
import { rutasPanel } from './rutas-panel.ts';
import { rutasTraza } from './rutas-traza.ts';
import { rutasVisita } from './rutas-visita.ts';

/** Todo lo que se le puede pedir a un proyecto. Una prueba recorre esta lista con cada rol. */
export const RUTAS: readonly Ruta[] = [
  ...rutasConfiguracion,
  ...rutasInspecciones,
  ...rutasVisita,
  ...rutasPanel,
  ...rutasCoordinacion,
  ...rutasTraza,
];
