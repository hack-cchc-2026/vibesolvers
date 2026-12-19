// Rutas de la API con Request/Response, sin red: modo abierto, sesión, webhooks y demo.
process.env.HOLGURA_MODO = 'guion';
process.env.HOLGURA_PASO_MS = '0';
process.env.HOLGURA_ESPERA_MS = '15';
process.env.HOLGURA_RESPUESTA_MS = '0';
process.env.HOLGURA_PERSISTENCIA = '0';

import test from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../src/estado.js');
const { crearApi, decodificar } = await import('../src/api.js');
const { ESCENARIOS } = await import('../src/datos.js');

const URL_BASE = 'http://localhost:3000';
const pedir = (api, ruta, { metodo = 'GET', cuerpo, tipo = 'application/json', cookie, cabeceras = {} } = {}) =>
  api.atender(
    new Request(URL_BASE + ruta, {
      method: metodo,
      headers: { ...(cuerpo !== undefined ? { 'content-type': tipo } : {}), ...(cookie ? { cookie } : {}), ...cabeceras },
      body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
    }),
    { ip: '10.0.0.1' },
  );
const correo = { de: ESCENARIOS.ventanas.de, asunto: ESCENARIOS.ventanas.asunto, texto: ESCENARIOS.ventanas.aviso };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(cond, ms = 5000) {
  const fin = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > fin) throw new Error('No se cumplió a tiempo.');
    await esperar(10);
  }
}

test('modo abierto: estado, salud, exportar, 404 y rutas ajenas', async () => {
  E.reiniciar();
  const api = crearApi({ env: {} });
  const r = await pedir(api, '/api/estado');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  const j = await r.json();
  assert.equal(j.seguridad.modo, 'abierto');
  assert.equal(j.seguridad.usuario, 'Administrador de obra (sin autenticar)');
  assert.equal(j.seguridad.webhooks_protegidos, false);
  assert.ok(j.holguras.length && j.correos_demo.length);
  assert.equal((await (await pedir(api, '/api/salud')).json()).ok, true);
  const csv = await pedir(api, '/api/exportar/programa.csv');
  assert.match(csv.headers.get('content-disposition'), /holgura-programa\.csv/);
  assert.equal((await pedir(api, '/api/nada')).status, 404);
  assert.equal(await pedir(api, '/index.html'), null);
  assert.deepEqual(await (await pedir(api, '/api/bitacora/verificar')).json(), E.verificarCadena());
  const ev = await pedir(api, '/api/evaluacion', { metodo: 'POST', cuerpo: { n: 10 } });
  assert.equal(ev.status, 501);
});

test('con clave: 401 sin sesión, inicio, uso y cierre de sesión', async () => {
  const api = crearApi({ env: { HOLGURA_ADMIN_CLAVE: 'clave-larga', HOLGURA_ADMINISTRADORES: 'jefa@obra.cl', HOLGURA_SESION_SECRETO: 'x'.repeat(32) } });
  const sin = await pedir(api, '/api/estado');
  assert.equal(sin.status, 401);
  assert.ok((await sin.json()).error);
  assert.equal((await pedir(api, '/api/pausa', { metodo: 'POST', cuerpo: { pausado: true } })).status, 401);
  assert.equal((await pedir(api, '/api/salud')).status, 200);
  assert.equal((await (await pedir(api, '/api/sesion')).json()).usuario, null);

  assert.equal((await pedir(api, '/api/sesion', { metodo: 'POST', cuerpo: { correo: 'jefa@obra.cl', clave: 'otra' } })).status, 401);
  const ok = await pedir(api, '/api/sesion', { metodo: 'POST', cuerpo: { correo: 'jefa@obra.cl', clave: 'clave-larga' } });
  assert.equal(ok.status, 200);
  const cookie = ok.headers.get('set-cookie').split(';')[0];
  assert.match(cookie, /^holgura_sesion=/);
  const j = await (await pedir(api, '/api/estado', { cookie })).json();
  assert.equal(j.seguridad.modo, 'clave');
  assert.equal(j.seguridad.usuario, 'jefa@obra.cl');

  const fuera = await pedir(api, '/api/sesion', { metodo: 'DELETE', cookie });
  assert.match(fuera.headers.get('set-cookie'), /Max-Age=0/);
});

test('el correo del administrador queda en la bitácora al aprobar y al pausar', async () => {
  E.reiniciar();
  const api = crearApi({ env: { HOLGURA_ADMIN_CLAVE: 'clave-larga', HOLGURA_ADMINISTRADORES: 'jefa@obra.cl' } });
  const ok = await pedir(api, '/api/sesion', { metodo: 'POST', cuerpo: { correo: 'jefa@obra.cl', clave: 'clave-larga' } });
  const cookie = ok.headers.get('set-cookie').split(';')[0];

  const r = await (await pedir(api, '/api/entrada/correo', { metodo: 'POST', cuerpo: correo, cookie })).json();
  assert.ok(r.ok && r.caso);
  const caso = E.caso(r.caso);
  await caso.trabajo;
  assert.equal(caso.estado, 'pendiente_aprobacion');

  assert.equal((await pedir(api, `/api/casos/${caso.id}/aprobar`, { metodo: 'POST', cuerpo: {}, cookie })).status, 200);
  await hasta(() => caso.estado === 'aprobado');
  assert.equal(caso.decision.quien, 'jefa@obra.cl');
  assert.ok(E.estado.bitacora.some((f) => f.actor === 'jefa@obra.cl' && f.caso === caso.id));

  await pedir(api, '/api/pausa', { metodo: 'POST', cuerpo: { pausado: true }, cookie });
  assert.equal(E.estado.bitacora.at(-1).actor, 'jefa@obra.cl');
  assert.equal(E.estado.bitacora.at(-1).accion, 'Pausó el agente');
  await pedir(api, '/api/pausa', { metodo: 'POST', cuerpo: { pausado: false }, cookie });
  assert.equal((await pedir(api, '/api/casos/NADA/aprobar', { metodo: 'POST', cuerpo: {}, cookie })).status, 404);
});

test('webhooks: secreto compartido exigido, formulario y JSON llegan decodificados', async () => {
  E.reiniciar();
  const api = crearApi({ env: { HOLGURA_WEBHOOK_SECRETO: 's3' } });
  // Sin clave de administrador (modo abierto) el usuario de la página entra igual; un tercero se identifica por el secreto.
  const conClave = crearApi({ env: { HOLGURA_WEBHOOK_SECRETO: 's3', HOLGURA_ADMIN_CLAVE: 'c' } });
  const rechazo = await pedir(conClave, '/api/entrada/respuesta', { metodo: 'POST', cuerpo: { contacto: 'sub_tabiques', texto: 'x' } });
  assert.equal(rechazo.status, 401);
  assert.equal(E.estado.bitacora.at(-1).accion, 'Webhook rechazado');

  const texto = 'Respuesta por formulario número 4711';
  const form = await pedir(conClave, '/api/entrada/respuesta?secreto=s3', { metodo: 'POST', tipo: 'application/x-www-form-urlencoded', cuerpo: new URLSearchParams({ contacto: 'sub_tabiques', texto }).toString() });
  assert.equal(form.status, 200);
  assert.ok(JSON.stringify(E.estado).includes(texto));

  const r = await (await pedir(api, '/api/entrada/correo', { metodo: 'POST', cuerpo: correo, cabeceras: { 'x-holgura-secreto': 's3' } })).json();
  assert.equal(r.ok, true);
  assert.ok(E.caso(r.caso));
  await E.caso(r.caso).trabajo;

  const tw = await pedir(api, '/api/entrada/whatsapp', { metodo: 'POST', tipo: 'application/x-www-form-urlencoded', cuerpo: 'From=whatsapp%3A%2B56900000000&Body=hola', cabeceras: { 'x-holgura-secreto': 's3' } });
  assert.match(tw.headers.get('content-type'), /text\/xml/);
  assert.equal(await tw.text(), '<Response/>');
});

test('decodificación: JSON, formulario, multipart y texto', async () => {
  const b = (s) => new TextEncoder().encode(s);
  assert.deepEqual((await decodificar(b('{"a":1}'), 'application/json')).cuerpo, { a: 1 });
  assert.deepEqual((await decodificar(b('a=1&b=dos+tres'), 'application/x-www-form-urlencoded')).cuerpo, { a: '1', b: 'dos tres' });
  assert.equal((await decodificar(b('hola'), 'text/plain')).cuerpo, 'hola');
  assert.deepEqual((await decodificar(b(''), 'application/json')).cuerpo, {});
  await assert.rejects(decodificar(b('{malo'), 'application/json'), (e) => e.status === 400);
  const fd = new FormData();
  fd.set('from', 'ventas@alupac.cl');
  fd.set('email', new Blob(['Subject: hola\r\n\r\ncuerpo'], { type: 'message/rfc822' }), 'correo.eml');
  const req = new Request('http://x', { method: 'POST', body: fd });
  const r = await decodificar(new Uint8Array(await req.arrayBuffer()), req.headers.get('content-type'));
  assert.equal(r.cuerpo.from, 'ventas@alupac.cl');
  assert.match(r.cuerpo.email, /cuerpo$/);
  assert.match(r.crudo, /ventas@alupac\.cl/);
});

test('HOLGURA_DEMO=0 deshabilita fallas y reiniciar', async () => {
  const api = crearApi({ env: { HOLGURA_DEMO: '0' } });
  assert.equal((await pedir(api, '/api/reiniciar', { metodo: 'POST', cuerpo: {} })).status, 403);
  assert.equal((await pedir(api, '/api/fallas', { metodo: 'POST', cuerpo: { clave: 'whatsapp_caido', activa: true } })).status, 403);
  assert.equal((await (await pedir(api, '/api/estado')).json()).seguridad.demo, false);
  const abierta = crearApi({ env: {} });
  assert.equal((await pedir(abierta, '/api/fallas', { metodo: 'POST', cuerpo: { clave: 'whatsapp_caido', activa: false } })).status, 200);
});

test('cuerpo demasiado grande: 413', async () => {
  const api = crearApi({ env: {} });
  const r = await pedir(api, '/api/entrada/correo', { metodo: 'POST', cuerpo: 'x'.repeat(5_000_001), tipo: 'text/plain' });
  assert.equal(r.status, 413);
});

test('rutas extra registradas por otros módulos', async () => {
  const { RUTAS_EXTRA } = await import('../src/api.js');
  RUTAS_EXTRA['POST /api/prueba/eco'] = ({ cuerpo, quien }) => ({ eco: cuerpo.x, quien: quien ?? null });
  const r = await pedir(crearApi({ env: {} }), '/api/prueba/eco', { metodo: 'POST', cuerpo: { x: 7 } });
  assert.deepEqual(await r.json(), { eco: 7, quien: null });
  delete RUTAS_EXTRA['POST /api/prueba/eco'];
});
