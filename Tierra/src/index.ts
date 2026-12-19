import { DurableObject } from 'cloudflare:workers';

export interface Entorno {
  PROYECTO: DurableObjectNamespace<ProyectoDO>;
  DIRECTORIO: DurableObjectNamespace<DirectorioDO>;
  ARCHIVOS: R2Bucket;
  WEB: Fetcher;
}

export class ProyectoDO extends DurableObject<Entorno> {}
export class DirectorioDO extends DurableObject<Entorno> {}

export default {
  async fetch(peticion, entorno): Promise<Response> {
    const url = new URL(peticion.url);
    if (url.pathname === '/api/salud') return Response.json({ ok: true });
    return entorno.WEB.fetch(peticion);
  },
} satisfies ExportedHandler<Entorno>;
