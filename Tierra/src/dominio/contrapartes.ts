import type { Contraparte, NombreCanal, Partida } from './tipos.ts';

/** Qué contraparte responde por una partida. Si ninguna la tiene, lo decide el responsable. */
export function contrapartePara(partida: Partida, contrapartes: Contraparte[]): Contraparte | null {
  return contrapartes.find((c) => c.partidas.includes(partida)) ?? null;
}

export function direccionDe(contraparte: Contraparte, canal: NombreCanal): string | null {
  return canal === 'correo' ? contraparte.correo : contraparte.whatsapp;
}

/** Canales por los que se le puede escribir, partiendo por el preferido. */
export function canalesDe(contraparte: Contraparte): NombreCanal[] {
  const otro: NombreCanal = contraparte.canalPreferido === 'correo' ? 'whatsapp' : 'correo';
  return [contraparte.canalPreferido, otro].filter((c) => direccionDe(contraparte, c) !== null);
}

/** Lo que usan los códigos de caso: nada que se confunda al copiarlo. */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Un código de caso, a partir de cinco bytes al azar. */
export const codigoDe = (azar: Uint8Array) => `T-${[...azar].map((b) => ALFABETO[b & 31]).join('')}`;

/** Código de caso dentro de un texto. */
export const PATRON_CODIGO = /\bT-([A-HJ-NP-Z2-9]{5})\b/i;

export function codigoEn(...textos: (string | null | undefined)[]): string | null {
  for (const texto of textos) {
    const hallado = texto?.match(PATRON_CODIGO);
    if (hallado) return `T-${hallado[1]!.toUpperCase()}`;
  }
  return null;
}

/** Deja un número en el formato internacional de Chile. `null` si no es un número. */
export function normalizarTelefono(texto: string): string | null {
  const digitos = texto.replace(/^whatsapp:/i, '').replace(/[^\d+]/g, '');
  const limpio = digitos.startsWith('+') ? digitos.slice(1) : digitos;
  if (!/^\d{8,15}$/.test(limpio)) return null;
  if (limpio.length === 9 && limpio.startsWith('9')) return `+56${limpio}`;
  if (limpio.length === 8) return `+569${limpio}`;
  return `+${limpio}`;
}

export function normalizarCorreo(texto: string): string | null {
  const direccion = (texto.match(/<([^>]+)>/)?.[1] ?? texto).trim().toLowerCase();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(direccion) ? direccion : null;
}
