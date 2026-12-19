// Derivar a una persona: pide hablar con alguien, está fuera de alcance o el sistema falló.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Derivaciones, derivarAPersona } from "../src/dominio/derivaciones.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

test("derivar_a_persona registra una devolución de llamada sin prometer plazo, aunque no haya reclamo", async () => {
  const derivaciones = new Derivaciones(almacenEnMemoria());
  const r = await derivarAPersona(
    derivaciones,
    { telefono: "9 8765 4321", motivo: "pide hablar con la supervisora", conversation_id: "c1" },
    AHORA,
  );
  assert.equal(r.ok, true);
  assert.equal(r.derivacion_id, "DER-1");
  // El vencimiento queda para el seguimiento interno (72 h), no se le dice al cliente.
  assert.equal(r.seguimiento_interno_hasta, "2026-12-21T18:00:00.000Z");
  assert.match(aTexto(r.para_decir), /Quedó registrada la solicitud de devolución de llamada/);
  assert.match(aTexto(r.para_decir), /\+56 9 8765 4321/);
  assert.doesNotMatch(aTexto(r.para_decir), /72|a más tardar|lunes 21|dentro de/);
  const [d] = await derivaciones.lista();
  assert.equal(d?.plazo, "2026-12-21T18:00:00.000Z");
  assert.equal(d.reclamo_id, null);
  assert.equal(d.motivo, "pide hablar con la supervisora");
});

test("un reintento (misma conversación o mismo teléfono) no deja dos devoluciones", async () => {
  const derivaciones = new Derivaciones(almacenEnMemoria());
  const body = { telefono: "987654321", motivo: "x", conversation_id: "c1" };
  await derivarAPersona(derivaciones, body, AHORA);
  await derivarAPersona(derivaciones, { ...body, telefono: "+56 9 1111 2222" }, AHORA);
  await derivarAPersona(derivaciones, { ...body, conversation_id: "c2" }, AHORA);
  assert.equal((await derivaciones.lista()).length, 1);
});

test("sin teléfono válido no se registra y el agente lo vuelve a pedir", async () => {
  const derivaciones = new Derivaciones(almacenEnMemoria());
  for (const telefono of ["", "1234"]) {
    const r = await derivarAPersona(derivaciones, { telefono, motivo: "x" }, AHORA);
    assert.equal(r.ok, false);
    assert.match(aTexto(r.para_decir), /dígito por dígito/);
  }
  assert.equal((await derivaciones.lista()).length, 0);
});
