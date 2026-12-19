import { alAzar } from '../acceso/firmas.ts';
import type { Archivos } from '../almacen/archivos.ts';
import type { Recibido } from '../canales/canal.ts';
import { leerCorreo } from '../canales/correo.ts';
import { leerWhatsapp, vieneDeTwilio } from '../canales/whatsapp.ts';
import { FaltaAcceso } from '../casos/errores.ts';
import type { Adjunto } from '../dominio/tipos.ts';
import { diaDe } from '../dominio/tiempo.ts';
import type { Mundo } from './puerta.ts';
import { fallo, respuestaDeError } from './ruta.ts';

/**
 * Por aquí entra lo que contestan las contrapartes. Primero se guarda tal como llegó y después se
 * interpreta: si algo falla, el mensaje no se pierde.
 */

/** Lo que hace falta para recibir, además de lo de la puerta. */
export interface Buzon extends Mundo {
  archivos: Archivos;
  /** Con esto firma Twilio lo que manda. */
  claveTwilio: string | null;
  urlPublica: string;
  /** Adónde va un mensaje que no se sabe de qué proyecto es. */
  proyectoPorDefecto: string;
}

async function guardar(b: Buzon, cuerpo: Uint8Array | string, nombre: string, tipo: string) {
  const carpeta = `entrantes/${diaDe(b.ahora())}/${alAzar()}`;
  const original = `${carpeta}/${nombre}`;
  await b.archivos.guardar(original, cuerpo, tipo);
  return { carpeta, original };
}

/** Averigua de qué proyecto es y se lo entrega, con sus archivos ya guardados. */
async function entregar(b: Buzon, recibido: Recibido, en: { carpeta: string; original: string }): Promise<void> {
  const adjuntos: Adjunto[] = [];
  for (const [i, { nombre, tipo, bytes, url }] of recibido.adjuntos.entries()) {
    const clave = bytes && `${en.carpeta}/${i + 1}`;
    if (clave) await b.archivos.guardar(clave, bytes, tipo);
    adjuntos.push({ nombre, tipo, clave, bytes: bytes?.length ?? 0, ...(url && { url }) });
  }
  const destinos = recibido.de ? await b.directorio.destinosDe(recibido.de) : [];
  const delCodigo = recibido.codigo && (await b.directorio.proyectoDeCodigo(recibido.codigo));
  const proyecto = delCodigo || destinos[0]?.proyecto || b.proyectoPorDefecto;
  await b.proyecto(proyecto).recibir({
    ...recibido,
    adjuntos,
    original: en.original,
    contrapartes: destinos.filter((d) => d.proyecto === proyecto).map((d) => d.contraparte),
  });
}

/** Un correo, como lo entrega Cloudflare: la dirección a la que llegó y el mensaje completo. */
export async function recibirCorreo(b: Buzon, para: string, crudo: ReadableStream<Uint8Array>): Promise<void> {
  const bruto = new Uint8Array(await new Response(crudo).arrayBuffer());
  const donde = await guardar(b, bruto, 'original.eml', 'message/rfc822');
  await entregar(b, await leerCorreo(bruto, para), donde);
}

// ─── WhatsApp

/** Por qué WhatsApp no entregó un mensaje que Twilio había aceptado. */
const MOTIVOS: Record<string, string> = {
  '63015': 'El número todavía no se une al número de pruebas de WhatsApp',
  '63016': 'Pasaron más de 24 horas desde su último mensaje, y WhatsApp solo acepta plantillas aprobadas',
};

const FALLIDOS = ['failed', 'undelivered'];

const RECIBIDO = () => new Response('<Response/>', { headers: { 'content-type': 'text/xml' } });

export async function atenderWhatsapp(peticion: Request, b: Buzon): Promise<Response> {
  try {
    if (peticion.method !== 'POST') return fallo(405, 'Se esperaba POST');
    if (!b.claveTwilio) throw new FaltaAcceso('Falta la cuenta de WhatsApp en Twilio', 'A7');
    const { pathname, search, searchParams } = new URL(peticion.url);
    const cuerpo = await peticion.text();
    const campos = new URLSearchParams(cuerpo);
    // Twilio firma la dirección que tiene configurada; detrás de un intermediario puede verse otra.
    const urls = [peticion.url, `${b.urlPublica}${pathname}${search}`];
    const firma = peticion.headers.get('x-twilio-signature');
    if (!(await vieneDeTwilio(b.claveTwilio, urls, campos, firma))) return fallo(403, 'No lo firmó Twilio');

    if (pathname === '/webhooks/whatsapp/estado') {
      const codigo = campos.get('ErrorCode') ?? '';
      if (FALLIDOS.includes(campos.get('MessageStatus') ?? '')) {
        const motivo = MOTIVOS[codigo] ?? `WhatsApp no lo entregó${codigo ? ` (${codigo})` : ''}`;
        const proyecto = searchParams.get('proyecto') ?? b.proyectoPorDefecto;
        await b.proyecto(proyecto).noSeEntrego(searchParams.get('mensaje') ?? '', 'whatsapp', motivo);
      }
      return RECIBIDO();
    }
    if (pathname !== '/webhooks/whatsapp') return fallo(404, 'Esa dirección no existe');
    const donde = await guardar(b, cuerpo, 'original.txt', 'text/plain; charset=utf-8');
    await entregar(b, leerWhatsapp(campos), donde);
    return RECIBIDO();
  } catch (e) {
    return respuestaDeError(e);
  }
}
