import * as z from 'zod';
import { resolverAviso } from '../casos/avisos.ts';
import { decidir } from '../casos/coordinacion/decisiones.ts';
import { proyectoDe } from '../casos/datos.ts';
import { Rechazo } from '../casos/errores.ts';
import { disponible } from '../casos/estado-visita.ts';
import { verGestion } from '../casos/gestion.ts';
import { verInicio } from '../casos/inicio.ts';
import { ultimaImagen, verMarcha } from '../casos/marcha.ts';
import { reiniciar } from '../casos/reinicio.ts';
import { verRequisitos } from '../casos/requisitos.ts';
import {
  agregarHallazgo,
  aprobarExpediente,
  corregirExpediente,
  corregirHallazgo,
} from '../casos/revision.ts';
import { darPorApta, fijarEntrega, quitarApta, verUnidad } from '../casos/unidades.ts';
import { dia, partida, punto2D, severidad, texto } from './formas.ts';
import { ruta } from './ruta.ts';

const titulo = texto(120);
const parrafo = texto(2000);

const costo = z.union([
  z.object({ fila: texto(20).nullable(), cantidad: z.number().positive().max(10_000).nullable() }),
  z.object({ total: z.int().positive().max(1_000_000_000) }),
]);

const decision = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('confirmar') }),
  z.object({ accion: z.literal('descartar'), motivo: texto(300) }),
  z.object({ accion: z.literal('recuperar') }),
  // Estas dos, y descartar, también sirven con lo que ya se envió.
  z.object({ accion: z.literal('insistir'), nota: texto(500).nullable().default(null) }),
  z.object({ accion: z.literal('reasignar'), contraparte: texto(20), motivo: texto(300) }),
]);

/** Lo que muestran y permiten el panel de trabajo y el visor del expediente. */
export const rutasPanel = [
  ruta('GET', '/inicio', { permiso: 'leer' }, ({ p }) => verInicio(p)),
  ruta('GET', '/gestion', { permiso: 'leer' }, ({ p }) => verGestion(p)),
  ruta('GET', '/requisitos', { permiso: 'leer' }, ({ p, peticion }) =>
    verRequisitos(p, new URL(peticion.url).origin),
  ),
  ruta('POST', '/avisos/:id/resolver', { permiso: 'gestionar' }, ({ p, de, quien }) => {
    resolverAviso(p, de('id'), quien.id, 'Lo vio y lo cerró');
  }),
  ruta(
    'POST',
    '/reiniciar',
    { permiso: 'configurar', entrada: z.object({ proyecto: texto(80) }) },
    ({ p, entrada, quien }) => {
      // Borra todo: escribir el nombre evita hacerlo sin querer.
      if (entrada.proyecto !== proyectoDe(p).nombre) throw new Rechazo('Ese no es el nombre del proyecto', 400);
      reiniciar(p, quien.id);
    },
  ),

  // ─── La visita, vista desde el panel

  ruta('GET', '/inspecciones/:id/marcha', { permiso: 'leer', inspeccion: 'id' }, ({ p, de }) =>
    verMarcha(p, de('id'), { guia: disponible(p.arnes.falta), voz: disponible(p.voz.falta) }),
  ),
  ruta(
    'GET',
    '/inspecciones/:id/camara',
    { permiso: 'leer', inspeccion: 'id', constancia: true },
    ({ p, de }) => ultimaImagen(p, de('id')),
  ),

  // ─── La unidad y su expediente

  ruta('GET', '/unidades/:id', { permiso: 'leer', constancia: true }, ({ p, de }) => verUnidad(p, de('id'))),
  ruta(
    'PATCH',
    '/unidades/:id',
    { permiso: 'gestionar', entrada: z.object({ entregaEl: dia.nullable() }) },
    ({ p, de, entrada, quien }) => fijarEntrega(p, de('id'), entrada.entregaEl, quien.id),
  ),
  ruta(
    'POST',
    '/unidades/:id/apta',
    { permiso: 'gestionar', entrada: z.object({ nota: z.string().trim().max(1000) }) },
    ({ p, de, entrada, quien }) => darPorApta(p, de('id'), entrada.nota, quien.id),
  ),
  ruta('DELETE', '/unidades/:id/apta', { permiso: 'gestionar' }, ({ p, de, quien }) =>
    quitarApta(p, de('id'), quien.id),
  ),
  ruta(
    'PATCH',
    '/expedientes/:id',
    {
      permiso: 'gestionar',
      entrada: z.object({ resumen: texto(3000), incluirCostos: z.boolean() }).partial(),
    },
    ({ p, de, entrada, quien }) => corregirExpediente(p, de('id'), entrada, quien.id),
  ),
  ruta(
    'POST',
    '/expedientes/:id/aprobar',
    { permiso: 'gestionar', entrada: z.object({ incluirCostos: z.boolean() }) },
    ({ p, de, entrada, quien }) => aprobarExpediente(p, de('id'), entrada.incluirCostos, quien.id),
  ),
  ruta(
    'POST',
    '/expedientes/:id/hallazgos',
    {
      permiso: 'gestionar',
      entrada: z.object({ lugar: punto2D, titulo, descripcion: parrafo, partida, severidad }),
    },
    ({ p, de, entrada, quien }) => agregarHallazgo(p, de('id'), entrada, quien.id),
  ),
  ruta(
    'PATCH',
    '/hallazgos/:id',
    {
      permiso: 'gestionar',
      entrada: z
        .object({
          titulo,
          descripcion: parrafo,
          justificacion: z.string().trim().max(2000),
          partida,
          severidad,
          contraparte: texto(20),
          lugar: punto2D,
          costo,
        })
        .partial(),
    },
    ({ p, de, entrada, quien }) => corregirHallazgo(p, de('id'), entrada, quien.id),
  ),
  ruta(
    'POST',
    '/hallazgos/:id/decision',
    { permiso: 'gestionar', entrada: decision },
    ({ p, de, entrada, quien }) => decidir(p, de('id'), entrada, quien.id),
  ),
];
