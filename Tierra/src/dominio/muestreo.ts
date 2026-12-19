import type { Cuadro, PuntoRevision, Turno } from './tipos.ts';

/** Palabras con que alguien muestra algo en vez de describirlo. */
const SENALA =
  /\b(mira|mire|miren|acá|aca|aquí|aqui|esto|esta|este|estas|estos|ahí|ahi|fíjate|fijate|ves|ve|observa|muestro|mostrando|se ve|se nota|cómo lo ves|qué ves)\b/i;

/** Si conviene que el agente vea el cuadro en este turno. Ver cuesta tiempo y dinero. */
export function convieneMirar(texto: string, punto: Pick<PuntoRevision, 'metodo'> | null): boolean {
  return SENALA.test(texto) || punto?.metodo === 'vista';
}

export interface OpcionesMuestreo {
  /** Uno cada tanto, aunque no pase nada. */
  cadaMs: number;
  /** Desde qué cambio de escena se toma un cuadro extra. */
  umbralCambio: number;
  /** Cuánto antes y después de una frase del inspector. */
  alrededorMs: number;
  /** Tope de cuadros a revisar. */
  maximo: number;
}

export const MUESTREO: OpcionesMuestreo = {
  cadaMs: 4000,
  umbralCambio: 0.35,
  alrededorMs: 1500,
  maximo: 240,
};

/**
 * Cuadros que mira la segunda pasada: uno cada pocos segundos, más los que rodean un cambio de
 * escena o una frase del inspector. Si son demasiados, se ralean los periódicos y no los demás.
 */
export function muestrearCuadros(
  cuadros: Cuadro[],
  turnos: Pick<Turno, 'quien' | 'ms'>[],
  opciones: OpcionesMuestreo = MUESTREO,
): Cuadro[] {
  const enOrden = [...cuadros].sort((a, b) => a.ms - b.ms);
  const importantes = new Set<string>();
  const periodicos: Cuadro[] = [];
  let ultimo = Number.NEGATIVE_INFINITY;
  for (const c of enOrden) {
    if (c.cambio >= opciones.umbralCambio) importantes.add(c.id);
    if (c.ms - ultimo >= opciones.cadaMs) {
      periodicos.push(c);
      ultimo = c.ms;
    }
  }
  for (const t of turnos) {
    if (t.quien !== 'inspector') continue;
    const cerca = enOrden
      .filter((c) => Math.abs(c.ms - t.ms) <= opciones.alrededorMs)
      .sort((a, b) => Math.abs(a.ms - t.ms) - Math.abs(b.ms - t.ms));
    if (cerca[0]) importantes.add(cerca[0].id);
  }
  const sueltos = periodicos.filter((c) => !importantes.has(c.id));
  const cupo = Math.max(0, opciones.maximo - importantes.size);
  const paso = sueltos.length > cupo && cupo > 0 ? sueltos.length / cupo : 1;
  const elegidos = new Set(
    cupo === 0 ? [] : sueltos.filter((_, i) => Math.floor(i / paso) !== Math.floor((i - 1) / paso)).map((c) => c.id),
  );
  return enOrden
    .filter((c) => importantes.has(c.id) || elegidos.has(c.id))
    .slice(0, opciones.maximo);
}

export function enLotes<T>(lista: T[], tamano: number): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) lotes.push(lista.slice(i, i + tamano));
  return lotes;
}
