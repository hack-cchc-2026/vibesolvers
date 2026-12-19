// Holgura en Cloudflare: un Worker y UN Durable Object (ObraDO) que aloja la aplicación completa.
//
// - El Worker sirve public/ (Workers Static Assets) y manda /api/* al Durable Object.
// - ObraDO guarda el estado en su SQLite (almacen-do.js), atiende la API (src/api.js) y se
//   despierta solo con una alarma cuando vence una tarea programada (src/reloj.js).
// - email(): Cloudflare Email Routing entrega aquí los correos de la casilla de compras.
// - scheduled(): cron de respaldo cada 15 minutos por si una alarma no se disparó.

import './entorno.js'; // primero: puebla process.env antes de que se evalúe src/
import { DurableObject } from 'cloudflare:workers';
import { usarAlmacen, recuperar, vaciar, cambiosEstado } from '../src/estado.js';
import { usarDespertador, tic, proxima } from '../src/reloj.js';
import { reanudarCasos } from '../src/agente.js';
import { iniciarVigilancia } from '../src/vigilancia.js';
import { recibirEntrada } from '../src/entrada.js';
import { crearApi, json } from '../src/api.js';
import { CABECERAS_SEGURIDAD, CSP_PAGINA } from '../src/seguridad.js';
import { almacenDO } from './almacen-do.js';

const NOMBRE_OBRA = 'obra-principal'; // id fijo: una obra, un Durable Object
const obra = (env) => env.OBRA.get(env.OBRA.idFromName(NOMBRE_OBRA));

let oyente = null; // un solo oyente de cambios aunque el objeto se reconstruya en el mismo isolate

export class ObraDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.api = crearApi({ env: process.env, transporte: 'cloudflare' });
    let alarma; // última hora pedida: cada setAlarm cuenta como una fila escrita
    ctx.blockConcurrencyWhile(async () => {
      usarAlmacen(almacenDO(ctx.storage));
      await recuperar();
      reanudarCasos();
      iniciarVigilancia();
      usarDespertador((ms) => {
        if (ms === alarma) return;
        alarma = ms;
        (ms == null ? ctx.storage.deleteAlarm() : ctx.storage.setAlarm(Math.max(ms, Date.now() + 1000))).catch(() => (alarma = undefined));
      });
      await tic();
      await vaciar();
    });
    // Avisa a las pestañas conectadas por WebSocket (con hibernación: sin costo de duración mientras nadie habla).
    let pendiente = null;
    if (oyente) cambiosEstado.off('cambio', oyente);
    oyente = () => {
      pendiente ??= setTimeout(() => {
        pendiente = null;
        for (const ws of ctx.getWebSockets()) {
          try {
            ws.send('cambio');
          } catch {
            // pestaña cerrada
          }
        }
      }, 300);
    };
    cambiosEstado.on('cambio', oyente);
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api/eventos') {
      if (request.headers.get('upgrade') !== 'websocket') return json(404, { error: 'Usa WebSocket o sondeo.' });
      if (!(await this.api.identificar(request))) return json(401, { error: 'Inicia sesión para continuar.' });
      const [cliente, servidor] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(servidor);
      return new Response(null, { status: 101, webSocket: cliente });
    }
    const r = (await this.api.atender(request)) ?? json(404, { error: 'No encontrado.' });
    await vaciar();
    return r;
  }

  webSocketMessage(ws, m) {
    if (m === 'ping') ws.send('pong');
  }

  webSocketClose(ws, codigo) {
    try {
      ws.close(codigo === 1005 ? 1000 : codigo, 'adiós');
    } catch {
      // ya cerrado
    }
  }

  async alarm() {
    await tic();
    await vaciar();
  }

  /** RPC desde email(): el correo crudo (MIME) tal como llegó. */
  async correo(crudo, sobre = {}) {
    const r = await recibirEntrada({ formato: 'mime', cuerpo: crudo, crudo, cabeceras: { 'x-sobre-de': sobre.de ?? '', 'x-sobre-para': sobre.para ?? '' } });
    await vaciar();
    return r;
  }

  /** RPC desde scheduled(): ejecuta lo vencido. */
  async revisar() {
    const n = await tic();
    await vaciar();
    return { vencidas: n, proxima: proxima() };
  }
}

function conCabeceras(r) {
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries(CABECERAS_SEGURIDAD)) h.set(k, v);
  if ((h.get('content-type') ?? '').startsWith('text/html')) h.set('Content-Security-Policy', CSP_PAGINA);
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return obra(env).fetch(request);
    return conCabeceras(await env.ASSETS.fetch(request));
  },

  // Email Routing: dirige la casilla (p. ej. compras@tu-dominio) a este Worker.
  async email(message, env) {
    if (message.rawSize > 5_000_000) return message.setReject('Mensaje demasiado grande.');
    const crudo = await new Response(message.raw).text();
    try {
      await obra(env).correo(crudo, { de: message.from, para: message.to });
    } catch (e) {
      // No se rechaza: el remitente no tiene la culpa. Queda en el registro del Worker.
      console.error('No se pudo procesar el correo entrante:', e?.message ?? e);
    }
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(obra(env).revisar());
  },
};
