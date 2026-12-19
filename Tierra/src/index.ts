import { directorioDe } from './almacen/directorio-do.ts';
import { proyectoRemoto } from './almacen/proyecto-do.ts';
import { atenderApi, type Mundo } from './api/puerta.ts';
import { atenderVoz } from './api/voz.ts';
import { fallo } from './api/ruta.ts';
import { correoDe } from './canales/correo.ts';
import type { Entorno } from './entorno.ts';

export { DirectorioDO } from './almacen/directorio-do.ts';
export { ProyectoDO } from './almacen/proyecto-do.ts';

const mundoDe = (entorno: Entorno): Mundo => ({
  secreto: entorno.SECRETO_FIRMA,
  secretoVoz: entorno.VOZ_SECRETO || null,
  modoLocal: entorno.MODO_LOCAL === 'si',
  directorio: directorioDe(entorno),
  proyecto: (id) => proyectoRemoto(entorno, id),
  enviarCorreo: correoDe(entorno),
  ahora: () => new Date(),
});

export default {
  async fetch(peticion, entorno): Promise<Response> {
    const { pathname } = new URL(peticion.url);
    if (pathname.startsWith('/api/')) return atenderApi(peticion, mundoDe(entorno));
    if (pathname === '/voz/v1/chat/completions') return atenderVoz(peticion, mundoDe(entorno));
    if (pathname.startsWith('/voz/')) return fallo(404, 'Esa dirección no existe');
    return entorno.WEB.fetch(peticion);
  },
} satisfies ExportedHandler<Entorno>;
