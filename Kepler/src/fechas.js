// Aritmética de días hábiles (lunes a viernes). Fechas como texto ISO "AAAA-MM-DD", en UTC.

const DIA = 86400000;
const aMs = (f) => Date.parse(f + 'T00:00:00Z');
const aIso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function esHabil(f) {
  const d = new Date(aMs(f)).getUTCDay();
  return d !== 0 && d !== 6;
}

/** Primer día hábil igual o posterior a f. */
export function alinear(f) {
  let ms = aMs(f);
  while (!esHabil(aIso(ms))) ms += DIA;
  return aIso(ms);
}

/** Suma n días hábiles (n puede ser 0 o negativo). */
export function sumarHabiles(f, n) {
  let ms = aMs(alinear(f));
  const paso = n >= 0 ? DIA : -DIA;
  let faltan = Math.abs(n);
  while (faltan > 0) {
    ms += paso;
    if (esHabil(aIso(ms))) faltan--;
  }
  return aIso(ms);
}

export const siguienteHabil = (f) => sumarHabiles(f, 1);

/** Días hábiles de a hasta b, con signo (positivo si b es posterior). */
export function difHabiles(a, b) {
  if (a === b) return 0;
  if (a > b) return -difHabiles(b, a);
  let n = 0;
  let ms = aMs(a);
  const fin = aMs(b);
  while (ms < fin) {
    ms += DIA;
    if (esHabil(aIso(ms))) n++;
  }
  return n;
}

export const maxFecha = (...fs) => fs.filter(Boolean).reduce((a, b) => (a > b ? a : b));

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "jue 14 ene" */
export function legible(f) {
  const d = new Date(aMs(f));
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}

export function rango(inicio, fin) {
  return inicio === fin ? legible(inicio) : `${legible(inicio)} al ${legible(fin)}`;
}
