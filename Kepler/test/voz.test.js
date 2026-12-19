import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { configVoz, variablesDeLlamada, iniciarLlamada, verificarFirma, leerPostLlamada, leerResultadoWeb } from '../src/voz.js';

const SECRETO = 'wsec_prueba';
const AHORA = new Date('2027-01-04T12:00:00Z');
const t = Math.floor(AHORA.getTime() / 1000);
const firmar = (cuerpo, ts = t, secreto = SECRETO) => createHmac('sha256', secreto).update(`${ts}.${cuerpo}`).digest('hex');

const ENV_TEL = {
  HOLGURA_VOZ: 'telefono',
  ELEVENLABS_API_KEY: 'xi_prueba',
  ELEVENLABS_AGENT_ID: 'agent_123',
  ELEVENLABS_PHONE_NUMBER_ID: 'phnum_456',
  ELEVENLABS_WEBHOOK_SECRET: SECRETO,
};

// ---------- Firma ----------

test('firma válida', async () => {
  const cuerpo = '{"type":"post_call_transcription"}';
  assert.deepEqual(await verificarFirma(cuerpo, `t=${t},v0=${firmar(cuerpo)}`, SECRETO, AHORA), { ok: true });
});

test('firma vencida (más de 30 minutos)', async () => {
  const cuerpo = '{}';
  const viejo = t - 31 * 60;
  const r = await verificarFirma(cuerpo, `t=${viejo},v0=${firmar(cuerpo, viejo)}`, SECRETO, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /vencida/);
});

test('firma de un cuerpo alterado', async () => {
  const r = await verificarFirma('{"a":2}', `t=${t},v0=${firmar('{"a":1}')}`, SECRETO, AHORA);
  assert.deepEqual(r, { ok: false, motivo: 'Firma inválida' });
});

test('firma con varios v0 (rotación del secreto) y espacios', async () => {
  const cuerpo = '{"x":1}';
  const cabecera = `t=${t}, v0=${firmar(cuerpo, t, 'otro')}, v0=${firmar(cuerpo)}`;
  assert.deepEqual(await verificarFirma(cuerpo, cabecera, SECRETO, AHORA), { ok: true });
});

test('firma ausente, mal formada o sin secreto', async () => {
  assert.equal((await verificarFirma('{}', '', SECRETO, AHORA)).ok, false);
  assert.match((await verificarFirma('{}', 'v0=abc', SECRETO, AHORA)).motivo, /mal formada/);
  assert.match((await verificarFirma('{}', `t=${t},v0=abc`, '', AHORA)).motivo, /ELEVENLABS_WEBHOOK_SECRET/);
});

// ---------- Webhook post-llamada ----------

const transcripcion = {
  type: 'post_call_transcription',
  event_timestamp: t,
  data: {
    agent_id: 'agent_123',
    conversation_id: 'conv_1',
    transcript: [
      { role: 'agent', message: '¿Qué días no tiene cuadrilla?' },
      { role: 'user', message: 'Del 12 al 16 de enero no, estamos en otra obra.' },
      { role: 'agent', message: 'Entonces no pueden del 12 al 16. ¿Es así?' },
      { role: 'user', message: 'Sí, desde el 19 sí.' },
      { role: 'agent', message: null, tool_calls: [{}] },
    ],
    metadata: { call_duration_secs: 74, cost: 512 },
    analysis: {
      call_successful: 'success',
      transcript_summary: 'No pueden del 12 al 16 de enero.',
      data_collection_results: {
        disponible: { data_collection_id: 'disponible', value: false, rationale: '…' },
        fechas_no_disponible: { data_collection_id: 'fechas_no_disponible', value: '2027-01-12..2027-01-16', rationale: '…' },
        condiciones: { data_collection_id: 'condiciones', value: 'otra obra', rationale: '…' },
        volver_a_llamar: { data_collection_id: 'volver_a_llamar', value: null, rationale: 'no lo dijo' },
      },
    },
    conversation_initiation_client_data: { dynamic_variables: { consulta_id: 'CON-7', caso_id: 'CASO-2', contacto_id: 'sub_cristales', system__conversation_id: 'conv_1' } },
  },
};

test('leerPostLlamada con transcripción', () => {
  const r = leerPostLlamada(transcripcion);
  assert.equal(r.tipo, 'transcripcion');
  assert.equal(r.conversation_id, 'conv_1');
  assert.equal(r.consulta_id, 'CON-7');
  assert.equal(r.caso_id, 'CASO-2');
  assert.equal(r.contacto_id, 'sub_cristales');
  assert.equal(r.texto, 'Del 12 al 16 de enero no, estamos en otra obra. Sí, desde el 19 sí.');
  assert.equal(r.transcripcion.length, 4);
  assert.deepEqual(r.transcripcion[0], { rol: 'agente', texto: '¿Qué días no tiene cuadrilla?' });
  assert.equal(r.transcripcion[1].rol, 'persona');
  assert.equal(r.contesto, true);
  assert.equal(r.exito, 'success');
  assert.equal(r.duracion_s, 74);
  assert.equal(r.costo, 512);
  assert.equal(r.resumen, 'No pueden del 12 al 16 de enero.');
  assert.deepEqual(r.datos_recogidos, { disponible: false, fechas_no_disponible: '2027-01-12..2027-01-16', condiciones: 'otra obra' });
  assert.equal(r.motivo_falla, null);
});

test('leerPostLlamada con falla de inicio (no contestó)', () => {
  const r = leerPostLlamada({
    type: 'call_initiation_failure',
    event_timestamp: t,
    data: { agent_id: 'agent_123', conversation_id: 'conv_2', failure_reason: 'no-answer', metadata: { type: 'twilio', body: { CallSid: 'CA1', CallStatus: 'no-answer' } } },
  });
  assert.equal(r.tipo, 'falla');
  assert.equal(r.conversation_id, 'conv_2');
  assert.equal(r.motivo_falla, 'no-answer');
  assert.equal(r.contesto, false);
  assert.equal(r.texto, '');
  assert.equal(r.datos_recogidos.call_sid, 'CA1');
});

test('leerPostLlamada ignora tipos desconocidos y basura', () => {
  assert.equal(leerPostLlamada({ type: 'post_call_audio', data: { conversation_id: 'c', full_audio: 'AAA' } }).tipo, 'ignorado');
  assert.equal(leerPostLlamada(null).tipo, 'ignorado');
  assert.equal(leerPostLlamada('hola').tipo, 'ignorado');
});

test('leerPostLlamada: llamada contestada por nadie (solo habla el agente)', () => {
  const r = leerPostLlamada({ type: 'post_call_transcription', data: { conversation_id: 'c3', transcript: [{ role: 'agent', message: 'Hola' }], metadata: { termination_reason: 'silence' } } });
  assert.equal(r.tipo, 'transcripcion');
  assert.equal(r.contesto, false);
  assert.equal(r.motivo_falla, 'silence');
});

// ---------- Resultado desde la página web ----------

test('leerResultadoWeb: contestada por voz', () => {
  const r = leerResultadoWeb({
    consulta: 'CON-7', caso: 'CASO-2', contacto: 'sub_cristales', contesto: true, conversation_id: 'conv_9', duracion_s: 40,
    transcripcion: [{ rol: 'agente', texto: '¿Qué días no puede?' }, { rol: 'persona', texto: 'La semana del 12.' }, { rol: 'persona', texto: '  ' }],
  });
  assert.equal(r.tipo, 'transcripcion');
  assert.equal(r.origen, 'web');
  assert.equal(r.consulta_id, 'CON-7');
  assert.equal(r.conversation_id, 'conv_9');
  assert.equal(r.texto, 'La semana del 12.');
  assert.equal(r.transcripcion.length, 2);
  assert.equal(r.contesto, true);
  assert.equal(r.duracion_s, 40);
});

test('leerResultadoWeb: no contestada', () => {
  const r = leerResultadoWeb({ consulta: 'CON-8', contesto: false, transcripcion: [], motivo: 'no contestó' });
  assert.equal(r.tipo, 'falla');
  assert.equal(r.contesto, false);
  assert.equal(r.motivo_falla, 'no contestó');
  assert.equal(r.texto, '');
});

test('leerResultadoWeb: respuesta manual escrita', () => {
  const r = leerResultadoWeb({ consulta: 'CON-9', contesto: true, transcripcion: [{ rol: 'agente', texto: '¿Qué días?' }], texto: 'Del 2 al 6 de febrero no.' });
  assert.equal(r.tipo, 'transcripcion');
  assert.equal(r.texto, 'Del 2 al 6 de febrero no.');
  assert.deepEqual(r.transcripcion.at(-1), { rol: 'persona', texto: 'Del 2 al 6 de febrero no.' });
  assert.equal(r.datos_recogidos.modo, 'manual');
});

test('leerResultadoWeb: dice que contestó pero no hay nada de la persona, o falta la consulta', () => {
  const r = leerResultadoWeb({ consulta: 'CON-10', contesto: true, transcripcion: [{ rol: 'agente', texto: 'Hola' }] });
  assert.equal(r.tipo, 'falla');
  assert.match(r.motivo_falla, /no dijo nada/);
  assert.equal(leerResultadoWeb({ contesto: true }).tipo, 'ignorado');
});

// ---------- Llamada saliente ----------

function fetchFalso(respuesta, status = 200) {
  const llamadas = [];
  const fn = async (url, opciones) => {
    llamadas.push({ url, opciones, cuerpo: JSON.parse(opciones.body) });
    return { ok: status >= 200 && status < 300, status, json: async () => respuesta };
  };
  fn.llamadas = llamadas;
  return fn;
}

test('iniciarLlamada: éxito', async () => {
  const f = fetchFalso({ success: true, message: 'ok', conversation_id: 'conv_10', callSid: 'CA10' });
  const r = await iniciarLlamada({ telefono: '+56 9 5555 0111', variables: { consulta_id: 'CON-1', pregunta: '¿Qué días?', raro: { no: 1 } } }, ENV_TEL, f);
  assert.deepEqual(r, { conversation_id: 'conv_10', call_sid: 'CA10' });
  const [ll] = f.llamadas;
  assert.equal(ll.url, 'https://api.elevenlabs.io/v1/convai/twilio/outbound-call');
  assert.equal(ll.opciones.method, 'POST');
  assert.equal(ll.opciones.headers['xi-api-key'], 'xi_prueba');
  assert.deepEqual(ll.cuerpo, {
    agent_id: 'agent_123',
    agent_phone_number_id: 'phnum_456',
    to_number: '+56955550111',
    conversation_initiation_client_data: { dynamic_variables: { consulta_id: 'CON-1', pregunta: '¿Qué días?' } },
  });
});

test('iniciarLlamada: error HTTP con el detalle de ElevenLabs', async () => {
  const f = fetchFalso({ detail: [{ loc: ['body', 'to_number'], msg: 'invalid phone', type: 'value_error' }] }, 422);
  await assert.rejects(iniciarLlamada({ telefono: '+56955550111', variables: {} }, ENV_TEL, f), /ElevenLabs respondió 422.*invalid phone/);
});

test('iniciarLlamada: success false también es error', async () => {
  const f = fetchFalso({ success: false, message: 'Twilio rejected', conversation_id: null, callSid: null });
  await assert.rejects(iniciarLlamada({ telefono: '+56955550111' }, ENV_TEL, f), /Twilio rejected/);
});

test('iniciarLlamada: faltan credenciales o teléfono', async () => {
  const f = fetchFalso({});
  await assert.rejects(iniciarLlamada({ telefono: '+56955550111' }, { HOLGURA_VOZ: 'telefono' }, f), /faltan ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, ELEVENLABS_PHONE_NUMBER_ID/);
  await assert.rejects(iniciarLlamada({ telefono: '123' }, ENV_TEL, f), /Teléfono inválido/);
  assert.equal(f.llamadas.length, 0);
});

test('iniciarLlamada: la red falla', async () => {
  const f = async () => { throw new Error('ECONNRESET'); };
  await assert.rejects(iniciarLlamada({ telefono: '+56955550111' }, ENV_TEL, f), /no recibió la llamada: ECONNRESET/);
});

// ---------- Variables y configuración ----------

test('variablesDeLlamada', () => {
  const v = variablesDeLlamada({
    consulta: { id: 'CON-3', caso: 'CASO-1', desde: '2027-01-04', hasta: '2027-04-04' },
    contacto: { id: 'sub_cristales', nombre: 'Cristales del Sur', rubro: 'Instalación de ventanas', telefono: '+56 9 5555 0111' },
    obra: { nombre: 'Edificio Los Aromos', constructora: 'Constructora Andes Sur' },
    pregunta: '¿Qué días no tiene cuadrilla?',
  });
  assert.equal(v.consulta_id, 'CON-3');
  assert.equal(v.caso_id, 'CASO-1');
  assert.equal(v.contacto_id, 'sub_cristales');
  assert.equal(v.subcontratista, 'Cristales del Sur');
  assert.equal(v.rubro, 'Instalación de ventanas');
  assert.equal(v.obra, 'Edificio Los Aromos');
  assert.equal(v.constructora, 'Constructora Andes Sur');
  assert.equal(v.pregunta, '¿Qué días no tiene cuadrilla?');
  assert.match(v.detalle, /2027-01-04 a 2027-04-04/);
  for (const valor of Object.values(v)) assert.equal(typeof valor, 'string');
  assert.equal('telefono' in v, false);
  // Con datos mínimos no se cae y trae una pregunta por defecto.
  const m = variablesDeLlamada({ consulta: 'CON-4', obra: 'Obra X' });
  assert.equal(m.consulta_id, 'CON-4');
  assert.equal(m.obra, 'Obra X');
  assert.ok(m.pregunta.length > 10);
});

test('configVoz en sus tres modos', () => {
  const web = configVoz({});
  assert.equal(web.modo, 'web');
  assert.equal(web.manual, true);
  assert.equal(web.listo, true);
  assert.equal(web.agent_id, null);
  assert.equal(configVoz({ HOLGURA_VOZ: 'web', ELEVENLABS_AGENT_ID: 'agent_1' }).manual, false);

  const tel = configVoz(ENV_TEL);
  assert.equal(tel.modo, 'telefono');
  assert.equal(tel.agent_id, 'agent_123');
  assert.equal(tel.numero_id, 'phnum_456');
  assert.equal(tel.tiene_clave, true);
  assert.equal(tel.listo, true);
  assert.deepEqual(tel.faltan, []);
  assert.equal(JSON.stringify(tel).includes('xi_prueba'), false, 'la clave no se expone');
  const incompleto = configVoz({ HOLGURA_VOZ: 'telefono' });
  assert.equal(incompleto.listo, false);
  assert.deepEqual(incompleto.faltan, ['ELEVENLABS_API_KEY', 'ELEVENLABS_AGENT_ID', 'ELEVENLABS_PHONE_NUMBER_ID', 'ELEVENLABS_WEBHOOK_SECRET']);

  const apagado = configVoz({ HOLGURA_VOZ: 'apagado' });
  assert.equal(apagado.modo, 'apagado');
  assert.equal(apagado.listo, false);
  assert.equal(configVoz({ HOLGURA_VOZ: 'cualquier-cosa' }).modo, 'apagado');
});
