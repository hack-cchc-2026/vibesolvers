// La página de inicio (/) y lo que muestran las pantallas del demo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { eventosDeTool } from "../src/dominio/trazar.ts";
import { paginaDemo } from "../src/paginas/inicio.ts";
import { paginaProactivo } from "../src/paginas/proactivo.ts";
import { vistaProactivo } from "../src/transporte/proactivo.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, modulosEnLinea, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const SRC = join(import.meta.dirname, "..", "src");
/** El código que enruta: el Worker y sus archivos de rutas. */
const RUTAS = [
  join(SRC, "index.ts"),
  ...readdirSync(join(SRC, "transporte")).map((f) => join(SRC, "transporte", f)),
]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

test("/ trae la bienvenida con JS válido, y escapa el nombre de la inmobiliaria", () => {
  const html = paginaDemo("Inmobiliaria <Prueba>", "");
  // El faro de partículas va como módulo; no quedan scripts clásicos sin revisar.
  const modulos = modulosEnLinea(html);
  assert.equal(modulos.length, 1);
  for (const codigo of [...scriptsEnLinea(html), ...modulos]) {
    assert.equal(errorDeSintaxis(codigo, modulos.includes(codigo)), "");
    assert.ok(!codigo.includes("${"));
  }
  assert.ok(!html.includes("Inmobiliaria <Prueba>"));
  // Ni con agente configurado hay widget de ElevenLabs: toda llamada entra por /llamada.
  assert.ok(!html.includes("<elevenlabs-convai"));
  assert.ok(!paginaDemo("Demo", "agente-1").includes("elevenlabs-convai"));
  // La demo se recorre en los paneles reales: no queda la sala guiada.
  assert.ok(!html.includes("#demo/"));
});

test("cada enlace de / lleva a una página que el Worker sirve", () => {
  const html = paginaDemo("Demo", "");
  const rutas = new Set([...html.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1] ?? ""));
  assert.ok(rutas.size > 5);
  for (const ruta of rutas) if (ruta !== "/") assert.ok(RUTAS.includes(`"${ruta}"`), ruta);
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
