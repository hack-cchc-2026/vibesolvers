// Canales hacia proveedores y subcontratistas, con escalamiento.
//
// Política: se prueba cada canal del contacto en su orden de preferencia. Si el envío falla
// se reintenta; si no hay respuesta dentro del plazo se pasa al siguiente canal; si se agotan,
// la consulta queda "sin respuesta" y sube al administrador de obra.
//
// Herramientas conocidas, sin inventar nada propio:
//   WhatsApp -> Twilio (WhatsApp Business)     Correo -> SMTP de la empresa (Outlook, Gmail)
//   Llamada  -> Twilio Voice con voz sintética y reconocimiento de la respuesta
//
// Por defecto todo es simulado. Con HOLGURA_CANALES=real y credenciales se usan los servicios
// reales; las respuestas vuelven por los webhooks de src/server.js (/api/entrada/...).

import { estado, mensaje, registrar } from './estado.js';
import { legible, rango } from './fechas.js';

export const CANALES = {
  whatsapp: { nombre: 'WhatsApp', plazo: '2 h', servicio: 'Twilio · WhatsApp Business' },
  correo: { nombre: 'Correo', plazo: '4 h', servicio: 'SMTP de la empresa' },
  llamada: { nombre: 'Llamada', plazo: 'en la llamada', servicio: 'Twilio Voice' },
};

// En la demo los plazos reales (horas) se comprimen a segundos.
const ESPERA_MS = Number(process.env.HOLGURA_ESPERA_MS ?? 1600);
const RESPUESTA_MS = Number(process.env.HOLGURA_RESPUESTA_MS ?? 450);
const REINTENTOS = 2;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export const canalesReales = () => process.env.HOLGURA_CANALES === 'real';
const esFicticio = (c) => /5555|ejemplo\.cl/.test(`${c.telefono} ${c.correo}`);
const e164 = (t) => '+' + String(t).replace(/\D/g, '');

// ---------- Envío real ----------

async function twilio(recurso, campos) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token } = process.env;
  if (!sid || !token) throw new Error('Faltan TWILIO_ACCOUNT_SID y TWILIO_AUTH_TOKEN.');
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/${recurso}.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(campos),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Twilio respondió ${r.status}.`);
}

const xml = (t) => t.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

const ENVIO_REAL = {
  whatsapp: (c, texto) => twilio('Messages', { From: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`, To: `whatsapp:${e164(c.telefono)}`, Body: texto }),
  llamada: (c, texto) =>
    twilio('Calls', {
      From: process.env.TWILIO_VOICE_FROM,
      To: e164(c.telefono),
      Twiml: `<Response><Say language="es-MX">${xml(texto)}</Say><Gather input="speech" language="es-MX" speechTimeout="auto" action="${process.env.HOLGURA_URL_PUBLICA}/api/entrada/voz"/></Response>`,
    }),
  correo: async (c, texto) => {
    const { default: nodemailer } = await import('nodemailer');
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await t.sendMail({ from: process.env.SMTP_FROM ?? process.env.SMTP_USER, to: c.correo, subject: `${estado.obra.nombre}: coordinación de obra`, text: texto });
  },
};

async function enviar(canal, c, texto) {
  if (canal === 'whatsapp' && estado.fallas.whatsapp_caido) throw new Error('WhatsApp no está entregando mensajes.');
  if (canalesReales() && !esFicticio(c)) return ENVIO_REAL[canal](c, texto);
  // Simulado: no sale nada de la máquina. Un contacto ficticio nunca se marca ni se escribe.
}

// ---------- Respuestas ----------

const pendientes = new Map(); // contactoId -> resolver de la consulta en espera

/** Llega una respuesta (webhook real o contraparte simulada). Devuelve false si nadie la esperaba. */
export function recibirRespuesta(contactoId, respuesta) {
  const resolver = pendientes.get(contactoId);
  if (!resolver) return false;
  pendientes.delete(contactoId);
  resolver(respuesta);
  return true;
}

function callaEn(c, canal) {
  const mudo = mundo.mudos[c.id]; // 'todos' | 'hasta_llamada'
  if (mudo) return mudo === 'todos' || canal !== 'llamada';
  if (c.id !== 'sub_tabiques') return false;
  return estado.fallas.sub_no_responde || (estado.fallas.sub_no_responde_whatsapp && canal !== 'llamada');
}

/**
 * Contacta a alguien recorriendo sus canales.
 * @param simular (canal) => respuesta de la contraparte simulada, o null si no aplica
 * @returns { estado: 'respondida'|'enviada'|'sin_respuesta'|'no_entregado', canal, respuesta, intentos }
 */
export async function contactar(casoId, c, texto, { tipo, esperar = true, simular } = {}) {
  const intentos = [];
  let entregado = null;

  for (const canal of c.canales) {
    const intento = { canal, inicio: Date.now(), reintentos: 0 };
    intentos.push(intento);

    let enviado = false;
    for (let n = 0; n <= REINTENTOS && !enviado; n++) {
      try {
        await enviar(canal, c, texto);
        enviado = true;
      } catch (e) {
        intento.error = e.message;
        intento.reintentos = n;
        if (n < REINTENTOS) await espera(Math.min(200 * 2 ** n, ESPERA_MS / 4));
      }
    }
    if (!enviado) {
      intento.resultado = 'fallo_envio';
      intento.ms = Date.now() - intento.inicio;
      registrar('sistema', `Falló ${CANALES[canal].nombre} con ${c.nombre}`, `${intento.error} Tras ${REINTENTOS + 1} intentos se pasa al siguiente canal.`, casoId);
      continue;
    }

    entregado = canal;
    mensaje(casoId, c.id, 'saliente', texto, { tipo, canal });
    if (!esperar) {
      intento.resultado = 'enviado';
      intento.ms = Date.now() - intento.inicio;
      return { estado: 'enviada', canal, intentos };
    }

    const llegada = new Promise((resolve) => pendientes.set(c.id, resolve));
    if (!canalesReales() || esFicticio(c)) {
      const r = simular?.(canal);
      if (r && !callaEn(c, canal)) setTimeout(() => recibirRespuesta(c.id, { ...r, simulado: true }), RESPUESTA_MS).unref?.();
    }
    const respuesta = await Promise.race([llegada, espera(ESPERA_MS).then(() => null)]);
    intento.ms = Date.now() - intento.inicio;

    if (respuesta) {
      intento.resultado = 'respondido';
      mensaje(casoId, c.id, 'entrante', respuesta.texto, { canal, simulado: Boolean(respuesta.simulado) });
      return { estado: 'respondida', canal, respuesta, intentos };
    }
    pendientes.delete(c.id);
    intento.resultado = 'sin_respuesta';
    const ultimo = c.canales.at(-1) === canal;
    registrar('sistema', `${c.nombre} no respondió por ${CANALES[canal].nombre}`, `${canal === 'llamada' ? 'No contestó la llamada' : `Pasó el plazo de ${CANALES[canal].plazo}`}${ultimo ? '. No quedan más canales: sube al administrador.' : ' y se escala al siguiente canal.'}`, casoId);
  }
  return { estado: entregado ? 'sin_respuesta' : 'no_entregado', canal: entregado, intentos };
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
export const mundo = { agenda: AGENDA, alternativas: ALTERNATIVAS, mudos: {} };

export function simularProveedor(ocId) {
  return mundo.alternativas[ocId] ?? { texto: 'La nueva fecha es firme. No tenemos stock para adelantar ni entrega parcial.', opciones: [] };
}

export function simularDisponibilidad(subId, desde, hasta) {
  const bloqueos = (mundo.agenda[subId] ?? []).filter((b) => b.desde <= hasta && b.hasta >= desde);
  const texto = bloqueos.length
    ? `Entre el ${legible(desde)} y el ${legible(hasta)} no podemos del ${bloqueos.map((b) => `${rango(b.desde, b.hasta)} (${b.motivo})`).join(' ni del ')}. El resto del período tenemos cuadrilla disponible.`
    : `Tenemos cuadrilla disponible todo el período entre el ${legible(desde)} y el ${legible(hasta)}.`;
  return { texto, bloqueos: bloqueos.map(({ desde: d, hasta: h }) => ({ desde: d, hasta: h })) };
}

export function simularAcuse(c) {
  if (c.tipo === 'proveedor') return { texto: 'Recibido. Confirmamos las fechas de entrega indicadas.' };
  if (c.tipo === 'interno') return { texto: 'Recibido. Actualizamos el plan semanal y la recepción en bodega.' };
  return { texto: 'Recibido y confirmado. Reprogramamos la cuadrilla con las nuevas fechas.' };
}
