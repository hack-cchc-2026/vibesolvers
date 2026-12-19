import * as z from 'zod';
import {
  anotarAMano,
  asignarMensaje,
  cerrarMensaje,
  escribirAMano,
  escribirleAhora,
  reintentar,
} from '../casos/coordinacion/decisiones.ts';
import { abrirCaso, archivoDelCaso } from '../casos/coordinacion/externo.ts';
import { verCalendario, verCaso, verConversaciones } from '../casos/coordinacion/vista.ts';
import { Rechazo } from '../casos/errores.ts';
import type { Puertos } from '../casos/puertos.ts';
import { dia, texto } from './formas.ts';
import { ruta } from './ruta.ts';

const hallazgo = texto(20);

const respuesta = z.discriminatedUnion('respuesta', [
  z.object({ hallazgo, respuesta: z.literal('acepta'), fecha: dia, bloque: z.enum(['manana', 'tarde', 'dia']) }),
  z.object({ hallazgo, respuesta: z.literal('rechaza'), motivo: texto(300) }),
  z.object({ hallazgo, respuesta: z.literal('reparado') }),
]);

async function archivo(p: Puertos, clave: string | null | undefined, peticion: Request): Promise<Response> {
  const hallado = clave ? await p.archivos.servir(clave, peticion.headers.get('range')) : null;
  if (!hallado) throw new Rechazo('Ese archivo no existe', 404);
  return hallado;
}

/** Como lo pide el estándar para nombres con tildes. */
const paraGuardar = (nombre: string) =>
  `attachment; filename*=UTF-8''${encodeURIComponent(nombre).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`;

/** Un archivo que mandó alguien de afuera. Lo que no es una foto, un audio o un video se baja. */
async function adjunto(p: Puertos, mensaje: string, n: string, peticion: Request): Promise<Response> {
  const a = p.almacen.exigir('mensajes', mensaje).adjuntos[Number(n) - 1];
  const r = await archivo(p, a?.clave, peticion);
  if (!/^(image\/(jpeg|png|webp)|audio\/|video\/)/.test(a!.tipo)) {
    r.headers.set('content-disposition', paraGuardar(a!.nombre));
  }
  return r;
}

/** Conversar con las contrapartes, sus fechas, y lo que ve cada una con su enlace. */
export const rutasCoordinacion = [
  ruta('GET', '/mensajes', { permiso: 'leer' }, ({ p }) => verConversaciones(p)),
  ruta('GET', '/envios/:id', { permiso: 'leer', constancia: true }, ({ p, de }) => verCaso(p, de('id'))),
  ruta('GET', '/calendario', { permiso: 'leer' }, ({ p }) => verCalendario(p)),
  ruta('GET', '/mensajes/:id/adjuntos/:n', { permiso: 'leer' }, ({ p, de, peticion }) =>
    adjunto(p, de('id'), de('n'), peticion),
  ),
  ruta('GET', '/mensajes/:id/original', { permiso: 'leer', constancia: true }, async ({ p, de, peticion }) => {
    const { id, original, canal } = p.almacen.exigir('mensajes', de('id'));
    const r = await archivo(p, original, peticion);
    r.headers.set('content-disposition', paraGuardar(`${id}.${canal === 'correo' ? 'eml' : 'txt'}`));
    return r;
  }),

  // ─── Lo que decide el responsable

  ruta('POST', '/envios/:id/insistir', { permiso: 'gestionar' }, ({ p, de, quien }) =>
    escribirleAhora(p, de('id'), quien.id),
  ),
  ruta(
    'POST',
    '/envios/:id/mensajes',
    {
      permiso: 'gestionar',
      entrada: z.object({ texto: texto(2000), fotosDe: z.array(hallazgo).max(10).default([]) }),
    },
    async ({ p, de, entrada, quien }) => ({ id: (await escribirAMano(p, de('id'), entrada, quien.id)).id }),
  ),
  ruta(
    'POST',
    '/envios/:id/respuestas',
    {
      permiso: 'gestionar',
      entrada: z.object({ mensaje: texto(20).nullable(), respuestas: z.array(respuesta).min(1).max(50) }),
    },
    ({ p, de, entrada, quien }) => anotarAMano(p, de('id'), entrada, quien.id),
  ),
  ruta(
    'POST',
    '/mensajes/:id/asignar',
    { permiso: 'gestionar', entrada: z.object({ envio: texto(20) }) },
    ({ p, de, entrada, quien }) => asignarMensaje(p, de('id'), entrada.envio, quien.id),
  ),
  ruta('POST', '/mensajes/:id/cerrar', { permiso: 'gestionar' }, ({ p, de, quien }) =>
    cerrarMensaje(p, de('id'), quien.id),
  ),
  ruta('POST', '/mensajes/:id/reintentar', { permiso: 'gestionar' }, ({ p, de, quien }) =>
    reintentar(p, de('id'), quien.id),
  ),

  // ─── Lo que ve una contraparte

  ruta('GET', '/caso', { permiso: 'ver_caso', constancia: true }, ({ p, quien }) =>
    abrirCaso(p, quien.envio!, quien.enlace!, quien.id),
  ),
  ruta('GET', '/caso/archivos/*archivo', { permiso: 'ver_caso' }, ({ p, quien, de, peticion }) =>
    archivo(p, archivoDelCaso(p, quien.envio!, de('archivo')), peticion),
  ),
  ruta('GET', '/caso/adjuntos/:id/:n', { permiso: 'ver_caso' }, ({ p, quien, de, peticion }) => {
    const suyo = p.almacen.leer('mensajes', de('id'))?.envio === quien.envio;
    return suyo ? adjunto(p, de('id'), de('n'), peticion) : archivo(p, null, peticion);
  }),
];
