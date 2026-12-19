import type { Bloque } from '../../agentes/fuentes.ts';
import type { Adjunto, Entrada, Mensaje } from '../../dominio/tipos.ts';
import { aBase64, verImagen } from '../citables.ts';
import { proyectoDe } from '../datos.ts';
import type { Puertos } from '../puertos.ts';

/** Los archivos que manda una contraparte: traerlos, guardarlos y mostrárselos al agente. */

const IMAGENES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const esImagen = (tipo: string): tipo is (typeof IMAGENES)[number] =>
  (IMAGENES as readonly string[]).includes(tipo);

const CLASES: [RegExp, string][] = [
  [/^image\//, 'foto'],
  [/^application\/pdf$/, 'PDF'],
  [/^audio\//, 'audio'],
  [/^video\//, 'video'],
];

export const claseDe = (tipo: string) => CLASES.find(([patron]) => patron.test(tipo))?.[1] ?? 'documento';

/** Con qué se cita un adjunto: el mensaje y su lugar en él. */
export const refAdjunto = (mensaje: string, i: number) => `${mensaje}/${i + 1}`;

async function traer(p: Puertos, m: Mensaje, a: Adjunto, i: number): Promise<Adjunto> {
  let listo = a;
  if (!listo.clave && listo.url) {
    const { bytes, tipo } = await p.canales[m.canal].bajar(listo.url);
    const clave = `${proyectoDe(p).id}/mensajes/${refAdjunto(m.id, i)}`;
    await p.archivos.guardar(clave, bytes, tipo);
    listo = { ...listo, clave, bytes: bytes.length };
  }
  if (listo.clave && listo.tipo.startsWith('audio/') && listo.transcripcion === undefined && p.voz.transcribir) {
    const archivo = await p.archivos.leer(listo.clave);
    if (archivo) listo = { ...listo, transcripcion: await p.voz.transcribir(archivo.bytes, listo.tipo) };
  }
  return listo;
}

/**
 * Trae lo que quedó guardado en el servicio de mensajería y pasa los audios a texto. Si falla, se
 * reintenta con todo el mensaje; en el último intento se sigue sin ese archivo.
 */
export async function traerAdjuntos(p: Puertos, m: Mensaje, ultimoIntento: boolean): Promise<Mensaje> {
  const adjuntos: Adjunto[] = [];
  for (const [i, a] of m.adjuntos.entries()) {
    try {
      adjuntos.push(await traer(p, m, a, i));
    } catch (e) {
      if (!ultimoIntento) throw e;
      console.error(`adjunto ${refAdjunto(m.id, i)}:`, e);
      adjuntos.push(a);
    }
  }
  if (JSON.stringify(adjuntos) === JSON.stringify(m.adjuntos)) return m;
  return p.almacen.cambiar('mensajes', m.id, { adjuntos }, 'sistema', 'traer adjuntos');
}

/** La API recibe documentos de hasta 32 MB contando todo el pedido. */
const MAXIMO_PDF = 12_000_000;

/** El nombre del archivo no va: lo puso la otra parte, y ahí también se puede escribir una instrucción. */
export async function bloqueAdjunto(p: Pick<Puertos, 'archivos'>, m: Mensaje, i: number): Promise<Bloque> {
  const a = m.adjuntos[i]!;
  const clase = claseDe(a.tipo);
  const fuente: Entrada = { ref: refAdjunto(m.id, i), tipo: 'mensaje', detalle: `${clase} que mandó la empresa` };
  if (a.transcripcion) return { fuente, texto: a.transcripcion, ajeno: true };
  if (!a.clave) return { fuente, texto: 'No se pudo traer el archivo. Pídele que lo mande de nuevo.' };
  if (esImagen(a.tipo)) return verImagen(p, fuente, a.clave, a.tipo);
  if (clase === 'PDF' && a.bytes <= MAXIMO_PDF) {
    const archivo = await p.archivos.leer(a.clave);
    if (archivo) return { fuente, documento: aBase64(archivo.bytes) };
  }
  const sinVer: Record<string, string> = {
    audio: 'No se pudo pasar a texto. Pídele que lo escriba.',
    video: 'No puedes ver videos. Pídele una foto.',
    foto: 'Está en un formato que no puedes ver. Pídele que la mande como foto común.',
  };
  return { fuente, texto: sinVer[clase] ?? 'No puedes abrirlo. Si el mensaje depende de este archivo, usa escalar.' };
}
