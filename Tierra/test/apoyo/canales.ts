import { atenderWhatsapp, type Buzon, recibirCorreo } from '../../src/api/entrada.ts';
import type { Canal, Canales, Saliente } from '../../src/canales/canal.ts';
import { firmaTwilio } from '../../src/canales/whatsapp.ts';
import { FaltaAcceso } from '../../src/casos/errores.ts';
import type { NombreCanal } from '../../src/dominio/tipos.ts';

export const CLAVE_TWILIO = 'clave-de-twilio';
export const BUZON = 'casos@tierra.test';

type Enviado = Saliente & { canal: NombreCanal; externo: string };

/** Reemplaza a los dos servicios: anota lo que se manda y falla cuando la prueba lo pide. */
export function canalesDePrueba() {
  const enviados: Enviado[] = [];
  const fallas: Partial<Record<NombreCanal, Error>> = {};
  /** Archivos que quedaron en el servicio de WhatsApp. */
  const enServicio = new Map<string, { bytes: Uint8Array; tipo: string }>();
  const canal = (nombre: NombreCanal): Canal => ({
    get falta() {
      const falla = fallas[nombre];
      return falla instanceof FaltaAcceso ? falla : null;
    },
    async enviar(m) {
      if (fallas[nombre]) throw fallas[nombre];
      const externo = nombre === 'correo' ? `nuestro-${enviados.length + 1}@tierra.test` : `SM${enviados.length + 1}`;
      enviados.push({ ...m, canal: nombre, externo });
      return { externo, de: nombre === 'correo' ? BUZON : '+15550001111' };
    },
    async bajar(url) {
      const archivo = enServicio.get(url);
      if (!archivo) throw new Error('El servicio no entregó el archivo');
      return archivo;
    },
  });
  const canales: Canales = { correo: canal('correo'), whatsapp: canal('whatsapp') };
  return { canales, enviados, fallas, enServicio };
}

// ─── Lo que escriben las contrapartes, entrando por la puerta de verdad

interface Correo {
  de: string;
  texto: string;
  para?: string;
  asunto?: string;
  id?: string;
  enRespuestaA?: string;
  /** Resultado de la comprobación del remitente. */
  dmarc?: 'pass' | 'fail' | 'none';
  cabeceras?: string[];
  adjuntos?: { nombre: string; tipo: string; bytes: Uint8Array }[];
}

let n = 0;

export function correoCrudo(c: Correo): Uint8Array {
  const limite = 'separador-de-prueba';
  const cuerpo = c.adjuntos
    ? [
        `--${limite}`,
        'Content-Type: text/plain; charset=utf-8',
        '',
        c.texto,
        ...c.adjuntos.flatMap((a) => [
          `--${limite}`,
          `Content-Type: ${a.tipo}; name="${a.nombre}"`,
          `Content-Disposition: attachment; filename="${a.nombre}"`,
          'Content-Transfer-Encoding: base64',
          '',
          Buffer.from(a.bytes).toString('base64'),
        ]),
        `--${limite}--`,
      ]
    : [c.texto];
  return new TextEncoder().encode(
    [
      `Authentication-Results: mx.cloudflare.net; dkim=pass header.d=ejemplo.test; dmarc=${c.dmarc ?? 'pass'} header.from=ejemplo.test; spf=pass`,
      `From: "Una persona" <${c.de}>`,
      `To: ${c.para ?? BUZON}`,
      `Subject: ${c.asunto ?? 'Re: reparaciones'}`,
      `Message-ID: <${c.id ?? `suyo-${++n}@ejemplo.test`}>`,
      'Date: Mon, 21 Dec 2026 13:30:00 +0000',
      ...(c.enRespuestaA ? [`In-Reply-To: <${c.enRespuestaA}>`] : []),
      ...(c.cabeceras ?? []),
      'MIME-Version: 1.0',
      c.adjuntos ? `Content-Type: multipart/mixed; boundary="${limite}"` : 'Content-Type: text/plain; charset=utf-8',
      '',
      ...cuerpo,
      '',
    ].join('\r\n'),
  );
}

export const llegaCorreo = (b: Buzon, c: Correo) =>
  recibirCorreo(b, c.para ?? BUZON, new Response(correoCrudo(c) as Uint8Array<ArrayBuffer>).body!);

interface Whatsapp {
  de: string;
  texto?: string;
  sid?: string;
  /** Mensaje nuestro que dice estar contestando. */
  aMensaje?: string;
  archivos?: { url: string; tipo: string }[];
}

export async function peticionTwilio(
  url: string,
  campos: Record<string, string>,
  clave = CLAVE_TWILIO,
  firmada = url,
): Promise<Request> {
  const datos = new URLSearchParams(campos);
  return new Request(url, {
    method: 'POST',
    headers: { 'x-twilio-signature': await firmaTwilio(clave, firmada, datos) },
    body: datos,
  });
}

export async function llegaWhatsapp(b: Buzon, w: Whatsapp): Promise<Response> {
  const archivos = w.archivos ?? [];
  const campos = {
    MessageSid: w.sid ?? `SMsuyo${++n}`,
    From: `whatsapp:${w.de}`,
    To: 'whatsapp:+15550001111',
    ProfileName: 'Una persona',
    Body: w.texto ?? '',
    NumMedia: String(archivos.length),
    ...(w.aMensaje && { OriginalRepliedMessageSid: w.aMensaje }),
    ...Object.fromEntries(
      archivos.flatMap((a, i) => [
        [`MediaUrl${i}`, a.url],
        [`MediaContentType${i}`, a.tipo],
      ]),
    ),
  };
  return atenderWhatsapp(await peticionTwilio(`${b.urlPublica}/webhooks/whatsapp`, campos), b);
}

/** Lo que Twilio avisa después de aceptar un mensaje. */
export async function avisaEntrega(b: Buzon, avisarEn: string, estado: string, error?: string): Promise<Response> {
  const campos = { MessageSid: 'SM1', MessageStatus: estado, ...(error && { ErrorCode: error }) };
  return atenderWhatsapp(await peticionTwilio(avisarEn, campos), b);
}
