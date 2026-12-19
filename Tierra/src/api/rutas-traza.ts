import * as z from 'zod';
import { exportarTraza, trazaEnPlanilla } from '../casos/exportar-traza.ts';
import { abrirDecision, historiaDeHallazgo, resumirTraza, verAccesos, verDecisiones } from '../casos/traza.ts';
import { diaDe } from '../dominio/tiempo.ts';
import { leerConsulta } from './formas.ts';
import { ruta } from './ruta.ts';

const filtro = z.object({
  agente: z.enum(['guia', 'revisor', 'redactor', 'coordinador']).optional(),
  unidad: z.string().max(40).optional(),
  resultado: z.enum(['pendiente', 'confirmado', 'corregido', 'descartado']).optional(),
  limite: z.coerce.number().int().min(1).max(500).default(100),
});

const descarga = z.object({
  formato: z.enum(['json', 'csv']),
  unidad: z.string().max(40).optional(),
});

const TIPO = { json: 'application/json', csv: 'text/csv; charset=utf-8' } as const;

/** El visor de trazabilidad (D17). Todo es de lectura: la traza no se corrige. */
export const rutasTraza = [
  ruta('GET', '/traza/resumen', { permiso: 'leer' }, ({ p }) => resumirTraza(p)),
  ruta('GET', '/traza/decisiones', { permiso: 'leer' }, ({ p, consulta }) =>
    verDecisiones(p, leerConsulta(consulta, filtro)),
  ),
  ruta('GET', '/traza/decisiones/:id', { permiso: 'leer', constancia: true }, ({ p, de }) =>
    abrirDecision(p, de('id')),
  ),
  ruta('GET', '/traza/accesos', { permiso: 'leer' }, ({ p }) => verAccesos(p)),
  ruta('GET', '/traza/exportar', { permiso: 'leer', constancia: true }, ({ p, consulta }) => {
    const { formato, unidad = null } = leerConsulta(consulta, descarga);
    const traza = exportarTraza(p, unidad);
    const nombre = `traza-${unidad ?? 'proyecto'}-${diaDe(p.almacen.ahora())}.${formato}`;
    return new Response(formato === 'csv' ? trazaEnPlanilla(traza) : JSON.stringify(traza, null, 2), {
      headers: {
        'content-type': TIPO[formato],
        'content-disposition': `attachment; filename="${nombre}"`,
        'cache-control': 'no-store',
      },
    });
  }),
  ruta('GET', '/hallazgos/:id/traza', { permiso: 'leer', constancia: true }, ({ p, de }) =>
    historiaDeHallazgo(p, de('id')),
  ),
];
