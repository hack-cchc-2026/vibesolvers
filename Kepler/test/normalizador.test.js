import test from 'node:test';
import assert from 'node:assert/strict';
import { ESQUEMA, FORMATOS, ESQUEMA_COMPLETAR, adaptar, normalizarPorReglas, normalizar, validar } from '../src/normalizador.js';
import { ORDENES, CONTACTOS as CONTACTOS_DEMO, HOY, ESCENARIOS } from '../src/datos.js';

// La demo declara remitentes autorizados; estas pruebas parten sin ellos y los agregan cuando hace falta.
const CONTACTOS = CONTACTOS_DEMO.map(({ remitentes: _r, ...c }) => c);

// Contactos con los remitentes que cada proveedor declara como autorizados.
const AUTORIZADOS = CONTACTOS.map((c) =>
  c.id === 'prov_alupac' ? { ...c, remitentes: ['despacho@alupac.ejemplo.cl'] } : c.id === 'prov_itata' ? { ...c, remitentes: ['@itata.ejemplo.cl'] } : c,
);
const ctx = (extra = {}) => ({ hoy: HOY, ordenes: structuredClone(ORDENES), contactos: structuredClone(CONTACTOS), consultas_abiertas: [], ids_vistos: [], ...extra });
const ctxA = (extra = {}) => ctx({ contactos: structuredClone(AUTORIZADOS), ...extra });
const regla = (ev, nombre) => ev.validaciones.find((v) => v.regla === nombre);
const demo = (e) => ({ formato: 'correo', cuerpo: { de: e.de, asunto: e.asunto, texto: e.aviso } });
const nunca = async () => {
  throw new Error('no debía llamarse al agente');
};
const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
const b64url = (t) => Buffer.from(t, 'utf8').toString('base64url');

// ---------- correos de la demo ----------

test('demo ventanas sin remitentes declarados: aviso válido, remitente no verificado, sin revisión', async () => {
  const ev = await normalizar(demo(ESCENARIOS.ventanas), ctx(), { completar: nunca });
  assert.equal(ev.esquema, ESQUEMA);
  assert.equal(ev.clase, 'aviso_atraso');
  assert.equal(ev.datos.oc, 'OC-1042');
  assert.equal(ev.datos.fecha, '2027-01-21');
  assert.equal(ev.datos.fecha_vigente, '2027-01-07');
  assert.equal(ev.datos.tipo_cambio, 'atraso');
  assert.equal(ev.datos.lotes, null, '"pisos 5 a 8" nombra los dos lotes: aplica a toda la orden');
  assert.match(ev.datos.motivo, /falla en la l[ií]nea de templado/);
  assert.equal(ev.remitente.verificado, false);
  assert.equal(regla(ev, 'remitente_autorizado').ok, false);
  assert.equal(ev.confianza, 0.85);
  assert.equal(ev.requiere_revision, false);
  assert.equal(ev.metodo, 'reglas');
  // la fecha que se abandona (7 de enero) queda como candidata, pero marcada como anterior
  assert.deepEqual(ev.candidatos.fechas.map((f) => f.fecha), ['2027-01-07', '2027-01-21']);
  assert.equal(regla(ev, 'fecha_unica').ok, true);
});

test('demo cocinas con remitentes autorizados: verificado y confianza 1 sin usar el agente', async () => {
  const ev = await normalizar(demo(ESCENARIOS.cocinas), ctxA(), { completar: nunca });
  assert.equal(ev.clase, 'aviso_atraso');
  assert.equal(ev.datos.oc, 'OC-1050');
  assert.equal(ev.datos.fecha, '2027-01-27');
  assert.equal(ev.datos.tipo_cambio, 'atraso');
  assert.equal(ev.datos.motivo, 'un ajuste en el despacho');
  assert.equal(ev.remitente.contacto_id, 'prov_itata');
  assert.equal(ev.remitente.verificado, true);
  assert.match(ev.remitente.motivo, /dominio autorizado/);
  assert.equal(regla(ev, 'remitente_autorizado').ok, true);
  assert.equal(ev.confianza, 1);
  const ventanas = normalizarPorReglas(adaptar(demo(ESCENARIOS.ventanas)), ctxA());
  assert.equal(ventanas.confianza, 1);
  assert.equal(ventanas.remitente.contacto_id, 'prov_alupac');
});

test('un parecido de subdominio no basta para verificar: "despacho@alupac.ejemplo.cl" no es "alupac@ejemplo.cl"', () => {
  const ev = normalizarPorReglas(adaptar(demo(ESCENARIOS.ventanas)), ctx());
  assert.equal(ev.remitente.contacto_id, null);
  assert.match(ev.remitente.motivo, /no está registrado/);
});

// ---------- formatos ----------

test('detección automática del formato por la forma del cuerpo', () => {
  const casos = [
    [{ de: 'a@b.cl', asunto: 'x', texto: 'y' }, 'correo'],
    [{ FromFull: { Email: 'a@b.cl' }, TextBody: 'x' }, 'postmark'],
    [{ from: 'a@b.cl', text: 'x', headers: 'Message-ID: <1@b>' }, 'sendgrid'],
    [{ sender: 'a@b.cl', recipient: 'c@d.cl', 'body-plain': 'x' }, 'mailgun'],
    ['From: a@b.cl\r\nSubject: hola\r\n\r\ncuerpo', 'mime'],
    [{ from: { emailAddress: { address: 'a@b.cl' } }, body: { contentType: 'text', content: 'x' } }, 'graph'],
    [{ id: '1', payload: { headers: [], body: { data: b64url('x') } } }, 'gmail'],
    ['MessageSid=SM2&From=whatsapp%3A%2B56955550111&Body=Hola', 'whatsapp'],
    [{ CallSid: 'CA1', From: '+1', To: '+2', Digits: '1' }, 'voz'],
    [{ type: 'post_call_transcription', data: { conversation_id: 'c' } }, 'elevenlabs'],
    [{ contacto: 'sub_cristales', texto: 'sí' }, 'respuesta'],
    [{ oc: 'OC-1042', fecha: '2027-01-21' }, 'formulario'],
  ];
  for (const [cuerpo, esperado] of casos) assert.equal(adaptar({ cuerpo }).formato, esperado, JSON.stringify(cuerpo).slice(0, 60));
  assert.deepEqual(FORMATOS.slice().sort(), ['correo', 'elevenlabs', 'formulario', 'gmail', 'graph', 'mailgun', 'mime', 'postmark', 'respuesta', 'sendgrid', 'voz', 'whatsapp']);
});

test('MIME crudo multipart con quoted-printable latin-1, cabeceras RFC 2047 y adjunto', async () => {
  const raw = [
    'From: =?ISO-8859-1?Q?Aluminios_Pac=EDfico?= <despacho@alupac.ejemplo.cl>',
    'To: compras@obra.ejemplo.cl',
    `Subject: =?UTF-8?B?${b64('Reprogramación')}?= OC-1042`,
    'Date: Mon, 4 Jan 2027 09:15:00 -0300',
    'Message-ID: <abc123@alupac.ejemplo.cl>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed;',
    ' boundary="ext"',
    '',
    '--ext',
    'Content-Type: multipart/alternative; boundary="alt"',
    '',
    '--alt',
    'Content-Type: text/plain; charset=iso-8859-1',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    'Estimados:',
    'La OC-1042, lote L2 (ventanas pisos 7 y 8), llegar=E1 a obra el 28 de enero d=',
    'e 2027 debido a un retraso en aduana.',
    'Saludos,',
    '--=20',
    'Mar=EDa P=E9rez, 10 de febrero',
    '--alt',
    'Content-Type: text/html; charset=utf-8',
    '',
    '<p>versión html</p>',
    '--alt--',
    '--ext',
    'Content-Type: text/csv; name="guia.csv"',
    'Content-Disposition: attachment; filename="guia.csv"',
    'Content-Transfer-Encoding: base64',
    '',
    b64('lote,fecha\nL2,2027-01-28\n'),
    '--ext--',
    '',
  ].join('\r\n');
  const s = adaptar({ cuerpo: raw });
  assert.equal(s.formato, 'mime');
  assert.equal(s.asunto, 'Reprogramación OC-1042');
  assert.equal(s.remitente.nombre, 'Aluminios Pacífico');
  assert.equal(s.remitente.correo, 'despacho@alupac.ejemplo.cl');
  assert.equal(s.id_externo, 'abc123@alupac.ejemplo.cl');
  assert.equal(s.recibido, '2027-01-04T12:15:00.000Z');
  assert.match(s.texto, /llegará a obra el 28 de enero de 2027/);
  assert.doesNotMatch(s.texto, /María/, 'la firma se corta');
  assert.deepEqual(s.adjuntos, [{ nombre: 'guia.csv', tipo: 'text/csv', bytes: 25, texto: 'lote,fecha\nL2,2027-01-28\n' }]);
  const ev = await normalizar({ cuerpo: raw }, ctxA(), { completar: nunca });
  assert.equal(ev.clase, 'aviso_atraso');
  assert.deepEqual(ev.datos.lotes, ['L2']);
  assert.equal(ev.datos.fecha, '2027-01-28');
  assert.equal(ev.datos.motivo, 'un retraso en aduana');
  assert.equal(ev.confianza, 1);
});

test('Postmark con hilo citado: se ignora la fecha del historial y gana el aviso del proveedor sobre la consulta', () => {
  const consulta = { id: 'Q-007', caso: 'C-1', contacto: 'prov_alupac', tipo: 'confirmacion', canal: 'correo', id_externo: '<q007@holgura.ejemplo.cl>' };
  const cuerpo = {
    From: 'despacho@alupac.ejemplo.cl', FromName: 'Despacho Alupac', FromFull: { Email: 'despacho@alupac.ejemplo.cl', Name: 'Despacho Alupac' },
    To: 'compras@holgura.ejemplo.cl', Subject: 'Re: [Q-007] Confirmación de entrega OC-1042', MessageID: 'pm-1', Date: 'Mon, 04 Jan 2027 10:00:00 -0300',
    TextBody: 'Hola, lamentablemente la OC-1042 llegará el 21 de enero de 2027.\n\nEl lun, 4 ene 2027 a las 08:00, Holgura <compras@holgura.ejemplo.cl> escribió:\n> ¿Puede confirmar que la OC-1042 llega el 7 de enero?\n> Holgura',
    HtmlBody: '', Headers: [{ Name: 'Message-ID', Value: '<r1@alupac.ejemplo.cl>' }, { Name: 'In-Reply-To', Value: '<q007@holgura.ejemplo.cl>' }], Attachments: [],
  };
  const s = adaptar({ formato: 'postmark', cuerpo });
  assert.equal(s.texto, 'Hola, lamentablemente la OC-1042 llegará el 21 de enero de 2027.');
  assert.match(s.texto_original, /7 de enero/);
  assert.equal(s.en_respuesta_a, 'q007@holgura.ejemplo.cl');
  const ev = normalizarPorReglas(s, ctxA({ consultas_abiertas: [consulta] }));
  assert.equal(ev.clase, 'aviso_atraso');
  assert.equal(ev.consulta_id, 'Q-007');
  assert.equal(ev.datos.fecha, '2027-01-21');
  assert.equal(ev.candidatos.fechas.length, 1);
  assert.ok(regla(ev, 'consulta_asociada').ok);
});

test('correo en HTML: entidades, sin cita en blockquote ni gmail_quote', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: {
    de: 'despacho@alupac.ejemplo.cl', asunto: 'Atraso OC-1042',
    html: '<html><head><style>p{}</style></head><body><p>Estimados:</p><p>La OC-1042 se entregar&aacute; el <b>25 de enero de 2027</b> por problemas de transporte.</p><blockquote>Antes: 7 de enero</blockquote><div class="gmail_quote">El 3 ene escribió: 9 de enero</div></body></html>',
  } }), ctxA());
  assert.match(ev.texto, /se entregará el 25 de enero de 2027/);
  assert.doesNotMatch(ev.texto, /9 de enero|7 de enero|<p>/);
  assert.equal(ev.datos.fecha, '2027-01-25');
  assert.equal(ev.datos.motivo, 'problemas de transporte');
});

test('WhatsApp de Twilio: respuesta de un subcontratista a su consulta abierta, identificado por teléfono', () => {
  const consulta = { id: 'Q-012', caso: 'C-1', contacto: 'sub_cristales', tipo: 'disponibilidad', canal: 'whatsapp', id_externo: 'SMout1' };
  const ev = normalizarPorReglas(adaptar({ cuerpo: { MessageSid: 'SM1', From: 'whatsapp:+56955550111', To: 'whatsapp:+14155238886', Body: 'Hola, no podemos del 18 al 20 de enero, el resto ok', ProfileName: 'Cristales del Sur', NumMedia: '0' } }), ctx({ consultas_abiertas: [consulta] }));
  assert.equal(ev.canal, 'whatsapp');
  assert.equal(ev.clase, 'respuesta');
  assert.equal(ev.consulta_id, 'Q-012');
  assert.equal(ev.remitente.contacto_id, 'sub_cristales');
  assert.equal(ev.remitente.telefono, '+56955550111');
  assert.equal(ev.remitente.nombre, 'Cristales del Sur');
  assert.equal(ev.confianza, 0.85);
  assert.equal(ev.requiere_revision, false);
});

test('WhatsApp citado (OriginalRepliedMessageSid) se asocia por hilo aunque haya varias consultas', () => {
  const qs = [
    { id: 'Q-012', caso: 'C-1', contacto: 'sub_cristales', canal: 'whatsapp', id_externo: 'SMout1', creada: '2027-01-04T10:00:00Z' },
    { id: 'Q-015', caso: 'C-2', contacto: 'sub_cristales', canal: 'whatsapp', id_externo: 'SMout2', creada: '2027-01-04T11:00:00Z' },
  ];
  const ev = normalizarPorReglas(adaptar({ cuerpo: { MessageSid: 'SM3', From: 'whatsapp:+56955550111', Body: 'Sí, disponibles', OriginalRepliedMessageSid: 'SMout1' } }), ctx({ consultas_abiertas: qs }));
  assert.equal(ev.consulta_id, 'Q-012');
  assert.equal(ev.confianza, 1);
  const sinHilo = normalizarPorReglas(adaptar({ cuerpo: { MessageSid: 'SM4', From: 'whatsapp:+56955550111', Body: 'Sí, disponibles' } }), ctx({ consultas_abiertas: qs }));
  assert.equal(sinHilo.consulta_id, 'Q-015', 'sin hilo: la más reciente');
  assert.equal(sinHilo.confianza, 0.6);
  assert.equal(regla(sinHilo, 'consulta_asociada').ok, false);
});

test('ElevenLabs post-llamada: texto del contacto, datos recogidos y consulta por variables dinámicas', () => {
  const cuerpo = {
    type: 'post_call_transcription', event_timestamp: 1799060000,
    data: {
      conversation_id: 'conv_1', agent_id: 'ag_1',
      transcript: [
        { role: 'agent', message: 'Hola, le llamo de la obra Los Aromos.' },
        { role: 'user', message: 'Sí, hola.' },
        { role: 'agent', message: '¿Puede del 25 al 29 de enero?' },
        { role: 'user', message: 'Del 25 al 27 de enero no puedo, tengo otra obra.' },
      ],
      analysis: { transcript_summary: 'No disponible del 25 al 27 de enero.', call_successful: 'success', data_collection_results: { disponible: { value: false } } },
      metadata: { call_duration_secs: 62, phone_call: { external_number: '+56955550112' } },
      conversation_initiation_client_data: { dynamic_variables: { consulta_id: 'Q-020', caso_id: 'C-1', contacto_id: 'sub_tabiques' } },
    },
  };
  const s = adaptar({ cuerpo });
  assert.equal(s.formato, 'elevenlabs');
  assert.equal(s.canal, 'llamada');
  assert.equal(s.texto, 'Sí, hola.\nDel 25 al 27 de enero no puedo, tengo otra obra.');
  assert.equal(s.recibido, new Date(1799060000 * 1000).toISOString());
  assert.deepEqual([s.extra.conversation_id, s.extra.consulta_id, s.extra.caso_id, s.extra.contacto_id, s.extra.duracion_s, s.extra.exito], ['conv_1', 'Q-020', 'C-1', 'sub_tabiques', 62, 'success']);
  assert.deepEqual(s.extra.datos_recogidos, { disponible: false });
  const ev = normalizarPorReglas(s, ctx({ consultas_abiertas: [{ id: 'Q-020', caso: 'C-1', contacto: 'sub_tabiques', canal: 'llamada' }] }));
  assert.equal(ev.clase, 'respuesta');
  assert.equal(ev.consulta_id, 'Q-020');
  assert.equal(ev.remitente.verificado, true);
  assert.equal(ev.confianza, 1);
  assert.equal(ev.extra.resumen, 'No disponible del 25 al 27 de enero.');
});

test('ElevenLabs: una llamada que no se pudo iniciar es no_entregado', () => {
  const cuerpo = { type: 'call_initiation_failure', event_timestamp: 1799060000, data: { conversation_id: 'conv_2', agent_id: 'ag_1', failure_reason: 'busy', metadata: {}, conversation_initiation_client_data: { dynamic_variables: { consulta_id: 'Q-020', contacto_id: 'sub_tabiques' } } } };
  const ev = normalizarPorReglas(adaptar({ cuerpo }), ctx({ consultas_abiertas: [{ id: 'Q-020', caso: 'C-1', contacto: 'sub_tabiques', canal: 'llamada' }] }));
  assert.equal(ev.clase, 'no_entregado');
  assert.equal(ev.consulta_id, 'Q-020');
  assert.match(regla(ev, 'motivo_fallo').detalle, /busy/);
  assert.equal(ev.requiere_revision, false);
});

test('Twilio Voice saliente: el contacto es To y la respuesta se asocia por CallSid', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { CallSid: 'CA9', From: '+14155550000', To: '+56955550114', Direction: 'outbound-api', Digits: '1', CallStatus: 'in-progress' } }), ctx({ consultas_abiertas: [{ id: 'Q-021', caso: 'C-1', contacto: 'sub_pisos', canal: 'llamada', id_externo: 'CA9' }] }));
  assert.equal(ev.canal, 'llamada');
  assert.equal(ev.remitente.contacto_id, 'sub_pisos');
  assert.equal(ev.clase, 'respuesta');
  assert.equal(ev.consulta_id, 'Q-021');
  assert.equal(ev.texto, '1');
});

test('Microsoft Graph (HTML, "O.C. N° 1050") y Gmail API (base64url): atraso y adelanto', () => {
  const graph = normalizarPorReglas(adaptar({ formato: 'graph', cuerpo: {
    id: 'AAMk1', internetMessageId: '<g1@itata.ejemplo.cl>', conversationId: 'conv-g', subject: 'Nueva fecha', receivedDateTime: '2027-01-04T12:00:00Z', hasAttachments: false,
    from: { emailAddress: { address: 'ventas@itata.ejemplo.cl', name: 'Ventas Itata' } },
    body: { contentType: 'html', content: '<div>Estimados, la O.C. N° 1050 se entregará el 29 de enero de 2027.</div>' },
  } }), ctxA());
  assert.equal(graph.id_externo, 'g1@itata.ejemplo.cl');
  assert.equal(graph.extra.conversation_id, 'conv-g');
  assert.deepEqual([graph.clase, graph.datos.oc, graph.datos.fecha, graph.datos.tipo_cambio], ['aviso_atraso', 'OC-1050', '2027-01-29', 'atraso']);

  const gmail = normalizarPorReglas(adaptar({ cuerpo: {
    id: '18c', threadId: 't1', internalDate: '1799050000000',
    payload: { mimeType: 'multipart/alternative', headers: [{ name: 'From', value: 'Maderas Itata <itata@ejemplo.cl>' }, { name: 'Subject', value: 'OC-1050' }, { name: 'Message-ID', value: '<gm1@ejemplo.cl>' }],
      parts: [{ mimeType: 'text/plain', headers: [{ name: 'Content-Type', value: 'text/plain; charset=UTF-8' }], body: { data: b64url('Estimados: podemos adelantar la OC-1050. Se entregará el 20 de enero de 2027.') } }, { mimeType: 'text/html', body: { data: b64url('<p>x</p>') } }] },
  } }), ctx());
  assert.equal(gmail.formato, 'gmail');
  assert.equal(gmail.remitente.contacto_id, 'prov_itata');
  assert.match(gmail.remitente.motivo, /correo registrado/);
  assert.deepEqual([gmail.datos.oc, gmail.datos.fecha, gmail.datos.tipo_cambio, gmail.confianza], ['OC-1050', '2027-01-20', 'adelanto', 1]);
});

test('SendGrid: confirmación de la misma fecha', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { from: 'Aluminios Pacífico <alupac@ejemplo.cl>', to: 'compras@obra.cl', subject: 'Confirmación', text: 'Confirmamos la entrega de la OC-1042 para el 7 de enero de 2027.', headers: 'Message-ID: <sg1@alupac>\nDate: Mon, 4 Jan 2027 08:00:00 -0300', envelope: '{}' } }), ctx());
  assert.equal(ev.formato, 'sendgrid');
  assert.equal(ev.id_externo, 'sg1@alupac');
  assert.equal(ev.datos.tipo_cambio, 'confirmacion');
  assert.equal(ev.confianza, 1);
});

test('Mailgun desde un dominio público: aviso, remitente no verificado ni autorizado, sin revisión forzada', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { sender: 'proveedorx@gmail.com', from: 'Juan <proveedorx@gmail.com>', recipient: 'compras@obra.cl', subject: 'Atraso OC-1042', 'body-plain': 'La OC-1042 llegará el 22 de enero de 2027.\n\nOn Mon, Jan 4 wrote:\n> 9 de enero', 'stripped-text': 'La OC-1042 llegará el 22 de enero de 2027.', 'Message-Id': '<mg1@gmail.com>' } }), ctx());
  assert.equal(ev.formato, 'mailgun');
  assert.equal(ev.clase, 'aviso_atraso');
  assert.equal(ev.remitente.verificado, false);
  assert.match(ev.remitente.motivo, /dominio público/);
  assert.equal(regla(ev, 'remitente_autorizado').ok, false);
  assert.equal(ev.confianza, 0.85);
  assert.equal(ev.requiere_revision, false);
});

test('remitente de un dominio que comparten varios contactos no se verifica', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'otro@ejemplo.cl', asunto: 'OC-1050', texto: 'La OC-1050 llegará el 27 de enero de 2027.' } }), ctx());
  assert.equal(ev.remitente.contacto_id, null);
  assert.match(ev.remitente.motivo, /comparten/);
});

test('rebote de correo: no_entregado y asociado a la consulta por la marca [Q-030]', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'MAILER-DAEMON@mail.ejemplo.cl', asunto: 'Undeliverable: [Q-030] Disponibilidad pisos 7 y 8', texto: 'Your message to tabiques@ejemplo.cl could not be delivered.' } }), ctx({ consultas_abiertas: [{ id: 'Q-030', caso: 'C-1', contacto: 'sub_tabiques', canal: 'correo' }] }));
  assert.equal(ev.clase, 'no_entregado');
  assert.equal(ev.consulta_id, 'Q-030');
  // sin marca: se reconoce por la dirección citada en el rebote
  const sinMarca = normalizarPorReglas(adaptar({ cuerpo: { de: 'postmaster@mail.ejemplo.cl', asunto: 'Delivery Status Notification (Failure)', texto: 'Delivery to tabiques@ejemplo.cl failed permanently.' } }), ctx({ consultas_abiertas: [{ id: 'Q-030', caso: 'C-1', contacto: 'sub_tabiques', canal: 'correo' }] }));
  assert.equal(sinMarca.consulta_id, 'Q-030');
});

// ---------- lotes y fechas ----------

test('lote por descripción ("pisos 7 y 8"): la fecha aplica solo al L2', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'OC-1042', texto: 'Las ventanas de los pisos 7 y 8 de la OC-1042 se atrasan: nueva fecha 25 de enero de 2027.' } }), ctx());
  assert.deepEqual(ev.datos.lotes, ['L2']);
  assert.equal(ev.datos.fecha_vigente, '2027-01-07');
  assert.equal(regla(ev, 'lote_reconocido').ok, true);
  const todo = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'OC-1042', texto: 'La OC-1042 se atrasa: nueva fecha 25 de enero de 2027.' } }), ctx());
  assert.equal(todo.datos.lotes, null);
  assert.equal(regla(todo, 'lote_reconocido').ok, false, 'informativa: no nombra lote');
  assert.equal(todo.requiere_revision, false);
});

test('fechas en competencia sin palabra clave: se elige la más tardía, baja la confianza y el agente desempata', async () => {
  const entrada = { cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'Atraso OC-1042', texto: 'Por el atraso, la OC-1042 podría ser el 18 de enero o el 25 de enero de 2027.' } };
  const ev = await normalizar(entrada, ctx());
  assert.equal(ev.datos.fecha, '2027-01-25');
  assert.equal(regla(ev, 'fecha_unica').ok, false);
  assert.equal(ev.confianza, 0.7);
  assert.equal(ev.requiere_revision, false);
  let vio;
  const resuelto = await normalizar(entrada, ctx(), {
    completar: async (sobre, borrador) => {
      vio = borrador;
      return { clase: 'aviso_atraso', oc: 'OC-1042', lotes: null, fecha: '2027-01-18', motivo: null, confianza: 0.9, explicacion: 'El proveedor ofrece primero el 18.' };
    },
  });
  assert.equal(vio.datos.fecha, '2027-01-25', 'el agente recibe el borrador de las reglas');
  assert.equal(resuelto.metodo, 'reglas+agente');
  assert.equal(resuelto.datos.fecha, '2027-01-18');
  assert.equal(regla(resuelto, 'fecha_unica').ok, true);
  assert.equal(regla(resuelto, 'completado_por_agente').ok, true);
  assert.equal(resuelto.confianza, 0.85);
});

test('fecha pasada: requiere revisión con un motivo claro', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'OC-1042', texto: 'Nueva fecha de entrega de la OC-1042: 2 de enero de 2027.' } }), ctx());
  assert.equal(regla(ev, 'fecha_valida').ok, false);
  assert.equal(ev.requiere_revision, true);
  assert.match(ev.motivo_revision, /ya pasó/);
});

test('solo la fecha anterior ("no saldrá el 7 de enero") no cuenta como fecha nueva', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'OC-1042', texto: 'La OC-1042 no saldrá el 7 de enero. Les avisamos la nueva fecha.' } }), ctx());
  assert.equal(ev.clase, 'aviso_atraso');
  assert.equal(ev.datos.fecha, null);
  assert.equal(ev.requiere_revision, true);
  assert.match(ev.motivo_revision, /fechas anteriores/);
});

test('proveedor con una sola orden que no la nombra: se infiere con confianza reducida', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'Ventanas', texto: 'Las ventanas se atrasan, llegarán el 21 de enero de 2027.' } }), ctx());
  assert.equal(ev.datos.oc, 'OC-1042');
  assert.equal(ev.confianza, 0.75);
  assert.match(regla(ev, 'orden_reconocida').detalle, /no nombra la orden/);
});

test('duplicado: se marca y no se gasta el agente', async () => {
  const ev = await normalizar({ cuerpo: { de: 'x@gmail.com', id: 'm-1', asunto: 'Atraso', texto: 'La OC-1042 se atrasa, podría ser el 18 o el 25 de enero.' } }, ctx({ ids_vistos: ['m-1'] }), { completar: nunca });
  assert.equal(regla(ev, 'no_duplicado').ok, false);
  assert.equal(ev.metodo, 'reglas');
});

test('conflicto: subcontratista con consulta abierta que menciona una OC y fecha es respuesta; el proveedor, aviso', () => {
  const q = (contacto) => [{ id: 'Q-040', caso: 'C-1', contacto, canal: 'correo' }];
  const sub = normalizarPorReglas(adaptar({ cuerpo: { de: 'cristales@ejemplo.cl', asunto: 'Re: disponibilidad', texto: 'Si la OC-1042 llega el 21 de enero, podemos instalar desde el 22.' } }), ctx({ consultas_abiertas: q('sub_cristales') }));
  assert.equal(sub.clase, 'respuesta');
  assert.equal(sub.consulta_id, 'Q-040');
  const prov = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'Re: confirmación', texto: 'La OC-1042 llegará el 21 de enero de 2027.' } }), ctx({ consultas_abiertas: q('prov_alupac') }));
  assert.equal(prov.clase, 'aviso_atraso');
  assert.equal(prov.consulta_id, 'Q-040');
});

test('formulario interno y respuesta interna', () => {
  const f = normalizarPorReglas(adaptar({ cuerpo: { oc: 'OC-1042', lote: 'L2', fecha: '21/01/2027', motivo: 'aduana' } }), ctx());
  assert.equal(f.canal, 'formulario');
  assert.deepEqual([f.clase, f.datos.oc, f.datos.fecha, f.datos.motivo, f.confianza, f.requiere_revision], ['aviso_atraso', 'OC-1042', '2027-01-21', 'aduana', 1, false]);
  assert.deepEqual(f.datos.lotes, ['L2']);
  const r = normalizarPorReglas(adaptar({ formato: 'respuesta', cuerpo: { contacto: 'sub_cristales', texto: 'No puedo del 18 al 22 de enero', canal: 'whatsapp', consulta: 'Q-012' } }), ctx({ consultas_abiertas: [{ id: 'Q-012', caso: 'C-1', contacto: 'sub_cristales', canal: 'whatsapp' }] }));
  assert.deepEqual([r.clase, r.consulta_id, r.canal, r.remitente.contacto_id, r.remitente.verificado], ['respuesta', 'Q-012', 'whatsapp', 'sub_cristales', true]);
});

test('reenvío desde la obra: se atribuye al remitente original', () => {
  const texto = 'Les reenvío esto.\n\n---------- Forwarded message ---------\nDe: Despacho <despacho@alupac.ejemplo.cl>\nDate: lun, 4 ene 2027\nSubject: Atraso\n\nLa OC-1042 llegará el 21 de enero de 2027.';
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'obra@ejemplo.cl', asunto: 'Fwd: Atraso', texto } }), ctxA());
  assert.equal(ev.remitente.contacto_id, 'prov_alupac');
  assert.match(ev.remitente.motivo, /Reenviado por Equipo de obra/);
  assert.equal(ev.datos.fecha, '2027-01-21');
});

// ---------- entradas rotas ----------

test('entradas corruptas o irreconocibles no lanzan: quedan como "otro" para revisión', async () => {
  for (const entrada of [{ cuerpo: '{"From": ' }, { cuerpo: { foo: 1 } }, { formato: 'mime', cuerpo: 'esto no es un correo' }, { formato: 'inventado', cuerpo: { a: 1 } }, {}, { formato: 'whatsapp', cuerpo: { MessageSid: 'SM9', From: 'whatsapp:+56955550111', Body: '', NumMedia: '1', MediaUrl0: 'https://x/foto.jpg', MediaContentType0: 'image/jpeg' } }]) {
    const s = adaptar(entrada);
    const ev = await normalizar(entrada, ctx(), { completar: nunca });
    assert.equal(ev.clase, 'otro', JSON.stringify(entrada));
    assert.equal(ev.requiere_revision, true);
    assert.equal(ev.confianza, 0);
    assert.equal(regla(ev, 'entrada_legible').ok, false);
    if (entrada.formato !== 'whatsapp') assert.ok(s.error);
  }
  assert.match(adaptar({ cuerpo: '{"From": ' }).error, /corrupto/);
});

// ---------- el agente ----------

test('completar acierta en un aviso que las reglas no pudieron cerrar', async () => {
  const entrada = { cuerpo: { de: 'logistica@transportes.ejemplo.com', asunto: 'Termopaneles Los Aromos', texto: 'Las termopaneles para el edificio Los Aromos vienen con retraso; quedan para el jueves 21 de enero.' } };
  const reglas = await normalizar(entrada, ctx());
  assert.equal(reglas.clase, 'aviso_atraso');
  assert.equal(reglas.requiere_revision, true, 'sin orden reconocida');
  const ev = await normalizar(entrada, ctx(), { completar: async () => ({ clase: 'aviso_atraso', oc: 'OC-1042', lotes: null, fecha: '2027-01-21', motivo: null, confianza: 0.9, explicacion: 'Termopaneles = OC-1042 (Ventanas termopanel).' }) });
  assert.equal(ev.metodo, 'reglas+agente');
  assert.equal(ev.datos.oc, 'OC-1042');
  assert.equal(ev.datos.tipo_cambio, 'atraso');
  assert.equal(ev.requiere_revision, false);
  assert.equal(regla(ev, 'completado_por_agente').ok, true);
  assert.ok(ev.confianza < 0.8, `el remitente sigue sin verificar (${ev.confianza})`);
});

test('completar que propone una OC inexistente: se descarta y queda para revisión humana', async () => {
  const entrada = { cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'Atraso', texto: 'Hay un retraso en el despacho, llegará el 21 de enero de 2027.' } };
  const ctxDos = ctx({ ordenes: [...structuredClone(ORDENES), { id: 'OC-1060', material: 'Perfiles', proveedor: 'prov_alupac', lotes: [{ id: 'L1', descripcion: 'Perfiles', comprometida: '2027-01-10', eta: '2027-01-10' }] }] });
  const ev = await normalizar(entrada, ctxDos, { completar: async () => ({ clase: 'aviso_atraso', oc: 'OC-9999', lotes: ['L7'], fecha: '2027-01-21', motivo: null, confianza: 0.95, explicacion: 'inventado' }) });
  assert.equal(ev.metodo, 'reglas');
  assert.equal(ev.datos.oc, null);
  assert.equal(ev.requiere_revision, true);
  const fila = regla(ev, 'completado_por_agente');
  assert.equal(fila.ok, false);
  assert.match(fila.detalle, /OC-9999 no existe/);
  assert.match(ev.motivo_revision, /descartó/);
});

test('completar que lanza: el evento queda con los valores de las reglas', async () => {
  const ev = await normalizar({ cuerpo: { de: 'x@gmail.com', asunto: 'hola', texto: 'Les escribo por otra cosa.' } }, ctx(), { completar: async () => { throw new Error('sin red'); } });
  assert.equal(ev.clase, 'otro');
  assert.equal(ev.metodo, 'reglas');
  assert.match(regla(ev, 'completado_por_agente').detalle, /sin red/);
});

test('validar después de una corrección humana y esquema estricto para el modelo', () => {
  const ev = normalizarPorReglas(adaptar({ cuerpo: { de: 'alupac@ejemplo.cl', asunto: 'OC-1042', texto: 'La OC-1042 no saldrá el 7 de enero.' } }), ctx());
  assert.equal(ev.requiere_revision, true);
  const corregido = validar({ ...ev, datos: { ...ev.datos, fecha: '2027-01-26', lotes: ['L1'] } }, ctx());
  assert.equal(corregido.requiere_revision, false);
  assert.equal(corregido.motivo_revision, null);
  assert.equal(corregido.datos.tipo_cambio, 'atraso');
  assert.equal(corregido.confianza, 0.9);
  assert.equal(ESQUEMA_COMPLETAR.additionalProperties, false);
  assert.deepEqual(ESQUEMA_COMPLETAR.required.slice().sort(), Object.keys(ESQUEMA_COMPLETAR.properties).sort());
});
