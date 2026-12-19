import * as z from 'zod';
import {
  cambiarProyecto,
  guardarContraparte,
  guardarCosto,
  guardarPersona,
  guardarPunto,
  quitarPersona,
} from '../casos/configuracion.ts';
import { proyectoDe } from '../casos/puertos.ts';
import { dia, partida, severidad, texto, tipoElemento, unidadCantidad } from './formas.ts';
import { ruta } from './ruta.ts';

const persona = z.object({
  correo: texto(200),
  nombre: texto(80),
  rol: z.enum(['administrador', 'responsable', 'inspector', 'auditor']),
});

const contraparte = z.object({
  nombre: texto(80),
  contacto: texto(80),
  partidas: z.array(partida).min(1),
  canalPreferido: z.enum(['correo', 'whatsapp']),
  correo: texto(200).nullable(),
  whatsapp: texto(40).nullable(),
});

const plazos = z.object({
  // Admite fracciones: en la demo una respuesta se espera minutos.
  respuestaHoras: z.number().min(0.01).max(240),
  maximoInsistencias: z.int().min(0).max(5),
  soloHorarioHabil: z.boolean(),
  reparacionDias: z.object({
    leve: z.int().min(0).max(90),
    media: z.int().min(0).max(90),
    grave: z.int().min(0).max(90),
  }),
});

const punto = z.object({
  id: z.string().regex(/^PR-\d{2,4}$/),
  titulo: texto(80),
  elementos: z.array(tipoElemento).min(1),
  recintos: z.array(texto(40)).optional(),
  queRevisar: texto(),
  metodo: z.enum(['vista', 'medicion', 'prueba']),
  medicion: z
    .object({
      tipo: z.enum(['plomo', 'nivel']),
      tolerancia: z.object({ maximo: z.number().positive(), fuente: texto(200) }).nullable(),
    })
    .optional(),
  instruccion: texto(),
  severidad,
  bloqueaEntrega: z.boolean(),
  partida,
  frecuencia: z.int().min(1).max(5),
  siFalla: z
    .array(z.object({ punto: texto(20), donde: z.enum(['mismo_recinto', 'recintos_contiguos']) }))
    .optional(),
  reparacion: texto(20).optional(),
});

const costo = z.object({
  id: z.string().regex(/^REP-\d{2,4}$/),
  reparacion: texto(),
  partida,
  unidad: unidadCantidad,
  unitario: z.number().positive(),
  minimo: z.number().positive(),
  maximo: z.number().positive(),
  cantidadTipica: z.number().positive(),
  nota: texto().nullable(),
  fuente: z.object({
    nombre: texto(),
    codigos: z.array(texto(40)),
    region: texto(80),
    ufValor: z.number().positive(),
    ufFecha: dia,
  }),
  reales: z
    .array(z.object({ hallazgo: texto(20), unitario: z.number().positive(), cuando: texto(40) }))
    .optional(),
});

export const rutasConfiguracion = [
  ruta('GET', '/configuracion', { permiso: ['configurar', 'gestionar', 'leer'] }, ({ p }) => ({
    proyecto: proyectoDe(p),
    personas: p.almacen.buscar('personas'),
    contrapartes: p.almacen.buscar('contrapartes'),
    plantas: p.almacen.buscar('plantas'),
    puntos: p.almacen.buscar('puntos'),
    costos: p.almacen.buscar('costos'),
  })),
  ruta(
    'PATCH',
    '/proyecto',
    {
      permiso: 'configurar',
      entrada: z
        .object({
          nombre: texto(80),
          organizacion: texto(80),
          pagaReparaciones: z.boolean(),
          plazos,
        })
        .partial(),
    },
    ({ p, entrada, quien }) => cambiarProyecto(p, entrada, quien.id),
  ),
  ruta('POST', '/personas', { permiso: 'configurar', entrada: persona }, ({ p, entrada, quien }) =>
    guardarPersona(p, null, entrada, quien.id),
  ),
  ruta(
    'PUT',
    '/personas/:id',
    { permiso: 'configurar', entrada: persona },
    ({ p, de, entrada, quien }) => guardarPersona(p, de('id'), entrada, quien.id),
  ),
  ruta('DELETE', '/personas/:id', { permiso: 'configurar' }, ({ p, de, quien }) =>
    quitarPersona(p, de('id'), quien.id),
  ),
  ruta(
    'POST',
    '/contrapartes',
    { permiso: 'configurar', entrada: contraparte },
    ({ p, entrada, quien }) => guardarContraparte(p, null, entrada, quien.id),
  ),
  ruta(
    'PUT',
    '/contrapartes/:id',
    { permiso: 'configurar', entrada: contraparte },
    ({ p, de, entrada, quien }) => guardarContraparte(p, de('id'), entrada, quien.id),
  ),
  ruta('PUT', '/puntos', { permiso: 'configurar', entrada: punto }, ({ p, entrada, quien }) =>
    guardarPunto(p, entrada, quien.id),
  ),
  ruta('PUT', '/costos', { permiso: 'configurar', entrada: costo }, ({ p, entrada, quien }) =>
    guardarCosto(p, entrada, quien.id),
  ),
];
