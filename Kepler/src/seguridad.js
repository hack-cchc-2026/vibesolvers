// Seguridad: quién es el administrador y qué webhooks se aceptan.
//
// Solo usa WebCrypto (crypto.subtle), así corre igual en Node y en Cloudflare Workers.
// Las variables de entorno se leen en cada llamada, nunca al importar el módulo.
//
// Identidad del administrador, en este orden:
//   1. Cloudflare Access: cabecera Cf-Access-Jwt-Assertion (RS256), con HOLGURA_ACCESS_EQUIPO y HOLGURA_ACCESS_AUD.
//   2. Sesión propia: correo y clave (HOLGURA_ADMIN_CLAVE, HOLGURA_ADMINISTRADORES), cookie firmada con HMAC-SHA256.
//   3. Nada configurado: modo 'abierto', como en la demo local.

const sutil = globalThis.crypto.subtle;
const cod = new TextEncoder();
export const COOKIE = 'holgura_sesion';
export const DURACION_SESION_MS = 12 * 3600 * 1000;
export const USUARIO_ABIERTO = 'Administrador de obra (sin autenticar)';

// ---------- Utilidades ----------

/** Compara sin cortar en la primera diferencia. */
export function iguales(a, b) {
  a = String(a ?? '');
  b = String(b ?? '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const b64url = (bytes) => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function desdeB64url(s) {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const textoB64url = (s) => new TextDecoder().decode(desdeB64url(s));

async function hmac(algoritmo, clave, datos) {
  const k = await sutil.importKey('raw', cod.encode(clave), { name: 'HMAC', hash: algoritmo }, false, ['sign']);
  return sutil.sign('HMAC', k, cod.encode(datos));
}

const lista = (s) => String(s ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);

export function leerCookie(request, nombre = COOKIE) {
  const m = (request.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${nombre}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

const esHttps = (request) => new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';

// ---------- Sesión propia (cookie firmada) ----------

/** Valor de la cookie: datos.firma, ambos en base64url. */
export async function firmarSesion(correo, secreto, ahora = Date.now()) {
  const datos = b64url(cod.encode(JSON.stringify({ c: correo, e: ahora + DURACION_SESION_MS })));
  return `${datos}.${b64url(await hmac('SHA-256', secreto, datos))}`;
}

/** Devuelve el correo si la cookie es auténtica y está vigente; si no, null. */
export async function verificarSesion(valor, secreto, ahora = Date.now()) {
  const [datos, firma, sobra] = String(valor ?? '').split('.');
  if (!datos || !firma || sobra !== undefined || !secreto) return null;
  if (!iguales(firma, b64url(await hmac('SHA-256', secreto, datos)))) return null;
  try {
    const { c, e } = JSON.parse(textoB64url(datos));
    return typeof c === 'string' && Number(e) > ahora ? c : null;
  } catch {
    return null;
  }
}

/** Límite de intentos fallidos por IP, en memoria: `max` fallos en `ventanaMs` bloquean por `ventanaMs`. */
export function crearLimitador({ max = 5, ventanaMs = 15 * 60 * 1000 } = {}) {
  const fallos = new Map();
  return {
    bloqueado(ip, ahora = Date.now()) {
      const f = fallos.get(ip);
      if (f && ahora - f.desde > ventanaMs) fallos.delete(ip);
      return (fallos.get(ip)?.n ?? 0) >= max;
    },
    fallo(ip, ahora = Date.now()) {
      const f = fallos.get(ip);
      if (!f || ahora - f.desde > ventanaMs) fallos.set(ip, { n: 1, desde: ahora });
      else f.n++;
      if (fallos.size > 10000) fallos.delete(fallos.keys().next().value);
    },
    exito(ip) {
      fallos.delete(ip);
    },
  };
}

// ---------- Twilio ----------

/** Firma de Twilio: HMAC-SHA1 en base64 de la URL completa + cada parámetro POST, ordenados por nombre, como nombre+valor. */
export async function firmaTwilio(token, url, params = []) {
  const pares = (Array.isArray(params) ? params : Object.entries(params)).map(([k, v]) => [String(k), String(v)]);
  pares.sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0));
  return b64(await hmac('SHA-1', token, url + pares.map(([k, v]) => k + v).join('')));
}

// ---------- Cloudflare Access ----------

const certificados = new Map(); // equipo -> { claves: Map(kid -> CryptoKey), vence, ultimo }
const normalizarEquipo = (e) => String(e ?? '').trim().replace(/^https?:\/\//, '').replace(/\.cloudflareaccess\.com.*$/, '');

async function claveAccess(equipo, kid, fetchFn, ahora) {
  let c = certificados.get(equipo);
  const vencida = !c || c.vence < ahora;
  // Si llega un kid desconocido (rotación de claves), se vuelve a pedir, como mucho una vez por minuto.
  if (vencida || (!c.claves.has(kid) && ahora - c.ultimo > 60000)) {
    const r = await fetchFn(`https://${equipo}.cloudflareaccess.com/cdn-cgi/access/certs`);
    if (!r.ok) throw new Error(`Access respondió ${r.status} al pedir los certificados.`);
    const { keys = [] } = await r.json();
    const claves = new Map();
    for (const jwk of keys) {
      if (jwk.kty !== 'RSA' || !jwk.kid) continue;
      claves.set(jwk.kid, await sutil.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
    }
    c = { claves, vence: ahora + 3600 * 1000, ultimo: ahora };
    certificados.set(equipo, c);
  }
  return c.claves.get(kid) ?? null;
}

/**
 * Verifica el JWT de Cloudflare Access: firma RS256 con la clave cuyo kid coincide, iss del equipo,
 * aud que contiene el AUD de la aplicación, exp en el futuro y nbf en el pasado.
 * @returns el correo (o el nombre del token de servicio), o null.
 */
export async function verificarJwtAccess(token, { equipo, aud, fetch: fetchFn = globalThis.fetch, ahora = Date.now() }) {
  equipo = normalizarEquipo(equipo);
  const partes = String(token ?? '').split('.');
  if (partes.length !== 3 || !equipo || !aud) return null;
  try {
    const cab = JSON.parse(textoB64url(partes[0]));
    const p = JSON.parse(textoB64url(partes[1]));
    if (cab.alg !== 'RS256') return null;
    const clave = await claveAccess(equipo, cab.kid, fetchFn, ahora);
    if (!clave) return null;
    const ok = await sutil.verify('RSASSA-PKCS1-v1_5', clave, desdeB64url(partes[2]), cod.encode(`${partes[0]}.${partes[1]}`));
    if (!ok) return null;
    const s = ahora / 1000;
    const auds = Array.isArray(p.aud) ? p.aud : [p.aud];
    if (p.iss !== `https://${equipo}.cloudflareaccess.com` || !auds.includes(aud)) return null;
    if (!(Number(p.exp) > s - 30) || (p.nbf != null && Number(p.nbf) > s + 30)) return null;
    return p.email || p.common_name || p.sub || null;
  } catch {
    return null;
  }
}

/** Solo para pruebas: olvida los certificados guardados. */
export const olvidarCertificados = () => certificados.clear();

// ---------- Fachada ----------

/**
 * @param env objeto con las variables (process.env por defecto). Se lee en cada llamada.
 * @param fetch para pedir los certificados de Access (las pruebas pasan uno falso).
 */
export function crearSeguridad({ env = process.env, fetch: fetchFn = globalThis.fetch } = {}) {
  const limitador = crearLimitador();
  const cfg = () => {
    const clave = env.HOLGURA_ADMIN_CLAVE || '';
    return {
      equipo: normalizarEquipo(env.HOLGURA_ACCESS_EQUIPO),
      aud: env.HOLGURA_ACCESS_AUD || '',
      clave,
      administradores: lista(env.HOLGURA_ADMINISTRADORES),
      // Sin secreto propio se deriva de la clave: cambiar la clave cierra todas las sesiones.
      secreto: env.HOLGURA_SESION_SECRETO || (clave ? `derivado:${clave}` : ''),
      webhook: env.HOLGURA_WEBHOOK_SECRETO || '',
      twilio: env.TWILIO_AUTH_TOKEN || '',
      urlPublica: (env.HOLGURA_URL_PUBLICA || '').replace(/\/+$/, ''),
      demo: env.HOLGURA_DEMO !== '0',
    };
  };

  const seg = {
    /** 'access' | 'clave' | 'abierto' */
    modo() {
      const c = cfg();
      return c.equipo && c.aud ? 'access' : c.clave ? 'clave' : 'abierto';
    },
    demo: () => cfg().demo,
    webhooksProtegidos: () => Boolean(cfg().webhook),

    /** { correo, via } del administrador, o null si la solicitud no trae una identidad válida. */
    async identificar(request) {
      const c = cfg();
      if (c.equipo && c.aud) {
        const jwt = request.headers.get('cf-access-jwt-assertion');
        const correo = jwt && (await verificarJwtAccess(jwt, { equipo: c.equipo, aud: c.aud, fetch: fetchFn }));
        if (correo) return { correo, via: 'access' };
      }
      if (c.clave) {
        const correo = await verificarSesion(leerCookie(request), c.secreto);
        if (correo && (!c.administradores.length || c.administradores.includes(correo.toLowerCase()))) return { correo, via: 'clave' };
        return null;
      }
      if (c.equipo && c.aud) return null;
      return { correo: USUARIO_ABIERTO, via: 'abierto' };
    },

    /** Valida correo y clave. Devuelve la cabecera Set-Cookie o lanza un error con `status`. */
    async iniciarSesion(request, { correo, clave } = {}, ip = 'desconocida') {
      const c = cfg();
      const error = (status, mensaje) => Object.assign(new Error(mensaje), { status });
      if (!c.clave) throw error(400, seg.modo() === 'access' ? 'El acceso se hace con Cloudflare Access.' : 'No hay clave configurada: el sistema está abierto.');
      if (limitador.bloqueado(ip)) throw error(429, 'Demasiados intentos fallidos. Espera 15 minutos.');
      correo = String(correo ?? '').trim().toLowerCase();
      const permitido = /^[^\s@]+@[^\s@]+$/.test(correo) && (!c.administradores.length || c.administradores.includes(correo));
      const claveOk = iguales(clave, c.clave); // se compara siempre, aunque el correo no esté en la lista
      if (!permitido || !claveOk) {
        limitador.fallo(ip);
        throw error(401, 'Correo o clave incorrectos.');
      }
      limitador.exito(ip);
      const valor = await firmarSesion(correo, c.secreto);
      return { correo, cookie: `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DURACION_SESION_MS / 1000}${esHttps(request) ? '; Secure' : ''}` };
    },

    cerrarSesion: (request) => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${esHttps(request) ? '; Secure' : ''}`,

    /**
     * Webhooks /api/entrada/:formato. 'elevenlabs' se acepta aquí: recibirEntrada verifica su firma.
     * whatsapp y voz: firma de Twilio si hay TWILIO_AUTH_TOKEN. El resto: secreto compartido si está configurado.
     * @param crudo el cuerpo tal como llegó (para reconstruir los parámetros de Twilio)
     */
    async validarWebhook(request, formato, crudo = '') {
      const c = cfg();
      if (formato === 'elevenlabs') return { ok: true, via: 'firma propia' };
      const url = new URL(request.url);
      if ((formato === 'whatsapp' || formato === 'voz') && c.twilio) {
        const firma = request.headers.get('x-twilio-signature');
        const base = (c.urlPublica || url.origin) + url.pathname + url.search;
        const params = (request.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded') ? [...new URLSearchParams(crudo)] : [];
        if (firma && iguales(firma, await firmaTwilio(c.twilio, base, params))) return { ok: true, via: 'twilio' };
        if (!c.webhook) return { ok: false, motivo: 'Firma de Twilio inválida.' };
      }
      if (!c.webhook) return { ok: true, via: 'sin protección' };
      const basica = (request.headers.get('authorization') ?? '').match(/^Basic\s+(.+)$/i);
      let pase = '';
      try {
        pase = basica ? atob(basica[1]).split(':').slice(1).join(':') : '';
      } catch {
        pase = '';
      }
      const dado = request.headers.get('x-holgura-secreto') ?? url.searchParams.get('secreto') ?? pase;
      return iguales(dado, c.webhook) ? { ok: true, via: 'secreto' } : { ok: false, motivo: 'Secreto del webhook ausente o incorrecto.' };
    },

    /** Lo que /api/estado y /api/sesion cuentan de la seguridad. */
    resumen(usuario) {
      return { modo: seg.modo(), usuario: usuario?.correo ?? null, via: usuario?.via ?? null, webhooks_protegidos: seg.webhooksProtegidos(), demo: seg.demo() };
    },
  };
  return seg;
}

/** Cabeceras de seguridad para todas las respuestas. */
export const CABECERAS_SEGURIDAD = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()', // micrófono: public/telefono.html
};
// public/telefono.js carga el cliente de ElevenLabs desde jsDelivr y abre conexiones de voz (https/wss, audio en blob:).
export const CSP_PAGINA = "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; connect-src 'self' https: wss: ws:; img-src 'self' data: blob:; media-src 'self' blob: data:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
