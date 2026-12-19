import type { UsoModelo } from '../dominio/tipos.ts';

/** Dólares por millón de tokens. Página de precios de Anthropic, leída el 19 de diciembre de 2026. */
interface Precio {
  entrada: number;
  cacheEscrita5m: number;
  cacheEscrita1h: number;
  cacheLeida: number;
  salida: number;
}

const precio = (
  entrada: number,
  cacheEscrita5m: number,
  cacheEscrita1h: number,
  cacheLeida: number,
  salida: number,
): Precio => ({ entrada, cacheEscrita5m, cacheEscrita1h, cacheLeida, salida });

/** Haiku cuesta más cuando la petición completa, con lo leído de la caché, pasa de este largo. */
const PETICION_LARGA = 100_000;

const PRECIOS: Record<string, { normal: Precio; larga?: Precio }> = {
  'claude-haiku-5-5': {
    normal: precio(0.1, 0.125, 0.2, 0.01, 0.5),
    larga: precio(0.5, 0.625, 1, 0.05, 2.5),
  },
  'claude-sonnet-5-5': { normal: precio(2, 2.5, 4, 0.1, 10) },
  'claude-opus-5-5': { normal: precio(4, 5, 8, 0.2, 20) },
  // Los modelos a los que el servidor puede pasar una negativa de los de arriba.
  'claude-sonnet-5': { normal: precio(2, 2.5, 4, 0.2, 10) },
  'claude-opus-5': { normal: precio(5, 6.25, 10, 0.5, 25) },
  'claude-opus-4-8': { normal: precio(5, 6.25, 10, 0.5, 25) },
};

/** Algunas respuestas agregan una fecha al nombre. Gana el nombre más largo que calza. */
const conocido = (modelo: string) =>
  Object.keys(PRECIOS)
    .filter((nombre) => modelo === nombre || modelo.startsWith(`${nombre}-2`))
    .sort((a, b) => b.length - a.length)[0];

export function exigirPrecio(modelo: string): void {
  if (!conocido(modelo)) {
    throw new Error(`No hay precio para «${modelo}». Agrégalo en src/agentes/precios.ts`);
  }
}

/** Costo en dólares de una petición. */
export function costoDe(modelo: string, uso: UsoModelo, cache: '5m' | '1h'): number {
  const nombre = conocido(modelo);
  if (!nombre) return 0;
  const { normal, larga } = PRECIOS[nombre]!;
  const total = uso.entrada + uso.cacheLeida + uso.cacheEscrita;
  const p = larga && total > PETICION_LARGA ? larga : normal;
  return (
    (uso.entrada * p.entrada +
      uso.cacheEscrita * (cache === '1h' ? p.cacheEscrita1h : p.cacheEscrita5m) +
      uso.cacheLeida * p.cacheLeida +
      uso.salida * p.salida) /
    1_000_000
  );
}

export const USO_CERO: UsoModelo = { entrada: 0, salida: 0, cacheLeida: 0, cacheEscrita: 0 };

export const sumarUso = (a: UsoModelo, b: UsoModelo): UsoModelo => ({
  entrada: a.entrada + b.entrada,
  salida: a.salida + b.salida,
  cacheLeida: a.cacheLeida + b.cacheLeida,
  cacheEscrita: a.cacheEscrita + b.cacheEscrita,
});
