// Consulta de disponibilidad por llamada de voz, con ElevenLabs Agents.
//
// Dos modos (HOLGURA_VOZ):
//   web       la llamada se hace en el navegador (public/telefono.html) con el SDK web de
//             ElevenLabs por WebRTC; el resultado lo informa la página a POST /api/voz/resultado.
//             Funciona en localhost, sin URL pública. Sin agent_id, la página pasa a modo manual.
//   telefono  llamada saliente a un número real: ElevenLabs marca por un número de Twilio
//             importado en ElevenLabs; el resultado llega por el webhook post-llamada
//             (POST /api/entrada/elevenlabs), firmado con HMAC.
//   apagado   no se ofrece la llamada como canal.
//
// Este módulo no depende del estado de la obra: todo entra por parámetros. No interpreta la
// disponibilidad: devuelve lo que dijo la persona y otro módulo lo interpreta.

const API = 'https://api.elevenlabs.io';
const TIMEOUT_MS = 15000;
/** ElevenLabs firma «t.cuerpo»; se rechaza lo firmado hace más de esto (reenvíos). */
const TOLERANCIA_S = 30 * 60;
const MAX_TEXTO = 4000;

const objeto = (v) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v : {});
const texto = (v, max = MAX_TEXTO) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// ---------- Configuración ----------

/**
 * Lee la configuración de voz. Sin HOLGURA_VOZ el modo es «web» (sirve para la demo sin cuenta
 * de ElevenLabs, en modo manual). `faltan` lista lo que impide usar el modo elegido.
 */
export function configVoz(env = process.env) {
  const pedido = String(env.HOLGURA_VOZ ?? 'web').trim().toLowerCase();
  const modo = ['web', 'telefono', 'apagado'].includes(pedido) ? pedido : pedido === 'teléfono' ? 'telefono' : 'apagado';
  const agent_id = texto(env.ELEVENLABS_AGENT_ID, 120) || null;
  const numero_id = texto(env.ELEVENLABS_PHONE_NUMBER_ID, 120) || null;
  const tiene_clave = Boolean(texto(env.ELEVENLABS_API_KEY));
  const tiene_secreto_webhook = Boolean(texto(env.ELEVENLABS_WEBHOOK_SECRET));
  const faltan = [];
  if (modo === 'telefono') {
    if (!tiene_clave) faltan.push('ELEVENLABS_API_KEY');
    if (!agent_id) faltan.push('ELEVENLABS_AGENT_ID');
    if (!numero_id) faltan.push('ELEVENLABS_PHONE_NUMBER_ID');
    if (!tiene_secreto_webhook) faltan.push('ELEVENLABS_WEBHOOK_SECRET');
  }
  return {
    modo,
    agent_id,
    tiene_clave,
    numero_id,
    tiene_secreto_webhook,
    // En modo web sin agent_id la página funciona igual, en modo manual (texto).
    manual: modo === 'web' && !agent_id,
    listo: modo !== 'apagado' && faltan.length === 0,
    faltan,
    api: (texto(env.ELEVENLABS_API_URL) || API).replace(/\/+$/, ''),
  };
}

// ---------- Variables dinámicas ----------

/**
 * Las variables dinámicas que recibe el agente de voz ({{pregunta}}, {{subcontratista}}, …).
 * ElevenLabs las acepta como texto, número o booleano: todo va como texto.
 */
export function variablesDeLlamada({ consulta, contacto, obra, pregunta } = {}) {
  const c = typeof consulta === 'string' ? { id: consulta } : objeto(consulta);
  const ct = objeto(contacto);
  const o = typeof obra === 'string' ? { nombre: obra } : objeto(obra);
  const p = texto(pregunta) || texto(c.pregunta) || '¿Qué fechas de las próximas semanas no tiene cuadrilla disponible?';
  const desde = texto(c.desde, 40);
  const hasta = texto(c.hasta, 40);
  const periodo = desde && hasta ? `Período consultado: ${desde} a ${hasta}.` : '';
  return {
    consulta_id: texto(c.id, 120),
    caso_id: texto(c.caso ?? c.caso_id, 120),
    contacto_id: texto(ct.id, 120),
    subcontratista: texto(ct.nombre, 200),
    rubro: texto(ct.rubro, 200),
    obra: texto(o.nombre, 200),
    constructora: texto(o.constructora, 200),
    pregunta: p,
    desde,
    hasta,
    detalle: texto(c.detalle) || [p, periodo].filter(Boolean).join(' '),
  };
}

// ---------- Llamada saliente (modo teléfono) ----------

/**
 * Pide a ElevenLabs que llame a `telefono` (formato E.164) por el número de Twilio importado.
 * POST /v1/convai/twilio/outbound-call → { success, message, conversation_id, callSid }.
 */
export async function iniciarLlamada({ telefono, variables } = {}, env = process.env, fetchFn = globalThis.fetch) {
  const cfg = configVoz(env);
  const faltan = [
    ['ELEVENLABS_API_KEY', cfg.tiene_clave],
    ['ELEVENLABS_AGENT_ID', cfg.agent_id],
    ['ELEVENLABS_PHONE_NUMBER_ID', cfg.numero_id],
  ].filter(([, v]) => !v).map(([k]) => k);
  if (faltan.length) throw new Error(`No se puede llamar: faltan ${faltan.join(', ')}.`);
  const digitos = String(telefono ?? '').replace(/\D/g, '');
  if (digitos.length < 8) throw new Error(`Teléfono inválido para llamar: «${telefono ?? ''}».`);
  const vars = Object.fromEntries(Object.entries(objeto(variables)).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)));
  let r;
  try {
    r = await fetchFn(`${cfg.api}/v1/convai/twilio/outbound-call`, {
      method: 'POST',
      headers: { 'xi-api-key': String(env.ELEVENLABS_API_KEY).trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent_id: cfg.agent_id,
        agent_phone_number_id: cfg.numero_id,
        to_number: '+' + digitos,
        conversation_initiation_client_data: { dynamic_variables: vars },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    const motivo = e?.name === 'TimeoutError' ? `no respondió en ${TIMEOUT_MS / 1000} s` : e?.message ?? String(e);
    throw new Error(`ElevenLabs no recibió la llamada: ${motivo}.`);
  }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    const detalle = texto(datos?.message, 300) || texto(datos?.detail?.message, 300) || (Array.isArray(datos?.detail) ? texto(datos.detail[0]?.msg, 300) : '') || texto(datos?.detail, 300);
    throw new Error(`ElevenLabs respondió ${r.status} al iniciar la llamada${detalle ? `: ${detalle}` : ''}.`);
  }
  if (datos.success === false) throw new Error(`ElevenLabs no pudo iniciar la llamada: ${texto(datos.message, 300) || 'sin motivo'}.`);
  return { conversation_id: texto(datos.conversation_id, 120) || null, call_sid: texto(datos.callSid ?? datos.call_sid, 120) || null };
}

// ---------- Webhook post-llamada ----------

async function hmacHex(secreto, mensaje) {
  const cod = new TextEncoder();
  const clave = await crypto.subtle.importKey('raw', cod.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign('HMAC', clave, cod.encode(mensaje));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function iguales(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Verifica `ElevenLabs-Signature: t=<unix>,v0=<hex>`: v0 es el HMAC-SHA256 de `${t}.${cuerpo}`
 * con el secreto del webhook. Acepta varios v0 (rotación del secreto). El cuerpo debe ser el
 * texto crudo, tal como llegó (no un JSON re-serializado).
 */
export async function verificarFirma(cuerpoTexto, cabeceraFirma, secreto, ahora = new Date()) {
  if (!secreto) return { ok: false, motivo: 'Falta ELEVENLABS_WEBHOOK_SECRET' };
  if (!cabeceraFirma) return { ok: false, motivo: 'Falta la firma' };
  const partes = String(cabeceraFirma).split(',').map((p) => {
    const i = p.indexOf('=');
    return i < 0 ? ['', ''] : [p.slice(0, i).trim(), p.slice(i + 1).trim()];
  });
  const t = partes.find(([k]) => k === 't')?.[1] ?? '';
  const firmas = partes.filter(([k, v]) => k === 'v0' && v).map(([, v]) => v.toLowerCase());
  if (!/^\d+$/.test(t) || !firmas.length) return { ok: false, motivo: 'Firma mal formada' };
  if (Math.abs(ahora.getTime() / 1000 - Number(t)) > TOLERANCIA_S) return { ok: false, motivo: 'Firma vencida' };
  const esperada = await hmacHex(secreto, `${t}.${cuerpoTexto ?? ''}`);
  return firmas.some((v0) => iguales(esperada, v0)) ? { ok: true } : { ok: false, motivo: 'Firma inválida' };
}

const vacio = () => ({
  tipo: 'ignorado',
  origen: null,
  conversation_id: null,
  consulta_id: null,
  caso_id: null,
  contacto_id: null,
  contesto: false,
  texto: '',
  transcripcion: [],
  resumen: '',
  exito: null,
  duracion_s: null,
  costo: null,
  datos_recogidos: {},
  motivo_falla: null,
});

/** Lo que dijo la persona, en orden, unido en un solo texto. */
const textoPersona = (transcripcion) => transcripcion.filter((t) => t.rol === 'persona').map((t) => t.texto).join(' ').trim();

/** data_collection_results: { campo: { data_collection_id, value, rationale, … } } → { campo: valor }. */
function datosRecogidos(resultados) {
  const salida = {};
  const lista = Array.isArray(resultados) ? resultados : Object.entries(objeto(resultados)).map(([k, v]) => ({ data_collection_id: k, ...objeto(v) }));
  for (const r of lista) {
    const id = texto(r.data_collection_id, 80) || texto(r.name, 80);
    if (!id) continue;
    const valor = r.value;
    // Lo que el extractor no encontró llega como null o vacío: no se inventa.
    if (valor === null || valor === undefined || valor === '') continue;
    salida[id] = typeof valor === 'string' ? texto(valor, 1000) : valor;
  }
  return salida;
}

/**
 * Lee el payload del webhook post-llamada de ElevenLabs.
 *   post_call_transcription → tipo 'transcripcion'
 *   call_initiation_failure → tipo 'falla' (ocupado, no contestó, error del proveedor)
 *   cualquier otro (post_call_audio, …) → tipo 'ignorado'
 * Los ids de consulta, caso y contacto vuelven en las variables dinámicas con que se inició.
 */
export function leerPostLlamada(payload) {
  const raiz = objeto(payload);
  const data = objeto(raiz.data);
  const r = vacio();
  r.origen = 'elevenlabs';
  r.conversation_id = texto(data.conversation_id, 120) || null;
  const vars = objeto(objeto(data.conversation_initiation_client_data).dynamic_variables);
  r.consulta_id = texto(vars.consulta_id, 120) || null;
  r.caso_id = texto(vars.caso_id, 120) || null;
  r.contacto_id = texto(vars.contacto_id, 120) || null;

  if (raiz.type === 'call_initiation_failure') {
    const meta = objeto(data.metadata);
    const cuerpo = objeto(meta.body);
    r.tipo = 'falla';
    r.exito = 'failure';
    r.motivo_falla = texto(data.failure_reason, 200) || texto(cuerpo.error_reason, 200) || 'unknown';
    // En Twilio el cuerpo es el StatusCallback; en SIP trae call_sid y el código SIP.
    r.datos_recogidos = Object.fromEntries(
      Object.entries({ proveedor: texto(meta.type, 20), call_sid: texto(cuerpo.call_sid ?? cuerpo.CallSid, 120), estado: texto(cuerpo.CallStatus ?? cuerpo.sip_status, 80), codigo_sip: numero(cuerpo.sip_status_code) }).filter(([, v]) => v !== '' && v !== null),
    );
    return r;
  }
  if (raiz.type !== 'post_call_transcription') return r;

  const metadata = objeto(data.metadata);
  const analysis = objeto(data.analysis);
  const transcript = Array.isArray(data.transcript) ? data.transcript : [];
  r.tipo = 'transcripcion';
  r.transcripcion = transcript
    .map(objeto)
    .filter((t) => typeof t.message === 'string' && t.message.trim())
    .map((t) => ({ rol: t.role === 'agent' ? 'agente' : 'persona', texto: texto(t.message, 2000) }));
  r.texto = textoPersona(r.transcripcion);
  r.contesto = r.texto.length > 0;
  r.resumen = texto(analysis.transcript_summary, 1000);
  r.exito = typeof analysis.call_successful === 'string' ? analysis.call_successful : null;
  r.duracion_s = numero(metadata.call_duration_secs);
  r.costo = numero(metadata.cost);
  r.datos_recogidos = datosRecogidos(analysis.data_collection_results ?? analysis.data_collection_results_list);
  if (!r.contesto) r.motivo_falla = texto(metadata.termination_reason, 200) || 'sin respuesta de la persona';
  return r;
}

/**
 * Lee lo que informa public/telefono.js al terminar (o vencer) una llamada en modo web:
 * { consulta, contesto, conversation_id?, transcripcion: [{ rol, texto }], texto?, motivo?, duracion_s? }.
 * Devuelve la misma forma que leerPostLlamada. `texto` es la respuesta escrita en modo manual.
 */
export function leerResultadoWeb(cuerpo) {
  const b = objeto(cuerpo);
  const r = vacio();
  r.origen = 'web';
  r.consulta_id = texto(b.consulta, 120) || null;
  r.caso_id = texto(b.caso, 120) || null;
  r.contacto_id = texto(b.contacto, 120) || null;
  r.conversation_id = texto(b.conversation_id, 120) || null;
  if (!r.consulta_id) return { ...r, motivo_falla: 'Falta la consulta' };
  const lineas = Array.isArray(b.transcripcion) ? b.transcripcion : [];
  r.transcripcion = lineas
    .map(objeto)
    .map((t) => ({ rol: t.rol === 'agente' || t.rol === 'agent' || t.rol === 'ai' ? 'agente' : 'persona', texto: texto(t.texto, 2000) }))
    .filter((t) => t.texto)
    .slice(0, 200);
  const manual = texto(b.texto);
  if (manual) r.transcripcion.push({ rol: 'persona', texto: manual });
  r.texto = textoPersona(r.transcripcion);
  r.duracion_s = numero(b.duracion_s);
  r.datos_recogidos = manual ? { modo: 'manual' } : {};
  r.contesto = b.contesto === true && r.texto.length > 0;
  if (r.contesto) {
    r.tipo = 'transcripcion';
    r.exito = 'success';
  } else {
    r.tipo = 'falla';
    r.exito = 'failure';
    r.motivo_falla = texto(b.motivo, 200) || (b.contesto === true ? 'contestó pero no dijo nada' : 'no contestó');
  }
  return r;
}
