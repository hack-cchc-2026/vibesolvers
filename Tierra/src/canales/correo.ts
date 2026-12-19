import PostalMime, { type Address, type Email } from 'postal-mime';
import { FaltaAcceso } from '../casos/errores.ts';
import { codigoEn, normalizarCorreo } from '../dominio/contrapartes.ts';
import type { Canal, Recibido } from './canal.ts';

export interface CorreoSaliente {
  para: string;
  asunto: string;
  texto: string;
  html?: string | null;
  /** Adónde llega la respuesta, con el código del caso. */
  responderA?: string;
  /** Identificador del correo que se contesta, para que quede en la misma conversación. */
  enRespuestaA?: string | null;
  adjuntos?: { nombre: string; tipo: string; bytes: Uint8Array }[];
}

/** Devuelve el identificador que le puso el servicio. */
export type EnviarCorreo = (correo: CorreoSaliente) => Promise<string>;

/** Lo que se usa del servicio de correo de Cloudflare. */
interface ServicioCorreo {
  send(correo: {
    from: { name: string; email: string };
    to: string;
    subject: string;
    text: string;
    html?: string;
    replyTo?: string;
    headers: Record<string, string>;
    attachments: { disposition: 'attachment'; filename: string; type: string; content: Uint8Array }[];
  }): Promise<{ messageId: string }>;
}

export interface ClavesCorreo {
  EMAIL?: ServicioCorreo;
  CORREO_DESDE: string;
  CORREO_API_CLAVE?: string;
}

const REMITENTE = 'Tierra';

function cabeceras({ enRespuestaA: id }: CorreoSaliente): Record<string, string> {
  if (!id) return {};
  const marcado = id.startsWith('<') ? id : `<${id}>`;
  return { 'In-Reply-To': marcado, References: marcado };
}

// ─── Enviar

export const correoCloudflare =
  (servicio: ServicioCorreo, desde: string): EnviarCorreo =>
  async (c) => {
    const { messageId } = await servicio.send({
      from: { name: REMITENTE, email: desde },
      to: c.para,
      subject: c.asunto,
      text: c.texto,
      ...(c.html ? { html: c.html } : {}),
      ...(c.responderA ? { replyTo: c.responderA } : {}),
      headers: cabeceras(c),
      attachments: (c.adjuntos ?? []).map((a) => ({
        disposition: 'attachment',
        filename: a.nombre,
        type: a.tipo,
        content: a.bytes,
      })),
    });
    return messageId;
  };

function enBase64(bytes: Uint8Array): string {
  let binario = '';
  // De a trozos: pasar un archivo entero como argumentos desborda la pila.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

/** Respaldo por API, para cuando no hay dominio en Cloudflare o su envío está caído (X9). */
export const correoResend =
  (clave: string, desde: string, pedir: typeof fetch = fetch): EnviarCorreo =>
  async (c) => {
    const respuesta = await pedir('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: `${REMITENTE} <${desde}>`,
        to: [c.para],
        subject: c.asunto,
        text: c.texto,
        html: c.html ?? undefined,
        reply_to: c.responderA,
        headers: cabeceras(c),
        attachments: (c.adjuntos ?? []).map((a) => ({
          filename: a.nombre,
          content_type: a.tipo,
          content: enBase64(a.bytes),
        })),
      }),
    });
    const datos = (await respuesta.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!respuesta.ok || !datos.id) {
      throw new Error(`Resend rechazó el correo (${respuesta.status}): ${datos.message ?? 'sin detalle'}`);
    }
    return datos.id;
  };

/** El envío de correo que haya configurado, o `null`. Si el principal falla, usa el de respaldo. */
export function correoDe(claves: ClavesCorreo, pedir?: typeof fetch): EnviarCorreo | null {
  const { EMAIL: servicio, CORREO_DESDE: desde, CORREO_API_CLAVE: clave } = claves;
  const caminos: EnviarCorreo[] = [];
  if (desde && servicio) caminos.push(correoCloudflare(servicio, desde));
  if (desde && clave) caminos.push(correoResend(clave, desde, pedir));
  if (caminos.length === 0) return null;
  return async (correo) => {
    let error: unknown;
    for (const enviar of caminos) {
      try {
        return await enviar(correo);
      } catch (e) {
        console.error('correo:', e);
        error = e;
      }
    }
    throw error;
  };
}

/** `casos@obra.cl` con el código del caso: `casos+T-7KM4P@obra.cl`. Llega al mismo buzón. */
export const conCodigo = (direccion: string, codigo: string) => direccion.replace('@', `+${codigo}@`);

/** Lo que admite Cloudflare por correo es 25 MB, contando lo que crecen los adjuntos al codificarlos. */
const MAXIMO_ADJUNTOS = 15_000_000;

export function canalCorreo(claves: ClavesCorreo, pedir?: typeof fetch): Canal {
  const enviar = correoDe(claves, pedir);
  const falta = enviar ? null : new FaltaAcceso('Todavía no hay un servicio de correo', 'A3');
  return {
    falta,
    async enviar(m) {
      if (!enviar) throw falta!;
      const adjuntos: NonNullable<CorreoSaliente['adjuntos']> = [];
      let peso = 0;
      for (const { nombre, tipo, leer } of m.adjuntos) {
        const bytes = await leer();
        if (!bytes || peso + bytes.length > MAXIMO_ADJUNTOS) continue;
        peso += bytes.length;
        adjuntos.push({ nombre, tipo, bytes });
      }
      const externo = await enviar({
        para: m.para,
        asunto: m.asunto,
        texto: m.texto,
        html: m.html,
        responderA: conCodigo(claves.CORREO_DESDE, m.codigo),
        enRespuestaA: m.enRespuestaA,
        adjuntos,
      });
      return { externo, de: claves.CORREO_DESDE };
    },
    async bajar() {
      throw new Error('Los adjuntos de un correo llegan con él');
    },
  };
}

// ─── Recibir

/** El servidor de Cloudflare que recibe y comprueba quién mandó cada correo. */
const RECEPTOR = 'mx.cloudflare.net';

/**
 * Si de verdad lo mandó quien dice. Solo vale la primera cabecera, que es la que puso quien lo
 * recibió: las de más abajo las pudo escribir cualquiera.
 */
function reparoDe({ headers }: Email): string | null {
  const [receptor, ...partes] = (headers.find((h) => h.key === 'authentication-results')?.value ?? '').split(';');
  if (receptor!.trim().split(/\s/)[0] !== RECEPTOR) return 'El correo llegó sin comprobar quién lo mandó';
  const dmarc = partes.map((x) => x.trim().match(/^dmarc=(\w+)/i)?.[1]).find(Boolean);
  return dmarc?.toLowerCase() === 'pass' ? null : 'No se pudo comprobar que lo mandó esa dirección';
}

const esAutomatico = ({ headers }: Email) =>
  headers.some(
    ({ key, value }) =>
      (key === 'auto-submitted' && value.trim().toLowerCase() !== 'no') ||
      key === 'x-autoreply' ||
      (key === 'precedence' && /^(bulk|junk|auto_reply)$/i.test(value.trim())),
  );

/** Identificadores de un hilo, sin los signos que cada servicio pone o quita. */
const idsDe = (...cabecera: (string | undefined)[]) =>
  cabecera.flatMap((x) => x?.split(/[\s,]+/) ?? []).map((x) => x.replace(/^<|>$/g, '')).filter(Boolean);

const direccion = (a: Address | undefined) => (a?.address ? normalizarCorreo(a.address) : null);

/** Un correo sin versión en texto se lee de su versión con formato. */
const sinEtiquetas = (html: string) =>
  html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(br|\/p|\/div|\/li|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const aBytes = (contenido: ArrayBuffer | Uint8Array | string) =>
  typeof contenido === 'string'
    ? new TextEncoder().encode(contenido)
    : contenido instanceof Uint8Array
      ? contenido
      : new Uint8Array(contenido);

/** Lee un correo tal como llegó. `para` es la dirección a la que se entregó, que trae el código. */
export async function leerCorreo(bruto: Uint8Array, para: string): Promise<Recibido> {
  const correo = await PostalMime.parse(bruto);
  const asunto = correo.subject ?? null;
  const texto = (correo.text?.trim() || sinEtiquetas(correo.html ?? '')).trim();
  return {
    canal: 'correo',
    externo: idsDe(correo.messageId)[0] ?? `sin-id:${bruto.length}:${correo.date ?? ''}`,
    de: direccion(correo.from) ?? '',
    nombre: correo.from?.name || null,
    para,
    asunto,
    texto,
    codigo: codigoEn(para, asunto, texto),
    enRespuestaA: idsDe(correo.inReplyTo, correo.references),
    adjuntos: correo.attachments
      // Los logos de una firma vienen incrustados en el formato: no son adjuntos.
      .filter((a) => !(a.related && a.mimeType.startsWith('image/') && a.disposition !== 'attachment'))
      .map((a, i) => ({
        nombre: a.filename ?? `adjunto-${i + 1}`,
        tipo: a.mimeType,
        bytes: aBytes(a.content),
        url: null,
      })),
    reparo: reparoDe(correo),
    automatico: esAutomatico(correo),
  };
}
