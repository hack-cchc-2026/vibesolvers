import type { Entorno } from './entorno.ts';

export { DirectorioDO } from './almacen/directorio-do.ts';
export { ProyectoDO } from './almacen/proyecto-do.ts';

export default {
  async fetch(peticion, entorno): Promise<Response> {
    const url = new URL(peticion.url);
    if (url.pathname === '/api/salud') return Response.json({ ok: true });
    return entorno.WEB.fetch(peticion);
  },
} satisfies ExportedHandler<Entorno>;
