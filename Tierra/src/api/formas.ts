import * as z from 'zod';
import { PARTIDAS, SEVERIDADES } from '../dominio/nombres.ts';
import type { TipoElemento } from '../dominio/tipos.ts';

/** Piezas que se repiten en lo que recibe la API. */

export const texto = (maximo = 400) => z.string().trim().min(1).max(maximo);
export const dia = z.iso.date();
export const severidad = z.enum(SEVERIDADES);
export const unidadCantidad = z.enum(['m2', 'm', 'u']);
export const punto2D = z.object({ x: z.number().finite(), y: z.number().finite() });

export const partida = z.enum(PARTIDAS);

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
