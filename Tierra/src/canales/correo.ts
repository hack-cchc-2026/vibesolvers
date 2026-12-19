import type { Entorno } from '../entorno.ts';

export interface CorreoSaliente {
  para: string;
  asunto: string;
  texto: string;
  html?: string;
  /** Adónde llega la respuesta, con el código del caso. */
  responderA?: string;
  /** Identificador del correo que se contesta, para que quede en la misma conversación. */
  enRespuestaA?: string | null;
  adjuntos?: { nombre: string; tipo: string; bytes: Uint8Array }[];
}

/** Devuelve el identificador que le puso el servicio. */
export type EnviarCorreo = (correo: CorreoSaliente) => Promise<string>;

const REMITENTE = 'Tierra';

const cabeceras = (c: CorreoSaliente): Record<string, string> =>
  c.enRespuestaA ? { 'In-Reply-To': c.enRespuestaA, References: c.enRespuestaA } : {};

export const correoCloudflare =
  (servicio: SendEmail, desde: string): EnviarCorreo =>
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
        disposition: 'attachment' as const,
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
        html: c.html,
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
export function correoDe(
  entorno: Pick<Entorno, 'EMAIL' | 'CORREO_DESDE' | 'CORREO_API_CLAVE'>,
): EnviarCorreo | null {
  const caminos: EnviarCorreo[] = [];
  if (entorno.CORREO_DESDE && entorno.EMAIL) {
    caminos.push(correoCloudflare(entorno.EMAIL, entorno.CORREO_DESDE));
  }
  if (entorno.CORREO_DESDE && entorno.CORREO_API_CLAVE) {
    caminos.push(correoResend(entorno.CORREO_API_CLAVE, entorno.CORREO_DESDE));
  }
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
