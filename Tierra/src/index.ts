import { directorioDe } from './almacen/directorio-do.ts';
import { proyectoRemoto } from './almacen/proyecto-do.ts';
import { atenderApi, type Mundo } from './api/puerta.ts';
import { correoDe } from './canales/correo.ts';
import type { Entorno } from './entorno.ts';

export { DirectorioDO } from './almacen/directorio-do.ts';
export { ProyectoDO } from './almacen/proyecto-do.ts';

const mundoDe = (entorno: Entorno): Mundo => ({
  secreto: entorno.SECRETO_FIRMA,
  modoLocal: entorno.MODO_LOCAL === 'si',
  directorio: directorioDe(entorno),
  proyecto: (id) => proyectoRemoto(entorno, id),
  enviarCorreo: correoDe(entorno),
  ahora: () => new Date(),
});

export default {
  async fetch(peticion, entorno): Promise<Response> {
    if (new URL(peticion.url).pathname.startsWith('/api/')) {
      return atenderApi(peticion, mundoDe(entorno));
    }
    return entorno.WEB.fetch(peticion);
  },
} satisfies ExportedHandler<Entorno>;
