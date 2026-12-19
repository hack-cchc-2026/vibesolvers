import type { Planta, Punto2D, Recinto } from './tipos.ts';

/** Superficie de un polígono, en la unidad de sus puntos al cuadrado. */
export function areaPoligono(puntos: Punto2D[]): number {
  let suma = 0;
  for (let i = 0; i < puntos.length; i++) {
    const a = puntos[i]!;
    const b = puntos[(i + 1) % puntos.length]!;
    suma += a.x * b.y - b.x * a.y;
  }
  return Math.abs(suma) / 2;
}

export function centroide(puntos: Punto2D[]): Punto2D {
  let x = 0;
  let y = 0;
  let suma = 0;
  for (let i = 0; i < puntos.length; i++) {
    const a = puntos[i]!;
    const b = puntos[(i + 1) % puntos.length]!;
    const cruz = a.x * b.y - b.x * a.y;
    x += (a.x + b.x) * cruz;
    y += (a.y + b.y) * cruz;
    suma += cruz;
  }
  if (Math.abs(suma) < 1e-9) return puntos[0] ?? { x: 0, y: 0 };
  return { x: x / (3 * suma), y: y / (3 * suma) };
}

export function puntoEnPoligono(p: Punto2D, poligono: Punto2D[]): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i]!;
    const b = poligono[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      dentro = !dentro;
    }
  }
  return dentro;
}

/** Largo de cada muro de un recinto, en milímetros. */
export const murosDe = (r: Pick<Recinto, 'poligono'>): number[] =>
  r.poligono.map((a, i) => {
    const b = r.poligono[(i + 1) % r.poligono.length]!;
    return Math.hypot(b.x - a.x, b.y - a.y);
  });

/** Recinto en que cae un punto de la planta. */
export function recintoEn(planta: Planta, p: Punto2D): Recinto | null {
  return planta.recintos.find((r) => puntoEnPoligono(p, r.poligono)) ?? null;
}

/** Cuánto muro comparten dos lados paralelos a un eje. */
function traslape(a1: Punto2D, a2: Punto2D, b1: Punto2D, b2: Punto2D): number {
  const holgura = 1;
  for (const [eje, otro] of [
    ['x', 'y'],
    ['y', 'x'],
  ] as const) {
    const mismoPlano =
      Math.abs(a1[eje] - a2[eje]) < holgura &&
      Math.abs(b1[eje] - b2[eje]) < holgura &&
      Math.abs(a1[eje] - b1[eje]) < holgura;
    if (!mismoPlano) continue;
    const desde = Math.max(Math.min(a1[otro], a2[otro]), Math.min(b1[otro], b2[otro]));
    const hasta = Math.min(Math.max(a1[otro], a2[otro]), Math.max(b1[otro], b2[otro]));
    if (hasta > desde) return hasta - desde;
  }
  return 0;
}

/**
 * Recintos que comparten muro con el indicado. Sale de la geometría de la planta,
 * para que una filtración haga revisar al otro lado del muro sin mantener una lista a mano.
 */
export function recintosContiguos(planta: Planta, recinto: string, minimoMm = 300): string[] {
  const origen = planta.recintos.find((r) => r.id === recinto);
  if (!origen) return [];
  const contiguos: string[] = [];
  for (const otro of planta.recintos) {
    if (otro.id === recinto) continue;
    let comun = 0;
    for (let i = 0; i < origen.poligono.length; i++) {
      for (let j = 0; j < otro.poligono.length; j++) {
        comun += traslape(
          origen.poligono[i]!,
          origen.poligono[(i + 1) % origen.poligono.length]!,
          otro.poligono[j]!,
          otro.poligono[(j + 1) % otro.poligono.length]!,
        );
      }
    }
    if (comun >= minimoMm) contiguos.push(otro.id);
  }
  return contiguos;
}

// ───────────────────────── Medir sobre una foto con una tarjeta de referencia

/** Tarjeta bancaria o de identificación (ISO/IEC 7810 ID-1), en milímetros. */
export const TARJETA = { ancho: 85.6, alto: 53.98 };

/** Resuelve un sistema lineal por eliminación de Gauss con pivoteo. */
function resolver(matriz: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = matriz.map((fila, i) => [...fila, b[i]!]);
  for (let c = 0; c < n; c++) {
    let pivote = c;
    for (let f = c + 1; f < n; f++) {
      if (Math.abs(m[f]![c]!) > Math.abs(m[pivote]![c]!)) pivote = f;
    }
    if (Math.abs(m[pivote]![c]!) < 1e-12) return null;
    [m[c], m[pivote]] = [m[pivote]!, m[c]!];
    for (let f = 0; f < n; f++) {
      if (f === c) continue;
      const factor = m[f]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[f]![k]! -= factor * m[c]![k]!;
    }
  }
  return m.map((fila, i) => fila[n]! / fila[i]!);
}

/** Ordena cuatro esquinas en el sentido del reloj, partiendo por un lado largo. */
export function ordenarEsquinas(esquinas: Punto2D[]): Punto2D[] {
  const c = {
    x: esquinas.reduce((s, p) => s + p.x, 0) / 4,
    y: esquinas.reduce((s, p) => s + p.y, 0) / 4,
  };
  const enOrden = [...esquinas].sort(
    (a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x),
  );
  const lado = (i: number) =>
    Math.hypot(
      enOrden[i]!.x - enOrden[(i + 1) % 4]!.x,
      enOrden[i]!.y - enOrden[(i + 1) % 4]!.y,
    );
  const primeroEsLargo = lado(0) + lado(2) >= lado(1) + lado(3);
  return primeroEsLargo ? enOrden : [...enOrden.slice(1), enOrden[0]!];
}

/**
 * Superficie real de una marca dibujada sobre una foto, en metros cuadrados.
 * Las cuatro esquinas de la tarjeta dan la perspectiva completa, así que la foto
 * puede estar tomada de lado. Supone que la tarjeta está apoyada en la misma superficie que el daño.
 */
export function areaRealM2(marca: Punto2D[], esquinasTarjeta: Punto2D[]): number | null {
  if (marca.length < 3 || esquinasTarjeta.length !== 4) return null;
  if (areaPoligono(esquinasTarjeta) < 100) return null;
  const desde = ordenarEsquinas(esquinasTarjeta);
  const hacia = [
    { x: 0, y: 0 },
    { x: TARJETA.ancho, y: 0 },
    { x: TARJETA.ancho, y: TARJETA.alto },
    { x: 0, y: TARJETA.alto },
  ];
  const filas: number[][] = [];
  const terminos: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = desde[i]!;
    const q = hacia[i]!;
    filas.push([p.x, p.y, 1, 0, 0, 0, -q.x * p.x, -q.x * p.y]);
    terminos.push(q.x);
    filas.push([0, 0, 0, p.x, p.y, 1, -q.y * p.x, -q.y * p.y]);
    terminos.push(q.y);
  }
  const h = resolver(filas, terminos);
  if (!h) return null;
  const [a, b, c, d, e, f, g, k] = h as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const enMm = marca.map((p) => {
    const w = g * p.x + k * p.y + 1;
    return { x: (a * p.x + b * p.y + c) / w, y: (d * p.x + e * p.y + f) / w };
  });
  const m2 = areaPoligono(enMm) / 1e6;
  return Number.isFinite(m2) ? m2 : null;
}
