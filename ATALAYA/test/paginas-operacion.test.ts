// Las páginas de operación (/gobernanza, /constructora, /incidentes) se arman en el servidor y
// comparten un script embebido: tiene que ser JS válido y escapar lo que llega de los datos.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { paginaGobernanza } from "../src/paginas/gobernanza.ts";
import { vistaGobernanza } from "../src/transporte/operacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

test("/gobernanza muestra modo, pausas, reglas, permisos y bandeja, con JS válido", async () => {
  const almacen = almacenEnMemoria();
  await new Gobernanza(almacen).pausar(
    "jefatura",
    { alcance: "global", motivo: "<script>alert(1)</script>" },
    AHORA,
  );
  const html = paginaGobernanza("Inmobiliaria <Prueba>", await vistaGobernanza(almacen, AHORA));
  const scripts = scriptsEnLinea(html);
  assert.equal(scripts.length, 1);
  for (const codigo of scripts) {
    assert.equal(errorDeSintaxis(codigo), "");
    assert.ok(!codigo.includes("${"));
  }
  assert.ok(!html.includes("<script>alert(1)"));
  for (const texto of [
    "Modo demo",
    "Pausa global",
    "contacto_preventivo_conexion@v1",
    "Permisos por actor",
    "Bandeja de salida",
  ])
    assert.ok(html.includes(texto), texto);
});
