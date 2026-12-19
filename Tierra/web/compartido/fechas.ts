import { diaDe, diaEnPalabras, enChile, sumarDias, ZONA } from '../../src/dominio/tiempo.ts';

const dosCifras = (n: number) => String(n).padStart(2, '0');

const hora = (instante: Date) => {
  const { hora, minuto } = enChile(instante);
  return `${dosCifras(hora)}:${dosCifras(minuto)}`;
};

/** «hace 4 min», «hoy 09:12», «ayer 18:30» o «lunes 21 de diciembre, 18:30». */
export function haceCuanto(iso: string, ahora = new Date()): string {
  const minutos = Math.floor((ahora.getTime() - Date.parse(iso)) / 60_000);
  if (minutos < 1) return 'recién';
  return minutos < 60 ? `hace ${minutos} min` : aLas(iso, ahora);
}

/** «hoy 09:12», «mañana 18:30» o «lunes 21 de diciembre, 18:30». Sirve también para lo que viene. */
export function aLas(iso: string, ahora = new Date()): string {
  const cuando = new Date(iso);
  const [dia, hoy] = [diaDe(cuando), diaDe(ahora)];
  const cerca = { [sumarDias(hoy, -1)]: 'ayer', [hoy]: 'hoy', [sumarDias(hoy, 1)]: 'mañana' }[dia];
  return `${cerca ?? `${diaEnPalabras(dia)},`} ${hora(cuando)}`;
}

const completa = new Intl.DateTimeFormat('es-CL', {
  timeZone: ZONA,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const corta = new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, day: 'numeric', month: 'short' });

/** «19 dic» */
export const diaCorto = (iso: string) => corta.format(new Date(iso)).replace('.', '');

/** «19 dic, 08:05:32» */
export const alSegundo = (iso: string) => completa.format(new Date(iso)).replace('.', '');

/** Cuánto falta para un día: «en 3 días», «mañana», «hace 2 días». */
export function cuantoFalta(dia: string, hoy = diaDe(new Date())): string {
  const dias = Math.round((Date.parse(dia) - Date.parse(hoy)) / 86_400_000);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  if (dias === -1) return 'ayer';
  return dias > 0 ? `en ${dias} días` : `hace ${-dias} días`;
}

/** «850 ms», «3,2 s» o «2 min 5 s» */
export function duracion(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 })} s`;
  return `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`;
}

/** Costo del modelo, en dólares: casi siempre son décimas de centavo. */
export const enDolares = (n: number) =>
  `US$ ${n.toLocaleString('es-CL', n < 0.1 ? { maximumSignificantDigits: 2 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
