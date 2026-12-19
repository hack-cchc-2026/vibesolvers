// Workers AI (la ficha en vivo) caído o lento: no cuelga pedidos y la ficha lo registra.

import { test } from "node:test";
import assert from "node:assert/strict";
import { LlamadaEnVivo } from "../src/dominio/llamada.ts";
import { extraerNotas } from "../src/dominio/notas-ia.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const MENSAJES = [{ fuente: "user" as const, texto: "Hola, soy Ana", t: AHORA.toISOString() }];

test("si Workers AI no responde, extraerNotas falla al vencer el plazo en vez de colgarse", async () => {
  const colgada = { run: () => new Promise<unknown>(() => undefined) };
  const t = Date.now();
  await assert.rejects(extraerNotas(colgada, MENSAJES, 50), /Workers AI no respondió en 50 ms/);
  assert.ok(Date.now() - t < 1000);
});

test("si Workers AI responde a tiempo, la ficha sale igual que antes", async () => {
  const ai = { run: () => Promise.resolve({ response: '{"cliente": "Ana", "unidad": ""}' }) };
  assert.deepEqual(await extraerNotas(ai, MENSAJES, 50), { cliente: "Ana" });
});

test("la falla de la IA queda marcada en la llamada, sin borrar lo ya anotado, hasta que vuelve", async () => {
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  await vivo.evento({ llamada_id: "a", tipo: "inicio" }, AHORA);
  await vivo.evento({ llamada_id: "a", tipo: "mensaje", fuente: "user", texto: "Soy Ana" }, AHORA);
  await vivo.guardarNotas("a", 1, { cliente: "Ana" });
  await vivo.notasFallaron("a", AHORA);
  let l = await vivo.actual();
  assert.equal(l?.notasFallaron, AHORA.toISOString());
  assert.deepEqual(l.notas, { cliente: "Ana" });
  // Otra llamada no se toca; cuando la IA vuelve a responder, se limpia la marca.
  await vivo.notasFallaron("otra", AHORA);
  await vivo.evento({ llamada_id: "a", tipo: "mensaje", fuente: "ai", texto: "Hola Ana" }, AHORA);
  await vivo.guardarNotas("a", 2, { proyecto: "Edificio" });
  l = await vivo.actual();
  assert.equal(l?.notasFallaron, null);
  assert.deepEqual(l.notas, { cliente: "Ana", proyecto: "Edificio" });
});
