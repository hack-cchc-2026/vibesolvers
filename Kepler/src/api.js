// Rutas de la API con Request/Response estándar: las usa el servidor de Node (src/server.js)
// y el Durable Object de Cloudflare (worker/index.js). Lo propio de cada transporte (SSE,
// archivos estáticos, el banco de escenarios con child_process) entra por `opciones`.

import { estado, caso as buscarCaso, reiniciar, registrar, notificar, verificarCadena, FALLAS } from './estado.js';
import { recibirEntrada, RUTAS_VOZ } from './entrada.js';
import { agentes } from './harness.js';
import { RUTAS_VIGILANCIA, exactitudProveedores } from './vigilancia.js';
import { holguras } from './motor.js';
import { aprobar, rechazar, elegirAlternativa, reenviar, MOTIVOS_RECHAZO } from './herramientas.js';
import { pedirAjuste, reanalizar, modo, modelo } from './agente.js';
import { CANALES, canalesReales } from './canales.js';
import { cargarObra, programaCsv, ordenesCsv, contactosCsv, programaMsProject } from './integracion.js';
import { resumenControl } from './control.js';
import { ESCENARIOS } from './datos.js';
import { crearSeguridad, CABECERAS_SEGURIDAD } from './seguridad.js';

export const TOPE_CUERPO = 5_000_000;
const ABIERTOS = ['analizando', 'pendiente_aprobacion', 'comunicando'];

const error = (status, mensaje) => Object.assign(new Error(mensaje), { status });

function respuesta(status, cuerpo, tipo, extra = {}) {
  return new Response(cuerpo, { status, headers: { 'Content-Type': tipo, 'Cache-Control': 'no-store', ...CABECERAS_SEGURIDAD, ...extra } });
}
export const json = (status, cuerpo, extra) => respuesta(status, JSON.stringify(cuerpo), 'application/json; charset=utf-8', extra);

/** Decodifica el cuerpo según Content-Type: JSON, formulario, multipart o texto. */
export async function decodificar(bytes, tipo = '') {
  const crudo = new TextDecoder().decode(bytes);
  if (!crudo) return { cuerpo: {}, crudo };
  if (tipo.includes('application/x-www-form-urlencoded') && !/^\s*\{/.test(crudo)) return { cuerpo: Object.fromEntries(new URLSearchParams(crudo)), crudo };
  if (tipo.includes('multipart/form-data')) {
    const datos = await new Response(bytes, { headers: { 'Content-Type': tipo } }).formData();
    const cuerpo = {};
    for (const [k, v] of datos) {
      if (typeof v === 'string') cuerpo[k] = v;
      else if (/^(text|message)\//.test(v.type) || /\.(eml|txt)$/i.test(v.name)) cuerpo[k] = await v.text();
      else cuerpo[k] = { archivo: v.name, tipo: v.type, bytes: v.size };
    }
    return { cuerpo, crudo };
  }
  if (tipo.includes('json') || /^\s*[[{]/.test(crudo)) {
    try {
      return { cuerpo: JSON.parse(crudo), crudo };
    } catch {
      if (tipo.includes('json')) throw error(400, 'El cuerpo de la solicitud no es JSON válido.');
    }
  }
  return { cuerpo: crudo, crudo };
}

async function leerCuerpo(request) {
  if (Number(request.headers.get('content-length') ?? 0) > TOPE_CUERPO) throw error(413, 'Solicitud demasiado grande.');
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > TOPE_CUERPO) throw error(413, 'Solicitud demasiado grande.');
  return decodificar(bytes, request.headers.get('content-type') ?? '');
}
const objeto = (c) => (c && typeof c === 'object' && !Array.isArray(c) ? c : {});

function vista() {
  return {
    ...estado,
    modo: modo(),
    modelo: modelo(),
    canales: CANALES,
    canales_reales: canalesReales(),
    fallas_disponibles: FALLAS,
    holguras: holguras(estado.ordenes, estado.actividades),
    control: resumenControl(),
    agentes: agentes(),
    proveedores: exactitudProveedores(),
    motivos_rechazo: MOTIVOS_RECHAZO,
    cadena_ok: verificarCadena().ok,
    correos_demo: Object.entries(ESCENARIOS).map(([id, e]) => ({ id, titulo: e.titulo, de: e.de, asunto: e.asunto, texto: e.aviso })),
  };
}

const DESCARGAS = {
  'programa.csv': ['text/csv', () => programaCsv(estado)],
  'programa.xml': ['application/xml', () => programaMsProject(estado)],
  'ordenes.csv': ['text/csv', () => ordenesCsv(estado)],
  'contactos.csv': ['text/csv', () => contactosCsv(estado)],
  'bitacora.json': ['application/json', () => JSON.stringify(estado.bitacora, null, 2)],
  'trazas.json': ['application/json', () => JSON.stringify(estado.casos.map(({ id, titulo, estado: e, modo: m, pasos, evaluacion, decision, advertencias }) => ({ id, titulo, estado: e, modo: m, evaluacion, decision, advertencias, pasos })), null, 2)],
};

// quien: correo del usuario autenticado; undefined en modo abierto (las acciones usan al administrador de la obra).
const RUTAS = {
  'POST /api/pausa': (b, quien) => {
    estado.pausado = Boolean(b.pausado);
    registrar(quien ?? estado.obra.administrador, estado.pausado ? 'Pausó el agente' : 'Reanudó el agente', estado.pausado ? 'El agente deja de consultar y de proponer hasta que se reanude.' : '');
  },
  'POST /api/fallas': (b, quien) => {
    if (!(b.clave in FALLAS)) throw new Error('Falla desconocida.');
    estado.fallas[b.clave] = Boolean(b.activa);
    registrar(quien ?? 'demo', estado.fallas[b.clave] ? 'Provocó una falla' : 'Quitó una falla', FALLAS[b.clave] + '.');
  },
  'POST /api/importar': (b, quien) => {
    reiniciar(cargarObra({ programa: String(b.programa ?? ''), ordenes: String(b.ordenes ?? ''), contactos: String(b.contactos ?? ''), nombre: b.nombre, hoy: b.hoy }));
    registrar(quien ?? estado.obra.administrador, 'Cargó los datos de la obra', `Origen: ${estado.origen_datos}.`);
  },
  'POST /api/reiniciar': (b, quien) => {
    reiniciar();
    registrar(quien ?? estado.obra.administrador, 'Reinició la demo', '');
  },
};
const SOLO_DEMO = new Set(['POST /api/fallas', 'POST /api/reiniciar']);

const RUTAS_CASO = {
  aprobar: (c, b, quien) => {
    aprobar(c, b.mensajes ?? [], quien).catch((e) => registrar('sistema', 'Error al comunicar', e.message, c.id));
  },
  reenviar: (c, b, quien) => {
    reenviar(c, quien).catch((e) => registrar('sistema', 'Error al reenviar', e.message, c.id));
  },
  rechazar: (c, b, quien) => rechazar(c, String(b.motivo ?? '').slice(0, 500), quien, String(b.categoria ?? 'otro')),
  alternativa: (c, b, quien) => elegirAlternativa(c, b.escenario, quien),
  reanalizar: (c, b, quien) => reanalizar(c, quien),
  ajuste: (c, b, quien) => {
    const texto = String(b.texto ?? '').trim().slice(0, 1000);
    if (!texto) throw new Error('Escribe el ajuste que quieres pedir.');
    pedirAjuste(c, texto, quien);
  },
};

/**
 * Rutas que agregan otros módulos (p. ej. /api/voz/*), sin tocar este archivo:
 *   RUTAS_EXTRA['GET /api/voz/config'] = ({ cuerpo, crudo, url, quien, request }) => objeto | Response
 * Exigen la misma sesión que el resto de la API. Lo que devuelven se responde como JSON.
 */
export const RUTAS_EXTRA = { ...RUTAS_VOZ, ...RUTAS_VIGILANCIA };

const TWIML = {
  whatsapp: '<Response/>',
  voz: '<Response><Say language="es-MX">Gracias. Quedó registrado.</Say></Response>',
};

/**
 * @param opciones.evaluar  fn(n): corre el banco de escenarios (solo Node).
 * @param opciones.env      variables de entorno (process.env por defecto).
 * @param opciones.fetch    fetch para los certificados de Cloudflare Access.
 * @param opciones.transporte 'node' | 'cloudflare'
 */
export function crearApi(opciones = {}) {
  const seg = crearSeguridad({ env: opciones.env ?? process.env, fetch: opciones.fetch });

  async function atender(request, { ip } = {}) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return null;
    const clave = `${request.method} ${url.pathname}`;
    ip ??= request.headers.get('cf-connecting-ip') ?? 'desconocida';
    try {
      if (clave === 'GET /api/salud') return json(200, { ok: true, modo: modo(), pausado: estado.pausado, casos_abiertos: estado.casos.filter((c) => ABIERTOS.includes(c.estado)).length, tareas: estado.tareas?.length ?? 0 });

      const usuario = await seg.identificar(request);
      const quien = usuario && usuario.via !== 'abierto' ? usuario.correo : undefined;

      if (url.pathname === '/api/sesion') {
        if (request.method === 'GET') return json(200, seg.resumen(usuario));
        if (request.method === 'DELETE') {
          if (quien) registrar(quien, 'Cerró sesión', '');
          return json(200, { ok: true }, { 'Set-Cookie': seg.cerrarSesion(request) });
        }
        if (request.method === 'POST') {
          const { cuerpo } = await leerCuerpo(request);
          const s = await seg.iniciarSesion(request, objeto(cuerpo), ip);
          registrar(s.correo, 'Inició sesión', '');
          return json(200, { ok: true, usuario: s.correo }, { 'Set-Cookie': s.cookie });
        }
      }

      // Webhooks: entra un administrador con sesión o quien traiga la firma o el secreto.
      const entrada = url.pathname.match(/^\/api\/entrada\/([\w-]+)$/);
      if (request.method === 'POST' && entrada) {
        const formato = entrada[1];
        const { cuerpo, crudo } = await leerCuerpo(request);
        if (!usuario) {
          const v = await seg.validarWebhook(request, formato, crudo);
          if (!v.ok) {
            registrar('sistema', 'Webhook rechazado', `${formato} desde ${ip}: ${v.motivo}`);
            return json(401, { error: v.motivo });
          }
        }
        const r = await recibirEntrada({ formato, cuerpo, crudo, cabeceras: Object.fromEntries(request.headers) });
        notificar();
        if (TWIML[formato]) return respuesta(200, TWIML[formato], 'text/xml; charset=utf-8');
        if (r && r.ok === false) return json(r.status ?? 422, { ...r, error: r.error ?? r.motivo ?? 'La entrada no se pudo procesar.' });
        return json(200, { ok: true, ...r });
      }

      if (!usuario) return json(401, { error: 'Inicia sesión para continuar.', sesion: seg.modo() });

      if (clave === 'GET /api/estado') return json(200, { ...vista(), seguridad: seg.resumen(usuario), transporte: opciones.transporte ?? 'node' });
      if (clave === 'GET /api/bitacora/verificar') return json(200, verificarCadena());

      const descarga = url.pathname.match(/^\/api\/exportar\/([\w.]+)$/);
      if (request.method === 'GET' && descarga && DESCARGAS[descarga[1]]) {
        const [tipo, fn] = DESCARGAS[descarga[1]];
        return respuesta(200, fn(), `${tipo}; charset=utf-8`, { 'Content-Disposition': `attachment; filename="holgura-${descarga[1]}"` });
      }

      if (clave === 'POST /api/evaluacion') {
        if (!opciones.evaluar) throw error(501, 'El banco de escenarios solo corre con Node: ejecuta «npm run evaluar» en un computador.');
        const { cuerpo } = await leerCuerpo(request);
        opciones.evaluar(Math.min(500, Math.max(10, Number(objeto(cuerpo).n) || 100)));
        notificar();
        return json(200, { ok: true });
      }

      if (RUTAS[clave]) {
        if (SOLO_DEMO.has(clave) && !seg.demo()) throw error(403, 'Las acciones de demostración están deshabilitadas (HOLGURA_DEMO=0).');
        const { cuerpo } = await leerCuerpo(request);
        await RUTAS[clave](objeto(cuerpo), quien);
        notificar();
        return json(200, { ok: true });
      }

      if (RUTAS_EXTRA[clave]) {
        const { cuerpo, crudo } = request.method === 'GET' ? { cuerpo: {}, crudo: '' } : await leerCuerpo(request);
        const r = await RUTAS_EXTRA[clave]({ cuerpo, crudo, url, quien, request });
        notificar();
        return r instanceof Response ? r : json(200, r ?? { ok: true });
      }

      const m = url.pathname.match(/^\/api\/casos\/([\w-]+)\/(\w+)$/);
      if (request.method === 'POST' && m && RUTAS_CASO[m[2]]) {
        const c = buscarCaso(m[1]);
        if (!c) return json(404, { error: 'Caso no encontrado.' });
        const { cuerpo } = await leerCuerpo(request);
        RUTAS_CASO[m[2]](c, objeto(cuerpo), quien);
        notificar();
        return json(200, { ok: true });
      }
      return json(404, { error: 'No encontrado.' });
    } catch (e) {
      notificar();
      return json(e.status ?? 400, { error: e.message });
    }
  }

  return { atender, seguridad: seg, identificar: (request) => seg.identificar(request) };
}
