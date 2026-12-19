// Adaptador de Node: convierte la solicitud a Request, la atiende src/api.js y escribe la Response.
// Aquí queda solo lo propio de Node: SSE, archivos de public/, el banco de escenarios en un
// proceso aparte, el almacén en disco y el cierre ordenado. En Cloudflare: worker/index.js.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estado, cambiosEstado, recuperar, registrar, usarAlmacen, vaciar } from './estado.js';
import { almacenNode } from './almacen-node.js';
import { tic } from './reloj.js';
import { reanudarCasos, modo, modelo } from './agente.js';
import { iniciarVigilancia } from './vigilancia.js';
import { canalesReales } from './canales.js';
import { crearApi, json, TOPE_CUERPO } from './api.js';
import { CABECERAS_SEGURIDAD, CSP_PAGINA } from './seguridad.js';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const publico = path.resolve(aqui, '..', 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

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

const api = crearApi({ evaluar: correrEvaluacion, transporte: 'node' });

/** http.IncomingMessage -> Request. Corta la lectura si el cuerpo pasa el tope. */
async function aRequest(req) {
  const proto = req.headers['x-forwarded-proto'] ?? (req.socket.encrypted ? 'https' : 'http');
  const cabeceras = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (!k.startsWith(':')) for (const x of [v].flat()) cabeceras.append(k, x);
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const partes = [];
    let total = 0;
    for await (const p of req) {
      total += p.length;
      if (total > TOPE_CUERPO) throw Object.assign(new Error('Solicitud demasiado grande.'), { status: 413 });
      partes.push(p);
    }
    body = Buffer.concat(partes);
  }
  return new Request(`${proto}://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers: cabeceras, body });
}

async function escribir(res, r) {
  const cabeceras = Object.fromEntries([...r.headers].filter(([k]) => k !== 'set-cookie'));
  const cookies = r.headers.getSetCookie();
  if (cookies.length) cabeceras['set-cookie'] = cookies;
  res.writeHead(r.status, cabeceras);
  res.end(Buffer.from(await r.arrayBuffer()));
}

async function eventos(req, res, request) {
  if (!(await api.identificar(request))) return escribir(res, json(401, { error: 'Inicia sesión para continuar.' }));
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', ...CABECERAS_SEGURIDAD });
  res.write('data: listo\n\n');
  const avisar = () => res.write('data: cambio\n\n');
  const latido = setInterval(() => res.write(': latido\n\n'), 25000);
  cambiosEstado.on('cambio', avisar);
  req.on('close', () => {
    clearInterval(latido);
    cambiosEstado.off('cambio', avisar);
  });
}

function estatico(req, res, url) {
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const archivo = path.resolve(publico, rel);
  if (!archivo.startsWith(publico + path.sep) || !fs.existsSync(archivo) || !fs.statSync(archivo).isFile()) return false;
  const tipo = TIPOS[path.extname(archivo)] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store', ...CABECERAS_SEGURIDAD, ...(tipo.startsWith('text/html') ? { 'Content-Security-Policy': CSP_PAGINA } : {}) });
  fs.createReadStream(archivo).pipe(res);
  return true;
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const request = await aRequest(req);
    if (req.method === 'GET' && url.pathname === '/api/eventos') return await eventos(req, res, request);
    const r = await api.atender(request, { ip: req.socket.remoteAddress });
    if (r) return await escribir(res, r);
    if (req.method === 'GET' && estatico(req, res, url)) return;
    await escribir(res, json(404, { error: 'No encontrado.' }));
  } catch (e) {
    if (!res.headersSent) await escribir(res, json(e.status ?? 400, { error: e.message }));
    else res.end();
  }
});

// Un error inesperado se registra; el servidor sigue atendiendo.
process.on('unhandledRejection', (e) => registrar('sistema', 'Error no controlado', String(e?.message ?? e)));
process.on('uncaughtException', (e) => registrar('sistema', 'Error no controlado', String(e?.message ?? e)));

// Cierre ordenado: guarda el estado antes de salir.
let cerrando = false;
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, async () => {
    if (cerrando) return;
    cerrando = true;
    servidor.close();
    await vaciar();
    process.exit(0);
  });
}

usarAlmacen(almacenNode());
await recuperar();
reanudarCasos();
iniciarVigilancia();
await tic();
const puerto = Number(process.env.PORT) || 3000;
servidor.listen(puerto, () => {
  console.log(`Holgura en http://localhost:${puerto}  ·  agente: ${modo()}${modo() === 'llm' ? ` (${modelo()})` : ' (sin LLM)'}  ·  canales: ${canalesReales() ? 'reales' : 'simulados'}  ·  seguridad: ${api.seguridad.modo()}`);
});
