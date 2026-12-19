// El fin de una llamada no resuelve el reclamo: el webhook post-llamada clasifica cómo terminó y
// deja, por reglas, la tarea que corresponde (o ninguna), sin duplicarla si llega dos veces.

import { test } from "node:test";
import assert from "node:assert/strict";
import { RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import { Derivaciones } from "../src/dominio/derivaciones.ts";
import {
  clasificarTermino,
  estadoDeReclamo,
  type EstadoReclamo,
  registrarFinDeLlamada,
} from "../src/dominio/fin-llamada.ts";
import { leerPostLlamada, type Termino } from "../src/dominio/postllamada.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import { almacenEnMemoria, CATALOGO_BASE } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const CONV = "conv_fin";
const NUMERO = "+56911112222";

function payload(metadata: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  return {
    type: "post_call_transcription",
    data: {
      agent_id: "agent_cliente",
      conversation_id: CONV,
      status: "done",
      transcript: [{ role: "user", message: "Hola" }],
      metadata: { call_duration_secs: 60, ...metadata },
      analysis: { call_successful: "unknown" },
      ...extra,
    },
  };
}

function preparar(estado: EstadoReclamo | null = null) {
  const almacen = almacenEnMemoria();
  const trazador = new Trazador(almacen, PRECIOS_POR_DEFECTO, { agenteTecnico: "agent_tecnico" });
  const tareas = new Tareas(almacen);
  const deps = {
    reclamoDeConsulta: () => Promise.resolve(null),
    estadoReclamo: () => Promise.resolve(estado),
  };
  const webhook = async (p: unknown) => {
    const datos = leerPostLlamada(p);
    assert.ok(datos);
    return registrarFinDeLlamada(trazador, tareas, datos, deps, AHORA);
  };
  const finales = async () =>
    (await trazador.traza.todos()).filter((e) => e.datos.fuente === "fin_llamada");
  return { trazador, tareas, webhook, finales };
}

const registrarFallido = (t: Trazador) =>
  t.tool(
    "/tools/registrar-reclamo",
    { conversation_id: CONV, categoria: "humedad" },
    { ok: false, error: "Falta la unidad" },
    AHORA,
  );

const registrarOk = (t: Trazador) =>
  t.tool(
    "/tools/registrar-reclamo",
    { conversation_id: CONV, categoria: "humedad", urgencia: "media" },
    {
      ok: true,
      reclamo_id: "REC-1001",
      categoria: "humedad",
      urgencia: "media",
      proyecto: "P",
      resuelto_en_llamada: false,
    },
    AHORA,
  );

const RECLAMO: EstadoReclamo = {
  id: "REC-1001",
  urgencia: "media",
  resuelto_en_llamada: false,
  con_visita: false,
  derivado: false,
  telefono: null,
};

test("termination_reason es texto libre: se clasifica por patrones y lo raro queda desconocido", () => {
  const t = (razon: string, otros: Partial<Termino> = {}): Termino => ({
    razon,
    estado: "done",
    error: null,
    resultado_llamada: null,
    end_call: false,
    ...otros,
  });
  const casos: [Termino, string][] = [
    [t("Client disconnected: 1000"), "cliente_colgo"],
    [t("Call ended by remote party"), "cliente_colgo"],
    [t("Client disconnected: 1006"), "error_tecnico"],
    [t("end_call tool was called."), "agente_cerro"],
    [t("", { end_call: true }), "agente_cerro"],
    [t("Maximum duration exceeded"), "limite_duracion"],
    [t("Silence timeout"), "silencio"],
    [t("", { estado: "failed" }), "error_tecnico"],
    [t("", { error: "1011: internal" }), "error_tecnico"],
    [t(""), "desconocido"],
    [t("algo que nadie documentó"), "desconocido"],
  ];
  for (const [termino, codigo] of casos)
    assert.equal(clasificarTermino(termino, null).codigo, codigo, termino.razon);
  const cerrada = clasificarTermino(t("Client disconnected: 1000"), { motivo: "broma" });
  assert.equal(cerrada.codigo, "agente_cerro");
  assert.equal(cerrada.cierre, "broma");
  assert.match(cerrada.texto, /broma/);
});

test("cortada antes de registrar, con intentos: tarea para recontactar al número que llamó", async () => {
  const { trazador, tareas, webhook, finales } = preparar();
  await registrarFallido(trazador);
  const r = await webhook(
    payload({
      termination_reason: "Client disconnected: 1000",
      phone_call: { external_number: NUMERO, call_result: "answered" },
    }),
  );
  assert.equal(r.ok, true);
  const [tarea] = await tareas.lista();
  assert.ok(tarea);
  assert.equal(tarea.responsable, "ejecutivo");
  assert.match(tarea.siguiente_paso, /^Llamada cortada antes de registrar: recontactar/);
  assert.equal(tarea.datos.telefono, NUMERO);
  const [fin] = await finales();
  assert.ok(fin);
  assert.equal(fin.tipo, "llamada_terminada");
  assert.equal(fin.datos.motivo_termino, "cliente_colgo");
  assert.equal(fin.datos.pendiente, "cortada_antes_de_registrar");
  assert.equal(fin.datos.tarea_id, tarea.id);
  assert.equal(fin.datos.con_contacto, true);
  // La tool fallida deja su evento y su error, pero es un solo intento.
  assert.equal(fin.datos.intentos, 1);
  // El número va en la tarea, nunca en la traza.
  assert.ok(!JSON.stringify(await trazador.traza.todos()).includes("11112222"));
});

test("cortada por una falla sin número: la tarea queda para revisión, sin contacto", async () => {
  const { tareas, webhook, finales } = preparar();
  await webhook(payload({ error: { code: 1011, reason: "internal" } }, { status: "failed" }));
  const [tarea] = await tareas.lista();
  assert.ok(tarea);
  assert.equal(tarea.datos.sin_contacto, true);
  assert.match(tarea.siguiente_paso, /No hay número de contacto.*revisión/);
  assert.equal((await finales())[0]?.datos.motivo_termino, "error_tecnico");
});

test("reclamo sin visita ni derivación: sigue abierto, con tarea (no se resuelve por colgar)", async () => {
  const { trazador, tareas, webhook, finales } = preparar(RECLAMO);
  await registrarOk(trazador);
  // Aunque el agente diga que lo resolvió, manda el reclamo (resuelto_en_llamada: false).
  await trazador.traza.registrar(
    {
      actor: "agente_ia",
      tipo: "cierre_llamada",
      conversacion_id: CONV,
      resumen: "El agente cerró la llamada",
      datos: { motivo: "resuelto_en_llamada", reclamo_id: "REC-1001" },
    },
    AHORA,
  );
  await webhook(payload({ termination_reason: "end_call tool was called." }));
  const [tarea] = await tareas.lista();
  assert.ok(tarea);
  assert.equal(tarea.clave, "fin_llamada:reclamo:REC-1001");
  assert.match(tarea.siguiente_paso, /sigue abierto/);
  const [fin] = await finales();
  assert.equal(fin?.reclamo_id, "REC-1001");
  assert.equal(fin.datos.pendiente, "reclamo_abierto");
  assert.equal(fin.datos.cierre_motivo, "resuelto_en_llamada");
});

test("fin normal con visita confirmada: sin tarea, solo el motivo en la traza", async () => {
  const { trazador, tareas, webhook, finales } = preparar({ ...RECLAMO, con_visita: true });
  await registrarOk(trazador);
  await webhook(payload({ termination_reason: "end_call tool was called." }));
  assert.deepEqual(await tareas.lista(), []);
  const [fin] = await finales();
  assert.equal(fin?.datos.pendiente, "nada_pendiente");
  assert.equal(fin.datos.motivo_termino, "agente_cerro");
  assert.match(fin.resumen, /visita confirmada/);
});

test("corte con una emergencia abierta: tarea urgente aunque la llamada terminó mal", async () => {
  const { trazador, tareas, webhook, finales } = preparar({
    ...RECLAMO,
    urgencia: "alta",
    derivado: true,
    telefono: NUMERO,
  });
  await registrarOk(trazador);
  await trazador.evento(
    {
      actor: "regla",
      tipo: "alerta_emergencia",
      reclamo_id: "REC-1001",
      resumen: "INC-1: posible fuga de gas",
      datos: { incidente_id: "INC-1" },
    },
    AHORA,
  );
  await webhook(payload({ termination_reason: "Client disconnected: 1006" }));
  const [tarea] = await tareas.lista();
  assert.ok(tarea);
  assert.equal(tarea.responsable, "jefatura");
  assert.equal(tarea.datos.urgente, true);
  assert.match(tarea.siguiente_paso, /^Urgente/);
  assert.ok(Date.parse(tarea.vence) - AHORA.getTime() <= 15 * 60_000);
  const [fin] = await finales();
  assert.equal(fin?.datos.pendiente, "emergencia_sin_confirmar");
  assert.equal(fin.datos.emergencia, true);
});

test("el webhook repetido no duplica la tarea ni el evento", async () => {
  const { trazador, tareas, webhook, finales } = preparar();
  await registrarFallido(trazador);
  const p = payload({ termination_reason: "Client disconnected: 1000" });
  await webhook(p);
  const segunda = await webhook(p);
  assert.equal(segunda.repetido, true);
  assert.equal((await tareas.lista()).length, 1);
  assert.equal((await finales()).length, 1);
});

test("broma cerrada por el agente sin datos: sin tarea, solo el motivo en la traza", async () => {
  const { trazador, tareas, webhook, finales } = preparar();
  // Aunque haya intentado registrar algo, no se recontacta una broma.
  await registrarFallido(trazador);
  await trazador.traza.registrar(
    {
      actor: "agente_ia",
      tipo: "cierre_llamada",
      conversacion_id: CONV,
      resumen: "El agente cerró la llamada",
      datos: { motivo: "broma", detalle: "Pidió una pizza" },
    },
    AHORA,
  );
  await webhook(payload({ termination_reason: "end_call tool was called." }));
  assert.deepEqual(await tareas.lista(), []);
  const [fin] = await finales();
  assert.equal(fin?.datos.pendiente, "cerrada_sin_datos");
  assert.equal(fin.datos.cierre_motivo, "broma");
});

test("payload con campos faltantes o raros: no rompe y queda desconocido", async () => {
  const { tareas, webhook, finales } = preparar();
  const raro = {
    type: "post_call_transcription",
    data: {
      conversation_id: CONV,
      status: 42,
      transcript: "no es lista",
      metadata: {
        termination_reason: { raro: true },
        phone_call: "nada",
        error: null,
        call_duration_secs: "mucho",
      },
      analysis: null,
      conversation_initiation_client_data: { dynamic_variables: { system__caller_id: "anónimo" } },
    },
  };
  const datos = leerPostLlamada(raro);
  assert.ok(datos);
  assert.deepEqual(datos.termino, {
    razon: "",
    estado: "42",
    error: null,
    resultado_llamada: null,
    end_call: false,
  });
  assert.equal(datos.telefono, null);
  const r = await webhook(raro);
  assert.equal(r.ok, true);
  assert.deepEqual(await tareas.lista(), []);
  assert.equal((await finales())[0]?.datos.motivo_termino, "desconocido");
});

test("la llamada del agente al técnico no deja tareas de cliente", async () => {
  const { tareas, webhook, finales } = preparar();
  const p = payload({ error: { code: 1011 } }, { agent_id: "agent_tecnico" });
  await webhook(p);
  assert.deepEqual(await tareas.lista(), []);
  assert.deepEqual(await finales(), []);
});

test("el estado del reclamo sale de la agenda; un reclamo que no existe es null", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO_BASE);
  const derivaciones = new Derivaciones(almacen);
  assert.equal(await estadoDeReclamo(agenda, derivaciones, "REC-9999", AHORA), null);
  const reclamo = await agenda.registrarReclamo(RECLAMO_PRUEBA, AHORA);
  const estado = await estadoDeReclamo(agenda, derivaciones, reclamo.id, AHORA);
  assert.ok(estado);
  assert.equal(estado.con_visita, false);
  assert.equal(estado.derivado, false);
  assert.equal(estado.resuelto_en_llamada, false);
});
