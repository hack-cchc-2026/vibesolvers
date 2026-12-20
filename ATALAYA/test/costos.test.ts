import { test } from "node:test";
import assert from "node:assert/strict";
import {
  costoLlm,
  costoVoz,
  costoFicha,
  estimarTokensLlm,
  leerPrecios,
  PRECIOS_POR_DEFECTO,
  resumirCostos,
} from "../src/dominio/costos.ts";
import type { Evento } from "../src/dominio/traza.ts";

const P = PRECIOS_POR_DEFECTO;

test("PRECIOS reemplaza solo los campos conocidos y válidos", () => {
  assert.deepEqual(leerPrecios(undefined), P);
  assert.deepEqual(leerPrecios("no es json"), P);
  const p = leerPrecios(
    JSON.stringify({
      voz_usd_por_minuto: 0.08,
      llm_usd_por_millon_salida: -3,
      otro: 1,
      clp_por_usd: "x",
    }),
  );
  assert.equal(p.voz_usd_por_minuto, 0.08);
  assert.equal(p.llm_usd_por_millon_salida, P.llm_usd_por_millon_salida);
  assert.equal(p.clp_por_usd, P.clp_por_usd);
  assert.ok(!("otro" in p));
});

test("costo de voz por minuto, de LLM por token y de la ficha en vivo por token", () => {
  const voz = costoVoz(150, { ...P, voz_usd_por_minuto: 0.1 });
  assert.equal(voz.usd, 0.25);
  assert.match(voz.detalle, /2\.5 min/);
  const llm = costoLlm(
    1_000_000,
    100_000,
    { ...P, llm_usd_por_millon_entrada: 2, llm_usd_por_millon_salida: 10 },
    "medido",
  );
  assert.equal(llm.usd, 3);
  const ficha = costoFicha(
    { llamadas: 2, entrada: 1_000_000, salida: 100_000 },
    { ...P, ficha_usd_por_millon_entrada: 0.1, ficha_usd_por_millon_salida: 0.5 },
  );
  // 1 millón de entrada a US$0,10 + 100 mil de salida a US$0,50 el millón = US$0,15
  assert.ok(Math.abs(ficha.usd - 0.15) < 1e-12);
  assert.equal(ficha.concepto, "ficha");
});

test("sin medición, el LLM relee el prompt y la conversación en cada turno del agente", () => {
  const turnos = [
    { rol: "agente" as const, texto: "a".repeat(40) }, // 10 tokens
    { rol: "cliente" as const, texto: "b".repeat(80) }, // 20
    { rol: "agente" as const, texto: "c".repeat(40) }, // 10
  ];
  // Turno 1: 100 de prompt; turno 2: 100 + 30 de historia.
  assert.deepEqual(estimarTokensLlm(turnos, 100), { entrada: 230, salida: 20 });
});

function evento(e: Partial<Evento>): Evento {
  return {
    id: "EVT-0",
    hora: "2026-12-18T18:00:00Z",
    reclamo_id: null,
    conversacion_id: null,
    actor: "sistema",
    tipo: "costo",
    resumen: "",
    regla: null,
    disparado_por: null,
    datos: {},
    costo: null,
    ...e,
  };
}

test("totales por reclamo, por día (hora de Chile) y por reclamo resuelto", () => {
  const voz = (usd: number) => ({ concepto: "voz" as const, usd, detalle: "" });
  const r = resumirCostos([
    evento({ reclamo_id: "REC-1", costo: voz(0.3) }),
    evento({ reclamo_id: "REC-1", tipo: "visita_agendada" }),
    evento({ reclamo_id: "REC-2", costo: { concepto: "llm", usd: 0.1, detalle: "" } }),
    evento({
      reclamo_id: "REC-3",
      tipo: "reclamo_registrado",
      datos: { resuelto_en_llamada: true },
    }),
    // 01:00 UTC del sábado = 22:00 del viernes en Chile.
    evento({ hora: "2026-12-19T01:00:00Z", costo: voz(0.2) }),
  ]);
  assert.equal(r.total_usd, 0.6);
  assert.deepEqual(r.por_concepto, { voz: 0.5, llm: 0.1, ficha: 0 });
  assert.equal(r.reclamos, 3);
  assert.equal(r.reclamos_resueltos, 2);
  assert.equal(r.por_reclamo_resuelto_usd, 0.3);
  assert.equal(r.sin_reclamo_usd, 0.2);
  assert.deepEqual(r.por_dia, [{ dia: "2026-12-18", total_usd: 0.6 }]);
  assert.deepEqual(
    r.por_reclamo.map((f) => [f.reclamo_id, f.total_usd, f.resuelto]),
    [
      ["REC-1", 0.3, true],
      ["REC-2", 0.1, false],
      ["REC-3", 0, true],
    ],
  );
  assert.equal(resumirCostos([]).por_reclamo_resuelto_usd, null);
});
