// Seguridad sin red: cookies firmadas, firma de Twilio, secreto compartido, JWT de Access y límite de intentos.
process.env.HOLGURA_MODO = 'guion';
process.env.HOLGURA_PERSISTENCIA = '0';

import test from 'node:test';
import assert from 'node:assert/strict';

const S = await import('../src/seguridad.js');

test('cookie de sesión: válida, alterada y vencida', async () => {
  const ahora = Date.now();
  const valor = await S.firmarSesion('jefa@obra.cl', 'secreto', ahora);
  assert.equal(await S.verificarSesion(valor, 'secreto', ahora + 1000), 'jefa@obra.cl');
  assert.equal(await S.verificarSesion(valor, 'otro-secreto', ahora), null);
  const [datos, firma] = valor.split('.');
  const falsos = btoa(JSON.stringify({ c: 'intruso@x.cl', e: ahora + 1e9 })).replace(/=+$/, '');
  assert.equal(await S.verificarSesion(`${falsos}.${firma}`, 'secreto', ahora), null);
  assert.equal(await S.verificarSesion(`${datos}.${firma.slice(0, -2)}xx`, 'secreto', ahora), null);
  assert.equal(await S.verificarSesion(valor, 'secreto', ahora + S.DURACION_SESION_MS + 1), null);
  assert.equal(await S.verificarSesion('basura', 'secreto', ahora), null);
});

test('firma de Twilio: ejemplo de la documentación de Twilio', async () => {
  // Token 12345, URL con query y parámetros de una llamada: firma publicada por Twilio.
  const params = { CallSid: 'CA1234567890ABCDE', Caller: '+12349013030', Digits: '1234', From: '+12349013030', To: '+18005551212' };
  assert.equal(await S.firmaTwilio('12345', 'https://mycompany.com/myapp.php?foo=1&bar=2', params), '0/KCTR6DLpKmkAf8muzZqo1nDgQ=');
});

test('webhook de Twilio: acepta la firma correcta y rechaza la alterada', async () => {
  const env = { TWILIO_AUTH_TOKEN: 'tok', HOLGURA_URL_PUBLICA: 'https://holgura.ejemplo.cl/' };
  const seg = S.crearSeguridad({ env });
  const cuerpo = 'From=whatsapp%3A%2B56911112222&Body=Puedo+el+lunes';
  const firma = await S.firmaTwilio('tok', 'https://holgura.ejemplo.cl/api/entrada/whatsapp', [...new URLSearchParams(cuerpo)]);
  const req = (f) => new Request('http://interno:3000/api/entrada/whatsapp', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': f } });
  assert.equal((await seg.validarWebhook(req(firma), 'whatsapp', cuerpo)).ok, true);
  assert.equal((await seg.validarWebhook(req(firma), 'whatsapp', cuerpo.replace('lunes', 'martes'))).ok, false);
  assert.equal((await seg.validarWebhook(req('nada'), 'voz', cuerpo)).ok, false);
});

test('secreto compartido: cabecera, parámetro y Basic Auth', async () => {
  const seg = S.crearSeguridad({ env: { HOLGURA_WEBHOOK_SECRETO: 's3' } });
  const v = (url, headers = {}) => seg.validarWebhook(new Request(url, { method: 'POST', headers }), 'correo', '');
  assert.equal((await v('http://x/api/entrada/correo')).ok, false);
  assert.equal((await v('http://x/api/entrada/correo', { 'x-holgura-secreto': 's3' })).ok, true);
  assert.equal((await v('http://x/api/entrada/correo?secreto=s3')).ok, true);
  assert.equal((await v('http://x/api/entrada/correo?secreto=s4')).ok, false);
  assert.equal((await v('http://x/api/entrada/correo', { authorization: 'Basic ' + btoa('postmark:s3') })).ok, true);
  assert.equal((await seg.validarWebhook(new Request('http://x/api/entrada/elevenlabs', { method: 'POST' }), 'elevenlabs', '')).ok, true);
  assert.equal(seg.webhooksProtegidos(), true);
  assert.equal(S.crearSeguridad({ env: {} }).webhooksProtegidos(), false);
});

test('JWT de Cloudflare Access: firma, aud, iss y vencimiento', async () => {
  const sutil = crypto.subtle;
  const par = await sutil.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await sutil.exportKey('jwk', par.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  let pedidos = 0;
  const fetchFalso = async (url) => {
    pedidos++;
    assert.equal(url, 'https://miequipo.cloudflareaccess.com/cdn-cgi/access/certs');
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'content-type': 'application/json' } });
  };
  const b64u = (x) => Buffer.from(typeof x === 'string' ? x : new Uint8Array(x)).toString('base64url');
  const firmar = async (p, kid = 'k1', clave = par.privateKey) => {
    const datos = `${b64u(JSON.stringify({ alg: 'RS256', kid }))}.${b64u(JSON.stringify(p))}`;
    return `${datos}.${b64u(await sutil.sign('RSASSA-PKCS1-v1_5', clave, new TextEncoder().encode(datos)))}`;
  };
  const s = Math.floor(Date.now() / 1000);
  const base = { iss: 'https://miequipo.cloudflareaccess.com', aud: ['AUD123'], email: 'jefa@obra.cl', exp: s + 600, iat: s, nbf: s };
  const op = { equipo: 'miequipo', aud: 'AUD123', fetch: fetchFalso };
  S.olvidarCertificados();
  assert.equal(await S.verificarJwtAccess(await firmar(base), op), 'jefa@obra.cl');
  assert.equal(await S.verificarJwtAccess(await firmar(base), { ...op, equipo: 'https://miequipo.cloudflareaccess.com' }), 'jefa@obra.cl');
  assert.equal(await S.verificarJwtAccess(await firmar({ ...base, aud: ['OTRA'] }), op), null);
  assert.equal(await S.verificarJwtAccess(await firmar({ ...base, iss: 'https://otro.cloudflareaccess.com' }), op), null);
  assert.equal(await S.verificarJwtAccess(await firmar({ ...base, exp: s - 3600 }), op), null);
  const t = await firmar(base);
  assert.equal(await S.verificarJwtAccess(t.slice(0, -4) + 'AAAA', op), null);
  const otro = await sutil.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  assert.equal(await S.verificarJwtAccess(await firmar(base, 'k1', otro.privateKey), op), null);
  assert.equal(pedidos, 1); // las claves quedan en memoria

  // La fachada lee la cabecera Cf-Access-Jwt-Assertion.
  const seg = S.crearSeguridad({ env: { HOLGURA_ACCESS_EQUIPO: 'miequipo', HOLGURA_ACCESS_AUD: 'AUD123' }, fetch: fetchFalso });
  assert.equal(seg.modo(), 'access');
  assert.deepEqual(await seg.identificar(new Request('http://x/api/estado', { headers: { 'cf-access-jwt-assertion': t } })), { correo: 'jefa@obra.cl', via: 'access' });
  assert.equal(await seg.identificar(new Request('http://x/api/estado')), null);
});

test('límite de intentos fallidos por IP', async () => {
  const seg = S.crearSeguridad({ env: { HOLGURA_ADMIN_CLAVE: 'clave', HOLGURA_ADMINISTRADORES: 'jefa@obra.cl' } });
  const req = new Request('https://holgura.ejemplo.cl/api/sesion', { method: 'POST' });
  for (let i = 0; i < 5; i++) await assert.rejects(seg.iniciarSesion(req, { correo: 'jefa@obra.cl', clave: 'mala' }, '1.2.3.4'), (e) => e.status === 401);
  await assert.rejects(seg.iniciarSesion(req, { correo: 'jefa@obra.cl', clave: 'clave' }, '1.2.3.4'), (e) => e.status === 429);
  const ok = await seg.iniciarSesion(req, { correo: 'Jefa@Obra.cl', clave: 'clave' }, '5.6.7.8');
  assert.match(ok.cookie, /HttpOnly; SameSite=Lax; Max-Age=43200; Secure$/);
  await assert.rejects(seg.iniciarSesion(req, { correo: 'otro@obra.cl', clave: 'clave' }, '5.6.7.8'), (e) => e.status === 401);

  const lim = S.crearLimitador({ max: 2, ventanaMs: 1000 });
  lim.fallo('ip', 0);
  lim.fallo('ip', 10);
  assert.equal(lim.bloqueado('ip', 20), true);
  assert.equal(lim.bloqueado('ip', 2000), false);
});

test('comparación de secretos', () => {
  assert.equal(S.iguales('abc', 'abc'), true);
  assert.equal(S.iguales('abc', 'abd'), false);
  assert.equal(S.iguales('abc', 'abcd'), false);
  assert.equal(S.iguales(undefined, ''), true);
});
