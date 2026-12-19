// Los datos del demo tienen que calzar entre sí: el guion de /llamada?prueba, el reclamo que
// registra, la visita que pide y el equipo que la atiende.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CATALOGO,
  EQUIPO,
  GUION,
  PROYECTOS,
  PROYECTOS_EN_TEXTO,
  RECLAMO_PRUEBA,
  VISITA_DEL_GUION,
} from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { primerNombre } from "../src/dominio/consultas.ts";
import { buscarProyecto } from "../src/dominio/proyectos.ts";
import { partesLocales } from "../src/dominio/tiempo.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

test("el equipo y los proyectos del demo están completos", () => {
  assert.equal(new Set(EQUIPO.map((t) => t.id)).size, EQUIPO.length);
  for (const t of EQUIPO) {
    assert.match(t.color, /^#[0-9a-f]{6}$/);
    assert.ok(t.dias.length > 0 && t.dias.every((d) => d >= 1 && d <= 6), t.id);
    assert.ok(t.especialidades.length > 0, t.id);
  }
  for (const p of PROYECTOS) {
    assert.ok(CATALOGO.direcciones[p], `falta la dirección de ${p}`);
    assert.equal(buscarProyecto(p, PROYECTOS), p);
  }
  // La página de inicio nombra los mismos proyectos.
  const nombrados = PROYECTOS_EN_TEXTO.split(/, | y /).map((p) => buscarProyecto(p, PROYECTOS));
  assert.deepEqual(nombrados, PROYECTOS);
});

test("el guion de /llamada?prueba registra su reclamo y agenda con quien nombra", async () => {
  const acciones = GUION.flatMap(([, , accion]) => (accion ? [accion] : []));
  assert.deepEqual(acciones, ["simular_reclamo", "simular_visita"]);
  const dicho = GUION.map(([, texto]) => texto).join("\n");
  assert.ok(dicho.includes(RECLAMO_PRUEBA.nombre_cliente));
  assert.ok(dicho.includes(RECLAMO_PRUEBA.unidad.replace(/\D/g, "")));

  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const registro = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO_PRUEBA, AHORA);
  assert.equal(registro.ok, true);

  // Lo mismo que hace AgendaDO.simularVisita con VISITA_DEL_GUION.
  const { fecha, preferencia, hora } = VISITA_DEL_GUION;
  const { opciones } = await agenda.disponibilidad("1001", preferencia, AHORA, { fecha });
  const opcion = opciones.find((o) => partesLocales(new Date(o.inicio)).hora === hora);
  assert.ok(opcion, "el día del guion tiene que tener la hora que elige el cliente");
  assert.match(opcion.cuando, new RegExp(`^el ${fecha} `));
  assert.ok(dicho.includes(`va ${primerNombre(opcion.tecnico)}`), opcion.tecnico);
});
