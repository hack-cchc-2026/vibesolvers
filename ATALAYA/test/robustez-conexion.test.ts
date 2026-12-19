// Conexión inestable en /agenda, /llamada y /tecnico: el script compartido (SCRIPT_CONEXION) se
// corre en Node con un fetch que falla, y el Durable Object ignora los eventos repetidos.

import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { LlamadaEnVivo } from "../src/dominio/llamada.ts";
import { SCRIPT_CONEXION } from "../src/paginas/conexion-script.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

interface Navegador {
  aviso: () => { hidden: boolean; textContent: string } | undefined;
  enviados: string[];
  esperas: number[];
  red: { arriba: boolean };
  correr: () => Promise<void>;
  contexto: Record<string, unknown>;
}

/** Un navegador de mentira: document con body, fetch que falla mientras la red está abajo, y un
 * setTimeout que guarda las esperas y las corre cuando la prueba avanza el reloj. */
function navegador(): Navegador {
  const elementos: { hidden: boolean; textContent: string }[] = [];
  const timers: (() => void)[] = [];
  const esperas: number[] = [];
  const enviados: string[] = [];
  const red = { arriba: false };
  const contexto: Record<string, unknown> = {
    document: {
      createElement: () => ({
        hidden: false,
        textContent: "",
        style: {},
        setAttribute: () => undefined,
      }),
      body: { append: (e: { hidden: boolean; textContent: string }) => elementos.push(e) },
    },
    window: { addEventListener: () => undefined },
    fetch: (_url: string, opciones: { body: string }) => {
      if (!red.arriba) return Promise.reject(new TypeError("Failed to fetch"));
      enviados.push(opciones.body);
      return Promise.resolve({ status: 200, ok: true, json: () => Promise.resolve({}) });
    },
    setTimeout: (fn: () => void, ms: number) => {
      esperas.push(ms);
      timers.push(fn);
    },
    Math,
    JSON,
    Promise,
  };
  runInNewContext(SCRIPT_CONEXION, contexto);
  const correr = async () => {
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    const pendientes = timers.splice(0);
    for (const t of pendientes) t();
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  };
  return { aviso: () => elementos[0], enviados, esperas, red, correr, contexto };
}

test("sin red, la consulta periódica avisa «reconectando…» y espera cada vez más (hasta 10 s)", async () => {
  const b = navegador();
  runInNewContext(
    "repetirConReconexion(() => fetch('/api/agenda', {}).then(() => true), 1000)",
    b.contexto,
  );
  for (let i = 0; i < 6; i++) await b.correr();
  assert.equal(b.aviso()?.hidden, false);
  assert.match(b.aviso()?.textContent ?? "", /Sin conexión · reconectando…/);
  assert.deepEqual(b.esperas.slice(0, 6), [1000, 2000, 4000, 8000, 10000, 10000]);
  // Vuelve la red: el aviso se va y la consulta sigue cada 1 s.
  b.red.arriba = true;
  await b.correr();
  await b.correr();
  assert.equal(b.aviso()?.hidden, true);
  assert.equal(b.esperas.at(-1), 1000);
});

test("lo que se envía sin red queda en cola y llega completo y en orden al volver", async () => {
  const b = navegador();
  runInNewContext(
    "enviarSeguro('/api/llamada', { n: 1, tipo: 'inicio' }); enviarSeguro('/api/llamada', { n: 2, tipo: 'mensaje' }); enviarSeguro('/api/llamada', { n: 3, tipo: 'mensaje' });",
    b.contexto,
  );
  await b.correr();
  await b.correr();
  assert.equal(b.enviados.length, 0);
  assert.match(b.aviso()?.textContent ?? "", /\(3 por enviar\)/);
  b.red.arriba = true;
  for (let i = 0; i < 4; i++) await b.correr();
  assert.deepEqual(
    b.enviados.map((e) => (JSON.parse(e) as { n: number }).n),
    [1, 2, 3],
  );
  assert.equal(b.aviso()?.hidden, true);
});

test("el Durable Object ignora una frase o un inicio repetidos (un reintento que sí había llegado)", async () => {
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  await vivo.evento({ llamada_id: "a", tipo: "inicio", n: 1 }, AHORA);
  const frase = { llamada_id: "a", tipo: "mensaje", fuente: "user", texto: "Hola", n: 2 };
  assert.equal((await vivo.evento(frase, AHORA)).ok, true);
  const repetida = await vivo.evento(frase, AHORA);
  assert.ok(repetida.ok);
  assert.equal(repetida.extraer, false);
  // El inicio reintentado no borra lo que ya se dijo.
  await vivo.evento({ llamada_id: "a", tipo: "inicio", n: 1 }, AHORA);
  await vivo.evento({ ...frase, texto: "¿Aló?", n: 3 }, AHORA);
  assert.deepEqual(
    (await vivo.actual())?.mensajes.map((m) => m.texto),
    ["Hola", "¿Aló?"],
  );
  // Sin número (un cliente viejo), cada frase se guarda como antes.
  await vivo.evento({ llamada_id: "a", tipo: "mensaje", fuente: "ai", texto: "Sí" }, AHORA);
  assert.equal((await vivo.actual())?.mensajes.length, 3);
});
