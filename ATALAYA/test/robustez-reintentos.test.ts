// El Durable Object se reinicia (deploy) a mitad de una llamada: se reintenta con un stub nuevo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { conReintentos, esReintentable, stubConReintentos } from "../src/transporte/reintentos.ts";

const sinEspera = () => Promise.resolve();
const reset = () =>
  Object.assign(new Error("Durable Object reset because its code was updated."), {
    retryable: true,
  });

test("solo se reintentan los errores que Cloudflare marca retryable (y no overloaded)", () => {
  assert.equal(esReintentable(reset()), true);
  assert.equal(
    esReintentable(Object.assign(new Error("x"), { retryable: true, overloaded: true })),
    false,
  );
  assert.equal(esReintentable(new Error("bug")), false);
  assert.equal(esReintentable("texto"), false);
});

test("un reinicio del DO se reintenta con un stub nuevo y la llamada responde", async () => {
  let creados = 0;
  let fallas = 1;
  const crear = () => {
    creados++;
    return {
      estado: (x: number) => {
        if (fallas-- > 0) return Promise.reject(reset());
        return Promise.resolve({ ok: true, x, stub: creados });
      },
    };
  };
  const avisos: number[] = [];
  const agenda = stubConReintentos(crear, {
    esperar: sinEspera,
    alReintentar: (_e, i) => avisos.push(i),
  });
  const r = await agenda.estado(7);
  assert.equal(r.ok, true);
  assert.equal(r.x, 7);
  assert.ok(r.stub > 1, "debió crear un stub nuevo después del error");
  assert.deepEqual(avisos, [1]);
});

test("un error que no es transitorio, o que se repite más de 3 veces, se propaga", async () => {
  let llamadas = 0;
  await assert.rejects(
    conReintentos(
      () => {
        llamadas++;
        return Promise.reject(new Error("bug"));
      },
      { esperar: sinEspera },
    ),
    /bug/,
  );
  assert.equal(llamadas, 1);
  llamadas = 0;
  await assert.rejects(
    conReintentos(
      () => {
        llamadas++;
        return Promise.reject(reset());
      },
      { esperar: sinEspera },
    ),
  );
  assert.equal(llamadas, 3);
});
