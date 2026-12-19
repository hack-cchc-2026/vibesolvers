import type { FilaCosto, Hallazgo, Proyecto } from './tipos.ts';

export interface Calculo {
  estado: 'calculada' | 'sin_precio' | 'no_corresponde';
  unitario: number | null;
  cantidad: number | null;
  total: number | null;
  minimo: number | null;
  maximo: number | null;
  /** La cuenta escrita, para mostrarla junto al monto. */
  detalle: string;
}

const NADA = { unitario: null, cantidad: null, total: null, minimo: null, maximo: null };

const pesos = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
});
export const enPesos = (n: number) => pesos.format(n).replace(/\s/g, '');

export const enCantidad = (n: number) =>
  new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 }).format(n);

export const UNIDADES = { m2: 'm²', m: 'm', u: 'un.' } as const;

/** Una superficie medida, en la unidad que se entiende mejor: un daño chico, en centímetros cuadrados. */
export const enSuperficie = (m2: number) => (m2 < 0.1 ? `${enCantidad(Math.round(m2 * 10_000))} cm²` : `${enCantidad(m2)} m²`);

/** Casos reales desde los que manda la experiencia propia y no la base. */
export const REALES_SUFICIENTES = 3;

function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio]! : (orden[medio - 1]! + orden[medio]!) / 2;
}

/**
 * El costo unitario vigente de una fila. Con pocas reparaciones cerradas manda la base y el rango
 * se abre para incluirlas; con suficientes, manda la mediana de lo que de verdad costó.
 */
export function unitarioVigente(fila: FilaCosto): {
  unitario: number;
  minimo: number;
  maximo: number;
  segun: 'base' | 'reales';
} {
  const reales = (fila.reales ?? []).map((r) => r.unitario);
  if (reales.length >= REALES_SUFICIENTES) {
    return {
      unitario: Math.round(mediana(reales)),
      minimo: Math.min(...reales),
      maximo: Math.max(...reales),
      segun: 'reales',
    };
  }
  return {
    unitario: fila.unitario,
    minimo: Math.min(fila.minimo, ...reales),
    maximo: Math.max(fila.maximo, ...reales),
    segun: 'base',
  };
}

/** Cantidad × costo unitario. El modelo propone la fila y la cantidad; la cuenta la hace esta regla. */
export function estimar(
  proyecto: Pick<Proyecto, 'pagaReparaciones'>,
  hallazgo: Pick<Hallazgo, 'cantidad'>,
  fila: FilaCosto | null,
): Calculo {
  if (!proyecto.pagaReparaciones) {
    return { estado: 'no_corresponde', ...NADA, detalle: 'La organización no paga las reparaciones' };
  }
  if (!fila) {
    return { estado: 'sin_precio', ...NADA, detalle: 'No hay un costo comparable en la base' };
  }
  const cantidad = hallazgo.cantidad ?? fila.cantidadTipica;
  if (!(cantidad > 0)) {
    return { estado: 'sin_precio', ...NADA, detalle: 'Falta la cantidad a reparar' };
  }
  const { unitario, minimo, maximo, segun } = unitarioVigente(fila);
  const total = Math.round(cantidad * unitario);
  return {
    estado: 'calculada',
    unitario,
    cantidad,
    total,
    minimo: Math.round(cantidad * minimo),
    maximo: Math.round(cantidad * maximo),
    detalle: `${enCantidad(cantidad)} ${UNIDADES[fila.unidad]} × ${enPesos(unitario)} = ${enPesos(total)}${
      segun === 'reales' ? ', según reparaciones anteriores' : ''
    }`,
  };
}

/** Un texto que sale hacia una contraparte no puede llevar montos si el responsable no los habilitó. */
export function llevaMontos(texto: string): boolean {
  return /(\$\s?\d)|(\d[\d.,]*\s?(pesos|clp|uf\b|u\.f\.|lucas|millones|mil pesos))|(\buf\s?\d)/i.test(
    texto,
  );
}
