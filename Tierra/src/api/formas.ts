import * as z from 'zod';
import { Rechazo } from '../casos/errores.ts';
import { PARTIDAS, SEVERIDADES } from '../dominio/nombres.ts';
import type { TipoElemento } from '../dominio/tipos.ts';

/** Piezas que se repiten en lo que recibe la API. */

export const texto = (maximo = 400) => z.string().trim().min(1).max(maximo);
export const dia = z.iso.date();
export const severidad = z.enum(SEVERIDADES);
export const unidadCantidad = z.enum(['m2', 'm', 'u']);
export const punto2D = z.object({ x: z.number().finite(), y: z.number().finite() });

export const partida = z.enum(PARTIDAS);

/** Lo que viene después del signo de pregunta en la dirección. */
export function leerConsulta<S extends z.ZodType>(consulta: URLSearchParams, forma: S): z.infer<S> {
  const leido = forma.safeParse(Object.fromEntries(consulta));
  if (leido.success) return leido.data;
  const [primero] = leido.error.issues;
  throw new Rechazo(`${primero?.path.join('.')}: ${primero?.message}`, 400);
}

export const tipoElemento = z.enum([
  'puerta',
  'ventana',
  'muros',
  'cielo',
  'piso',
  'enchufe',
  'lavamanos',
  'wc',
  'ducha',
  'lavaplatos',
  'mueble',
  'extractor',
] satisfies [TipoElemento, ...TipoElemento[]]);
