import { test } from "node:test";
import assert from "node:assert/strict";
import { Agenda, type Almacen } from "../src/agenda.ts";
import { Consultas } from "../src/consultas.ts";
import { iniciarConfirmacion, terminarConfirmacion } from "../src/tools.ts";

function almacenEnMemoria(): Almacen {
  const m = new Map<string, unknown>();
  return {
    get: async <T>(k: string) => structuredClone(m.get(k)) as T | undefined,
    put: async <T>(k: string, v: T) => void m.set(k, structuredClone(v)),
  };
}

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const mas = (s: number) => new Date(AHORA.getTime() + s * 1000);

const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el muro del baño que crece",
  urgencia: "media",
  datos_confirmados: true,
};

async function preparar() {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen);
  const consultas = new Consultas(almacen);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const [opcion] = (await agenda.disponibilidad("1001", "", AHORA)).opciones;
  assert.ok(opcion);
  const body = {
    reclamo_id: "1001",
    tecnico_id: opcion.tecnico_id,
    inicio: opcion.inicio,
    confirmado_por_cliente: true,
  };
  return { agenda, consultas, body };
}

test("sin /tecnico abierto, el técnico contesta solo y acepta", async () => {
  const { agenda, consultas, body } = await preparar();
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  assert.equal(r.consulta.simulada, true);
  assert.match(
    r.consulta.pregunta,
    /^Hola Jorge, te habla Javi, de postventa\. Estoy en línea con Pedro, de Edificio Mirador Ñuñoa, depto 1204/,
  );
  assert.match(
    r.consulta.pregunta,
    /¿Puedes ir mañana sábado 19 de diciembre a las 9 de la mañana\?$/,
  );
  assert.equal((await consultas.consulta(r.consulta.id, mas(2)))?.estado, "sonando");
  assert.equal((await consultas.consulta(r.consulta.id, mas(6)))?.estado, "en_curso");
  const final = await consultas.consulta(r.consulta.id, mas(11));
  assert.equal(final?.estado, "aceptada");
  assert.ok(final?.respuesta);
  // La visita se agenda recién con la respuesta del técnico.
  assert.equal((await agenda.estado(AHORA)).visitas.length, 0);
  const fin = await terminarConfirmacion(agenda, final, body, mas(11));
  assert.equal(fin.ok, true);
  assert.match(String(fin.para_decir), /Jorge confirmó por teléfono/);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 1);
});

test("con /tecnico abierto suena de verdad: contestar y «sí, puedo» agenda", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, mas(1), "Javi");
  assert.ok(r.ok);
  assert.equal(r.consulta.simulada, false);
  assert.equal((await consultas.consulta(r.consulta.id, mas(12)))?.estado, "sonando"); // no contesta solo
  await consultas.responder(r.consulta.id, "contestar", mas(13));
  const c = await consultas.responder(r.consulta.id, "puedo", mas(20));
  assert.equal(c?.estado, "aceptada");
  assert.ok(c);
  assert.equal((await terminarConfirmacion(agenda, c, body, mas(20))).ok, true);
});

test("si no contesta en 20 segundos no se agenda y el agente ofrece otra cosa", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("todos", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  const c = await consultas.consulta(r.consulta.id, mas(21));
  assert.equal(c?.estado, "sin_respuesta");
  assert.ok(c);
  const fin = await terminarConfirmacion(agenda, c, body, mas(21));
  assert.equal(fin.ok, false);
  assert.match(String(fin.para_decir), /Jorge no contestó/);
  assert.match(String(fin.para_decir), /72 horas/);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 0);
  // Contestar después de vencido no revive la llamada.
  assert.equal(
    (await consultas.responder(r.consulta.id, "contestar", mas(22)))?.estado,
    "sin_respuesta",
  );
});

test("«no puedo» bloquea esa hora para ese técnico", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  await consultas.responder(r.consulta.id, "contestar", mas(3));
  const c = await consultas.responder(
    r.consulta.id,
    "no_puedo",
    mas(8),
    "tiene otra visita; en la tarde sí podría",
  );
  assert.equal(c?.estado, "no_puede");
  assert.ok(c);
  const fin = await terminarConfirmacion(agenda, c, body, mas(8));
  assert.match(String(fin.para_decir), /a esa hora no puede/);
  assert.match(String(fin.para_decir), /Jorge dijo: «tiene otra visita; en la tarde sí podría»/);
  const { opciones } = await agenda.disponibilidad("1001", "", mas(9));
  assert.ok(!opciones.some((o) => o.inicio === body.inicio && o.tecnico_id === body.tecnico_id));
  const otra = await iniciarConfirmacion(agenda, consultas, body, mas(9), "Javi");
  assert.equal(otra.ok, false);
});

test("no llama al técnico si la persona no confirmó la hora", async () => {
  const { agenda, consultas, body } = await preparar();
  const r = await iniciarConfirmacion(
    agenda,
    consultas,
    { ...body, confirmado_por_cliente: false },
    AHORA,
    "Javi",
  );
  assert.equal(r.ok, false);
  assert.equal((await consultas.lista(AHORA)).length, 0);
});

test("rechazar la llamada mientras suena", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  assert.equal((await consultas.responder(r.consulta.id, "rechazar", mas(4)))?.estado, "rechazada");
  // «puedo» sin haber contestado no hace nada.
  assert.equal((await consultas.responder(r.consulta.id, "puedo", mas(5)))?.estado, "rechazada");
});

test("la conversación de voz con el técnico se guarda frase por frase, solo después de contestar", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  assert.equal(await consultas.mensaje(r.consulta.id, "ai", "Hola Jorge", mas(1)), false); // todavía suena
  await consultas.responder(r.consulta.id, "contestar", mas(2));
  assert.equal(await consultas.mensaje(r.consulta.id, "ai", "Hola Jorge, ¿puedes?", mas(3)), true);
  assert.equal(await consultas.mensaje(r.consulta.id, "tecnico", "Sí, dale, voy", mas(6)), true);
  const c = await consultas.responder(r.consulta.id, "puedo", mas(7), "Sí, dale, voy");
  assert.deepEqual(
    c?.dialogo.map((d) => d.fuente),
    ["ai", "tecnico"],
  );
  assert.equal(c?.respuesta, "Sí, dale, voy");
});

test("la llamada al técnico lleva la ficha de la visita: dirección, problema, lo revisado y teléfono", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen);
  const consultas = new Consultas(almacen);
  await agenda.registrarReclamo(
    {
      ...RECLAMO,
      telefono_contacto: "+56 9 8765 4321",
      diagnostico: "La mancha está seca; no hay filtración visible en la llave",
    },
    AHORA,
  );
  const [opcion] = (await agenda.disponibilidad("1001", "", AHORA)).opciones;
  assert.ok(opcion);
  const r = await iniciarConfirmacion(
    agenda,
    consultas,
    {
      reclamo_id: "1001",
      tecnico_id: opcion.tecnico_id,
      inicio: opcion.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
    "Javi",
  );
  assert.ok(r.ok);
  const d = r.consulta.detalle;
  assert.match(d, /mañana sábado 19 de diciembre a las 9 de la mañana/);
  assert.match(d, /Dirección: Av\. Irarrázaval 3450, Ñuñoa/);
  assert.match(d, /Mancha de humedad en el muro del baño/);
  assert.match(d, /urgencia media/);
  assert.match(d, /revisó con el cliente en la llamada: La mancha está seca/);
  assert.match(d, /\+56 9 8765 4321/);
});

test("el problema en la pregunta al técnico no queda cortado a la mitad de una oración", async () => {
  const { problemaEnCorto } = await import("../src/consultas.ts");
  const goteo =
    "Goteo en el techo de la casa desde hace un mes, constante, cae agua ahora mismo. El papel mural se está despegando y huele a humedad en todo el living.";
  assert.equal(
    problemaEnCorto(goteo, 110),
    "Goteo en el techo de la casa desde hace un mes, constante, cae agua ahora mismo",
  );
  const larga =
    "Mancha de humedad en el dormitorio principal que empezó hace tres semanas, crece todos los días y ya huele a hongo en toda la pieza";
  assert.equal(
    problemaEnCorto(larga, 110),
    "Mancha de humedad en el dormitorio principal que empezó hace tres semanas",
  );
  assert.equal(problemaEnCorto("La llave del baño gotea.", 110), "La llave del baño gotea");
});
