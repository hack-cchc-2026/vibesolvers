// La sala de demostración de / y las pantallas que muestra. La sala no simula nada: cada paso llama
// a la API real y se da por hecho con el estado del sistema, así que sus referencias tienen que existir.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { eventosDeTool } from "../src/dominio/trazar.ts";
import { ESCENARIOS_DEMO } from "../src/paginas/escenarios-demo.ts";
import { paginaDemo } from "../src/paginas/inicio.ts";
import { paginaProactivo } from "../src/paginas/proactivo.ts";
import { NOMBRE_ESCENARIO } from "../src/transporte/incidencias.ts";
import { vistaProactivo } from "../src/transporte/proactivo.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const SRC = join(import.meta.dirname, "..", "src");
/** El código que enruta: el Worker y sus archivos de rutas. */
const RUTAS = [
  join(SRC, "index.ts"),
  ...readdirSync(join(SRC, "transporte")).map((f) => join(SRC, "transporte", f)),
]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

/** Las áreas que aceptan acciones en POST /api/<área> (operacion-rutas.ts). */
const AREAS = [...(/const AREAS = \[([^\]]*)\]/.exec(RUTAS)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map(
  (m) => m[1],
);

test("/ trae la bienvenida y la sala con JS válido, y escapa el nombre de la inmobiliaria", () => {
  const html = paginaDemo("Inmobiliaria <Prueba>", "");
  const scripts = scriptsEnLinea(html);
  assert.ok(scripts.length > 0);
  for (const codigo of scripts) {
    assert.equal(errorDeSintaxis(codigo), "");
    assert.ok(!codigo.includes("${"));
  }
  assert.ok(!html.includes("Inmobiliaria <Prueba>"));
  // Sin agente configurado no se carga el widget de ElevenLabs.
  assert.ok(!html.includes("<elevenlabs-convai"));
  assert.ok(paginaDemo("Demo", "agente-1").includes('agent-id="agente-1"'));
  for (const e of ESCENARIOS_DEMO) assert.ok(html.includes(`href="#demo/${e.id}"`), e.id);
});

test("cada paso de un escenario apunta a pantallas, acciones y condiciones que existen", () => {
  const script = scriptsEnLinea(paginaDemo("Demo", "")).join("\n");
  for (const e of ESCENARIOS_DEMO) {
    const pantallas = new Set(e.perspectivas.map((p) => p.id));
    assert.equal(pantallas.size, e.perspectivas.length, e.id);
    for (const p of e.perspectivas) {
      const ruta = p.url.split("?")[0] ?? "";
      assert.ok(RUTAS.includes(`"${ruta}"`), `${e.id}: el Worker no sirve ${ruta}`);
    }
    for (const p of e.pasos) {
      const donde = `${e.id}, «${p.titulo}»`;
      assert.ok(pantallas.has(p.perspectiva), donde);
      if (p.segunda) assert.ok(pantallas.has(p.segunda), donde);
      if (p.listo) assert.ok(script.includes(`  ${p.listo}: () =>`), `${donde}: ${p.listo}`);
      if (!p.accion) continue;
      assert.ok(p.listo, `${donde}: una acción necesita cómo saber que terminó`);
      assert.ok(AREAS.includes(p.accion.api.replace("/api/", "")), `${donde}: ${p.accion.api}`);
      if (p.accion.api === "/api/incidentes" && p.accion.cuerpo.accion === "simular")
        assert.ok(NOMBRE_ESCENARIO[p.accion.cuerpo.escenario ?? ""], donde);
    }
  }
});

test("la traza dice que la hora preferida quedó anotada, sin dar por consultada la agenda", () => {
  const eventos = eventosDeTool(
    "/tools/buscar-disponibilidad",
    { reclamo: "1001", preferencia_horario: "mañana" },
    { ok: true, preferencia_anotada: true, opciones: [] },
  );
  assert.deepEqual(
    eventos.map((e) => e.actor),
    ["agente_ia", "sistema"],
  );
  assert.match(eventos[1]?.resumen ?? "", /anotada.*no se reserva/);
});

test("/proactivo se arma con JS válido, con pronóstico y sin respuesta del proveedor", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = await new Gobernanza(almacen).estado();
  for (const escenario of ["lluvia_pronosticada", "proveedor_caido"] as const) {
    const html = paginaProactivo("Inmobiliaria Demo", {
      gobernanza,
      vista: await vistaProactivo(almacen, AHORA, escenario, "Inmobiliaria Demo"),
      relojLocal: "2026-12-18T15:00",
      tareas: [],
    });
    for (const codigo of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(codigo), "");
    assert.ok(html.includes("Edificio Mirador Ñuñoa"));
  }
});
