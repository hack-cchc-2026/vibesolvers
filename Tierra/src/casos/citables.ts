import type { Bloque, Imagen } from '../agentes/fuentes.ts';
import { evaluarMedicion } from '../dominio/medicion.ts';
import { NOMBRE_MEDICION } from '../dominio/nombres.ts';
import { minutoSegundo } from '../dominio/tiempo.ts';
import type { Captura, Cuadro, Entrada, Hallazgo, Medicion, Turno } from '../dominio/tipos.ts';
import type { Puertos } from './puertos.ts';

/**
 * Cómo se le entrega a un agente cada cosa de una visita. La referencia es la misma que guarda la
 * traza, así que desde una cita siempre se llega al cuadro, al turno o a la medición.
 */

export const fuenteTurno = (t: Pick<Turno, 'id' | 'quien' | 'ms'>): Entrada => ({
  ref: t.id,
  tipo: 'turno',
  detalle: t.quien === 'sistema' ? 'avisa la aplicación' : 'dice la persona',
  ms: t.ms,
});

/** Con el recinto, cuando ayuda a ubicarse. */
export const fuenteCuadro = (c: Pick<Cuadro, 'id' | 'ms'>, recinto?: string | null): Entrada => ({
  ref: c.id,
  tipo: 'cuadro',
  detalle: `cuadro de la cámara, minuto ${minutoSegundo(c.ms)}${recinto ? `, ${recinto}` : ''}`,
  ms: c.ms,
});

export const fuenteCaptura = (c: Pick<Captura, 'id' | 'ms'>): Entrada => ({
  ref: c.id,
  tipo: 'captura',
  detalle: `foto del minuto ${minutoSegundo(c.ms)}`,
  ms: c.ms,
});

export const fuenteHallazgo = (h: Pick<Hallazgo, 'id' | 'titulo' | 'ms'>): Entrada => ({
  ref: h.id,
  tipo: 'hallazgo',
  detalle: h.titulo,
  ...(h.ms !== null && { ms: h.ms }),
});

export const bloqueMedicion = (m: Medicion): Bloque => ({
  fuente: { ref: m.id, tipo: 'medicion', detalle: `medición de ${NOMBRE_MEDICION[m.tipo].toLowerCase()}`, ms: m.ms },
  texto: evaluarMedicion(m.valor, m.margen, m.tolerancia === null ? null : { maximo: m.tolerancia }).texto,
});

export function aBase64(bytes: Uint8Array): string {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

/** La API recibe imágenes de hasta 10 MB, contadas en base64. */
const MAXIMO_IMAGEN = 7_000_000;

/** Una imagen guardada, lista para que la vea el modelo. Si no se puede, se le dice. */
export async function verImagen(
  p: Pick<Puertos, 'archivos'>,
  fuente: Entrada,
  clave: string,
  tipo: Imagen['tipo'] = 'image/jpeg',
): Promise<Bloque> {
  const archivo = await p.archivos.leer(clave);
  if (!archivo) return { fuente, texto: 'La imagen no se pudo abrir.' };
  if (archivo.bytes.length > MAXIMO_IMAGEN) return { fuente, texto: 'La imagen es demasiado pesada para verla.' };
  return { fuente, imagen: { tipo, datos: aBase64(archivo.bytes) } };
}
