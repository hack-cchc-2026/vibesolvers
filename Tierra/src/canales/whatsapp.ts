import { iguales } from '../acceso/firmas.ts';
import { FaltaAcceso } from '../casos/errores.ts';
import { codigoEn, normalizarTelefono } from '../dominio/contrapartes.ts';
import type { Canal, Recibido } from './canal.ts';

/**
 * WhatsApp por Twilio. Fuera de las 24 horas desde el último mensaje de la otra parte, WhatsApp solo
 * acepta plantillas aprobadas: ese rechazo llega después, como aviso de entrega.
 */

export interface ClavesWhatsapp {
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  WHATSAPP_DESDE: string;
}

const API = 'https://api.twilio.com/2010-04-01';

/** Twilio corta en 1.600 caracteres. Se parte antes, por párrafos. */
const LARGO = 1500;

export function partir(texto: string, largo = LARGO): string[] {
  const partes: string[] = [];
  let actual = '';
  const cerrar = () => {
    if (actual.trim()) partes.push(actual.trim());
    actual = '';
  };
  for (const parrafo of texto.split(/\n{2,}/)) {
    if (actual && actual.length + parrafo.length + 2 > largo) cerrar();
    let resto = parrafo;
    while (resto.length > largo) {
      const corte = Math.max(resto.lastIndexOf('\n', largo), resto.lastIndexOf(' ', largo));
      const hasta = corte > 0 ? corte : largo;
      partes.push(resto.slice(0, hasta).trim());
      resto = resto.slice(hasta);
    }
    actual += `${actual ? '\n\n' : ''}${resto.trim()}`;
  }
  cerrar();
  return partes;
}

/** Twilio baja los archivos desde afuera: no llega a un computador de desarrollo. */
const seVeDesdeAfuera = (url: string) => {
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && hostname !== 'localhost' && !/^[\d.]+$/.test(hostname);
};

const comoWhatsapp = (telefono: string) => `whatsapp:${telefono.replace(/^whatsapp:/i, '')}`;

export function canalWhatsapp(claves: ClavesWhatsapp, pedir: typeof fetch = fetch): Canal {
  const { TWILIO_ACCOUNT_SID: cuenta, TWILIO_AUTH_TOKEN: clave, WHATSAPP_DESDE: desde } = claves;
  const falta =
    cuenta && clave && desde ? null : new FaltaAcceso('Falta la cuenta de WhatsApp en Twilio', 'A7');
  const permiso = `Basic ${btoa(`${cuenta}:${clave}`)}`;

  async function crear(datos: Record<string, string>): Promise<string> {
    const r = await pedir(`${API}/Accounts/${cuenta}/Messages.json`, {
      method: 'POST',
      headers: { authorization: permiso },
      body: new URLSearchParams(datos),
      signal: AbortSignal.timeout(15_000),
    });
    const { sid, code, message } = (await r.json().catch(() => ({}))) as {
      sid?: string;
      code?: number;
      message?: string;
    };
    if (r.status === 401) throw new FaltaAcceso('Twilio no aceptó la clave', 'A7');
    if (!r.ok || !sid) {
      throw new Error(`Twilio rechazó el mensaje (${code ?? r.status}): ${message ?? 'sin detalle'}`);
    }
    return sid;
  }

  return {
    falta,
    async enviar(m) {
      if (falta) throw falta;
      const comun = {
        From: comoWhatsapp(desde),
        To: comoWhatsapp(m.para),
        ...(seVeDesdeAfuera(m.avisarEn) && { StatusCallback: m.avisarEn }),
      };
      const [primera = '', ...resto] = partir(m.texto);
      const externo = await crear({ ...comun, Body: primera });
      for (const parte of resto) await crear({ ...comun, Body: parte });
      // Va una imagen por mensaje. Si una falla, el texto ya llegó y trae el enlace donde verlas.
      for (const { nombre, url } of m.adjuntos.filter((a) => seVeDesdeAfuera(a.url))) {
        await crear({ From: comun.From, To: comun.To, Body: nombre, MediaUrl: url }).catch((e) =>
          console.error('whatsapp:', e),
        );
      }
      return { externo, de: desde.replace(/^whatsapp:/i, '') };
    },
    async bajar(url) {
      if (falta) throw falta;
      const { protocol, hostname } = new URL(url);
      if (protocol !== 'https:' || !/(^|\.)twilio\.com$/.test(hostname)) {
        throw new Error(`El archivo no está en Twilio: ${hostname}`);
      }
      const abrir = (u: string, headers?: Record<string, string>) =>
        pedir(u, { headers, redirect: 'manual', signal: AbortSignal.timeout(30_000) });
      let r = await abrir(url, { authorization: permiso });
      const otra = r.headers.get('location');
      // Twilio manda a otro servidor con un permiso en la dirección: la clave no tiene que viajar ahí.
      if (r.status >= 300 && r.status < 400 && otra) r = await abrir(new URL(otra, url).href);
      if (!r.ok) throw new Error(`Twilio no entregó el archivo (${r.status})`);
      return {
        bytes: new Uint8Array(await r.arrayBuffer()),
        tipo: r.headers.get('content-type') ?? 'application/octet-stream',
      };
    },
  };
}

// ─── Recibir

/** Firma de Twilio: la dirección completa más cada campo con su valor, en orden. */
export async function firmaTwilio(clave: string, url: string, campos: URLSearchParams): Promise<string> {
  const nombres = [...new Set(campos.keys())].sort((a, b) => (a < b ? -1 : 1));
  const datos = nombres.flatMap((n) => [...new Set(campos.getAll(n))].sort().map((v) => n + v));
  const codificar = new TextEncoder();
  const llave = await crypto.subtle.importKey(
    'raw',
    codificar.encode(clave),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const firma = await crypto.subtle.sign('HMAC', llave, codificar.encode(url + datos.join('')));
  return btoa(String.fromCharCode(...new Uint8Array(firma)));
}

/** Se prueba con cada dirección por la que pudo entrar: la firma usa la que ve Twilio. */
export async function vieneDeTwilio(
  clave: string,
  urls: string[],
  campos: URLSearchParams,
  firma: string | null,
): Promise<boolean> {
  if (!firma) return false;
  for (const url of new Set(urls)) {
    if (iguales(await firmaTwilio(clave, url, campos), firma)) return true;
  }
  return false;
}

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
};

/** Lee un mensaje de WhatsApp. Llega firmado por Twilio, y el teléfono lo comprobó WhatsApp. */
export function leerWhatsapp(campos: URLSearchParams): Recibido {
  const texto = (campos.get('Body') ?? '').trim();
  const cuantos = Math.min(Number(campos.get('NumMedia') ?? 0) || 0, 10);
  const original = campos.get('OriginalRepliedMessageSid');
  return {
    canal: 'whatsapp',
    externo: campos.get('MessageSid') ?? '',
    de: normalizarTelefono(campos.get('From') ?? '') ?? '',
    nombre: campos.get('ProfileName'),
    para: normalizarTelefono(campos.get('To') ?? '') ?? '',
    asunto: null,
    texto,
    codigo: codigoEn(texto),
    enRespuestaA: original ? [original] : [],
    adjuntos: Array.from({ length: cuantos }, (_, i) => {
      const tipo = (campos.get(`MediaContentType${i}`) ?? 'application/octet-stream').split(';')[0]!.trim();
      return {
        nombre: `adjunto-${i + 1}.${EXTENSION[tipo] ?? 'bin'}`,
        tipo,
        bytes: null,
        url: campos.get(`MediaUrl${i}`),
      };
    }),
    reparo: null,
    automatico: false,
  };
}
