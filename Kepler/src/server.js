import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estado, cambiosEstado, caso as buscarCaso, reiniciar, recuperar, registrar, notificar, mensaje, FALLAS } from './estado.js';
import { holguras } from './motor.js';
import { aprobar, rechazar, elegirAlternativa, reenviar } from './herramientas.js';
import { recibirCorreo, pedirAjuste, reanalizar, modo, modelo } from './agente.js';
import { CANALES, canalesReales, recibirRespuesta } from './canales.js';
import { cargarObra, programaCsv, ordenesCsv, contactosCsv, programaMsProject } from './integracion.js';
import { resumenControl } from './control.js';
import { ESCENARIOS } from './datos.js';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const publico = path.resolve(aqui, '..', 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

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
    correos_demo: Object.entries(ESCENARIOS).map(([id, e]) => ({ id, titulo: e.titulo, de: e.de, asunto: e.asunto, texto: e.aviso })),
  };
}

function json(res, codigo, cuerpo) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(cuerpo));
}

async function leer(req) {
  let crudo = '';
  for await (const parte of req) {
    crudo += parte;
    if (crudo.length > 5_000_000) throw new Error('Solicitud demasiado grande.');
  }
  if (!crudo) return {};
  if ((req.headers['content-type'] ?? '').includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(crudo));
  try {
    return JSON.parse(crudo);
  } catch {
    throw new Error('El cuerpo de la solicitud no es JSON válido.');
  }
}

// Respuesta que llega desde afuera (WhatsApp, llamada o correo). Se asocia al contacto por
// teléfono o correo; si nadie la esperaba, queda igual registrada para que una persona la vea.
function respuestaExterna(remitente, texto, canal) {
  const digitos = String(remitente).replace(/\D/g, '');
  const c = estado.contactos.find((x) => x.id === remitente || (digitos.length >= 8 && x.telefono.replace(/\D/g, '').endsWith(digitos.slice(-9))) || (x.correo && x.correo.toLowerCase() === String(remitente).toLowerCase()));
  if (!c) {
    registrar('sistema', 'Mensaje de un remitente desconocido', `${remitente}: "${String(texto).slice(0, 200)}". No se asoció a ningún caso.`);
    return;
  }
  if (!recibirRespuesta(c.id, { texto: String(texto) })) {
    mensaje(null, c.id, 'entrante', String(texto), { canal, tipo: 'no_solicitado' });
    registrar(c.nombre, 'Escribió sin una consulta pendiente', 'Quedó en Mensajes para revisión del administrador.');
  }
}

let evaluando = false;
function correrEvaluacion(n) {
  if (evaluando) throw new Error('El banco de escenarios ya está corriendo.');
  evaluando = true;
  estado.evaluacion = { corriendo: true, escenarios: n };
  let salida = '';
  const hijo = spawn(process.execPath, [path.join(aqui, 'evaluacion.js'), String(n), '2026', '--json'], { env: { ...process.env, HOLGURA_MODO: 'guion' } });
  hijo.stdout.on('data', (d) => (salida += d));
  const fin = (error) => {
    if (!evaluando) return;
    evaluando = false;
    try {
      estado.evaluacion = error ? { error } : JSON.parse(salida.trim().split('\n').at(-1));
    } catch {
      estado.evaluacion = { error: 'El banco terminó sin un informe legible.' };
    }
    const ev = estado.evaluacion;
    registrar('sistema', 'Banco de escenarios', ev.error ?? `${ev.escenarios} escenarios: ${ev.total_fallos} chequeos fallidos.`);
  };
  hijo.on('error', (e) => fin(e.message));
  hijo.on('close', () => fin(null));
}

const RUTAS = {
  'POST /api/entrada/correo': (b) => recibirCorreo({ de: String(b.de ?? b.from ?? ''), asunto: String(b.asunto ?? b.subject ?? ''), texto: String(b.texto ?? b.text ?? '').slice(0, 20000) }),
  'POST /api/entrada/respuesta': (b) => respuestaExterna(b.contacto ?? b.de, b.texto, b.canal ?? 'correo'),
  'POST /api/pausa': (b) => {
    estado.pausado = Boolean(b.pausado);
    registrar(estado.obra.administrador, estado.pausado ? 'Pausó el agente' : 'Reanudó el agente', estado.pausado ? 'El agente deja de consultar y de proponer hasta que se reanude.' : '');
  },
  'POST /api/fallas': (b) => {
    if (!(b.clave in FALLAS)) throw new Error('Falla desconocida.');
    estado.fallas[b.clave] = Boolean(b.activa);
    registrar('demo', estado.fallas[b.clave] ? 'Provocó una falla' : 'Quitó una falla', FALLAS[b.clave] + '.');
  },
  'POST /api/importar': (b) => reiniciar(cargarObra({ programa: String(b.programa ?? ''), ordenes: String(b.ordenes ?? ''), contactos: String(b.contactos ?? ''), nombre: b.nombre, hoy: b.hoy })),
  'POST /api/evaluacion': (b) => correrEvaluacion(Math.min(500, Math.max(10, Number(b.n) || 100))),
  'POST /api/reiniciar': () => reiniciar(),
};

const RUTAS_CASO = {
  aprobar: (c, b) => {
    aprobar(c, b.mensajes ?? []).catch((e) => registrar('sistema', 'Error al comunicar', e.message, c.id));
  },
  reenviar: (c) => {
    reenviar(c).catch((e) => registrar('sistema', 'Error al reenviar', e.message, c.id));
  },
  rechazar: (c, b) => rechazar(c, String(b.motivo ?? '').slice(0, 500)),
  alternativa: (c, b) => elegirAlternativa(c, b.escenario),
  reanalizar: (c) => reanalizar(c),
  ajuste: (c, b) => {
    const texto = String(b.texto ?? '').trim().slice(0, 1000);
    if (!texto) throw new Error('Escribe el ajuste que quieres pedir.');
    pedirAjuste(c, texto);
  },
};

const DESCARGAS = {
  'programa.csv': () => programaCsv(estado),
  'programa.xml': () => programaMsProject(estado),
  'ordenes.csv': () => ordenesCsv(estado),
  'contactos.csv': () => contactosCsv(estado),
  'bitacora.json': () => JSON.stringify(estado.bitacora, null, 2),
  'trazas.json': () => JSON.stringify(estado.casos.map(({ id, titulo, estado: e, modo: m, pasos, evaluacion, decision, advertencias }) => ({ id, titulo, estado: e, modo: m, evaluacion, decision, advertencias, pasos })), null, 2),
};

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const clave = `${req.method} ${url.pathname}`;
  try {
    if (clave === 'GET /api/estado') return json(res, 200, vista());
    if (clave === 'GET /api/salud') return json(res, 200, { ok: true, modo: modo(), pausado: estado.pausado, casos_abiertos: estado.casos.filter((c) => ['analizando', 'pendiente_aprobacion', 'comunicando'].includes(c.estado)).length });

    const descarga = url.pathname.match(/^\/api\/exportar\/([\w.]+)$/);
    if (req.method === 'GET' && descarga && DESCARGAS[descarga[1]]) {
      const ext = path.extname(descarga[1]);
      res.writeHead(200, { 'Content-Type': { '.csv': 'text/csv; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.json': 'application/json; charset=utf-8' }[ext], 'Content-Disposition': `attachment; filename="holgura-${descarga[1]}"` });
      return res.end(DESCARGAS[descarga[1]]());
    }

    if (clave === 'GET /api/eventos') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('data: listo\n\n');
      const avisar = () => res.write('data: cambio\n\n');
      const latido = setInterval(() => res.write(': latido\n\n'), 25000);
      cambiosEstado.on('cambio', avisar);
      req.on('close', () => {
        clearInterval(latido);
        cambiosEstado.off('cambio', avisar);
      });
      return;
    }

    // Webhooks de Twilio: WhatsApp entrante y resultado de una llamada.
    if (clave === 'POST /api/entrada/whatsapp' || clave === 'POST /api/entrada/voz') {
      const b = await leer(req);
      const voz = clave.endsWith('voz');
      respuestaExterna(String(b.From ?? '').replace('whatsapp:', ''), b.Body ?? b.Digits ?? b.SpeechResult ?? '', voz ? 'llamada' : 'whatsapp');
      res.writeHead(200, { 'Content-Type': 'text/xml' });
      return res.end(voz ? '<Response><Say language="es-MX">Gracias. Quedó registrado.</Say></Response>' : '<Response/>');
    }

    if (RUTAS[clave]) {
      RUTAS[clave](await leer(req));
      notificar();
      return json(res, 200, { ok: true });
    }

    const m = url.pathname.match(/^\/api\/casos\/([\w-]+)\/(\w+)$/);
    if (req.method === 'POST' && m && RUTAS_CASO[m[2]]) {
      const c = buscarCaso(m[1]);
      if (!c) return json(res, 404, { error: 'Caso no encontrado.' });
      RUTAS_CASO[m[2]](c, await leer(req));
      notificar();
      return json(res, 200, { ok: true });
    }

    if (req.method === 'GET') {
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const archivo = path.resolve(publico, rel);
      if (archivo.startsWith(publico + path.sep) && fs.existsSync(archivo) && fs.statSync(archivo).isFile()) {
        res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
        return fs.createReadStream(archivo).pipe(res);
      }
    }
    json(res, 404, { error: 'No encontrado.' });
  } catch (e) {
    notificar();
    json(res, 400, { error: e.message });
  }
});

// Un error inesperado se registra; el servidor sigue atendiendo.
process.on('unhandledRejection', (e) => registrar('sistema', 'Error no controlado', String(e?.message ?? e)));
process.on('uncaughtException', (e) => registrar('sistema', 'Error no controlado', String(e?.message ?? e)));

recuperar();
const puerto = Number(process.env.PORT) || 3000;
servidor.listen(puerto, () => {
  console.log(`Holgura en http://localhost:${puerto}  ·  agente: ${modo()}${modo() === 'llm' ? ` (${modelo()})` : ' (sin LLM)'}  ·  canales: ${canalesReales() ? 'reales' : 'simulados'}`);
});
