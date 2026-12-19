import { centroide, puntoEnPoligono } from '../../src/dominio/geometria.ts';
import type { Elemento, Punto2D, Recinto } from '../../src/dominio/tipos.ts';

/** Geometría para dibujar la planta. Todo en milímetros de la vivienda. */

const suma = (a: Punto2D, b: Punto2D, k = 1): Punto2D => ({ x: a.x + b.x * k, y: a.y + b.y * k });

const direccion = (grados: number): Punto2D => ({
  x: Math.cos((grados * Math.PI) / 180),
  y: Math.sin((grados * Math.PI) / 180),
});

export const puntos = (lista: Punto2D[]) => lista.map((p) => `${p.x},${p.y}`).join(' ');

export interface Vano {
  a: Punto2D;
  b: Punto2D;
}

/** Los bordes del hueco que deja una puerta o una ventana en el muro. */
export function vanoDe(e: Elemento): Vano {
  const u = direccion(e.giro ?? 0);
  const medio = (e.anchoMm ?? 800) / 2;
  return { a: suma(e, u, -medio), b: suma(e, u, medio) };
}

/** La hoja abierta y el arco que barre, hacia adentro de su recinto. */
export function hojaDe(e: Elemento, recinto: Recinto): string {
  const { a, b } = vanoDe(e);
  const ancho = e.anchoMm ?? 800;
  const u = direccion(e.giro ?? 0);
  const centro = centroide(recinto.poligono);
  const haciaAdentro = (centro.x - e.x) * -u.y + (centro.y - e.y) * u.x >= 0;
  const n = haciaAdentro ? { x: -u.y, y: u.x } : { x: u.y, y: -u.x };
  const punta = suma(a, n, ancho);
  return `M${a.x} ${a.y}L${punta.x} ${punta.y}A${ancho} ${ancho} 0 0 ${haciaAdentro ? 0 : 1} ${b.x} ${b.y}`;
}

/** Cuánto hay que girar un artefacto para que quede de espaldas al muro más cercano. */
export function giroHaciaMuro(e: Elemento, recinto: Recinto): number {
  let mejor = { distancia: Number.POSITIVE_INFINITY, giro: 0 };
  recinto.poligono.forEach((p, i) => {
    const q = recinto.poligono[(i + 1) % recinto.poligono.length]!;
    const largo = Math.hypot(q.x - p.x, q.y - p.y);
    const t = Math.max(0, Math.min(1, ((e.x - p.x) * (q.x - p.x) + (e.y - p.y) * (q.y - p.y)) / largo ** 2));
    const cerca = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    const distancia = Math.hypot(cerca.x - e.x, cerca.y - e.y);
    if (distancia < mejor.distancia) {
      mejor = { distancia, giro: (Math.atan2(cerca.y - e.y, cerca.x - e.x) * 180) / Math.PI + 90 };
    }
  });
  return Math.round(mejor.giro / 90) * 90;
}

/**
 * Dónde escribir el nombre de un recinto, con letra de ese alto: lo más arriba que quepa sin salirse
 * ni tapar un artefacto.
 */
export function lugarDelNombre(
  { nombre, poligono }: Recinto,
  artefactos: Elemento[],
  letra: number,
): Punto2D & { ancla: 'middle' | 'start' } {
  const xs = poligono.map((p) => p.x);
  const ys = poligono.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (x1 - x0 > 3 * (y1 - y0)) return { x: x0 + letra, y: (y0 + y1) / 2 + letra * 0.35, ancla: 'start' };
  const { x, y: centro } = centroide(poligono);
  const medio = nombre.length * letra * 0.28;
  const tapa = (y: number) =>
    artefactos.some((e) => {
      const lado = (e.anchoMm ?? 400) / 2;
      return Math.abs(e.x - x) < medio + lado && Math.abs(e.y - (y - letra * 0.35)) < lado + letra * 0.6;
    });
  const cabe = (y: number) => [x - medio, x + medio].every((lado) => puntoEnPoligono({ x: lado, y: y - letra }, poligono));
  for (let y = y0 + letra * 1.7; y < y1 - letra; y += letra / 2) {
    if (cabe(y) && !tapa(y)) return { x, y, ancla: 'middle' };
  }
  return { x, y: centro, ancla: 'middle' };
}

/** Los pines que caen en el mismo lugar se abren en abanico para poder tocarlos todos. */
export function separar<T extends Punto2D>(pines: T[], distancia: number): (T & Punto2D)[] {
  const grupos: T[][] = [];
  for (const pin of pines) {
    const cerca = grupos.find((g) => Math.hypot(g[0]!.x - pin.x, g[0]!.y - pin.y) < distancia * 0.8);
    if (cerca) cerca.push(pin);
    else grupos.push([pin]);
  }
  return grupos.flatMap((g) => {
    if (g.length === 1) return g;
    const radio = Math.max(distancia * 0.62, (distancia * g.length) / (2 * Math.PI));
    return g.map((pin, i) => ({ ...pin, ...suma(g[0]!, direccion((360 / g.length) * i - 90), radio) }));
  });
}
