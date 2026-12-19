// Idempotencia: un reintento de una tool (de ElevenLabs, o del agente porque la respuesta tardó)
// no crea dos reclamos, dos visitas, dos contactos ni corta la llamada al técnico en curso.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { desdeLocal } from "../src/dominio/tiempo.ts";
import { ejecutarTool, iniciarConfirmacion, terminarConfirmacion } from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const mas = (s: number) => new Date(AHORA.getTime() + s * 1000);
const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el dormitorio",
  urgencia: "media",
  datos_confirmados: true,
  conversation_id: "conv_1",
};

test("registrar_reclamo repetido en la misma conversación devuelve el mismo reclamo", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const a = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO, AHORA);
  // El agente lo vuelve a llamar con otras palabras y la unidad dicha distinto.
  const b = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, unidad: "1204", descripcion: "Humedad en la pieza" },
    mas(30),
  );
  assert.equal(a.reclamo_id, "REC-1001");
  assert.equal(b.reclamo_id, "REC-1001");
  assert.equal(b.repetido, true);
  assert.match(aTexto(b.para_decir), /ya estaba registrado/);
  assert.equal((await agenda.estado(AHORA)).reclamos.length, 1);

  // Otro problema en la misma llamada, u otra conversación, sí crean un reclamo nuevo.
  const otroProblema = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, categoria: "electrico", descripcion: "Enchufe del living sin luz" },
    mas(60),
  );
  const otraLlamada = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, conversation_id: "conv_2" },
    mas(90),
  );
  assert.equal(otroProblema.reclamo_id, "REC-1002");
  assert.equal(otraLlamada.reclamo_id, "REC-1003");
});

test("sin conversation_id (el modo prueba) cada registro crea un reclamo, como antes", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const sinConv = { ...RECLAMO, conversation_id: "" };
  await ejecutarTool("/tools/registrar-reclamo", agenda, sinConv, AHORA);
  await ejecutarTool("/tools/registrar-reclamo", agenda, sinConv, AHORA);
  assert.equal((await agenda.estado(AHORA)).reclamos.length, 2);
});

test("agendar la misma visita dos veces deja una sola, con el mismo id", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const inicio = desdeLocal(2026, 12, 21, 9).toISOString();
  const body = { reclamo_id: "1001", tecnico_id: "jorge", inicio, confirmado_por_cliente: true };
  const a = await ejecutarTool("/tools/agendar-visita", agenda, body, AHORA);
  const b = await ejecutarTool("/tools/agendar-visita", agenda, body, mas(20));
  assert.equal(a.visita_id, b.visita_id);
  assert.equal(b.reagendada, false);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 1);
});

test("pedir el mismo contacto dos veces deja uno solo, con el mismo id", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const body = { reclamo_id: "1001", telefono: "987654321", motivo: "ningún horario le sirve" };
  const a = await ejecutarTool("/tools/solicitar-contacto", agenda, body, AHORA);
  const b = await ejecutarTool("/tools/solicitar-contacto", agenda, body, mas(20));
  assert.equal(a.contacto_id, b.contacto_id);
  assert.equal((await agenda.estado(AHORA)).contactos.length, 1);
});

test("un reintento de agendar_visita mientras suena el teléfono del técnico no corta esa llamada", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  await consultas.enLinea("jorge", AHORA); // /tecnico abierto: contesta una persona
  const inicio = desdeLocal(2026, 12, 21, 9).toISOString();
  const body = { reclamo_id: "1001", tecnico_id: "jorge", inicio, confirmado_por_cliente: true };

  const primero = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(primero.ok);
  await consultas.responder(primero.consulta.id, "contestar", mas(3));
  // ElevenLabs reintenta la tool: antes creaba TEL-2 y dejaba TEL-1 «sin respuesta».
  const reintento = await iniciarConfirmacion(agenda, consultas, body, mas(5), "Javi");
  assert.ok(reintento.ok);
  assert.equal(reintento.consulta.id, primero.consulta.id);
  await consultas.responder(primero.consulta.id, "puedo", mas(8));

  const c = await consultas.consulta(primero.consulta.id, mas(9));
  assert.equal(c?.estado, "aceptada");
  assert.ok(c);
  const r1 = await terminarConfirmacion(agenda, c, body, mas(9));
  const r2 = await terminarConfirmacion(agenda, c, body, mas(10));
  assert.equal(r1.ok, true);
  assert.equal(r1.visita_id, r2.visita_id);
  assert.equal((await consultas.lista(mas(10))).length, 1);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 1);

  // Si el técnico ya no contestó, un reintento sí vuelve a llamar.
  await agenda.registrarReclamo({ ...RECLAMO, unidad: "depto 305", conversation_id: "c3" }, AHORA);
  const otra = { ...body, reclamo_id: "1002", inicio: desdeLocal(2026, 12, 21, 11).toISOString() };
  await consultas.enLinea("jorge", mas(20));
  const x = await iniciarConfirmacion(agenda, consultas, otra, mas(20), "Javi");
  assert.ok(x.ok);
  await consultas.responder(x.consulta.id, "rechazar", mas(21));
  const y = await iniciarConfirmacion(agenda, consultas, otra, mas(30), "Javi");
  assert.ok(y.ok);
  assert.notEqual(y.consulta.id, x.consulta.id);
});
