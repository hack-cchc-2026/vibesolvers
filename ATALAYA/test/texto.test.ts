import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarReclamoId } from "../src/dominio/agenda.ts";
import { aTexto, esVerdadero, texto } from "../src/dominio/texto.ts";

test("los campos del JSON se leen como texto: null y undefined son vacío", () => {
  assert.equal(aTexto(undefined), "");
  assert.equal(aTexto(null), "");
  assert.equal(aTexto(1204), "1204");
  assert.equal(aTexto(false), "false");
  assert.equal(texto("  depto 1204  "), "depto 1204");
  assert.equal(texto("abcdef", 3), "abc");
  assert.equal(texto("x".repeat(600)).length, 500);
});

test("un sí llega como booleano o como texto", () => {
  assert.equal(esVerdadero(true), true);
  assert.equal(esVerdadero("true"), true);
  for (const no of [false, "false", "sí", 1, null, undefined]) assert.equal(esVerdadero(no), false);
});

test("el número de reclamo se entiende como lo diga el agente", () => {
  assert.equal(normalizarReclamoId("REC-1001"), "REC-1001");
  assert.equal(normalizarReclamoId("1001"), "REC-1001");
  assert.equal(normalizarReclamoId(1001), "REC-1001");
  assert.equal(normalizarReclamoId("el mil uno"), null);
  assert.equal(normalizarReclamoId(undefined), null);
});
