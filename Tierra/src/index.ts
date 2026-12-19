import { directorioDe } from './almacen/directorio-do.ts';
import { archivosR2 } from './almacen/archivos-r2.ts';
import { proyectoRemoto } from './almacen/proyecto-do.ts';
import { atenderWhatsapp, type Buzon, recibirCorreo } from './api/entrada.ts';
import { atenderApi } from './api/puerta.ts';
import { atenderVoz } from './api/voz.ts';
import { fallo } from './api/ruta.ts';
import { correoDe } from './canales/correo.ts';
import { PROYECTO_DEMO } from './datos/proyecto.ts';
import type { Entorno } from './entorno.ts';

export { DirectorioDO } from './almacen/directorio-do.ts';
export { ProyectoDO } from './almacen/proyecto-do.ts';

const mundoDe = (entorno: Entorno): Buzon => ({
  secreto: entorno.SECRETO_FIRMA,
  secretoVoz: entorno.VOZ_SECRETO || null,
  modoLocal: entorno.MODO_LOCAL === 'si',
  directorio: directorioDe(entorno),
  proyecto: (id) => proyectoRemoto(entorno, id),
  enviarCorreo: correoDe(entorno),
  ahora: () => new Date(),
  archivos: archivosR2(entorno.ARCHIVOS),
  claveTwilio: entorno.TWILIO_AUTH_TOKEN || null,
  urlPublica: entorno.URL_PUBLICA,
  proyectoPorDefecto: PROYECTO_DEMO.id,
});

export default {
  async fetch(peticion, entorno): Promise<Response> {
    const { pathname } = new URL(peticion.url);
    if (pathname.startsWith('/api/')) return atenderApi(peticion, mundoDe(entorno));
    if (pathname === '/voz/v1/chat/completions') return atenderVoz(peticion, mundoDe(entorno));
    if (pathname.startsWith('/webhooks/whatsapp')) return atenderWhatsapp(peticion, mundoDe(entorno));
    if (/^\/(voz|webhooks)\//.test(pathname)) return fallo(404, 'Esa dirección no existe');
    return entorno.WEB.fetch(peticion);
  },
  /** Lo que contestan las contrapartes. Cloudflare entrega aquí los correos del dominio. */
  async email(correo, entorno): Promise<void> {
    await recibirCorreo(mundoDe(entorno), correo.to, correo.raw);
  },
} satisfies ExportedHandler<Entorno>;
