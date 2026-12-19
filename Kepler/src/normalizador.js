// Normalizador de entradas. Todo lo que llega de afuera (correo en cualquiera de sus envoltorios,
// WhatsApp, llamada, formulario o exportación del ERP) sale de aquí con una sola forma: el
// "evento canónico". Primero reglas deterministas; si no alcanzan, un punto de extensión
// (`completar`) para que un modelo proponga valores, que se validan igual que los de las reglas.
//
// Módulo puro: no lee ni escribe estado, no hace red ni disco. Recibe todo por parámetros, así
// se puede probar sin cuentas externas y correr igual en Node o en un Worker.

import { fechasEn } from './integracion.js';

export const ESQUEMA = 'holgura.evento/1';
export const FORMATOS = ['correo', 'postmark', 'sendgrid', 'mailgun', 'mime', 'graph', 'gmail', 'whatsapp', 'voz', 'elevenlabs', 'respuesta', 'formulario'];
const CLASES = ['aviso_atraso', 'respuesta', 'no_entregado', 'otro'];
const MAX_TEXTO = 20000;

/** Lo que debe devolver el modelo en `completar`. Estricto: nada fuera de estos campos. */
export const ESQUEMA_COMPLETAR = {
  type: 'object',
  additionalProperties: false,
  properties: {
    clase: { type: 'string', enum: CLASES, description: 'Qué es el mensaje.' },
    oc: { type: ['string', 'null'], description: 'Id exacto de una orden de compra vigente (p. ej. "OC-1042"), o null.' },
    lotes: { type: ['array', 'null'], items: { type: 'string' }, description: 'Ids de lotes de esa orden a los que aplica; null si aplica a toda la orden.' },
    fecha: { type: ['string', 'null'], description: 'Nueva fecha de entrega, AAAA-MM-DD, o null.' },
    motivo: { type: ['string', 'null'], description: 'Causa breve del cambio, si el texto la da.' },
    confianza: { type: 'number', description: 'Entre 0 y 1: qué tan seguro estás de la lectura.' },
    explicacion: { type: 'string', description: 'Una o dos frases: de qué parte del texto salió cada valor.' },
  },
  required: ['clase', 'oc', 'lotes', 'fecha', 'motivo', 'confianza', 'explicacion'],
};

// ---------- utilidades de texto ----------

const sinTildes = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const plano = (t) => sinTildes(String(t ?? '').toLowerCase());
const recortar = (t, n = MAX_TEXTO) => String(t ?? '').slice(0, n);
const sinAngulos = (id) => (id ? String(id).trim().replace(/^<|>$/g, '').trim() || null : null);
const mismoId = (a, b) => !!a && !!b && sinAngulos(a).toLowerCase() === sinAngulos(b).toLowerCase();
const ultimos9 = (t) => String(t ?? '').replace(/\D/g, '').slice(-9);

function isoValida(f) {
  if (typeof f !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  const d = new Date(f + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
}

function instante(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  const ms = Number.isFinite(n) && String(v).trim() !== '' ? (n < 1e11 ? n * 1000 : n) : Date.parse(v);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

const ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', iexcl: '¡', iquest: '¿', ordm: 'º', ordf: 'ª', deg: '°', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', euro: '€' };
const entidades = (t) =>
  t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e] ?? m;
  });

/** HTML a texto. Con `cortarCitas`, quita el historial citado que agregan Gmail, Outlook y Thunderbird. */
function htmlATexto(html, cortarCitas = true) {
  let h = String(html ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head|title)[^>]*>[\s\S]*?<\/\1>/gi, '');
  if (cortarCitas) {
    h = h.replace(/<blockquote[\s\S]*?<\/blockquote>/gi, '');
    const corte = h.search(/<div[^>]+(?:class="[^"]*(?:gmail_quote|moz-cite-prefix)|id="(?:divRplyFwdMsg|appendonsend)")/i);
    // Un reenvío trae el aviso real debajo de la marca: ese no se corta.
    if (corte >= 0 && !/forwarded message|mensaje reenviado/i.test(h.slice(corte, corte + 400))) h = h.slice(0, corte);
  }
  h = h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d|table|blockquote)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<\/t[dh]>/gi, ' ');
  return entidades(h.replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const REENVIO = /^\s*-{2,}\s*(forwarded message|mensaje reenviado|original message|mensaje original)/i;
const FIRMA = /^\s*(--\s*$|enviado desde mi|sent from my|obtener outlook para)/i;
const LEGAL = /^\s*(aviso legal|aviso de confidencialidad|confidencialidad\s*:|disclaimer\s*:|este (correo|mensaje|e-?mail)\b.{0,100}(confidencial|destinatario)|this (e-?mail|message)\b.{0,100}(confidential|intended))/i;

/**
 * Texto limpio: sin historial citado del hilo, sin firma ni aviso legal cuando se detectan.
 * Si al cortar no queda nada, se devuelve el texto completo: es mejor leer de más que perder el aviso.
 */
function limpiar(texto) {
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n');
  let fin = lineas.length;
  for (let k = 0; k < lineas.length; k++) {
    const l = lineas[k];
    // "-----Mensaje original-----" es historial; "Forwarded message" es el contenido reenviado y se conserva.
    if (REENVIO.test(l)) {
      if (/original/i.test(l)) fin = k;
      break;
    }
    const sig = lineas[k + 1] ?? '';
    const citaGmail = /(escribi[oó]|wrote)\s*:\s*$/i.test(l) && /^\s*(el|on)\s/i.test(l) || (/^\s*(el|on)\s.{6,}/i.test(l) && sig.length < 80 && /(escribi[oó]|wrote)\s*:\s*$/i.test(sig));
    const citaOutlook = /^\s*_{8,}\s*$/.test(l) || (/^\s*\*?(de|from)\s*:\*?\s+\S/i.test(l) && lineas.slice(k + 1, k + 5).some((x) => /^\s*\*?(enviado|sent|fecha|date)\s*:/i.test(x)));
    if (citaGmail || citaOutlook || FIRMA.test(l) || LEGAL.test(l)) {
      fin = k;
      break;
    }
  }
  const util = (ls) => ls.filter((l) => !/^\s*>/.test(l)).join('\n').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  return recortar(util(lineas.slice(0, fin)) || util(lineas) || String(texto ?? '').trim());
}

// ---------- bytes y codificaciones (sin dependencias: sirve en Node y en Workers) ----------

function deBase64(s) {
  const limpio = String(s ?? '').replace(/[^A-Za-z0-9+/_-]/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (limpio.length % 4 === 1) throw new Error('base64 corrupto');
  const bin = atob(limpio + '='.repeat((4 - (limpio.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Quoted-printable a bytes. `bin`: el texto viene de bytes crudos (cada carácter es un byte). */
function deQP(s, bin = false) {
  const out = [];
  const enc = new TextEncoder();
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '=') {
      if (s[i + 1] === '\r' && s[i + 2] === '\n') { i += 2; continue; }
      if (s[i + 1] === '\n') { i += 1; continue; }
      const hex = s.slice(i + 1, i + 3);
      if (/^[0-9a-f]{2}$/i.test(hex)) { out.push(parseInt(hex, 16)); i += 2; continue; }
    }
    const n = c.charCodeAt(0);
    if (n < 128 || (bin && n < 256)) out.push(n);
    else out.push(...enc.encode(c));
  }
  return Uint8Array.from(out);
}

const binABytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const latin1 = (b) => Array.from(b, (n) => String.fromCharCode(n)).join('');

function aTexto(bytes, charset = 'utf-8') {
  const cs = String(charset || 'utf-8').toLowerCase().replace(/["']/g, '').trim();
  if (/^(iso-?8859-1|latin-?1|l1|us-ascii|ascii)$/.test(cs)) return latin1(bytes);
  try {
    const t = new TextDecoder(cs).decode(bytes);
    // Correo rotulado utf-8 pero escrito en latin-1: mejor leer las tildes que mostrar rombos.
    return /^utf-?8$/.test(cs) && t.includes('\uFFFD') ? latin1(bytes) : t;
  } catch {
    return latin1(bytes);
  }
}

/** Palabras codificadas RFC 2047 en cabeceras: =?UTF-8?B?...?= y =?ISO-8859-1?Q?...?= */
function decodificarPalabras(s) {
  return String(s ?? '')
    .replace(/(=\?[^?\s]+\?[bq]\?[^?\s]*\?=)\s+(?==\?)/gi, '$1')
    .replace(/=\?([^?*\s]+)(?:\*[^?]*)?\?([bq])\?([^?\s]*)\?=/gi, (m, cs, enc, txt) => {
      try {
        return aTexto(enc.toLowerCase() === 'b' ? deBase64(txt) : deQP(txt.replace(/_/g, ' ')), cs);
      } catch {
        return m;
      }
    });
}

// ---------- MIME (RFC 822 crudo, como lo entrega Cloudflare Email Routing) ----------

function separarCabeceras(raw) {
  const m = raw.match(/\r?\n\r?\n/);
  const cab = m ? raw.slice(0, m.index) : raw;
  const cuerpo = m ? raw.slice(m.index + m[0].length) : '';
  const h = {};
  for (const l of cab.replace(/\r\n/g, '\n').replace(/\n([ \t])/g, '$1').split('\n')) {
    const k = l.indexOf(':');
    if (k > 0) h[l.slice(0, k).trim().toLowerCase()] ??= l.slice(k + 1).trim();
  }
  return { h, cuerpo };
}

function parametro(valor, nombre) {
  const ext = String(valor ?? '').match(new RegExp(`;\\s*${nombre}\\*=([^;]+)`, 'i'));
  if (ext) {
    const [, cs, , txt] = ext[1].trim().replace(/^"|"$/g, '').match(/^([^']*)'([^']*)'(.*)$/) ?? [null, 'utf-8', '', ext[1]];
    try { return aTexto(Uint8Array.from(unescape(txt), (c) => c.charCodeAt(0)), cs || 'utf-8'); } catch { return txt; }
  }
  const m = String(valor ?? '').match(new RegExp(`;\\s*${nombre}\\s*=\\s*("([^"]*)"|[^;\\s]+)`, 'i'));
  return m ? decodificarPalabras(m[2] ?? m[1]) : null;
}

function partesMultipart(cuerpo, frontera) {
  const partes = [];
  let actual = null;
  for (const l of cuerpo.split(/\r?\n/)) {
    const t = l.trimEnd();
    if (t === `--${frontera}--`) { if (actual) partes.push(actual.join('\n')); actual = null; break; }
    if (t === `--${frontera}`) { if (actual) partes.push(actual.join('\n')); actual = []; continue; }
    if (actual) actual.push(l);
  }
  if (actual?.length) partes.push(actual.join('\n'));
  return partes;
}

const conTexto = (tipo) => /^text\/(plain|csv)/.test(tipo);

function leerParteMime(raw, bin, acc, prof = 0) {
  const { h, cuerpo } = separarCabeceras(raw);
  const ct = h['content-type'] || 'text/plain; charset=us-ascii';
  const tipo = ct.split(';')[0].trim().toLowerCase();
  if (tipo.startsWith('multipart/') && prof < 12) {
    const f = parametro(ct, 'boundary');
    if (f) {
      for (const p of partesMultipart(cuerpo, f)) leerParteMime(p, bin, acc, prof + 1);
      return;
    }
  }
  const cte = (h['content-transfer-encoding'] || '7bit').toLowerCase().trim();
  const disp = h['content-disposition'] || '';
  const nombre = parametro(disp, 'filename') || parametro(ct, 'name');
  const bytes = cte === 'base64' ? deBase64(cuerpo) : cte === 'quoted-printable' ? deQP(cuerpo, bin) : bin ? binABytes(cuerpo) : null;
  const charset = parametro(ct, 'charset') || 'utf-8';
  const texto = () => (bytes ? aTexto(bytes, charset) : cuerpo);
  const adjunto = /^attachment/i.test(disp) || !!nombre || !tipo.startsWith('text/');
  if (!adjunto && tipo === 'text/plain') acc.plano ??= texto();
  else if (!adjunto && tipo === 'text/html') acc.html ??= texto();
  else acc.adjuntos.push({ nombre: nombre || '(sin nombre)', tipo, bytes: bytes ? bytes.length : cuerpo.length, ...(conTexto(tipo) ? { texto: recortar(texto()) } : {}) });
}

function leerMime(cuerpo) {
  const bin = typeof cuerpo !== 'string';
  const raw = bin ? latin1(cuerpo instanceof Uint8Array ? cuerpo : new Uint8Array(cuerpo)) : cuerpo;
  if (!/^[\w-]+:/m.test(raw.slice(0, 2000))) throw new Error('El texto no tiene cabeceras de correo.');
  const { h } = separarCabeceras(raw);
  const acc = { plano: null, html: null, adjuntos: [] };
  leerParteMime(raw, bin, acc);
  const refs = String(h.references ?? '').match(/<[^>]+>/g) ?? [];
  return { h, acc, en_respuesta_a: sinAngulos(String(h['in-reply-to'] ?? '').match(/<[^>]+>/)?.[0] ?? h['in-reply-to']) ?? sinAngulos(refs.at(-1)) };
}

// ---------- el sobre ----------

function telefonoDe(s) {
  const t = String(s ?? '').replace(/^(whatsapp|tel|sip):/i, '').trim();
  const d = t.replace(/\D/g, '');
  return d.length >= 8 && /^[+\d\s().-]+$/.test(t) ? (t.startsWith('+') ? '+' : '') + d : null;
}

function direccion(crudo) {
  const s = decodificarPalabras(String(crudo ?? '')).trim();
  const correo = s.match(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/)?.[0]?.toLowerCase() ?? null;
  const dentro = s.match(/<([^>]*)>/)?.[1];
  const telefono = correo ? null : telefonoDe(dentro ?? s);
  const resto = dentro !== undefined ? s.replace(/<[^>]*>/g, '') : s;
  const nombre = (correo ? resto.split(correo).join('').replace(new RegExp(correo.replace(/[.+]/g, '\\$&'), 'i'), '') : telefono && dentro === undefined ? '' : resto).replace(/["']/g, '').trim() || null;
  return { crudo: s, nombre, correo, telefono };
}

function armarSobre(formato, canal, c) {
  const original = recortar(c.texto_original ?? c.texto ?? '', 50000);
  // Un reenvío de alguien de la obra: se anota quién escribió el original.
  const reenvio = original.match(/(?:forwarded message|mensaje reenviado)[\s\S]{0,300}?^\s*\*?(?:de|from)\s*:\*?\s*([^\n]+)/im);
  const reenviado_de = reenvio ? direccion(reenvio[1]).correo : null;
  return {
    formato,
    canal,
    recibido: c.recibido || null,
    id_externo: c.id_externo ? String(c.id_externo) : null,
    en_respuesta_a: c.en_respuesta_a ? String(c.en_respuesta_a) : null,
    remitente: direccion(c.remitente),
    destinatario: c.destinatario ? String(c.destinatario) : null,
    asunto: decodificarPalabras(String(c.asunto ?? '')).trim().slice(0, 500),
    texto: c.limpio ?? limpiar(c.texto ?? original),
    texto_original: original,
    adjuntos: c.adjuntos ?? [],
    extra: { ...(reenviado_de ? { reenviado_de } : {}), ...c.extra },
  };
}

function sobreError(formato, cuerpo, error, recibido) {
  const s = armarSobre(formato, 'sistema', { texto: '', recibido, texto_original: typeof cuerpo === 'string' ? cuerpo.slice(0, 2000) : '' });
  s.texto = '';
  s.recibido ??= new Date().toISOString();
  s.error = error;
  return s;
}

/** Correo: si hay texto plano se prefiere; el HTML se usa solo si no hay otra cosa. */
function cuerposCorreo({ plano, html, resumen }) {
  if (plano && plano.trim()) return { texto: resumen || plano, texto_original: plano };
  if (html) return { texto: resumen || htmlATexto(html), texto_original: htmlATexto(html, false) };
  return { texto: resumen ?? '', texto_original: resumen ?? '' };
}

const adjuntoBase64 = (nombre, tipo, b64, tam) => {
  let texto;
  if (conTexto(tipo ?? '') && b64) try { texto = recortar(aTexto(deBase64(b64))); } catch { /* adjunto ilegible: se lista igual */ }
  return { nombre: nombre || '(sin nombre)', tipo: tipo || 'application/octet-stream', bytes: Number(tam) || 0, ...(texto !== undefined ? { texto } : {}) };
};

const jsonSeguro = (v, defecto) => {
  if (typeof v !== 'string') return v ?? defecto;
  try { return JSON.parse(v); } catch { return defecto; }
};

const ADAPTADORES = {
  correo(b) {
    const ad = (b.adjuntos ?? b.attachments ?? []).map((a) => (typeof a === 'string' ? { nombre: a, tipo: 'application/octet-stream', bytes: 0 } : { nombre: a.nombre ?? a.name ?? '(sin nombre)', tipo: a.tipo ?? a.type ?? 'application/octet-stream', bytes: Number(a.bytes ?? a.size ?? 0), ...(a.texto ? { texto: recortar(a.texto) } : {}) }));
    return armarSobre('correo', 'correo', {
      remitente: b.de ?? b.from, destinatario: b.para ?? b.to, asunto: b.asunto ?? b.subject, recibido: instante(b.fecha ?? b.date),
      id_externo: b.id ?? b.message_id, en_respuesta_a: sinAngulos(b.en_respuesta_a ?? b.in_reply_to), adjuntos: ad,
      ...cuerposCorreo({ plano: b.texto ?? b.text, html: b.html }),
    });
  },
  postmark(b) {
    const cab = Object.fromEntries((b.Headers ?? []).map((x) => [String(x.Name).toLowerCase(), x.Value]));
    return armarSobre('postmark', 'correo', {
      remitente: b.FromFull?.Email ? `${b.FromFull.Name ?? b.FromName ?? ''} <${b.FromFull.Email}>` : b.From, destinatario: b.To, asunto: b.Subject,
      recibido: instante(b.Date), id_externo: sinAngulos(cab['message-id']) ?? b.MessageID, en_respuesta_a: sinAngulos(cab['in-reply-to']),
      adjuntos: (b.Attachments ?? []).map((a) => adjuntoBase64(a.Name, a.ContentType, a.Content, a.ContentLength)),
      ...cuerposCorreo({ plano: b.TextBody, html: b.HtmlBody, resumen: b.StrippedTextReply ? limpiar(b.StrippedTextReply) : null }),
      extra: { postmark_id: b.MessageID ?? null },
    });
  },
  sendgrid(b) {
    const { h } = separarCabeceras(String(b.headers ?? '') + '\n\n');
    const info = jsonSeguro(b['attachment-info'], {});
    return armarSobre('sendgrid', 'correo', {
      remitente: b.from, destinatario: b.to, asunto: b.subject, recibido: instante(h.date), id_externo: sinAngulos(h['message-id']), en_respuesta_a: sinAngulos(h['in-reply-to']),
      adjuntos: Object.values(info ?? {}).map((a) => ({ nombre: a.filename ?? a.name ?? '(sin nombre)', tipo: a.type ?? 'application/octet-stream', bytes: 0 })),
      ...cuerposCorreo({ plano: b.text, html: b.html }),
    });
  },
  mailgun(b) {
    const cab = Object.fromEntries((jsonSeguro(b['message-headers'], []) ?? []).map(([k, v]) => [String(k).toLowerCase(), v]));
    const ad = jsonSeguro(b.attachments, []) ?? [];
    return armarSobre('mailgun', 'correo', {
      remitente: b.from ?? b.sender, destinatario: b.recipient ?? b.To, asunto: b.subject ?? b.Subject, recibido: instante(b.timestamp ?? cab.date),
      id_externo: sinAngulos(b['Message-Id'] ?? cab['message-id']), en_respuesta_a: sinAngulos(b['In-Reply-To'] ?? cab['in-reply-to']),
      adjuntos: (Array.isArray(ad) ? ad : []).map((a) => ({ nombre: a.name ?? a.filename ?? '(sin nombre)', tipo: a['content-type'] ?? 'application/octet-stream', bytes: Number(a.size ?? 0) })),
      ...cuerposCorreo({ plano: b['body-plain'], html: b['body-html'], resumen: b['stripped-text'] ? limpiar(b['stripped-text']) : null }),
    });
  },
  mime(cuerpo) {
    const { h, acc, en_respuesta_a } = leerMime(cuerpo);
    return armarSobre('mime', 'correo', {
      remitente: h.from, destinatario: decodificarPalabras(h.to ?? ''), asunto: h.subject, recibido: instante(h.date), id_externo: sinAngulos(h['message-id']), en_respuesta_a,
      adjuntos: acc.adjuntos, ...cuerposCorreo(acc),
    });
  },
  graph(b) {
    const cab = Object.fromEntries((b.internetMessageHeaders ?? []).map((x) => [String(x.name).toLowerCase(), x.value]));
    const html = String(b.body?.contentType ?? '').toLowerCase() === 'html';
    const de = b.from?.emailAddress ?? b.sender?.emailAddress ?? {};
    return armarSobre('graph', 'correo', {
      remitente: de.address ? `${de.name ?? ''} <${de.address}>` : '', destinatario: b.toRecipients?.map((r) => r.emailAddress?.address).join(', '),
      asunto: b.subject, recibido: instante(b.receivedDateTime), id_externo: sinAngulos(b.internetMessageId) ?? b.id, en_respuesta_a: sinAngulos(cab['in-reply-to']),
      adjuntos: (b.attachments ?? []).map((a) => adjuntoBase64(a.name, a.contentType, a.contentBytes, a.size)),
      ...cuerposCorreo({ plano: html ? null : b.body?.content ?? b.bodyPreview, html: html ? b.body?.content : null }),
      extra: { conversation_id: b.conversationId ?? null, graph_id: b.id ?? null, tiene_adjuntos: !!b.hasAttachments },
    });
  },
  gmail(b) {
    const p = b.payload ?? {};
    const cab = Object.fromEntries((p.headers ?? []).map((x) => [String(x.name).toLowerCase(), x.value]));
    const acc = { plano: null, html: null, adjuntos: [] };
    const recorrer = (parte) => {
      if (!parte) return;
      if (parte.parts?.length) return parte.parts.forEach(recorrer);
      const tipo = String(parte.mimeType ?? '').toLowerCase();
      const cs = parametro((parte.headers ?? []).find((x) => /^content-type$/i.test(x.name))?.value ?? '', 'charset') || 'utf-8';
      const bytes = parte.body?.data ? deBase64(parte.body.data) : null;
      if (parte.filename) acc.adjuntos.push({ nombre: parte.filename, tipo, bytes: Number(parte.body?.size ?? bytes?.length ?? 0), ...(bytes && conTexto(tipo) ? { texto: recortar(aTexto(bytes, cs)) } : {}) });
      else if (tipo === 'text/plain' && bytes) acc.plano ??= aTexto(bytes, cs);
      else if (tipo === 'text/html' && bytes) acc.html ??= aTexto(bytes, cs);
    };
    recorrer(p);
    return armarSobre('gmail', 'correo', {
      remitente: cab.from, destinatario: cab.to, asunto: cab.subject, recibido: instante(b.internalDate) ?? instante(cab.date),
      id_externo: sinAngulos(cab['message-id']) ?? b.id, en_respuesta_a: sinAngulos(cab['in-reply-to']), adjuntos: acc.adjuntos,
      ...cuerposCorreo(acc), extra: { gmail_id: b.id ?? null, thread_id: b.threadId ?? null },
    });
  },
  whatsapp(b) {
    const n = Number(b.NumMedia ?? 0);
    const adjuntos = Array.from({ length: Number.isFinite(n) ? Math.min(n, 10) : 0 }, (_, i) => ({ nombre: b[`MediaUrl${i}`] ?? `medio ${i}`, tipo: b[`MediaContentType${i}`] ?? 'application/octet-stream', bytes: 0 }));
    const fallo = /^(failed|undelivered)$/i.test(b.MessageStatus ?? b.SmsStatus ?? '');
    return armarSobre('whatsapp', 'whatsapp', {
      remitente: fallo ? b.To : (b.ProfileName ? `${b.ProfileName} <${String(b.From ?? '').replace(/^whatsapp:/i, '')}>` : b.From), destinatario: fallo ? b.From : b.To,
      id_externo: b.MessageSid ?? b.SmsMessageSid, en_respuesta_a: fallo ? b.MessageSid : b.OriginalRepliedMessageSid, texto: String(b.Body ?? ''), adjuntos,
      recibido: instante(b.Timestamp),
      extra: { perfil: b.ProfileName ?? null, ...(fallo ? { no_entregado: true, motivo_fallo: `WhatsApp ${b.MessageStatus ?? b.SmsStatus}${b.ErrorCode ? ` (error ${b.ErrorCode})` : ''}` } : {}), ...(b.consulta_id ? { consulta_id: b.consulta_id } : {}) },
    });
  },
  voz(b) {
    // En una llamada que hizo Holgura, el contacto es quien contesta (To), no quien llama.
    const saliente = /^outbound/i.test(b.Direction ?? '');
    const contacto = saliente ? b.To : b.From;
    const fallo = /^(failed|busy|no-answer|canceled)$/i.test(b.CallStatus ?? '');
    const conf = Number(b.Confidence);
    return armarSobre('voz', 'llamada', {
      remitente: contacto, destinatario: saliente ? b.From : b.To, id_externo: b.CallSid, en_respuesta_a: saliente ? b.CallSid : null,
      texto: String(b.SpeechResult ?? b.Digits ?? ''), recibido: instante(b.Timestamp),
      extra: {
        call_sid: b.CallSid ?? null, direccion: b.Direction ?? null, digitos: b.Digits ?? null, ...(Number.isFinite(conf) && b.Confidence !== undefined && b.Confidence !== '' ? { confianza_voz: conf } : {}),
        ...(b.consulta_id ?? b.consulta ? { consulta_id: b.consulta_id ?? b.consulta } : {}), ...(fallo ? { no_entregado: true, motivo_fallo: `Llamada ${b.CallStatus}` } : {}),
      },
    });
  },
  elevenlabs(b) {
    const d = b.data ?? {};
    const vars = d.conversation_initiation_client_data?.dynamic_variables ?? {};
    const tel = d.metadata?.phone_call?.external_number ?? vars.telefono ?? '';
    const base = {
      conversation_id: d.conversation_id ?? null, consulta_id: vars.consulta_id ?? null, caso_id: vars.caso_id ?? null, contacto_id: vars.contacto_id ?? null,
    };
    if (b.type === 'call_initiation_failure') {
      return armarSobre('elevenlabs', 'llamada', {
        remitente: tel, id_externo: d.conversation_id, en_respuesta_a: d.conversation_id, recibido: instante(b.event_timestamp), texto: '',
        extra: { ...base, no_entregado: true, motivo_fallo: `La llamada no se pudo iniciar${d.failure_reason ? `: ${d.failure_reason}` : ''}` },
      });
    }
    if (b.type && b.type !== 'post_call_transcription') throw new Error(`Evento de ElevenLabs no soportado: ${b.type}`);
    const usuario = (d.transcript ?? []).filter((t) => t.role === 'user' && t.message).map((t) => String(t.message).trim());
    const a = d.analysis ?? {};
    const texto = usuario.join('\n');
    return armarSobre('elevenlabs', 'llamada', {
      remitente: tel, id_externo: d.conversation_id, en_respuesta_a: d.conversation_id, recibido: instante(b.event_timestamp),
      texto, limpio: recortar(texto), texto_original: (d.transcript ?? []).map((t) => `${t.role === 'agent' ? 'Agente' : 'Contacto'}: ${t.message ?? ''}`).join('\n'),
      extra: {
        ...base, resumen: a.transcript_summary ?? null, exito: a.call_successful ?? null, duracion_s: d.metadata?.call_duration_secs ?? null,
        datos_recogidos: Object.fromEntries(Object.entries(a.data_collection_results ?? {}).map(([k, v]) => [k, v && typeof v === 'object' && 'value' in v ? v.value : v])),
      },
    });
  },
  respuesta(b) {
    const quien = b.contacto ?? b.de ?? '';
    return armarSobre('respuesta', ['correo', 'whatsapp', 'llamada', 'formulario', 'sistema'].includes(b.canal) ? b.canal : 'correo', {
      remitente: quien, texto: String(b.texto ?? ''), limpio: recortar(String(b.texto ?? '').trim()), recibido: instante(b.fecha),
      id_externo: b.id, extra: { ...(b.consulta ? { consulta_id: b.consulta } : {}) },
    });
  },
  formulario(b) {
    const lotes = b.lotes ?? (b.lote ? [b.lote] : null);
    const texto = `${b.oc ?? '(sin orden)'}${lotes ? ` lote ${[].concat(lotes).join(', ')}` : ''}: nueva fecha ${b.fecha ?? '(sin fecha)'}.${b.motivo ? ` Motivo: ${b.motivo}.` : ''}`;
    return armarSobre('formulario', b.origen === 'erp' ? 'sistema' : 'formulario', {
      remitente: b.de ?? '', texto, limpio: texto, asunto: b.asunto ?? 'Aviso ingresado por formulario', id_externo: b.id, recibido: instante(b.fecha_registro),
      extra: { formulario: { oc: b.oc ?? null, lotes: lotes ? [].concat(lotes).map(String) : null, fecha: b.fecha ?? null, motivo: b.motivo ?? null } },
    });
  },
};

/** Adivina el formato por la forma del cuerpo. */
function detectar(b) {
  if (typeof b === 'string') return /^\s*(received|from|return-path|mime-version|delivered-to|message-id|date|subject|to|dkim-signature|x-[\w-]+)\s*:/im.test(b.slice(0, 3000)) && /\r?\n\r?\n/.test(b) ? 'mime' : 'correo';
  if (b instanceof Uint8Array || b instanceof ArrayBuffer) return 'mime';
  if (b.type === 'post_call_transcription' || b.type === 'call_initiation_failure' || b.data?.conversation_id) return 'elevenlabs';
  if (b.CallSid) return 'voz';
  if (b.MessageSid || b.SmsMessageSid || /^whatsapp:/i.test(b.From ?? '')) return 'whatsapp';
  if (b.FromFull || 'TextBody' in b || 'HtmlBody' in b || 'StrippedTextReply' in b) return 'postmark';
  if (b.payload && (b.payload.headers || b.payload.parts || b.payload.body)) return 'gmail';
  if (b.from?.emailAddress || b.internetMessageId || (b.body && typeof b.body === 'object' && 'contentType' in b.body)) return 'graph';
  if ('body-plain' in b || 'stripped-text' in b || ('recipient' in b && 'sender' in b)) return 'mailgun';
  if (typeof b.from === 'string' && ('headers' in b || 'envelope' in b || 'charsets' in b)) return 'sendgrid';
  if (b.oc && b.fecha && !('texto' in b) && !('text' in b)) return 'formulario';
  if ('contacto' in b || 'consulta' in b || (b.canal && !('asunto' in b) && !('subject' in b))) return 'respuesta';
  if (('de' in b || 'from' in b) && ('texto' in b || 'text' in b || 'asunto' in b || 'subject' in b || 'html' in b)) return 'correo';
  return null;
}

/** Convierte la entrada cruda en un "sobre" uniforme. No interpreta el contenido. Nunca lanza. */
export function adaptar({ formato = 'auto', cuerpo, cabeceras = {} } = {}) {
  const recibidoCab = instante(cabeceras?.['x-recibido'] ?? cabeceras?.date);
  try {
    if (cuerpo === undefined || cuerpo === null || cuerpo === '') return sobreError(formato, cuerpo, 'La entrada llegó vacía.', recibidoCab);
    let b = cuerpo;
    if (typeof URLSearchParams !== 'undefined' && b instanceof URLSearchParams) b = Object.fromEntries(b);
    // Un texto puede ser JSON, un formulario url-encoded (Twilio) o un correo crudo.
    if (typeof b === 'string' && formato !== 'mime') {
      const t = b.trim();
      if (/^[[{]/.test(t)) {
        try { b = JSON.parse(t); } catch { return sobreError(formato, cuerpo, 'El cuerpo parece JSON pero está corrupto y no se pudo leer.', recibidoCab); }
      } else if (!/\s/.test(t) && /^[\w.%-]+=[^&]*(&[\w.%-]+=[^&]*)+$/.test(t)) b = Object.fromEntries(new URLSearchParams(t));
    }
    const f = formato === 'auto' ? detectar(b) : formato;
    if (!f || !ADAPTADORES[f]) return sobreError(formato, cuerpo, formato === 'auto' ? 'No se reconoció el formato de la entrada.' : `Formato "${formato}" no soportado. Use uno de: ${FORMATOS.join(', ')}.`, recibidoCab);
    if (f === 'correo' && typeof b === 'string') b = { texto: b };
    if (f !== 'mime' && (typeof b !== 'object' || Array.isArray(b))) return sobreError(f, cuerpo, `El formato ${f} espera un objeto.`, recibidoCab);
    const s = ADAPTADORES[f](b);
    s.recibido ??= recibidoCab ?? new Date().toISOString(); // sin fecha en la entrada: la de recepción
    return s;
  } catch (e) {
    return sobreError(formato, typeof cuerpo === 'string' ? cuerpo : '', `La entrada está corrupta o incompleta: ${e.message}`, recibidoCab);
  }
}

// ---------- reglas ----------

const ctxDe = (c = {}) => ({
  hoy: c?.hoy ?? new Date().toISOString().slice(0, 10),
  ordenes: (c?.ordenes ?? []).filter((o) => !['cerrada', 'anulada', 'recibida'].includes(o.estado)),
  contactos: c?.contactos ?? [],
  consultas_abiertas: c?.consultas_abiertas ?? [],
  ids_vistos: c?.ids_vistos ?? [],
});

const PUBLICOS = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|gmx|zoho|yandex|mail|terra|vtr)\.[a-z.]+$/;
const dominio = (correo) => String(correo ?? '').split('@')[1]?.toLowerCase() ?? '';

/**
 * Quién escribe. Solo se verifica con una coincidencia concreta: correo registrado, correo o dominio
 * declarado en `remitentes`, dominio propio (no público) de un único contacto, teléfono, o el id que
 * Holgura puso al iniciar la llamada. Que el subdominio "alupac" se parezca a "alupac@" NO basta:
 * cualquiera puede registrar un dominio parecido.
 */
function identificar(s, ctx) {
  const r = s.remitente ?? {};
  const cts = ctx.contactos;
  const pista = s.extra?.contacto_id;
  if (pista) {
    const c = cts.find((x) => x.id === pista);
    if (c && r.telefono && c.telefono && ultimos9(c.telefono) !== ultimos9(r.telefono)) return { contacto_id: c.id, verificado: false, motivo: `La llamada dice ser de ${c.nombre}, pero el número ${r.telefono} no coincide con el registrado.` };
    if (c) return { contacto_id: c.id, verificado: true, motivo: `Identificado por la referencia que Holgura envió al iniciar la llamada (${c.nombre}).` };
  }
  const porCorreo = (correo) => {
    if (!correo) return null;
    const exacto = cts.find((c) => c.correo && c.correo.toLowerCase() === correo);
    if (exacto) return { c: exacto, como: `correo registrado ${correo}` };
    const autorizado = cts.find((c) => (c.remitentes ?? []).some((x) => String(x).toLowerCase() === correo));
    if (autorizado) return { c: autorizado, como: `remitente autorizado ${correo}` };
    const dom = dominio(correo);
    const porDom = cts.find((c) => (c.remitentes ?? []).some((x) => String(x).toLowerCase() === '@' + dom));
    if (porDom) return { c: porDom, como: `dominio autorizado @${dom}` };
    if (PUBLICOS.test(dom)) return { falla: `${correo} no está registrado y ${dom} es un dominio público: no sirve para identificar a nadie.` };
    const mismos = cts.filter((c) => dominio(c.correo) === dom);
    if (mismos.length === 1) return { c: mismos[0], como: `dominio propio @${dom}` };
    if (mismos.length > 1) return { falla: `${correo} no está registrado y el dominio @${dom} lo comparten ${mismos.length} contactos.` };
    return { falla: `${correo} no está registrado en Contactos (ni su dominio @${dom}).` };
  };
  const m = porCorreo(r.correo);
  if (m?.c) {
    // Un correo reenviado por alguien de la obra se atribuye al remitente original, si se reconoce.
    const original = m.c.tipo === 'interno' && porCorreo(s.extra?.reenviado_de);
    if (original?.c) return { contacto_id: original.c.id, verificado: true, motivo: `Reenviado por ${m.c.nombre}; remitente original identificado por ${original.como}.` };
    return { contacto_id: m.c.id, verificado: true, motivo: `Identificado por ${m.como} (${m.c.nombre}).` };
  }
  if (r.telefono) {
    const c = cts.find((x) => x.telefono && ultimos9(x.telefono).length === 9 && ultimos9(x.telefono) === ultimos9(r.telefono));
    if (c) return { contacto_id: c.id, verificado: true, motivo: `Identificado por teléfono (${c.nombre}).` };
    return { contacto_id: null, verificado: false, motivo: `El número ${r.telefono} no está registrado en Contactos.` };
  }
  const id = cts.find((c) => c.id === r.crudo);
  if (id) return { contacto_id: id.id, verificado: true, motivo: `Contacto indicado por el sistema interno (${id.nombre}).` };
  if (m?.falla) return { contacto_id: null, verificado: false, motivo: m.falla };
  return { contacto_id: null, verificado: false, motivo: r.crudo ? `No se reconoce al remitente "${r.crudo}".` : 'La entrada no indica remitente.' };
}

const REBOTE_DE = /mailer-daemon|postmaster|mail-daemon|no-?reply-?bounce/i;
const REBOTE_ASUNTO = /undeliverable|undelivered|delivery status notification|delivery (has )?failed|returned mail|failure notice|mail delivery (failed|subsystem)|no se pudo entregar|no entregad|devuelto|non remis/i;
const esRebote = (s) => !!s.extra?.no_entregado || REBOTE_DE.test(s.remitente?.correo ?? s.remitente?.crudo ?? '') || REBOTE_ASUNTO.test(s.asunto ?? '');

const recientes = (qs) => [...qs].sort((a, b) => String(a.creada ?? a.enviada ?? '').localeCompare(String(b.creada ?? b.enviada ?? ''))).reverse();
const MARCA_Q = /\[?\b(Q-\d{1,6})\b\]?/i;

/** ¿A qué consulta abierta responde? Primero las pruebas fuertes (hilo, referencia, marca), luego el contacto. */
function consultaEnlazada(s, remitente, ctx) {
  const qs = ctx.consultas_abiertas;
  if (!qs.length) return null;
  const porHilo = s.en_respuesta_a && qs.find((q) => mismoId(q.id_externo, s.en_respuesta_a) || q.id === s.en_respuesta_a);
  if (porHilo) return { q: porHilo, como: `responde al mensaje que Holgura envió (${s.en_respuesta_a})`, fuerte: true };
  const porRef = s.extra?.consulta_id && qs.find((q) => q.id === s.extra.consulta_id);
  if (porRef) return { q: porRef, como: `la referencia ${porRef.id} viene en los datos del canal`, fuerte: true };
  const marca = `${s.asunto ?? ''}\n${s.texto_original ?? ''}`.match(MARCA_Q)?.[1]?.toUpperCase();
  const porMarca = marca && qs.find((q) => q.id.toUpperCase() === marca);
  if (porMarca) return { q: porMarca, como: `el mensaje trae la marca [${porMarca.id}]`, fuerte: true };
  if (!remitente.contacto_id) return null;
  const del = recientes(qs.filter((q) => q.contacto === remitente.contacto_id));
  if (!del.length) return null;
  return { q: del[0], como: del.length > 1 ? `el contacto tiene ${del.length} consultas abiertas; se asoció a la más reciente (${del[0].id})` : `es la única consulta abierta de este contacto`, fuerte: false, varias: del.length > 1 };
}

function consultaDeRebote(s, ctx) {
  const qs = ctx.consultas_abiertas;
  const hilo = s.en_respuesta_a && qs.find((q) => mismoId(q.id_externo, s.en_respuesta_a) || q.id === s.en_respuesta_a);
  if (hilo) return hilo.id;
  if (s.extra?.consulta_id && qs.some((q) => q.id === s.extra.consulta_id)) return s.extra.consulta_id;
  const marca = `${s.asunto}\n${s.texto_original}`.match(MARCA_Q)?.[1]?.toUpperCase();
  if (marca && qs.some((q) => q.id.toUpperCase() === marca)) return qs.find((q) => q.id.toUpperCase() === marca).id;
  // El rebote suele citar la dirección que falló: se busca un contacto con consulta abierta.
  const correos = (s.texto_original ?? '').toLowerCase().match(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [];
  const tel = s.remitente?.telefono;
  const c = ctx.contactos.find((x) => (x.correo && correos.includes(x.correo.toLowerCase())) || (tel && x.telefono && ultimos9(x.telefono) === ultimos9(tel)));
  return c ? recientes(qs.filter((q) => q.contacto === c.id))[0]?.id ?? null : null;
}

// Palabras que, justo antes de una fecha, dicen si es la nueva o la que se abandona.
const CLAVE_NUEVA = ['nueva fecha', 'nueva entrega', 'fecha de entrega', 'se entregara', 'se entregaran', 'entregaremos', 'entregariamos', 'llegara', 'llegaran', 'llegaria', 'llega el', 'llegan el', 'reprogramad', 'despacharemos', 'despachara', 'se despacha', 'saldra el', 'saldran el', 'estara en obra', 'estaran en obra', 'quedaria para', 'queda para', 'confirmamos', 'confirmo', 'formulario'];
const CLAVE_ANTERIOR = ['en lugar de', 'en vez de', 'no saldra', 'no saldran', 'no llegara', 'no llegaran', 'no se entregara', 'no podremos entregar', 'originalmente', 'inicialmente', 'comprometid', 'programad', 'previst', 'fecha original', 'fecha anterior', 'estaba para', 'antes del'];
const tipoClave = (k) => (!k ? null : CLAVE_ANTERIOR.includes(k) || k.startsWith('no ') ? 'anterior' : 'nueva');

/** La palabra clave más cercana antes de la fecha, dentro de la misma oración. Empate: la más larga. Negada ("no saldrá el") cuenta como anterior. */
function claveCerca(t, i) {
  const ini = Math.max(i - 80, ...['. ', '\n', '! ', '? ', '; '].map((x) => t.lastIndexOf(x, i - 1) + x.length));
  const ventana = t.slice(Math.max(0, ini), i);
  let mejor = null;
  for (const k of [...CLAVE_NUEVA, ...CLAVE_ANTERIOR]) {
    for (let p = ventana.indexOf(k); p >= 0; p = ventana.indexOf(k, p + 1)) {
      const fin = p + k.length;
      const negada = CLAVE_NUEVA.includes(k) && /\bno (se )?$/.test(ventana.slice(Math.max(0, p - 6), p));
      if (!mejor || fin > mejor.fin || (fin === mejor.fin && k.length > mejor.k.length)) mejor = { k: negada ? `no ${k}` : k, fin };
    }
  }
  return mejor?.k ?? null;
}

const KW_AVISO = /atras|retras|demora|reprogram|posterg|aplaz|nueva fecha|nueva entrega|cambio de fecha|adelant|no (saldra|llegara|podremos entregar)|fecha de entrega/;

function extraer(s, ctx) {
  const todo = `${s.asunto ?? ''}\n${s.texto ?? ''}`;
  const t = plano(todo);
  const ordenes = [];
  for (const o of ctx.ordenes) {
    const num = o.id.replace(/\D/g, '');
    const re = new RegExp(`${o.id.toLowerCase().replace(/[-/.]/g, '\\W?')}\\b${num ? `|(?:\\boc|\\bo\\.c\\.?|\\bo/c|\\borden(?: de compra)?)\\s*[-:#]?\\s*(?:n(?:ro|um|°|º|o)?\\.?\\s*)?0*${num}\\b` : ''}`);
    const m = t.match(re);
    if (m) ordenes.push({ id: o.id, i: m.index });
  }
  ordenes.sort((a, b) => a.i - b.i);
  const conocidas = new Set(ctx.ordenes.map((o) => o.id.replace(/\D/g, '')));
  const no_vigentes = [...new Set([...t.matchAll(/\b(?:oc|o\/c|orden de compra)\s*[-:#]?\s*(?:n\W{0,2})?(\d{3,})\b/g)].map((x) => x[1]).filter((n) => !conocidas.has(n)))].map((n) => `OC-${n}`);
  const fechas = fechasEn(todo, ctx.hoy).map((f) => ({ fecha: f.fecha, i: f.i, cerca_de: claveCerca(t, f.i) }));
  return { ordenes, no_vigentes, fechas, kw: KW_AVISO.test(t), t };
}

function extraerFormulario(f, ctx) {
  const fecha = isoValida(f.fecha) ? f.fecha : fechasEn(String(f.fecha ?? ''), ctx.hoy)[0]?.fecha ?? null;
  const oc = ctx.ordenes.find((o) => String(o.id).toLowerCase() === String(f.oc ?? '').trim().toLowerCase());
  return { ordenes: oc ? [{ id: oc.id, i: 0 }] : [], no_vigentes: oc || !f.oc ? [] : [String(f.oc)], fechas: fecha ? [{ fecha, i: 0, cerca_de: 'formulario' }] : [], kw: true, t: '' };
}

/** Cómo quedan las fechas candidatas: la elegida, si hubo palabra clave y si hay competencia sin desempate. */
function analizarFechas(cands) {
  const nuevas = cands.filter((f) => tipoClave(f.cerca_de) === 'nueva');
  if (nuevas.length) return { fecha: nuevas[0].fecha, conClave: true, ambigua: new Set(nuevas.map((f) => f.fecha)).size > 1 };
  const resto = [...new Set(cands.filter((f) => tipoClave(f.cerca_de) !== 'anterior').map((f) => f.fecha))].sort();
  if (!resto.length) return { fecha: null, conClave: false, ambigua: false, soloAnteriores: cands.length > 0 };
  return { fecha: resto.at(-1), conClave: false, ambigua: resto.length > 1 };
}

/** Pisos mencionados: "pisos 7 y 8" → {7, 8}; "pisos 5 a 8" → {5, 6, 7, 8}. */
function pisos(t) {
  const out = new Set();
  for (const m of t.matchAll(/\bpisos?\s+(\d{1,3}(?:\s*(?:,|\by\b|\be\b|\bal?\b|-|\bhasta(?:\s+el)?\b)\s*\d{1,3})*)/g)) {
    const p = m[1].split(/\s*(,|\by\b|\be\b|\bal\b|\ba\b|-|\bhasta(?:\s+el)?\b)\s*/);
    for (let k = 0; k < p.length; k += 2) {
      const n = Number(p[k]);
      if (!Number.isFinite(n)) continue;
      if (k > 0 && /^(a|al|-|hasta.*)$/.test(p[k - 1])) for (let x = Number(p[k - 2]) + 1; x < n && n - x < 100; x++) out.add(x);
      out.add(n);
    }
  }
  return out;
}

/** Lotes que el texto nombra: 'todos', una lista de ids, o null si no nombra ninguno. */
function lotesNombrados(orden, ev) {
  if (!orden || orden.lotes.length < 2) return null;
  const t = plano(`${ev.asunto ?? ''}\n${ev.texto ?? ''}`);
  const resultado = (ls) => (ls.length === orden.lotes.length ? 'todos' : ls.map((l) => l.id));
  const porId = orden.lotes.filter((l) => {
    const n = String(l.id).replace(/\D/g, '');
    return new RegExp(`\\b${plano(l.id).replace(/[^a-z0-9]/g, '\\W?')}\\b${n ? `|\\blote\\s*(?:n\\W{0,2})?0*${n}\\b` : ''}`).test(t);
  });
  if (porId.length) return resultado(porId);
  const enTexto = pisos(t);
  if (enTexto.size) {
    const m = orden.lotes.filter((l) => {
      const p = pisos(plano(l.descripcion));
      return p.size && [...p].every((n) => enTexto.has(n));
    });
    if (m.length) return resultado(m);
  }
  const literal = orden.lotes.filter((l) => l.descripcion && t.includes(plano(l.descripcion)));
  return literal.length ? resultado(literal) : null;
}

const CAUSA = /(?:debido a|a causa de|producto de|por motivos? de|ya que|dado que|porque|\bpor(?= (?:una?|el|la|los|las|falta|problemas?|retrasos?|atrasos?|demoras?|fallas?|huelga|paro|lluvias?|temporal|cierre|quiebre)\b)(?! la presente))\s+([^.;:\n,]{3,140})/i;
const extraerMotivo = (texto) => String(texto ?? '').match(CAUSA)?.[1]?.trim() ?? null;

/** Orden explícita: si el texto nombra varias, gana la del remitente; si no, la primera. */
function elegirOrden(encontradas, remitente, ctx) {
  const propia = encontradas.find((x) => ctx.ordenes.find((o) => o.id === x.id)?.proveedor === remitente.contacto_id);
  return (propia ?? encontradas[0])?.id ?? null;
}

/** Sin orden nombrada: la única vigente del proveedor, o la única cuyo material se menciona. */
function inferirOrden(propias, t) {
  if (propias.length === 1) return propias[0].id;
  const m = propias.filter((o) => plano(o.material).split(/\W+/).some((w) => w.length >= 5 && t.includes(w)));
  return m.length === 1 ? m[0].id : null;
}

const fila = (regla, ok, detalle) => ({ regla, ok, detalle });
const datosVacios = () => ({ oc: null, lotes: null, fecha: null, fecha_vigente: null, tipo_cambio: null, motivo: null });

/** Clasifica y extrae por reglas. Determinista: la misma entrada y el mismo contexto dan el mismo evento. */
export function normalizarPorReglas(sobre, contexto) {
  const ctx = ctxDe(contexto);
  const s = sobre ?? sobreError('auto', null, 'No llegó ninguna entrada.');
  const remitente = { ...direccion(''), ...s.remitente, ...identificar(s, ctx) };
  const ev = {
    esquema: ESQUEMA, recibido: s.recibido, canal: s.canal, formato: s.formato, id_externo: s.id_externo, en_respuesta_a: s.en_respuesta_a,
    remitente, asunto: s.asunto ?? '', texto: s.texto ?? '', adjuntos: s.adjuntos ?? [], extra: s.extra ?? {},
    clase: 'otro', consulta_id: null, datos: datosVacios(), candidatos: { ordenes: [], fechas: [] },
    metodo: 'reglas', confianza: 0, validaciones: [], requiere_revision: false, motivo_revision: null,
  };
  const legible = !s.error && !!(s.texto || s.asunto || s.extra?.formulario || s.extra?.no_entregado);
  ev.validaciones.push(fila('entrada_legible', legible, s.error ?? (legible ? `Entrada ${s.formato} leída sin errores.` : s.adjuntos?.length ? `Solo trae adjuntos (${s.adjuntos.map((a) => a.nombre).join(', ')}), sin texto que leer.` : 'La entrada no trae texto ni datos que leer.')));
  if (!legible) return validar(ev, ctx);

  // 1) Rebotes y llamadas fallidas: el mensaje de Holgura no llegó a su destino.
  if (esRebote(s)) {
    ev.clase = 'no_entregado';
    ev.consulta_id = consultaDeRebote(s, ctx);
    ev.confianza = s.extra?.no_entregado ? 0.95 : 0.9;
    ev.validaciones.push(fila('consulta_asociada', !!ev.consulta_id, ev.consulta_id ? `El envío fallido corresponde a la consulta ${ev.consulta_id}.` : 'No se pudo asociar el envío fallido a una consulta abierta.'));
    if (s.extra?.motivo_fallo) ev.validaciones.push(fila('motivo_fallo', true, s.extra.motivo_fallo));
    return validar(ev, ctx);
  }

  const ext = s.extra?.formulario ? extraerFormulario(s.extra.formulario, ctx) : extraer(s, ctx);
  ev.candidatos = { ordenes: ext.ordenes.map((o) => o.id), fechas: ext.fechas, ...(ext.no_vigentes.length ? { no_vigentes: ext.no_vigentes } : {}) };
  const ocExplicita = elegirOrden(ext.ordenes, remitente, ctx);
  const ordenExp = ctx.ordenes.find((o) => o.id === ocExplicita);
  const enlace = consultaEnlazada(s, remitente, ctx);

  // 2) Respuesta a una consulta. Regla de conflicto: si quien responde es el PROVEEDOR de una orden
  // que nombra explícitamente y trae fecha, gana el aviso (una fecha de entrega nueva no puede quedar
  // escondida como "respuesta"); se conserva igual el vínculo con la consulta. Si quien responde es
  // otro (un subcontratista que menciona la orden), es una respuesta.
  const avisoDelProveedor = !!ordenExp && ordenExp.proveedor === remitente.contacto_id && ext.fechas.length > 0;
  if (enlace && !avisoDelProveedor) {
    ev.clase = 'respuesta';
    ev.consulta_id = enlace.q.id;
    const voz = s.extra?.confianza_voz;
    const base = enlace.fuerte ? (remitente.verificado ? 1 : 0.7) : enlace.varias ? 0.6 : 0.85;
    ev.confianza = Math.round(base * (Number.isFinite(voz) ? Math.max(0, Math.min(1, voz)) : 1) * 100) / 100;
    const ajena = enlace.fuerte && remitente.contacto_id && enlace.q.contacto && enlace.q.contacto !== remitente.contacto_id;
    ev.validaciones.push(fila('consulta_asociada', !enlace.varias && !ajena, `Responde a la consulta ${enlace.q.id}: ${enlace.como}.${ajena ? ` Ojo: la consulta era para ${enlace.q.contacto}, pero responde ${remitente.contacto_id}.` : ''}`));
    return validar(ev, ctx);
  }

  // 3) Aviso de cambio de fecha.
  const contacto = ctx.contactos.find((c) => c.id === remitente.contacto_id);
  const propias = contacto?.tipo === 'proveedor' ? ctx.ordenes.filter((o) => o.proveedor === contacto.id) : [];
  const af = analizarFechas(ext.fechas);
  const oc = ocExplicita ?? (propias.length && (ext.kw || af.conClave) ? inferirOrden(propias, ext.t) : null);
  const esAviso = !!s.extra?.formulario || !!ocExplicita || ext.no_vigentes.length > 0 || (ext.fechas.length > 0 && ext.kw) || (!!oc && (ext.kw || af.conClave));
  if (!esAviso) {
    ev.confianza = 0.5;
    if (enlace) ev.consulta_id = enlace.q.id;
    return validar(ev, ctx);
  }
  ev.clase = 'aviso_atraso';
  ev.consulta_id = enlace?.q.id ?? null;
  if (enlace) ev.validaciones.push(fila('consulta_asociada', true, `También responde a la consulta ${enlace.q.id}, pero trae una fecha nueva del proveedor de la orden: se trata como aviso.`));
  const orden = ctx.ordenes.find((o) => o.id === oc);
  const nombrados = s.extra?.formulario ? s.extra.formulario.lotes : lotesNombrados(orden, ev);
  ev.datos = { ...datosVacios(), oc, lotes: Array.isArray(nombrados) ? nombrados : null, fecha: af.fecha, motivo: s.extra?.formulario ? s.extra.formulario.motivo : extraerMotivo(s.texto) };
  return validar(ev, ctx);
}

const DESCARTE = 'Se descartó la propuesta del agente:';
const RECALCULADAS = ['remitente_identificado', 'remitente_autorizado', 'orden_reconocida', 'fecha_encontrada', 'fecha_valida', 'fecha_unica', 'lote_reconocido', 'no_duplicado'];
const OBLIGATORIAS = ['orden_reconocida', 'fecha_encontrada', 'fecha_valida'];
const dias = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const nombreDe = (ctx, id) => ctx.contactos.find((c) => c.id === id)?.nombre ?? id;

/**
 * Vuelve a validar un evento (p. ej. después de que una persona o el modelo lo corrigió).
 * Recalcula fecha vigente, tipo de cambio, validaciones, revisión y, para avisos, la confianza.
 *
 * Confianza de un aviso_atraso (determinista). Parte de 1 y descuenta:
 *   orden      sin orden −0.5 · inferida por las reglas (el texto no la nombra) −0.25 · puesta por el agente −0.1
 *   fecha      sin fecha −0.5 · elegida entre varias sin desempate −0.3 (−0.1 si la desempató el agente)
 *              · única pero sin palabra clave −0.05 · no aparece en el texto (agente o persona) −0.1
 *   validez    fecha pasada o a más de 365 días −0.2
 *   remitente  no identificado −0.15 · identificado pero no es el proveedor de la orden −0.3
 *              (no se descuenta en un formulario sin remitente o ingresado por personal interno)
 *   método     reglas+agente −0.05
 *   voz        se multiplica por la confianza del reconocimiento de voz, si viene
 * Se acota a [0, 1] y se redondea a 2 decimales. Las otras clases fijan su confianza en las reglas:
 * respuesta 1 (hilo/referencia/marca, 0.7 si el remitente no se verifica), 0.85 (única consulta del
 * contacto), 0.6 (la más reciente de varias); no_entregado 0.95 (falla informada por el canal) o 0.9
 * (rebote reconocido por texto); otro 0.5; entrada ilegible 0.
 */
export function validar(evento, contexto) {
  const ctx = ctxDe(contexto);
  const ev = { ...evento, remitente: { ...evento.remitente }, datos: { ...datosVacios(), ...evento.datos }, candidatos: { ordenes: [], fechas: [], ...evento.candidatos } };
  const previas = (evento.validaciones ?? []).filter((v) => !RECALCULADAS.includes(v.regla));
  const filas = [];
  const r = ev.remitente;
  const d = ev.datos;
  const agente = ev.metodo === 'reglas+agente';
  const formulario = ev.formato === 'formulario';

  filas.push(fila('remitente_identificado', !!r.contacto_id && !!r.verificado, r.motivo ?? 'Sin información del remitente.'));
  const visto = !!ev.id_externo && ctx.ids_vistos.some((x) => mismoId(x, ev.id_externo));
  filas.push(fila('no_duplicado', !visto, !ev.id_externo ? 'La entrada no trae identificador: no se puede descartar un duplicado por id.' : visto ? `El mensaje ${ev.id_externo} ya se procesó antes.` : `Mensaje ${ev.id_externo} no visto antes.`));

  let confianza = ev.confianza ?? 0;
  if (ev.clase === 'aviso_atraso') {
    const orden = ctx.ordenes.find((o) => o.id === d.oc);
    const explicita = !!orden && ev.candidatos.ordenes.includes(orden.id);
    const otras = ev.candidatos.ordenes.filter((x) => x !== d.oc);
    const noVig = ev.candidatos.no_vigentes ?? [];
    filas.push(fila('orden_reconocida', !!orden,
      orden ? `${explicita ? `Se reconoció la ${orden.id} (${orden.material}) en el texto` : agente ? `La ${orden.id} la indicó el agente; el texto no la nombra` : `El texto no nombra la orden; se usó la ${orden.id}, única orden vigente de ${nombreDe(ctx, orden.proveedor)} que calza`}.${otras.length ? ` También menciona: ${otras.join(', ')}.` : ''}`
        : d.oc ? `La orden ${d.oc} no está entre las órdenes vigentes.` : `No se reconoció ninguna orden de compra vigente${noVig.length ? ` (menciona ${noVig.join(', ')}, que no está vigente en el sistema)` : ''}.`));
    const interno = ctx.contactos.find((c) => c.id === r.contacto_id)?.tipo === 'interno';
    const autorizado = !!orden && (r.contacto_id === orden.proveedor || (formulario && (interno || !r.crudo)));
    filas.push(fila('remitente_autorizado', autorizado,
      !orden ? 'No hay orden contra la cual verificar al remitente.'
        : autorizado ? (r.contacto_id === orden.proveedor ? `${nombreDe(ctx, orden.proveedor)} es el proveedor de la ${orden.id}.` : 'Ingresado por formulario interno.')
          : `El remitente ${r.contacto_id ? nombreDe(ctx, r.contacto_id) : r.correo ?? r.telefono ?? r.crudo ?? '(desconocido)'} no es el proveedor registrado de la ${orden.id} (${nombreDe(ctx, orden.proveedor)}).`));

    const af = analizarFechas(ev.candidatos.fechas);
    const enTexto = !!d.fecha && ev.candidatos.fechas.some((f) => f.fecha === d.fecha);
    filas.push(fila('fecha_encontrada', !!d.fecha, d.fecha ? `Fecha ${d.fecha}${enTexto ? (af.conClave ? ` (junto a "${ev.candidatos.fechas.find((f) => f.fecha === d.fecha && tipoClave(f.cerca_de) === 'nueva')?.cerca_de ?? 'palabra clave'}")` : ' (sin palabra clave cercana)') : ' (no aparece en el texto: la fijó el agente o una persona)'}.`
      : af.soloAnteriores ? 'Solo se mencionan fechas anteriores o comprometidas; no hay fecha nueva.' : 'No se encontró una fecha en el mensaje.'));
    const valida = !!d.fecha && isoValida(d.fecha) && d.fecha >= ctx.hoy && dias(ctx.hoy, d.fecha) <= 365;
    filas.push(fila('fecha_valida', valida, !d.fecha ? 'Sin fecha que validar.' : !isoValida(d.fecha) ? `"${d.fecha}" no es una fecha válida.` : d.fecha < ctx.hoy ? `La fecha ${d.fecha} ya pasó (hoy es ${ctx.hoy}): puede ser un error de tipeo; confírmala con el proveedor.` : !valida ? `La fecha ${d.fecha} está a más de 365 días: revisa el año.` : `La fecha ${d.fecha} es futura y razonable.`));
    const unica = !af.ambigua || !enTexto || agente;
    const distintas = [...new Set(ev.candidatos.fechas.map((f) => f.fecha))];
    filas.push(fila('fecha_unica', unica, !enTexto && d.fecha ? 'La fecha no sale del texto; no compite con otras.' : !af.ambigua ? (distintas.length > 1 ? `Hay ${distintas.length} fechas, pero ${af.conClave ? 'una palabra clave' : 'el contexto'} indica cuál es la nueva.` : 'Hay una sola fecha candidata.') : agente ? `Había fechas en competencia (${distintas.join(', ')}); la desempató el agente.` : `Hay fechas en competencia sin palabra clave que desempate (${distintas.join(', ')}); se eligió la más tardía.`));

    if (orden) {
      const lotes = d.lotes ? orden.lotes.filter((l) => d.lotes.includes(l.id)) : orden.lotes;
      const malos = (d.lotes ?? []).filter((x) => !orden.lotes.some((l) => l.id === x));
      const etas = [...new Set(lotes.map((l) => l.eta).filter(Boolean))].sort();
      d.fecha_vigente = etas.at(-1) ?? null;
      d.tipo_cambio = d.fecha && d.fecha_vigente ? (d.fecha > d.fecha_vigente ? 'atraso' : d.fecha < d.fecha_vigente ? 'adelanto' : 'confirmacion') : null;
      const nombrados = d.lotes ? null : lotesNombrados(orden, ev);
      filas.push(fila('lote_reconocido', malos.length === 0 && (!!d.lotes || orden.lotes.length === 1 || nombrados === 'todos'),
        malos.length ? `Los lotes ${malos.join(', ')} no existen en la ${orden.id}.`
          : d.lotes ? `Aplica solo a: ${lotes.map((l) => `${l.id} (${l.descripcion})`).join(', ')}.`
            : orden.lotes.length === 1 ? 'La orden tiene un solo lote.'
              : nombrados === 'todos' ? `El aviso nombra todos los lotes: se aplica a toda la orden.` : `El aviso no nombra un lote: se aplica a toda la orden (${orden.lotes.map((l) => l.id).join(', ')}).`));
    } else {
      d.fecha_vigente = null;
      d.tipo_cambio = null;
      filas.push(fila('lote_reconocido', false, 'Sin orden, no se pueden reconocer lotes.'));
    }

    let c = 1;
    if (!orden) c -= 0.5;
    else if (!explicita) c -= agente ? 0.1 : 0.25;
    if (!d.fecha) c -= 0.5;
    else if (!enTexto) c -= 0.1;
    else if (af.ambigua) c -= agente ? 0.1 : 0.3;
    else if (!af.conClave) c -= 0.05;
    if (d.fecha && !valida) c -= 0.2;
    if (!(formulario && (!r.crudo || filas.find((f) => f.regla === 'remitente_autorizado').ok))) {
      if (!r.contacto_id || !r.verificado) c -= 0.15;
      else if (orden && r.contacto_id !== orden.proveedor) c -= 0.3;
    }
    if (agente) c -= 0.05;
    const voz = ev.extra?.confianza_voz;
    if (Number.isFinite(voz)) c *= Math.max(0, Math.min(1, voz));
    confianza = Math.round(Math.max(0, Math.min(1, c)) * 100) / 100;
  }

  const legible = previas.find((v) => v.regla === 'entrada_legible');
  if (legible && !legible.ok) confianza = 0;
  ev.validaciones = [...previas.filter((v) => v.regla === 'entrada_legible'), ...filas, ...previas.filter((v) => v.regla !== 'entrada_legible')];
  ev.confianza = confianza;
  const fallas = ev.clase === 'aviso_atraso' ? filas.filter((f) => OBLIGATORIAS.includes(f.regla) && !f.ok) : [];
  const descartado = previas.find((v) => v.regla === 'completado_por_agente' && !v.ok && v.detalle.startsWith(DESCARTE));
  ev.requiere_revision = (legible && !legible.ok) || fallas.length > 0 || !!descartado;
  ev.motivo_revision = !ev.requiere_revision ? null
    : [legible && !legible.ok ? `Entrada ilegible: ${legible.detalle}` : null, ...fallas.map((f) => f.detalle), descartado ? descartado.detalle : null].filter(Boolean).join(' ');
  return ev;
}

// ---------- orquestación con el modelo ----------

function necesitaAgente(ev) {
  const v = (regla) => ev.validaciones.find((x) => x.regla === regla);
  if (ev.clase === 'no_entregado' || !v('entrada_legible')?.ok) return false;
  if (v('no_duplicado')?.ok === false) return false; // no se gasta el modelo en un mensaje ya procesado
  return ev.confianza < 0.8 || (ev.clase === 'aviso_atraso' && (!ev.datos.oc || !ev.datos.fecha)) || v('fecha_unica')?.ok === false;
}

function revisarPropuesta(r, ctx) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['la respuesta no es un objeto'];
  const problemas = [];
  if (!CLASES.includes(r.clase)) problemas.push(`clase "${r.clase}" no válida`);
  const orden = r.oc == null ? null : ctx.ordenes.find((o) => o.id === r.oc);
  if (r.oc != null && !orden) problemas.push(`la orden ${r.oc} no existe o no está vigente`);
  if (r.fecha != null && !isoValida(r.fecha)) problemas.push(`la fecha "${r.fecha}" no es AAAA-MM-DD válida`);
  if (r.lotes != null) {
    if (!Array.isArray(r.lotes)) problemas.push('lotes no es una lista');
    else if (!orden) problemas.push('indica lotes sin una orden válida');
    else for (const l of r.lotes) if (!orden.lotes.some((x) => x.id === l)) problemas.push(`el lote ${l} no existe en la ${orden.id}`);
  }
  if (r.clase === 'aviso_atraso' && (r.oc == null || r.fecha == null)) problemas.push('un aviso necesita orden y fecha');
  if (r.confianza !== undefined && typeof r.confianza !== 'number') problemas.push('confianza no es un número');
  return problemas;
}

function eventoDeFalla(s, e, ctx) {
  const ev = normalizarPorReglas(sobreError(s?.formato ?? 'auto', '', `Falla interna al normalizar: ${e.message}`), ctx);
  return { ...ev, extra: { ...ev.extra, error_interno: String(e.message) } };
}

/** Orquesta: adaptar -> reglas -> (si hace falta y hay `completar`) modelo -> validar. Nunca lanza. */
export async function normalizar(entrada, contexto, { completar } = {}) {
  const ctx = ctxDe(contexto);
  let s;
  let ev;
  try {
    s = adaptar(entrada ?? {});
    ev = normalizarPorReglas(s, ctx);
  } catch (e) {
    return eventoDeFalla(s, e, ctx);
  }
  if (typeof completar !== 'function' || !necesitaAgente(ev)) return ev;

  let r;
  try {
    r = await completar(s, ev, ctx);
  } catch (e) {
    return validar({ ...ev, validaciones: [...ev.validaciones, fila('completado_por_agente', false, `El agente falló (${e?.message ?? e}); quedan los valores de las reglas.`)] }, ctx);
  }
  const problemas = revisarPropuesta(r, ctx);
  if (problemas.length) {
    const rechazo = fila('completado_por_agente', false, `${DESCARTE} ${problemas.join('; ')}.`);
    return validar({ ...ev, validaciones: [...ev.validaciones, rechazo] }, ctx);
  }
  try {
    const nuevo = validar({
      ...ev,
      clase: r.clase,
      metodo: 'reglas+agente',
      consulta_id: ev.consulta_id,
      datos: { ...ev.datos, oc: r.oc ?? null, lotes: r.lotes ?? null, fecha: r.fecha ?? null, motivo: r.motivo ?? ev.datos.motivo ?? null },
      validaciones: [...ev.validaciones, fila('completado_por_agente', true, String(r.explicacion ?? 'Sin explicación.').slice(0, 1000))],
    }, ctx);
    // El modelo puede bajar la confianza, nunca subirla por sobre la fórmula.
    const propia = Number.isFinite(r.confianza) ? Math.max(0, Math.min(1, r.confianza)) : 0.5;
    nuevo.confianza = Math.round(Math.min(nuevo.clase === 'aviso_atraso' ? nuevo.confianza : 0.9, propia) * 100) / 100;
    return nuevo;
  } catch (e) {
    return validar({ ...ev, validaciones: [...ev.validaciones, fila('completado_por_agente', false, `No se pudo aplicar la propuesta del agente: ${e.message}.`)] }, ctx);
  }
}
