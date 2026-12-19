import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Saliente } from '../../src/canales/canal.ts';
import { canalCorreo, leerCorreo } from '../../src/canales/correo.ts';
import { canalWhatsapp, firmaTwilio, leerWhatsapp, partir } from '../../src/canales/whatsapp.ts';
import { BUZON, correoCrudo } from '../apoyo/canales.ts';

/** Qué se le pide a cada servicio y cómo se leen sus respuestas. */

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const FOTO = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);

const mensaje = (mas: Partial<Saliente> = {}): Saliente => ({
  para: 'terminaciones@ejemplo.test',
  asunto: 'Casa 12: reparaciones [T-7KM4P]',
  texto: 'Hola.',
  html: '<p>Hola.</p>',
  codigo: 'T-7KM4P',
  enRespuestaA: null,
  adjuntos: [],
  avisarEn: 'https://tierra.test/webhooks/whatsapp/estado?mensaje=MEN-0001',
  ...mas,
});

const foto = (url = 'https://tierra.test/api/c/x/caso/archivos/1.jpg') => ({
  nombre: 'Punto 1.jpg',
  tipo: 'image/jpeg',
  url,
  leer: async () => FOTO,
});

/** Contesta lo que diga cada paso y anota lo que se pidió. */
function servicio(...respuestas: (Response | Error)[]) {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const pedir = (async (url: string, init: RequestInit = {}) => {
    pedidos.push({ url, init });
    const r = respuestas.shift() ?? new Error('no se esperaba otro pedido');
    if (r instanceof Error) throw r;
    return r;
  }) as typeof fetch;
  return { pedidos, pedir };
}

describe('correo', () => {
  test('por Cloudflare: las respuestas vuelven con el código del caso', async () => {
    const mandados: Record<string, unknown>[] = [];
    const EMAIL = {
      async send(c: Record<string, unknown>) {
        mandados.push(c);
        return { messageId: '<abc@obra.cl>' };
      },
    };
    const canal = canalCorreo({ EMAIL, CORREO_DESDE: 'casos@obra.cl' });
    expect(canal.falta).toBeNull();
    const r = await canal.enviar(mensaje({ enRespuestaA: 'suyo@ejemplo.test', adjuntos: [foto()] }));
    expect(r).toEqual({ externo: '<abc@obra.cl>', de: 'casos@obra.cl' });
    expect(mandados[0]).toMatchObject({
      from: { name: 'Tierra', email: 'casos@obra.cl' },
      to: 'terminaciones@ejemplo.test',
      replyTo: 'casos+T-7KM4P@obra.cl',
      headers: { 'In-Reply-To': '<suyo@ejemplo.test>', References: '<suyo@ejemplo.test>' },
      attachments: [{ filename: 'Punto 1.jpg', type: 'image/jpeg', content: FOTO }],
    });
  });

  test('si Cloudflare falla sale por el servicio de respaldo', async () => {
    const EMAIL = { send: () => Promise.reject(new Error('caído')) };
    const { pedir, pedidos } = servicio(Response.json({ id: 're_1' }));
    const claves = { EMAIL, CORREO_DESDE: 'casos@obra.cl', CORREO_API_CLAVE: 'clave' };
    const r = await canalCorreo(claves, pedir).enviar(mensaje({ adjuntos: [foto()] }));
    expect(r.externo).toBe('re_1');
    const cuerpo = JSON.parse(pedidos[0]!.init.body as string);
    expect(cuerpo).toMatchObject({
      from: 'Tierra <casos@obra.cl>',
      to: ['terminaciones@ejemplo.test'],
      reply_to: 'casos+T-7KM4P@obra.cl',
      attachments: [{ filename: 'Punto 1.jpg', content: Buffer.from(FOTO).toString('base64') }],
    });
  });

  test('sin dominio ni clave dice qué falta, y no simula', async () => {
    const canal = canalCorreo({ CORREO_DESDE: '' });
    expect(canal.falta).toMatchObject({ falta: 'A3' });
    await expect(canal.enviar(mensaje())).rejects.toMatchObject({ falta: 'A3' });
  });

  test('un rechazo se cuenta con sus palabras', async () => {
    const { pedir } = servicio(Response.json({ message: 'Invalid `to` field' }, { status: 422 }));
    const canal = canalCorreo({ CORREO_DESDE: 'casos@obra.cl', CORREO_API_CLAVE: 'clave' }, pedir);
    await expect(canal.enviar(mensaje())).rejects.toThrow('Resend rechazó el correo (422): Invalid `to` field');
  });

  test('los adjuntos que no caben se quedan fuera: el enlace va igual', async () => {
    const mandados: { attachments: unknown[] }[] = [];
    const EMAIL = { send: async (c: never) => (mandados.push(c), { messageId: 'x' }) };
    const grande = { ...foto(), leer: async () => new Uint8Array(9_000_000) };
    const perdida = { ...foto(), leer: async () => null };
    await canalCorreo({ EMAIL, CORREO_DESDE: 'a@b.cl' }).enviar(mensaje({ adjuntos: [grande, perdida, grande, foto()] }));
    expect(mandados[0]!.attachments).toHaveLength(2);
  });
});

describe('leer un correo', () => {
  const leer = (crudo: string | Uint8Array, para = BUZON) =>
    leerCorreo(typeof crudo === 'string' ? new TextEncoder().encode(crudo) : crudo, para);

  test('quién lo manda, qué contesta y de qué caso es', async () => {
    const crudo = correoCrudo({ de: 'Terminaciones@Ejemplo.test', texto: 'Vamos el jueves', enRespuestaA: 'nuestro@tierra.test' });
    expect(await leer(crudo, 'casos+t-7km4p@tierra.test')).toMatchObject({
      canal: 'correo',
      de: 'terminaciones@ejemplo.test',
      nombre: 'Una persona',
      codigo: 'T-7KM4P',
      enRespuestaA: ['nuestro@tierra.test'],
      texto: 'Vamos el jueves',
      reparo: null,
      automatico: false,
    });
  });

  test('si viene solo con formato, se lee el texto', async () => {
    const crudo = [
      'From: a@b.cl',
      'Subject: hola',
      'Content-Type: text/html; charset=utf-8',
      '',
      '<style>p{color:red}</style><p>Vamos el <b>jueves</b></p><div>a las 9 &amp; media</div>',
    ].join('\r\n');
    expect((await leer(crudo)).texto).toBe('Vamos el jueves\na las 9 & media');
  });

  test('sin identificador, se le pone uno que sirve para no repetirlo', async () => {
    const crudo = 'From: a@b.cl\r\nDate: Mon, 21 Dec 2026 13:30:00 +0000\r\n\r\nhola';
    const [uno, dos] = [await leer(crudo), await leer(crudo)];
    expect(uno.externo).toBe(dos.externo);
    expect(uno.externo).not.toBe('');
  });

  test.each(['Auto-Submitted: auto-replied', 'X-Autoreply: yes', 'Precedence: bulk'])(
    'reconoce una respuesta automática por «%s»',
    async (cabecera) => {
      expect((await leer(correoCrudo({ de: 'a@b.cl', texto: 'x', cabeceras: [cabecera] }))).automatico).toBe(true);
    },
  );
});

describe('WhatsApp', () => {
  const claves = {
    TWILIO_ACCOUNT_SID: 'ACprueba',
    TWILIO_AUTH_TOKEN: 'clave',
    WHATSAPP_DESDE: 'whatsapp:+15550001111',
  };
  const aceptado = (sid: string) => Response.json({ sid }, { status: 201 });
  const campos = (init: RequestInit) => Object.fromEntries(init.body as URLSearchParams);

  test('manda el texto y cada foto en su mensaje', async () => {
    const { pedir, pedidos } = servicio(aceptado('SM1'), aceptado('SM2'));
    const r = await canalWhatsapp(claves, pedir).enviar(mensaje({ para: '+56911111111', adjuntos: [foto()] }));
    expect(r).toEqual({ externo: 'SM1', de: '+15550001111' });
    expect(pedidos[0]!.url).toBe('https://api.twilio.com/2010-04-01/Accounts/ACprueba/Messages.json');
    expect(new Headers(pedidos[0]!.init.headers).get('authorization')).toBe(`Basic ${btoa('ACprueba:clave')}`);
    expect(campos(pedidos[0]!.init)).toEqual({
      From: 'whatsapp:+15550001111',
      To: 'whatsapp:+56911111111',
      Body: 'Hola.',
      StatusCallback: 'https://tierra.test/webhooks/whatsapp/estado?mensaje=MEN-0001',
    });
    expect(campos(pedidos[1]!.init)).toMatchObject({ Body: 'Punto 1.jpg', MediaUrl: foto().url });
  });

  test('desde un computador de desarrollo no manda direcciones que Twilio no puede abrir', async () => {
    const { pedir, pedidos } = servicio(aceptado('SM1'));
    const local = mensaje({ avisarEn: 'http://localhost:8787/x', adjuntos: [foto('http://localhost:8787/1.jpg')] });
    await canalWhatsapp(claves, pedir).enviar(local);
    expect(pedidos).toHaveLength(1);
    expect(campos(pedidos[0]!.init)).not.toHaveProperty('StatusCallback');
  });

  test('si una foto falla, el mensaje igual salió', async () => {
    const { pedir } = servicio(aceptado('SM1'), Response.json({ code: 63019, message: 'media' }, { status: 400 }));
    const r = await canalWhatsapp(claves, pedir).enviar(mensaje({ adjuntos: [foto()] }));
    expect(r.externo).toBe('SM1');
  });

  test('un rechazo trae el código de Twilio; una clave mala dice qué falta', async () => {
    const rechazo = servicio(Response.json({ code: 21211, message: 'Invalid To' }, { status: 400 }));
    await expect(canalWhatsapp(claves, rechazo.pedir).enviar(mensaje())).rejects.toThrow(
      'Twilio rechazó el mensaje (21211): Invalid To',
    );
    const clave = servicio(Response.json({ code: 20003 }, { status: 401 }));
    await expect(canalWhatsapp(claves, clave.pedir).enviar(mensaje())).rejects.toMatchObject({ falta: 'A7' });
    const sinCuenta = canalWhatsapp({ WHATSAPP_DESDE: '' });
    expect(sinCuenta.falta).toMatchObject({ falta: 'A7' });
    await expect(sinCuenta.enviar(mensaje())).rejects.toMatchObject({ falta: 'A7' });
  });

  test('baja un archivo sin mandar la clave al servidor al que lo derivan', async () => {
    const { pedir, pedidos } = servicio(
      new Response(null, { status: 307, headers: { location: 'https://media.ejemplo.test/1?firma=x' } }),
      new Response(FOTO, { headers: { 'content-type': 'image/jpeg' } }),
    );
    const archivo = await canalWhatsapp(claves, pedir).bajar('https://api.twilio.com/media/1');
    expect(archivo).toEqual({ bytes: FOTO, tipo: 'image/jpeg' });
    expect(new Headers(pedidos[0]!.init.headers).has('authorization')).toBe(true);
    expect(pedidos[1]!.init.headers).toBeUndefined();
  });

  test.each(['https://otro.test/1', 'http://api.twilio.com/1', 'https://twilio.com.otro.test/1'])(
    'no baja nada de %s',
    async (url) => {
      const { pedir, pedidos } = servicio();
      await expect(canalWhatsapp(claves, pedir).bajar(url)).rejects.toThrow('no está en Twilio');
      expect(pedidos).toEqual([]);
    },
  );

  test('lee un mensaje con sus archivos', () => {
    const llegado = new URLSearchParams({
      MessageSid: 'SM5',
      From: 'whatsapp:+56911111111',
      To: 'whatsapp:+15550001111',
      ProfileName: 'Una persona',
      Body: ' listo, caso t-7km4p ',
      NumMedia: '1',
      MediaUrl0: 'https://api.twilio.com/1',
      MediaContentType0: 'audio/ogg; codecs=opus',
      OriginalRepliedMessageSid: 'SM1',
    });
    expect(leerWhatsapp(llegado)).toMatchObject({
      externo: 'SM5',
      de: '+56911111111',
      texto: 'listo, caso t-7km4p',
      codigo: 'T-7KM4P',
      enRespuestaA: ['SM1'],
      adjuntos: [{ nombre: 'adjunto-1.ogg', tipo: 'audio/ogg', bytes: null, url: 'https://api.twilio.com/1' }],
    });
  });

  test('la firma es la del ejemplo que publica Twilio', async () => {
    const ejemplo = new URLSearchParams({
      CallSid: 'CA1234567890ABCDE',
      Caller: '+14158675310',
      Digits: '1234',
      From: '+14158675310',
      To: '+18005551212',
    });
    expect(await firmaTwilio('12345', 'https://mycompany.com/myapp.php?foo=1&bar=2', ejemplo)).toBe(
      'GvWf1cFY/Q7PnoempGyD5oXAezc=',
    );
  });
});

describe('partir un mensaje largo', () => {
  test('corta entre párrafos y no pierde nada', () => {
    const parrafos = Array.from({ length: 8 }, (_, i) => `${i}${'a'.repeat(399)}`);
    const partes = partir(parrafos.join('\n\n'));
    expect(partes.map((x) => x.length <= 1500)).toEqual(partes.map(() => true));
    expect(partes.join('\n\n').split('\n\n')).toEqual(parrafos);
  });

  test('un párrafo más largo que el límite se corta entre palabras', () => {
    const largo = 'palabra '.repeat(400).trim();
    const partes = partir(largo);
    expect(partes.every((x) => x.length <= 1500 && !x.startsWith('alabra'))).toBe(true);
    expect(partes.join(' ')).toBe(largo);
    expect(partir('x'.repeat(3200)).join('')).toHaveLength(3200);
  });

  test('uno corto queda igual', () => expect(partir('Hola.\n\nChao.')).toEqual(['Hola.\n\nChao.']));
});
