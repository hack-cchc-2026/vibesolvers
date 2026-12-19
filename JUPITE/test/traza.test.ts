import { test } from "node:test";
import assert from "node:assert/strict";
import { datosMinimos, Traza } from "../src/dominio/traza.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

test("registrar numera los eventos y no modifica los anteriores, aunque pasen de un bloque", async () => {
  const traza = new Traza(almacenEnMemoria());
  for (let i = 0; i < 205; i++) {
    await traza.registrar({ actor: "sistema", tipo: "costo", resumen: `e${i}` }, AHORA);
  }
  const todos = await traza.todos();
  assert.equal(todos.length, 205);
  assert.deepEqual(
    todos.slice(0, 2).map((e) => [e.id, e.resumen]),
    [
      ["EVT-1", "e0"],
      ["EVT-2", "e1"],
    ],
  );
  assert.equal(todos.at(-1)?.id, "EVT-205");
});

test("los eventos no guardan datos personales ni valores anidados", () => {
  assert.deepEqual(
    datosMinimos({
      nombre_cliente: "Pedro",
      telefono_contacto: "+56 9 1234 5678",
      unidad: "depto 1204",
      urgencia: "alta",
      opciones: 3,
      ok: true,
      objeto: { a: 1 },
      infinito: Infinity,
      largo: "x".repeat(500),
    }),
    { urgencia: "alta", opciones: 3, ok: true, largo: "x".repeat(240) },
  );
});

test("un actor o tipo desconocido no entra tal cual, y un costo negativo se descarta", async () => {
  const traza = new Traza(almacenEnMemoria());
  const e = await traza.registrar(
    {
      actor: "hacker" as "sistema",
      tipo: "inventado" as "costo",
      resumen: "x",
      costo: { concepto: "voz", usd: -1, detalle: "" },
    },
    AHORA,
  );
  assert.equal(e.actor, "sistema");
  assert.equal(e.tipo, "error");
  assert.equal(e.costo, null);
});

test("cadena: cada evento lo dispara el anterior, y el primero la causa dada", async () => {
  const traza = new Traza(almacenEnMemoria());
  const raiz = await traza.registrar(
    { actor: "cliente", tipo: "llamada_iniciada", resumen: "llamó" },
    AHORA,
  );
  const [a, b, c] = await traza.cadena(
    [
      { actor: "agente_ia", tipo: "tool_llamada", resumen: "a" },
      { actor: "regla", tipo: "regla_aplicada", resumen: "b" },
      { actor: "sistema", tipo: "error", resumen: "c", disparado_por: raiz.id },
    ],
    AHORA,
    raiz.id,
  );
  assert.equal(a?.disparado_por, raiz.id);
  assert.ok(a);
  assert.equal(b?.disparado_por, a.id);
  assert.equal(c?.disparado_por, raiz.id);
});

test("vincular une los eventos de la conversación al reclamo, también por alias", async () => {
  const traza = new Traza(almacenEnMemoria());
  await traza.registrar(
    { actor: "cliente", tipo: "llamada_iniciada", resumen: "llamó", conversacion_id: "uuid-1" },
    AHORA,
  );
  await traza.registrar(
    { actor: "sistema", tipo: "costo", resumen: "voz", conversacion_id: "conv_el" },
    AHORA,
  );
  await traza.registrar(
    { actor: "sistema", tipo: "costo", resumen: "otro", conversacion_id: "x" },
    AHORA,
  );
  await traza.alias("conv_el", "uuid-1");
  await traza.vincular("uuid-1", "REC-1001");
  assert.deepEqual(
    (await traza.deReclamo("REC-1001")).map((e) => e.resumen),
    ["llamó", "voz"],
  );
  assert.equal(await traza.propia("conv_el"), "uuid-1");
  await traza.reiniciar();
  assert.deepEqual(await traza.todos(), []);
});
