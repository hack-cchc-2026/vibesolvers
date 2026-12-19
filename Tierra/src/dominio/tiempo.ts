/** Días y horas hábiles en Chile. Los días son texto AAAA-MM-DD; las horas, instantes. */

export const ZONA = 'America/Santiago';

/** Feriados legales que caen dentro del horizonte de la demo. Se amplía por año. */
const FERIADOS = new Set([
  '2026-12-25',
  '2027-01-01',
  '2027-03-26',
  '2027-03-27',
  '2027-05-01',
  '2027-05-21',
]);

const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function enChile(instante: Date): { dia: string; hora: number; minuto: number; segundo: number } {
  const p = Object.fromEntries(partes.formatToParts(instante).map((x) => [x.type, x.value]));
  return {
    dia: `${p.year}-${p.month}-${p.day}`,
    hora: Number(p.hour),
    minuto: Number(p.minute),
    segundo: Number(p.second),
  };
}

export const diaDe = (instante: Date) => enChile(instante).dia;

/** Si el texto es un día que existe. Un 30 de febrero o un mes 13 no lo son. */
export function esDia(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(`${texto}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

/** 0 es domingo. */
export const diaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

export function sumarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function esHabil(dia: string): boolean {
  const semana = diaSemana(dia);
  return semana !== 0 && semana !== 6 && !FERIADOS.has(dia);
}

/** El mismo día si es hábil; si no, el siguiente que lo sea. */
export function habilDesde(dia: string): string {
  let d = dia;
  while (!esHabil(d)) d = sumarDias(d, 1);
  return d;
}

/** El día hábil anterior. */
export function habilAntes(dia: string): string {
  let d = sumarDias(dia, -1);
  while (!esHabil(d)) d = sumarDias(d, -1);
  return d;
}

export function sumarHabiles(dia: string, n: number): string {
  let d = dia;
  for (let faltan = n; faltan > 0; ) {
    d = sumarDias(d, 1);
    if (esHabil(d)) faltan -= 1;
  }
  return d;
}

/** Días hábiles que pasaron entre dos días. El mismo día son cero. */
export function habilesEntre(desde: string, hasta: string): number {
  let n = 0;
  for (let d = desde; d < hasta; ) {
    d = sumarDias(d, 1);
    if (esHabil(d)) n += 1;
  }
  return n;
}

const ABRE = 9;
const CIERRA = 18;
const HORA = 3_600_000;

/** Instante en que ese día abre el horario hábil en Chile. */
export function alAbrir(dia: string): Date {
  const supuesto = new Date(`${dia}T12:00:00Z`);
  const { hora, minuto } = enChile(supuesto);
  return new Date(supuesto.getTime() + (ABRE - hora) * HORA - minuto * 60_000);
}

/** Suma horas hábiles (lunes a viernes, de 9 a 18). */
export function sumarHorasHabiles(desde: Date, horas: number): Date {
  let t = desde.getTime();
  let faltan = horas * HORA;
  for (let vueltas = 0; vueltas < 1000; vueltas++) {
    const { dia, hora, minuto, segundo } = enChile(new Date(t));
    const delDia = hora * HORA + minuto * 60_000 + segundo * 1000;
    if (!esHabil(dia) || delDia >= CIERRA * HORA) {
      t += 24 * HORA - delDia + ABRE * HORA;
      continue;
    }
    if (delDia < ABRE * HORA) {
      t += ABRE * HORA - delDia;
      continue;
    }
    const queda = CIERRA * HORA - delDia;
    if (faltan <= queda) return new Date(t + faltan);
    faltan -= queda;
    t += queda;
  }
  return new Date(t);
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** «lunes 21 de diciembre» */
export function diaEnPalabras(dia: string): string {
  const [, mes, d] = dia.split('-');
  return `${DIAS[diaSemana(dia)]} ${Number(d)} de ${MESES[Number(mes) - 1]}`;
}

/** Segundo de la sesión como minuto:segundo. */
export function minutoSegundo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
