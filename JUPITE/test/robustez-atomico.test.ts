// Atomicidad: si el storage falla a mitad de una operación, no queda un reclamo, una visita o
// una llamada al técnico a medias (ni un número correlativo gastado sin lo que numera).

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { desdeLocal } from "../src/dominio/tiempo.ts";
import type { Almacen } from "../src/dominio/tipos.ts";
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

/** Un almacén cuya próxima escritura (put o guardar) falla una vez, cuando se lo pide la prueba. */
function almacenQueFalla(): Almacen & { fallarProxima(): void } {
  const base = almacenEnMemoria();
  let fallar = false;
  const quizas = <T>(fn: () => Promise<T>): Promise<T> => {
    if (!fallar) return fn();
    fallar = false;
    return Promise.reject(new Error("el storage se cayó"));
  };
  return {
    get: (k) => base.get(k),
    put: (k, v) => quizas(() => base.put(k, v)),
    guardar: (e) => quizas(() => base.guardar?.(e) ?? Promise.resolve()),
    fallarProxima: () => {
      fallar = true;
    },
  };
}

test("si falla la escritura del reclamo no se gasta el número ni queda nada a medias", async () => {
  const almacen = almacenQueFalla();
  const agenda = new Agenda(almacen, CATALOGO);
  almacen.fallarProxima();
  await assert.rejects(agenda.registrarReclamo(RECLAMO, AHORA));
  assert.equal((await agenda.estado(AHORA)).reclamos.length, 0);
  // Antes el número se guardaba aparte: el siguiente salía REC-1002.
  assert.equal((await agenda.registrarReclamo(RECLAMO, AHORA)).id, "REC-1001");
});

test("si falla la escritura de la visita, el contacto o la llamada al técnico, se puede repetir limpio", async () => {
  const almacen = almacenQueFalla();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  const reclamo = await agenda.registrarReclamo(RECLAMO, AHORA);
  const inicio = desdeLocal(2026, 12, 21, 9).toISOString();

  almacen.fallarProxima();
  await assert.rejects(agenda.agendar("1001", "jorge", inicio, AHORA));
  assert.equal((await agenda.agendar("1001", "jorge", inicio, AHORA)).visita.id, "VIS-501");

  almacen.fallarProxima();
  await assert.rejects(agenda.solicitarContacto("1001", { telefono: "987654321" }, AHORA));
  const { contacto } = await agenda.solicitarContacto("1001", { telefono: "987654321" }, AHORA);
  assert.equal(contacto.id, "CON-301");

  const [tecnico] = CATALOGO.equipo;
  assert.ok(tecnico);
  const datos = { tecnico, reclamo, inicio: new Date(inicio), agente: "Javi" };
  almacen.fallarProxima();
  await assert.rejects(consultas.crear(datos, AHORA));
  assert.equal((await consultas.crear(datos, AHORA)).id, "TEL-1");
  assert.equal((await consultas.lista(AHORA)).length, 1);
});
