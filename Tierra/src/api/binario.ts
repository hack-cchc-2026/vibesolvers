import { Rechazo } from '../casos/errores.ts';

/** Primeros bytes de cada formato que sube el celular. El nombre del tipo no basta: cualquiera lo escribe. */
const FIRMAS: Record<string, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'video/webm': (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  // «ftyp» después del largo de la primera caja.
  'video/mp4': (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70,
};

export async function leerBinario(
  peticion: Request,
  tipos: (keyof typeof FIRMAS)[],
  maximo: number,
): Promise<{ bytes: Uint8Array; tipo: string }> {
  const tipo = (peticion.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (!tipos.includes(tipo)) throw new Rechazo(`Se esperaba ${tipos.join(' o ')}`, 415);
  if (Number(peticion.headers.get('content-length') ?? 0) > maximo) {
    throw new Rechazo('Es demasiado grande', 413);
  }
  const bytes = new Uint8Array(await peticion.arrayBuffer());
  if (bytes.length > maximo) throw new Rechazo('Es demasiado grande', 413);
  if (!FIRMAS[tipo]!(bytes)) throw new Rechazo('El archivo está dañado o es de otro tipo', 415);
  return { bytes, tipo };
}
