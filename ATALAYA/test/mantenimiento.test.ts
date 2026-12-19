// Mantenimiento: /salud responde sin datos de nadie y el respaldo completo es solo de la jefatura.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { respaldo, salud } from "../src/transporte/mantenimiento.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

test("salud: modo, catálogo, pausa global y próxima tarea, sin datos personales", async () => {
  const almacen = almacenEnMemoria();
  const s = await salud(almacen, "demo", null, AHORA);
  assert.deepEqual(s, {
    ok: true,
    hora: AHORA.toISOString(),
    modo: "demo",
    catalogo: "demo",
    pausa_global: false,
    proxima_tarea: null,
  });
  const g = new Gobernanza(almacen);
  await g.pausar("jefatura", { alcance: "global", motivo: "mantención" }, AHORA);
  const pausada = await salud(almacen, "importado", AHORA.getTime() + 60_000, AHORA);
  assert.equal(pausada.pausa_global, true);
  assert.equal(pausada.catalogo, "importado");
  assert.equal(pausada.proxima_tarea, "2026-12-18T18:01:00.000Z");
});

test("respaldo: solo la jefatura, con todas las claves y quién lo pidió", () => {
  const datos = new Map<string, unknown>([
    ["reclamos", [{ id: "REC-1001" }]],
    ["gobernanza", { modo: "piloto" }],
  ]);
  const negado = respaldo("ejecutivo", datos, AHORA);
  assert.match(negado.ok ? "" : negado.error, /no puede exportar respaldo/);
  assert.equal(respaldo("", datos, AHORA).ok, false);
  const ok = respaldo("jefatura", datos, AHORA);
  if (!ok.ok) assert.fail(ok.error);
  const r = ok.respaldo;
  assert.equal(r.formato, "atalaya-respaldo-v1");
  assert.equal(r.claves, 2);
  assert.equal(r.por, "jefatura");
  assert.deepEqual(r.datos.reclamos, [{ id: "REC-1001" }]);
});
