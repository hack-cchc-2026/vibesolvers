// Aviso de mantención y garantía por vencer: avisa solo dentro del plazo, junta todo en un solo
// aviso por unidad, respeta las exclusiones con motivo, no insiste con partidas ya vencidas y deja
// una campaña por edificio que la jefatura aprueba.

import { test } from "node:test";
import assert from "node:assert/strict";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import {
  garantiasPorVencer,
  mantencionesDelPeriodo,
  planificarAviso,
  proximaMantencion,
  sumarMeses,
  type ContextoAviso,
  type PartidaAviso,
  type UnidadAviso,
} from "../src/dominio/mantencion.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import { aplicarProactivo, aprobarCampana, vistaProactivo } from "../src/transporte/proactivo.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T15:00:00Z"); // viernes 12:00 en Chile
const UNIDAD: UnidadAviso = {
  proyecto: "P",
  unidad: "1104",
  recepcion: "2023-03-10",
  entrega: "2024-01-15",
};
const PARTIDAS: PartidaAviso[] = [
  {
    id: "g",
    nombre: "Grifería",
    tipo: "instalaciones",
    mantencion: "limpiar aireadores",
    cadaMeses: 6,
  },
  { id: "p", nombre: "Pinturas", tipo: "terminaciones", mantencion: "repintar", cadaMeses: 24 },
  {
    id: "i",
    nombre: "Impermeabilización",
    tipo: "instalaciones",
    mantencion: "limpiar canaletas",
    mes: 4,
  },
  { id: "e", nombre: "Estructura", tipo: "obra_gruesa" },
];
const PARAM = { dias_garantia: 60, dias_mantencion: 30 };
const OK: ContextoAviso = { autorizado: true, caso_en_curso: null, incidente_critico: false };

test("sumarMeses cruza el año y ajusta el último día del mes", () => {
  assert.equal(sumarMeses("2024-01-15", 6), "2024-07-15");
  assert.equal(sumarMeses("2024-08-31", 6), "2025-02-28");
  assert.equal(sumarMeses("2024-01-15", 36), "2027-01-15");
});

test("la garantía de terminaciones se avisa dentro del plazo y no antes", () => {
  const dentro = garantiasPorVencer(UNIDAD, "2026-12-18", 60);
  assert.deepEqual(
    dentro.map((g) => [g.tipo, g.vence, g.dias]),
    [["terminaciones", "2027-01-15", 28]],
  );
  assert.deepEqual(garantiasPorVencer(UNIDAD, "2026-10-01", 60), []);
  // Ya vencida: no se avisa.
  assert.deepEqual(garantiasPorVencer(UNIDAD, "2027-02-01", 60), []);
});

test("las mantenciones del período salen del aniversario de la inscripción o del mes fijo", () => {
  assert.equal(proximaMantencion(PARTIDAS[0]!, UNIDAD, "2026-12-18"), "2027-01-15");
  assert.equal(proximaMantencion(PARTIDAS[2]!, UNIDAD, "2026-12-18"), "2027-04-01");
  assert.equal(proximaMantencion(PARTIDAS[3]!, UNIDAD, "2026-12-18"), null);
  const lista = mantencionesDelPeriodo(UNIDAD, PARTIDAS, "2026-12-18", 30);
  assert.deepEqual(
    lista.map((m) => m.partida),
    ["Grifería"],
  );
  // Pinturas va cada 24 meses: tocó el 15-01-2026 y vuelve el 15-01-2028.
  assert.equal(proximaMantencion(PARTIDAS[1]!, UNIDAD, "2026-12-18"), "2028-01-15");
});

test("una partida con la garantía vencida no entra en el aviso de mantención", () => {
  const vieja: UnidadAviso = { ...UNIDAD, recepcion: "2019-08-20", entrega: "2019-10-15" };
  // Instalaciones (5 años) y terminaciones (3 años) ya vencieron.
  assert.deepEqual(mantencionesDelPeriodo(vieja, PARTIDAS, "2026-12-18", 365), []);
});

test("un solo aviso por unidad, con fechas y tareas del manual, sin prometer cobertura", () => {
  const plan = planificarAviso(UNIDAD, PARTIDAS, OK, PARAM, "Inmobiliaria X", AHORA);
  assert.ok(plan.accion === "avisar");
  assert.match(plan.mensaje, /Inmobiliaria X/);
  assert.match(plan.mensaje, /las terminaciones \(vence el 15-01-2027\)/);
  assert.match(plan.mensaje, /limpiar aireadores/);
  assert.doesNotMatch(plan.mensaje, /cubiert|cubre|garantizamos|gratis/i);
  assert.match(plan.motivo, /^Garantía de terminaciones vence en 28 días/);
});

test("exclusiones: sin contacto, rechazo, caso en curso e incidente crítico", () => {
  const motivo = (ctx: Partial<ContextoAviso>) => {
    const p = planificarAviso(UNIDAD, PARTIDAS, { ...OK, ...ctx }, PARAM, "X", AHORA);
    assert.equal(p.accion, "omitir");
    return p.motivo;
  };
  assert.match(motivo({ autorizado: null }), /Sin contacto autorizado/);
  assert.match(motivo({ autorizado: false }), /no ser contactado/);
  assert.match(motivo({ caso_en_curso: "REC-1001" }), /REC-1001/);
  assert.match(motivo({ incidente_critico: true }), /incidente crítico/);
});

test("sin nada que avisar, no hay aviso", () => {
  const p = planificarAviso(UNIDAD, PARTIDAS, OK, PARAM, "X", new Date("2026-08-20T15:00:00Z"));
  assert.equal(p.accion, "sin_aviso");
});

test("/proactivo en demo: avisa a las unidades autorizadas y omite al que pidió no ser contactado", async () => {
  const almacen = almacenEnMemoria();
  const v = await vistaProactivo(almacen, AHORA, "seco", "Inmobiliaria X");
  const plan = (u: string) =>
    v.avisos.find((a) => a.unidad.proyecto === "Edificio Mirador Ñuñoa" && a.unidad.unidad === u)
      ?.plan;
  assert.equal(plan("1104")?.accion, "avisar");
  assert.equal(plan("1004")?.accion, "omitir");
  assert.match(v.reglas.mantencion, /^aviso_mantencion@v1$/);
  // Las partidas del demo traen su período de mantención.
  assert.ok(DATOS_GARANTIA.partidas.some((p) => p.cadaMeses));
});

test("aplicar deja una campaña por edificio, sin duplicar, y la jefatura la aprueba", async () => {
  const almacen = almacenEnMemoria();
  const v = await vistaProactivo(almacen, AHORA, "seco", "Inmobiliaria X");
  await aplicarProactivo(almacen, "jefatura", {}, v);
  await aplicarProactivo(almacen, "jefatura", {}, v);
  const campanas = (await new Tareas(almacen).lista()).filter(
    (t) => t.tipo === "campana_mantencion",
  );
  assert.equal(campanas.length, 1);
  const c = campanas[0]!;
  assert.equal(c.datos.proyecto, "Edificio Mirador Ñuñoa");
  assert.match(String(c.datos.unidades), /1104/);
  assert.doesNotMatch(String(c.datos.unidades), /1004/);
  await assert.rejects(aprobarCampana(almacen, "ejecutivo", { id: c.id, motivo: "ok" }, AHORA));
  await aprobarCampana(almacen, "jefatura", { id: c.id, motivo: "Revisado" }, AHORA);
  const hecha = (await new Tareas(almacen).lista()).find((t) => t.id === c.id);
  assert.equal(hecha?.estado, "hecha");
});
