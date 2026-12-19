// Robustez ante datos que no calzan: teléfonos mal dictados y unidades que no existen.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { normalizarTelefono, unidadInexistente } from "../src/dominio/validacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el dormitorio",
  urgencia: "media",
  datos_confirmados: true,
};

test("el teléfono chileno se acepta como se dicte y se guarda normalizado", () => {
  assert.equal(normalizarTelefono("987654321"), "+56 9 8765 4321");
  assert.equal(normalizarTelefono("+56 9 8765 4321"), "+56 9 8765 4321");
  assert.equal(normalizarTelefono("56-9-8765-4321"), "+56 9 8765 4321");
  assert.equal(normalizarTelefono("223456789"), "+56 2 2345 6789");
  assert.equal(normalizarTelefono("322123456"), "+56 32 212 3456");
  for (const malo of ["8765 4321", "98765432", "1234567890", "012345678", "nueve ocho siete", ""])
    assert.equal(normalizarTelefono(malo), null, malo);
});

test("registrar_reclamo pide de nuevo un teléfono inválido y guarda el válido normalizado", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const malo = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, telefono_contacto: "9 8765 432" },
    AHORA,
  );
  assert.equal(malo.ok, false);
  assert.match(aTexto(malo.para_decir), /dígito por dígito/);
  assert.equal((await agenda.estado(AHORA)).reclamos.length, 0);

  const bueno = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, telefono_contacto: "9 8765 4321" },
    AHORA,
  );
  assert.equal(bueno.ok, true);
  assert.equal((await agenda.estado(AHORA)).reclamos[0]?.telefono_contacto, "+56 9 8765 4321");
});

test("solicitar_contacto rechaza un teléfono incompleto", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const r = await ejecutarTool(
    "/tools/solicitar-contacto",
    agenda,
    { reclamo_id: "1001", telefono: "8765 4321" },
    AHORA,
  );
  assert.equal(r.ok, false);
  assert.match(aTexto(r.para_decir), /9 dígitos/);
});

test("una unidad que no existe en el proyecto se vuelve a preguntar con el rango válido", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const r = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, unidad: "depto 1294" },
    AHORA,
  );
  assert.equal(r.ok, false);
  assert.match(
    aTexto(r.para_decir),
    /no existe la unidad 1294 \(las unidades van del 101 al 2008\)/,
  );
  assert.equal((await agenda.estado(AHORA)).reclamos.length, 0);
  // Una casa del condominio sí existe; un proyecto sin lista de unidades acepta cualquier número.
  assert.equal(unidadInexistente(CATALOGO, "Condominio Los Robles, Chicureo", "casa 15"), null);
  assert.equal(unidadInexistente({}, "Otro", "depto 9999"), null);
});
