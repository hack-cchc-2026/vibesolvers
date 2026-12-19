// Canales hacia proveedores y subcontratistas: consultas persistentes con escalamiento.
//
// Cada contacto con una persona es una "consulta" guardada en el estado: a quién, qué se
// preguntó, por qué canal va, cuándo vence la espera y qué respondió. Así una consulta puede
// durar horas, sobrevive a un reinicio y cada respuesta queda unida a su pregunta.
//
// Política: se prueba cada canal del contacto en su orden de preferencia. Si el envío falla
// se reintenta; si no hay respuesta dentro del plazo se pasa al siguiente canal; si se agotan,
// la consulta queda "sin respuesta" y sube al administrador de obra. Con una persona se
// conversa de a una consulta a la vez, para que su respuesta no se cruce con otra pregunta.
//
//   WhatsApp -> Twilio (WhatsApp Business)     Correo -> SMTP de la empresa o Resend
//   Llamada  -> agente de voz de ElevenLabs (src/voz.js) o voz sintética de Twilio
//
// Por defecto todo es simulado. Con HOLGURA_CANALES=real y credenciales se usan los servicios
// reales; las respuestas vuelven por la entrada única de src/entrada.js.

import { estado, mensaje, registrar, siguienteId, notificar, contacto as buscarContacto } from './estado.js';
import { legible, rango } from './fechas.js';
import { programar, cancelar, alVencer } from './reloj.js';
import { cfg, enHorario, proximaApertura, finDePlazo } from './config.js';

export const CANALES = {
  whatsapp: { nombre: 'WhatsApp', plazo: '2 h', servicio: 'Twilio · WhatsApp Business' },
  correo: { nombre: 'Correo', plazo: '4 h', servicio: 'Correo de la empresa' },
  llamada: { nombre: 'Llamada', plazo: 'en la llamada', servicio: 'Agente de voz · ElevenLabs' },
};

const REINTENTOS = 2;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export const canalesReales = () => cfg.canalesReales;
export const esFicticio = (c) => /5555|ejemplo\.cl/.test(`${c.telefono} ${c.correo}`);
const real = (c) => canalesReales() && !esFicticio(c);
const e164 = (t) => '+' + String(t).replace(/\D/g, '');
const env = (k) => cfg.env(k);

// ---------- Envío real ----------

async function twilio(recurso, campos) {
  const sid = env('TWILIO_ACCOUNT_SID');
  const token = env('TWILIO_AUTH_TOKEN');
  if (!sid || !token) throw new Error('Faltan TWILIO_ACCOUNT_SID y TWILIO_AUTH_TOKEN.');
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/${recurso}.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(`${sid}:${token}`), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(campos),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Twilio respondió ${r.status}.`);
  return (await r.json().catch(() => ({}))).sid ?? null;
}

const xml = (t) => t.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

const ENVIO_REAL = {
  // Fuera de la ventana de 24 h, WhatsApp solo acepta plantillas aprobadas por Meta.
  whatsapp: (c, texto) => {
    const plantilla = env('TWILIO_WHATSAPP_PLANTILLA');
    const base = { From: `whatsapp:${env('TWILIO_WHATSAPP_FROM')}`, To: `whatsapp:${e164(c.telefono)}` };
    return twilio('Messages', plantilla ? { ...base, ContentSid: plantilla, ContentVariables: JSON.stringify({ 1: texto }) } : { ...base, Body: texto });
  },
  llamada: async (c, texto, q) => {
    if (cfg.voz === 'telefono') {
      const { iniciarLlamada, variablesDeLlamada } = await import('./voz.js');
      const r = await iniciarLlamada({ telefono: e164(c.telefono), variables: variablesDeLlamada({ consulta: q, contacto: c, obra: estado.obra, pregunta: texto }) });
      return r.conversation_id ?? r.call_sid ?? null;
    }
    return twilio('Calls', {
      From: env('TWILIO_VOICE_FROM'),
      To: e164(c.telefono),
      Twiml: `<Response><Gather input="dtmf speech" numDigits="1" language="es-MX" speechTimeout="auto" action="${env('HOLGURA_URL_PUBLICA')}/api/entrada/voz"><Say language="es-MX">${xml(texto)} Si puede en todo el período, marque 1. Si no, diga después del tono en qué fechas no puede.</Say></Gather></Response>`,
    });
  },
  correo: async (c, texto, q) => {
    const asunto = `${estado.obra.nombre}: coordinación de obra [${q.id}]`; // la marca une la respuesta con su consulta
    if (env('RESEND_API_KEY')) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env('HOLGURA_CORREO_FROM'), to: [c.correo], subject: asunto, text: texto, ...(env('HOLGURA_CORREO_REPLY_TO') ? { reply_to: env('HOLGURA_CORREO_REPLY_TO') } : {}) }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(`El servicio de correo respondió ${r.status}.`);
      return (await r.json().catch(() => ({}))).id ?? null;
    }
    const { default: nodemailer } = await import('nodemailer');
    const t = nodemailer.createTransport({ host: env('SMTP_HOST'), port: Number(env('SMTP_PORT') || 587), auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS') } });
    const info = await t.sendMail({ from: env('SMTP_FROM') || env('SMTP_USER'), to: c.correo, subject: asunto, text: texto, replyTo: env('HOLGURA_CORREO_REPLY_TO') || undefined });
    return info.messageId ?? null;
  },
};

async function enviar(canal, c, texto, q) {
  if (canal === 'whatsapp' && estado.fallas.whatsapp_caido) throw new Error('WhatsApp no está entregando mensajes.');
  if (canal === 'llamada' && cfg.voz === 'web') return null; // el teléfono de la página /telefono.html "suena" y contesta
  if (real(c)) return ENVIO_REAL[canal](c, texto, q);
  return null; // simulado: no sale nada de la máquina. Un contacto ficticio nunca se marca ni se escribe.
}

// ---------- Consultas ----------

const esperas = new Map(); // consultaId -> resolver de quien espera la respuesta en este proceso
const turnos = new Map(); // contactoId -> cola: con una persona se conversa de a una consulta
const CANCELADA = Symbol('cancelada');
let avisoTardia = () => {};

/** Quien arma las propuestas se entera aquí de una respuesta que llegó después del plazo. */
export function alRespuestaTardia(fn) {
  avisoTardia = fn;
}

const consulta = (id) => estado.consultas.find((q) => q.id === id);
const actual = (q) => q.intentos[q.idx];
const esperando = (q) => q.estado === 'abierta' && actual(q)?.enviado && !actual(q).resultado;

function soltar(q, valor) {
  const r = esperas.get(q.id);
  if (!r) return false;
  esperas.delete(q.id);
  r(valor);
  return true;
}

alVencer('consulta_vence', ({ consulta: id, vence }) => {
  const q = consulta(id);
  if (q?.estado === 'abierta' && q.vence === vence) soltar(q, null);
});

function aguardar(q) {
  if (q.entrante) {
    const r = q.entrante;
    q.entrante = null;
    return Promise.resolve(r);
  }
  if (!q.vence || q.vence <= Date.now()) return Promise.resolve(null);
  return new Promise((resolve) => esperas.set(q.id, resolve));
}

function plazoHasta(q, hasta) {
  q.vence = hasta;
  programar('consulta_vence', hasta, { consulta: q.id, vence: hasta });
}

function cerrar(q, comoQuedo) {
  q.estado = comoQuedo;
  q.vence = null;
  q.cerrada = new Date().toISOString();
  cancelar((t) => t.tipo === 'consulta_vence' && t.datos.consulta === q.id);
  notificar();
  return resultado(q);
}

const resultado = (q) => ({
  estado: q.estado === 'cancelada' ? 'sin_respuesta' : q.estado,
  canal: q.respuesta?.canal ?? q.entregado ?? null,
  respuesta: q.respuesta ?? null,
  intentos: q.intentos,
  consulta: q.id,
});

function enTurno(contactoId, fn) {
  const previo = turnos.get(contactoId) ?? Promise.resolve();
  const mio = previo.then(fn, fn);
  turnos.set(contactoId, mio.catch(() => {}));
  return mio;
}

/**
 * Llega una respuesta (por la entrada única o de una contraparte simulada).
 * @returns la consulta a la que respondió, o null si nadie la esperaba.
 */
export function recibirRespuesta(contactoId, respuesta, { consulta: id } = {}) {
  const q = (id && consulta(id)) || estado.consultas.find((x) => x.contacto === contactoId && esperando(x));
  if (q && esperando(q)) {
    const r = { ...respuesta, canal: respuesta.canal ?? actual(q).canal, recibida: new Date().toISOString() };
    if (!soltar(q, r)) q.entrante = r; // nadie espera en este proceso (recién reiniciado): queda guardada
    notificar();
    return q;
  }
  // Respuesta fuera de plazo: se une a la última consulta sin respuesta de ese contacto.
  const tardia = [...estado.consultas].reverse().find((x) => x.contacto === contactoId && x.estado === 'sin_respuesta' && !x.respuesta_tardia);
  if (!tardia) return null;
  const c = buscarContacto(contactoId);
  tardia.respuesta_tardia = { texto: String(respuesta.texto ?? ''), canal: respuesta.canal ?? null, recibida: new Date().toISOString() };
  mensaje(tardia.caso, contactoId, 'entrante', tardia.respuesta_tardia.texto, { canal: tardia.respuesta_tardia.canal, tipo: 'tardia', consulta: tardia.id });
  registrar(c?.nombre ?? contactoId, 'Respondió fuera de plazo', `Su respuesta llegó después de cerrada la consulta ${tardia.id}: "${tardia.respuesta_tardia.texto.slice(0, 200)}"`, tardia.caso, { etapa: 'E5', datos: { consulta: tardia.id } });
  avisoTardia(tardia, c);
  return tardia;
}

/** Cierra las consultas abiertas de un caso que ya no sigue (reemplazado, detenido, rechazado). */
export function cancelarConsultas(casoId) {
  for (const q of estado.consultas) {
    if (q.caso !== casoId || q.estado !== 'abierta') continue;
    if (!soltar(q, CANCELADA)) cerrar(q, 'cancelada');
  }
}

function callaEn(c, canal) {
  const mudo = mundo.mudos[c.id]; // 'todos' | 'hasta_llamada'
  if (mudo) return mudo === 'todos' || canal !== 'llamada';
  if (c.id !== 'sub_tabiques') return false;
  return estado.fallas.sub_no_responde || (estado.fallas.sub_no_responde_whatsapp && canal !== 'llamada');
}

async function atender(q, c, { esperar, simular }) {
  while (q.estado === 'abierta' && q.idx < q.canales.length) {
    const canal = q.canales[q.idx];
    let intento = q.intentos[q.idx];
    if (!intento) {
      intento = { canal, inicio: Date.now(), reintentos: 0 };
      q.intentos.push(intento);
    }

    if (!intento.enviado) {
      // A una persona real no se la contacta fuera de horario: se espera a que abra.
      if (real(c) && !enHorario()) {
        const abre = proximaApertura();
        registrar('sistema', 'Fuera de horario', `Se contactará a ${c.nombre} por ${CANALES[canal].nombre} cuando abra el horario.`, q.caso, { etapa: 'E4', datos: { consulta: q.id, desde: new Date(abre).toISOString() } });
        plazoHasta(q, abre);
        if ((await aguardar(q)) === CANCELADA) return cerrar(q, 'cancelada');
      }

      let enviado = false;
      for (let n = 0; n <= REINTENTOS && !enviado; n++) {
        try {
          intento.id_externo = await enviar(canal, c, q.texto, q);
          enviado = true;
        } catch (e) {
          intento.error = e.message;
          intento.reintentos = n;
          if (n < REINTENTOS) await espera(Math.min(200 * 2 ** n, cfg.plazo(canal) / 4));
        }
      }
      if (!enviado) {
        intento.resultado = 'fallo_envio';
        intento.ms = Date.now() - intento.inicio;
        registrar('sistema', `Falló ${CANALES[canal].nombre} con ${c.nombre}`, `${intento.error} Tras ${REINTENTOS + 1} intentos se pasa al siguiente canal.`, q.caso, { etapa: 'E4', datos: { consulta: q.id, canal } });
        q.idx++;
        continue;
      }

      intento.enviado = true;
      q.entregado = canal;
      mensaje(q.caso, c.id, 'saliente', q.texto, { tipo: q.tipo, canal, consulta: q.id });
      if (!esperar) {
        intento.resultado = 'enviado';
        intento.ms = Date.now() - intento.inicio;
        return cerrar(q, 'enviada');
      }
      plazoHasta(q, finDePlazo(Date.now(), cfg.plazo(canal), real(c) ? cfg.horario : null));
      if (!real(c) && !(canal === 'llamada' && cfg.voz === 'web')) {
        const r = simular?.(canal);
        if (r && !callaEn(c, canal)) setTimeout(() => esperando(q) && recibirRespuesta(c.id, { ...r, simulado: true }, { consulta: q.id }), cfg.respuestaSimuladaMs);
      }
    }

    const respuesta = await aguardar(q);
    intento.ms = Date.now() - intento.inicio;
    if (respuesta === CANCELADA) return cerrar(q, 'cancelada');
    if (respuesta) {
      intento.resultado = 'respondido';
      q.respuesta = respuesta;
      mensaje(q.caso, c.id, 'entrante', respuesta.texto, { canal: respuesta.canal, simulado: Boolean(respuesta.simulado), consulta: q.id });
      return cerrar(q, 'respondida');
    }
    intento.resultado = 'sin_respuesta';
    const ultimo = q.idx === q.canales.length - 1;
    registrar(
      'sistema',
      `${c.nombre} no respondió por ${CANALES[canal].nombre}`,
      `${canal === 'llamada' ? 'No contestó la llamada' : `Pasó el plazo de ${CANALES[canal].plazo}`}${ultimo ? '. No quedan más canales: sube al administrador.' : ' y se escala al siguiente canal.'}`,
      q.caso,
      { etapa: 'E4', datos: { consulta: q.id, canal, ms: intento.ms } },
    );
    q.idx++;
  }
  if (q.estado !== 'abierta') return resultado(q);
  return cerrar(q, q.entregado ? 'sin_respuesta' : 'no_entregado');
}

/**
 * Contacta a alguien recorriendo sus canales.
 * @param o.clave    identifica la consulta dentro del caso. Con la misma clave no se pregunta dos
 *                   veces: se devuelve lo ya respondido o se retoma la espera (p. ej. tras un reinicio).
 * @param o.simular  (canal) => respuesta de la contraparte simulada, o null si no aplica
 * @param o.canales  canales a usar, si no son todos los del contacto (p. ej. repreguntar por donde respondió)
 * @returns { estado: 'respondida'|'enviada'|'sin_respuesta'|'no_entregado', canal, respuesta, intentos, consulta }
 */
export function contactar(casoId, c, texto, { tipo, esperar = true, simular, clave = null, canales = c.canales } = {}) {
  let q = clave ? estado.consultas.find((x) => x.caso === casoId && x.clave === clave && x.estado !== 'cancelada') : null;
  if (q && q.estado !== 'abierta') return Promise.resolve(resultado(q));
  if (!q) {
    q = { id: siguienteId('Q'), caso: casoId, contacto: c.id, tipo, clave, texto, canales: [...canales], idx: 0, intentos: [], estado: 'abierta', vence: null, entregado: null, respuesta: null, creada: new Date().toISOString() };
    estado.consultas.push(q);
    notificar();
  }
  return enTurno(c.id, () => atender(q, c, { esperar, simular }));
}

/** Llamadas que están "sonando" en el teléfono de la página (HOLGURA_VOZ=web). */
export function llamadasPendientes(contactoId = null) {
  return estado.consultas
    .filter((q) => esperando(q) && actual(q).canal === 'llamada' && (!contactoId || q.contacto === contactoId))
    .map((q) => ({ consulta: q.id, caso: q.caso, contacto: { id: q.contacto, nombre: buscarContacto(q.contacto)?.nombre ?? q.contacto }, pregunta: q.texto, vence: q.vence ? new Date(q.vence).toISOString() : null }));
}

export const consultaPorId = consulta;
export const esperandoRespuesta = esperando;

/** La llamada no fue contestada: no se espera más por este canal. */
export function sinContestar(id) {
  const q = consulta(id);
  return Boolean(q && esperando(q) && soltar(q, null));
}

// ---------- Contrapartes simuladas ----------

// Compromisos de cada subcontratista en otras obras. El agente no los conoce: se entera al consultar.
const AGENDA = {
  sub_cristales: [{ desde: '2027-01-25', hasta: '2027-01-29', motivo: 'cuadrilla comprometida en otra obra' }],
  sub_tabiques: [{ desde: '2027-02-08', hasta: '2027-02-19', motivo: 'cuadrilla comprometida en otra obra' }],
  sub_montajes: [{ desde: '2027-02-10', hasta: '2027-02-12', motivo: 'montaje programado en otra obra' }],
};

const ALTERNATIVAS = {
  'OC-1042': {
    texto:
      'Podemos ayudar de dos formas. (1) Entrega parcial: las ventanas de los pisos 5 y 6 están en bodega y pueden llegar el viernes 8 de enero; las de los pisos 7 y 8 llegan el jueves 21. Sin costo. (2) Lo mismo, pero priorizando el templado de los pisos 7 y 8 con turno extra y despacho exprés: llegan el viernes 15 de enero, con un cargo de $1.200.000 + IVA.',
    opciones: [
      { id: 'parcial', nombre: 'Entrega parcial', descripcion: 'Pisos 5 y 6 llegan el 8 de enero; pisos 7 y 8 el 21 de enero.', llegadas: { L1: '2027-01-08', L2: '2027-01-21' }, costo: 0 },
      { id: 'parcial_expres', nombre: 'Parcial + despacho exprés', descripcion: 'Pisos 5 y 6 llegan el 8 de enero; pisos 7 y 8 el 15 de enero con turno extra.', llegadas: { L1: '2027-01-08', L2: '2027-01-15' }, costo: 1200000 },
    ],
  },
};

// El "mundo" que hay detrás de los canales simulados. El banco de escenarios lo reemplaza
// por mundos aleatorios para probar al agente (src/evaluacion.js).
//   mudos:    { contactoId: 'todos' | 'hasta_llamada' }
//   ambiguos: { contactoId: true }  responde con reservas la primera vez y claro al repreguntar
//   objetan:  { contactoId: true }  no acepta las fechas que se le comunican
export const mundo = { agenda: AGENDA, alternativas: ALTERNATIVAS, mudos: {}, ambiguos: {}, objetan: {} };

export function simularProveedor(ocId) {
  return mundo.alternativas[ocId] ?? { texto: 'La nueva fecha es firme. No tenemos stock para adelantar ni entrega parcial.', opciones: [] };
}

export function simularDisponibilidad(subId, desde, hasta, { aclaracion = false } = {}) {
  const ambiguo = mundo.ambiguos[subId] || (subId === 'sub_tabiques' && estado.fallas.sub_respuesta_ambigua);
  if (ambiguo && !aclaracion) return { texto: 'Sí podemos, pero esas semanas andamos con media cuadrilla. Depende de cómo cierre otra obra.' };
  const bloqueos = (mundo.agenda[subId] ?? []).filter((b) => b.desde <= hasta && b.hasta >= desde);
  const texto = bloqueos.length
    ? `Entre el ${legible(desde)} y el ${legible(hasta)} no podemos ${bloqueos.map((b) => `${b.desde === b.hasta ? `el ${legible(b.desde)}` : `del ${rango(b.desde, b.hasta)}`} (${b.motivo})`).join(' ni ')}. El resto del período tenemos cuadrilla disponible.`
    : `Tenemos cuadrilla disponible todo el período entre el ${legible(desde)} y el ${legible(hasta)}.`;
  return { texto, bloqueos: bloqueos.map(({ desde: d, hasta: h }) => ({ desde: d, hasta: h })) };
}

export function simularAcuse(c) {
  if (mundo.objetan[c.id]) return { texto: 'Recibido, pero no podemos en esas fechas. Hay que conversarlo.' };
  if (c.tipo === 'proveedor') return { texto: 'Recibido. Confirmamos las fechas de entrega indicadas.' };
  if (c.tipo === 'interno') return { texto: 'Recibido. Actualizamos el plan semanal y la recepción en bodega.' };
  return { texto: 'Recibido y confirmado. Reprogramamos la cuadrilla con las nuevas fechas.' };
}
