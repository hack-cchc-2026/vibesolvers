// Claude (la ficha en vivo) caído o lento: no cuelga pedidos y la ficha lo registra.

import { test } from "node:test";
import assert from "node:assert/strict";
import { LlamadaEnVivo } from "../src/dominio/llamada.ts";
import { notasConClaude } from "../src/transporte/notas-claude.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const MENSAJES = [{ fuente: "user" as const, texto: "Hola, soy Ana", t: AHORA.toISOString() }];

test("si Claude no responde, la ficha falla al vencer el plazo en vez de colgarse", async () => {
  // Un fetch que solo termina cuando se aborta el pedido, como uno real colgado.
  const colgado: typeof fetch = (_u, init) =>
    new Promise((_, rechazar) => {
      init?.signal?.addEventListener("abort", () => {
        rechazar(new Error("abortado por plazo"));
      });
    });
  const t = Date.now();
  await assert.rejects(notasConClaude("k", MENSAJES, {}, colgado, 50), /abortado por plazo/);
  assert.ok(Date.now() - t < 1000);
});

test("si Claude responde a tiempo, la ficha sale con los campos dichos", async () => {
  const pedir: typeof fetch = () =>
    Promise.resolve(
      new Response(
        JSON.stringify({ content: [{ type: "text", text: '{"cliente": "Ana", "unidad": ""}' }] }),
      ),
    );
  assert.deepEqual(await notasConClaude("k", MENSAJES, {}, pedir, 50), { cliente: "Ana" });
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
