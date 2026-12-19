// Teléfono simulado de un subcontratista (modo web de src/voz.js).
//
// Consulta cada pocos segundos las llamadas de voz pendientes (GET /api/voz/pendientes). Cuando
// hay una, el teléfono suena; al contestar se abre una sesión WebRTC con el agente de ElevenLabs
// (SDK @elevenlabs/client) con las variables dinámicas de la consulta. Durante la llamada se junta
// la transcripción (onMessage) y, al colgar o si nadie contesta a tiempo, el navegador informa el
// resultado a POST /api/voz/resultado. Así funciona en localhost, sin URL pública ni webhook.
//
// Sin agent_id (o si la voz no conecta) pasa a modo manual: la pregunta en texto y una caja para
// escribir la respuesta. Sirve para demostrar el flujo sin cuenta de ElevenLabs.

const VERSION_SDK = '1.44.0';
const SDK_URL = `https://cdn.jsdelivr.net/npm/@elevenlabs/client@${VERSION_SDK}/+esm`;
const CADA_MS = 2500;          // cada cuánto se revisan las llamadas pendientes
const TIMBRE_MAX_MS = 45000;   // cuánto suena antes de darla por no contestada
const LLAMADA_MAX_MS = 6 * 60000; // tope de una llamada, por si el agente nunca cuelga

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

let config = { modo: 'web', agent_id: null, obra: '', contactos: [] };
let sdk = null;               // módulo del SDK, precargado al activar el teléfono
let audio = null;             // AudioContext del timbre (se desbloquea con el clic de «Activar»)
let timbre = null;
let activo = false;
let fase = 'reposo';          // reposo | sonando | en_curso | manual | informando | final
let actual = null;            // la llamada pendiente que se está atendiendo
let conversacion = null;      // sesión de ElevenLabs
let idConversacion = null;    // conversation_id de ElevenLabs de la llamada en curso
let transcripcion = [];       // [{ rol: 'agente' | 'persona', texto }]
let inicio = 0;
let limite = null;
const atendidas = new Set();  // consultas ya informadas: no vuelven a sonar
const historial = [];

// ---------- Utilidades de pantalla ----------

function el(tag, props = {}, ...hijos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
}

function reloj() {
  const ahora = new Date();
  $('reloj').textContent = ahora.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (fase === 'en_curso' || fase === 'manual') {
    const s = Math.floor((Date.now() - inicio) / 1000);
    $('tel-estado').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
}

function botones(cuales) {
  for (const b of ['b-rechazar', 'b-contestar', 'b-colgar']) $(b).hidden = !cuales.includes(b);
}

function pantalla({ titulo, nombre, detalle, estado }) {
  if (titulo !== undefined) $('tel-titulo').textContent = titulo;
  if (nombre !== undefined) $('tel-nombre').textContent = nombre;
  if (detalle !== undefined) $('tel-detalle').textContent = detalle;
  if (estado !== undefined) $('tel-estado').textContent = estado;
}

function subtitulo(quien, texto) {
  const s = $('tel-sub');
  s.hidden = false;
  s.replaceChildren(el('small', { textContent: quien }), document.createTextNode(texto));
}

function pintarTranscripcion() {
  const caja = $('transcripcion');
  if (!transcripcion.length) {
    caja.replaceChildren(el('p', { className: 'vacio', textContent: actual ? 'Esperando que alguien hable…' : 'Sin llamada en curso.' }));
    return;
  }
  caja.replaceChildren(...transcripcion.map((t) => el('div', { className: 'burbuja ' + (t.rol === 'agente' ? 'entrante' : 'saliente'), textContent: t.texto }, el('small', { textContent: t.rol === 'agente' ? 'Agente de coordinación' : 'Subcontratista' }))));
  caja.scrollTop = caja.scrollHeight;
}

function pintarHistorial() {
  if (!historial.length) return;
  $('historial').replaceChildren(...historial.slice(0, 8).map((h) => {
    const chip = el('span', { className: 'chip ' + (h.contesto ? 'verde' : 'rojo'), textContent: h.contesto ? 'Contestó' : h.motivo });
    return el('div', { className: 'registro' }, el('header', {}, el('b', { textContent: h.nombre }), chip), el('small', { className: 'ayuda', textContent: h.hora + (h.informado ? ' · informado a Holgura' : ' · no se pudo informar') }));
  }));
}

// ---------- Timbre ----------

function nota(f, t, d) {
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.2, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + d + 0.05);
}

function sonar() {
  callar();
  const tocar = () => {
    if (audio) {
      const t = audio.currentTime + 0.05;
      [0, 0.16, 0.5, 0.66].forEach((dt, i) => nota(i % 2 ? 1046.5 : 1318.5, t + dt, 0.14));
    }
    if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
  };
  tocar();
  timbre = setInterval(tocar, 2000);
}

function callar() {
  if (timbre) clearInterval(timbre);
  timbre = null;
  if (navigator.vibrate) navigator.vibrate(0);
}

// ---------- Servidor ----------

async function pedirJson(url, opciones) {
  const r = await fetch(url, { cache: 'no-store', ...opciones });
  if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
  return r.json();
}

async function cargarConfig() {
  try {
    config = { ...config, ...(await pedirJson('/api/voz/config')) };
  } catch (e) {
    console.warn('voz: no se pudo leer /api/voz/config', e);
  }
  $('obra').textContent = config.obra ? `Holgura · ${config.obra}` : 'Holgura';
  const etiqueta = { web: config.agent_id ? 'Voz · ElevenLabs (web)' : 'Modo manual (sin voz)', telefono: 'Llamadas a teléfonos reales', apagado: 'Llamadas apagadas' }[config.modo] ?? config.modo;
  $('modo').textContent = etiqueta;
  $('modo').className = 'chip ' + (config.modo === 'web' ? (config.agent_id ? 'verde' : 'ambar') : config.modo === 'telefono' ? 'azul' : 'rojo');
  $('explicacion').textContent = {
    web: config.agent_id
      ? 'Al contestar hablas con el agente de voz de ElevenLabs por el micrófono del navegador. La transcripción la informa esta página a Holgura.'
      : 'No hay ELEVENLABS_AGENT_ID: al contestar verás la pregunta en texto y podrás escribir la respuesta.',
    telefono: 'Holgura llama a los teléfonos reales de los subcontratistas por ElevenLabs y Twilio; esta página no suena. Las respuestas llegan por el webhook post-llamada.',
    apagado: 'La llamada no está habilitada como canal (HOLGURA_VOZ=apagado).',
  }[config.modo] ?? '';
  const sel = $('contacto');
  for (const c of config.contactos ?? []) sel.append(el('option', { value: c.id, textContent: c.nombre }));
  sel.value = params.get('contacto') ?? '';
  if (config.modo !== 'web') $('b-activar').disabled = true;
}

/** Informa el resultado; reintenta unas veces si el servidor no responde. */
async function informar(cuerpo) {
  for (let intento = 0; intento < 4; intento++) {
    try {
      await pedirJson('/api/voz/resultado', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
      return true;
    } catch (e) {
      console.warn('voz: no se pudo informar el resultado', e);
      await new Promise((r) => setTimeout(r, 1000 * 2 ** intento));
    }
  }
  return false;
}

// ---------- Ciclo de la llamada ----------

async function revisar() {
  if (!activo || fase !== 'reposo' || config.modo !== 'web') return;
  let lista;
  try {
    const contacto = $('contacto').value;
    lista = await pedirJson('/api/voz/pendientes' + (contacto ? '?contacto=' + encodeURIComponent(contacto) : ''));
  } catch {
    pantalla({ estado: 'Sin conexión con Holgura…' });
    return;
  }
  if (fase !== 'reposo') return;
  pantalla({ estado: '' });
  const ahora = Date.now();
  const p = (Array.isArray(lista) ? lista : []).find((x) => x?.consulta && !atendidas.has(x.consulta) && (!x.vence || Date.parse(x.vence) > ahora));
  if (p) entrante(p);
}

function entrante(p) {
  actual = p;
  idConversacion = null;
  fase = 'sonando';
  transcripcion = [];
  pintarTranscripcion();
  $('tel').classList.add('sonando');
  $('tel-sub').hidden = true;
  $('tel-manual').hidden = true;
  pantalla({ titulo: 'Llamada entrante · ' + (p.contacto?.nombre ?? 'Subcontratista'), nombre: 'Coordinación de obra', detalle: config.obra || 'Holgura', estado: 'Sonando…' });
  botones(['b-rechazar', 'b-contestar']);
  sonar();
  // Suena hasta que vence la consulta o, como un teléfono real, un rato y se corta.
  const vence = p.vence ? Date.parse(p.vence) - Date.now() : TIMBRE_MAX_MS;
  const id = p.consulta;
  limite = setTimeout(() => { if (actual?.consulta === id && fase === 'sonando') terminar({ contesto: false, motivo: 'no contestó' }); }, Math.max(1000, Math.min(TIMBRE_MAX_MS, vence)));
}

function variables() {
  const v = { ...(actual.variables ?? {}) };
  v.consulta_id ??= actual.consulta;
  v.caso_id ??= actual.caso ?? '';
  v.contacto_id ??= actual.contacto?.id ?? '';
  v.pregunta ??= actual.pregunta;
  // ElevenLabs acepta solo texto, número o booleano en las variables dinámicas.
  return Object.fromEntries(Object.entries(v).filter(([, x]) => ['string', 'number', 'boolean'].includes(typeof x)));
}

// Todo dentro del clic, sin await antes de startSession: así el navegador deja sonar la voz.
function contestar() {
  if (fase !== 'sonando') return;
  clearTimeout(limite);
  callar();
  $('tel').classList.remove('sonando');
  inicio = Date.now();
  pantalla({ titulo: actual.contacto?.nombre ?? 'Subcontratista', nombre: 'Coordinación de obra', detalle: 'En llamada', estado: 'Conectando…' });
  botones(['b-colgar']);
  const id = actual.consulta;
  limite = setTimeout(() => { if (actual?.consulta === id) colgar(); }, LLAMADA_MAX_MS);
  if (!config.agent_id || !sdk) return manual(config.agent_id ? 'No se pudo cargar la voz: responde por escrito.' : null);
  fase = 'en_curso';
  let hablo = false;
  try {
    sdk.Conversation.startSession({
      agentId: config.agent_id,
      connectionType: 'webrtc',
      dynamicVariables: variables(),
      onConnect: (info) => {
        if (info?.conversationId) idConversacion = info.conversationId;
        if (actual?.consulta === id) pantalla({ detalle: 'En llamada' });
      },
      onModeChange: (m) => { if (actual?.consulta === id && fase === 'en_curso') pantalla({ detalle: m.mode === 'speaking' ? 'El agente está hablando…' : 'Te escucha: responde hablando' }); },
      onMessage: (m) => {
        if (actual?.consulta !== id || !m?.message) return;
        hablo = true;
        const rol = m.source === 'ai' || m.role === 'agent' ? 'agente' : 'persona';
        transcripcion.push({ rol, texto: String(m.message) });
        subtitulo(rol === 'agente' ? 'Agente' : 'Tú', String(m.message));
        pintarTranscripcion();
      },
      // El agente cuelga solo después de confirmar y despedirse. Si se corta sin que nadie haya
      // hablado (p. ej. agente sin créditos), se ofrece responder por escrito.
      onDisconnect: () => {
        conversacion = null;
        if (actual?.consulta !== id || fase !== 'en_curso') return;
        if (!hablo) manual('La voz se cortó antes de empezar: responde por escrito.');
        else terminar({ contesto: true });
      },
      onError: (e) => console.warn('voz', e),
    }).then((c) => {
      conversacion = c;
      try { idConversacion = c.getId() || idConversacion; } catch {}
      if (actual?.consulta !== id || fase !== 'en_curso') cortar();
    }).catch((e) => {
      console.warn('voz: no se pudo iniciar la sesión', e);
      if (actual?.consulta === id && fase === 'en_curso') manual('No se pudo conectar la voz (¿micrófono bloqueado?): responde por escrito.');
    });
  } catch (e) {
    console.warn(e);
    manual('No se pudo conectar la voz: responde por escrito.');
  }
}

function manual(aviso) {
  fase = 'manual';
  if (!transcripcion.length) transcripcion.push({ rol: 'agente', texto: actual.pregunta });
  pintarTranscripcion();
  subtitulo('Agente de coordinación', actual.pregunta);
  pantalla({ detalle: aviso ?? 'Modo manual: escribe la respuesta' });
  $('tel-manual').hidden = false;
  $('respuesta').value = '';
  $('respuesta').focus();
}

async function cortar() {
  const c = conversacion;
  conversacion = null;
  if (c) { try { await c.endSession(); } catch {} }
}

async function colgar() {
  if (fase === 'en_curso') {
    await cortar();
    if (fase === 'en_curso') terminar({ contesto: true });
  } else if (fase === 'manual') {
    terminar({ contesto: false, motivo: 'colgó sin responder' });
  }
}

async function terminar({ contesto, motivo, texto }) {
  if (!actual || fase === 'informando' || fase === 'final') return;
  const p = actual;
  fase = 'informando';
  clearTimeout(limite);
  callar();
  await cortar();
  $('tel').classList.remove('sonando');
  $('tel-manual').hidden = true;
  botones([]);
  atendidas.add(p.consulta);
  const dijo = transcripcion.some((t) => t.rol === 'persona') || Boolean(texto);
  const cuerpo = {
    consulta: p.consulta,
    caso: p.caso ?? null,
    contacto: p.contacto?.id ?? null,
    contesto: Boolean(contesto && dijo),
    conversation_id: idConversacion,
    // En modo manual, la pregunta mostrada va en la transcripción y la respuesta escrita en `texto`.
    transcripcion,
    ...(texto ? { texto } : {}),
    ...(contesto && dijo ? {} : { motivo: motivo ?? (contesto ? 'contestó pero no dijo nada' : 'no contestó') }),
    duracion_s: inicio ? Math.round((Date.now() - inicio) / 1000) : 0,
  };
  pantalla({ estado: 'Informando a Holgura…' });
  const ok = await informar(cuerpo);
  historial.unshift({ nombre: p.contacto?.nombre ?? p.consulta, contesto: cuerpo.contesto, motivo: cuerpo.motivo ?? '', hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), informado: ok });
  pintarHistorial();
  fase = 'final';
  pantalla({ titulo: 'Llamada terminada', estado: ok ? (cuerpo.contesto ? '✓ Respuesta registrada' : 'Registrada como ' + cuerpo.motivo) : '⚠ No se pudo informar a Holgura' });
  setTimeout(reposo, 6000);
}

function reposo() {
  actual = null;
  inicio = 0;
  fase = 'reposo';
  transcripcion = [];
  $('tel-sub').hidden = true;
  pintarTranscripcion();
  botones([]);
  pantalla({ titulo: 'Teléfono en espera', nombre: $('contacto').selectedOptions[0]?.textContent ?? '—', detalle: 'Esperando llamadas de la obra…', estado: '' });
}

// ---------- Eventos ----------

$('b-activar').addEventListener('click', () => {
  // Dentro del clic: desbloquea el audio del timbre y pide el micrófono antes de que suene.
  try { audio = new AudioContext(); audio.resume().catch(() => {}); } catch {}
  try { navigator.mediaDevices?.getUserMedia({ audio: true }).then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {}); } catch {}
  if (config.agent_id && !sdk) import(SDK_URL).then((m) => { sdk = m; }).catch((e) => console.warn('voz: no se pudo cargar el SDK de ElevenLabs; queda el modo manual', e));
  activo = true;
  $('b-activar').hidden = true;
  reposo();
  revisar();
});
$('b-contestar').addEventListener('click', contestar);
$('b-rechazar').addEventListener('click', () => { if (fase === 'sonando') terminar({ contesto: false, motivo: 'rechazó la llamada' }); });
$('b-colgar').addEventListener('click', colgar);
$('b-enviar').addEventListener('click', () => {
  const texto = $('respuesta').value.trim();
  if (fase !== 'manual' || !texto) return;
  terminar({ contesto: true, texto });
});
$('contacto').addEventListener('change', () => {
  const u = new URL(location.href);
  if ($('contacto').value) u.searchParams.set('contacto', $('contacto').value);
  else u.searchParams.delete('contacto');
  history.replaceState(null, '', u);
  if (fase === 'reposo' && activo) reposo();
});
// Si se cierra la pestaña con una llamada sonando o en curso, se informa igual (sin reintentos).
addEventListener('pagehide', () => {
  if (!actual || !['sonando', 'en_curso', 'manual'].includes(fase)) return;
  const contesto = fase !== 'sonando' && transcripcion.some((t) => t.rol === 'persona');
  const cuerpo = { consulta: actual.consulta, caso: actual.caso ?? null, contacto: actual.contacto?.id ?? null, contesto, transcripcion, ...(contesto ? {} : { motivo: 'se cerró el teléfono' }) };
  navigator.sendBeacon?.('/api/voz/resultado', new Blob([JSON.stringify(cuerpo)], { type: 'application/json' }));
});

await cargarConfig();
reloj();
setInterval(reloj, 500);
setInterval(revisar, CADA_MS);
