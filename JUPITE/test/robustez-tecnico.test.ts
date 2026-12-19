// El técnico no contesta, no puede, o la llamada se corta: se ofrece a otro del equipo a la
// misma hora, la llamada cortada no hace esperar al cliente y, si nadie confirma, se escala.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { desdeLocal } from "../src/dominio/tiempo.ts";
import {
  ejecutarTool,
  iniciarConfirmacion,
  terminarConfirmacion,
  terminarConHistorial,
} from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { CATALOGO_BASE as CATALOGO, almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const mas = (s: number) => new Date(AHORA.getTime() + s * 1000);
// Filtración: la atienden Jorge y Felipe.
const RECLAMO = {
  nombre_cliente: "Ana",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 305",
  categoria: "filtracion",
  descripcion: "Gotea el techo del baño",
  urgencia: "media",
  datos_confirmados: true,
};
const LUNES_9 = desdeLocal(2026, 12, 21, 9).toISOString();

async function preparar(telefono?: string) {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  await agenda.registrarReclamo({ ...RECLAMO, telefono_contacto: telefono }, AHORA);
  /** Llama al técnico con /tecnico abierto y lo hace actuar; devuelve lo que diría la tool. */
  const llamar = async (tecnico_id: string, t: number, acciones: [string, number][]) => {
    const body = { reclamo_id: "1001", tecnico_id, inicio: LUNES_9, confirmado_por_cliente: true };
    await consultas.enLinea(tecnico_id, mas(t));
    const r = await iniciarConfirmacion(agenda, consultas, body, mas(t), "Javi");
    assert.ok(r.ok);
    for (const [accion, dt] of acciones) {
      await consultas.enLinea(tecnico_id, mas(t + dt));
      await consultas.responder(r.consulta.id, accion, mas(t + dt));
    }
    const fin = mas(t + 20);
    const lista = await consultas.lista(fin);
    const c = lista.find((x) => x.id === r.consulta.id);
    assert.ok(c);
    return terminarConfirmacion(agenda, c, body, fin, lista);
  };
  return { agenda, consultas, llamar };
}

test("si el técnico no contesta, se ofrece a otro del equipo libre a esa misma hora", async () => {
  const { llamar } = await preparar();
  const r = await llamar("jorge", 0, [["rechazar", 3]]);
  assert.equal(r.ok, false);
  assert.equal(r.resultado_llamada_tecnico, "rechazada");
  const alternativa = r.alternativa as { tecnico_id: string; inicio: string } | null;
  assert.equal(alternativa?.tecnico_id, "felipe");
  assert.equal(alternativa.inicio, LUNES_9);
  assert.match(aTexto(r.para_decir), /Felipe Rojas.*misma hora.*tecnico_id felipe/);
});

test("si el segundo tampoco confirma, el caso se escala a la jefatura con un contacto registrado", async () => {
  const { agenda, llamar } = await preparar("987654321");
  await llamar("jorge", 0, [["rechazar", 3]]);
  const r = await llamar("felipe", 60, [
    ["contestar", 2],
    ["no_puedo", 5],
  ]);
  assert.equal(r.escalada, true);
  assert.match(aTexto(r.para_decir), /escalado: Carolina Muñoz, supervisora de postventa/);
  assert.doesNotMatch(aTexto(r.para_decir), /72|a más tardar|dentro de/);
  const [contacto] = (await agenda.estado(AHORA)).contactos;
  assert.equal(contacto?.tecnico_id, "carolina");
  assert.equal(contacto.escalado, true);
  assert.equal(contacto.telefono, "+56 9 8765 4321");
  assert.match(contacto.motivo, /^Escalado: 2 llamadas/);
});

test("sin teléfono, el escalamiento pide uno y solicitar_contacto con escalar lo deja a la jefatura", async () => {
  const { agenda, llamar } = await preparar();
  await llamar("jorge", 0, [["rechazar", 3]]);
  const r = await llamar("felipe", 60, [["rechazar", 2]]);
  assert.equal(r.escalada, true);
  assert.match(aTexto(r.para_decir), /escalar: true/);
  const c = await ejecutarTool(
    "/tools/solicitar-contacto",
    agenda,
    { reclamo_id: "1001", telefono: "912345678", motivo: "escalado", escalar: true },
    mas(100),
  );
  assert.equal(c.tecnico, "Carolina Muñoz");
  assert.equal(c.escalado, true);
});

test("si /tecnico se apaga a mitad de la llamada, se corta ahí y no espera los 35 segundos", async () => {
  const { agenda, consultas } = await preparar();
  const body = {
    reclamo_id: "1001",
    tecnico_id: "jorge",
    inicio: LUNES_9,
    confirmado_por_cliente: true,
  };
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  await consultas.responder(r.consulta.id, "contestar", mas(2));
  // El teléfono del técnico deja de avisar desde el segundo 2.
  assert.equal((await consultas.consulta(r.consulta.id, mas(9)))?.estado, "en_curso");
  const cortada = await consultas.consulta(r.consulta.id, mas(11));
  assert.equal(cortada?.estado, "sin_respuesta");
  assert.equal(cortada.respuesta, "(se cortó la llamada)");
});

test("terminarConHistorial (lo que usa el Durable Object) escala con las llamadas anteriores", async () => {
  const { agenda, consultas, llamar } = await preparar("987654321");
  await llamar("jorge", 0, [["rechazar", 3]]);
  const body = {
    reclamo_id: "1001",
    tecnico_id: "felipe",
    inicio: LUNES_9,
    confirmado_por_cliente: true,
  };
  await consultas.enLinea("felipe", mas(60));
  const r = await iniciarConfirmacion(agenda, consultas, body, mas(60), "Javi");
  assert.ok(r.ok);
  await consultas.responder(r.consulta.id, "rechazar", mas(62));
  const fin = await terminarConHistorial(agenda, consultas, r.consulta.id, body, mas(63));
  assert.equal(fin?.respuesta.escalada, true);
  assert.equal(await terminarConHistorial(agenda, consultas, "TEL-99", body, mas(63)), null);
});
