// El flujo completo de un reclamo deja la cadena de eventos: llamada → IA → reglas → técnico →
// visita, con los costos del webhook post-llamada.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO, RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import { LlamadaEnVivo } from "../src/dominio/llamada.ts";
import { leerPostLlamada } from "../src/dominio/postllamada.ts";
import { ejecutarTool, iniciarConfirmacion, terminarConfirmacion } from "../src/dominio/tools.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import { eventosDeRespuesta, eventosDeTool, REGLAS } from "../src/dominio/trazar.ts";
import { paginaTraza } from "../src/paginas/traza.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const mas = (s: number) => new Date(AHORA.getTime() + s * 1000);

test("registrar sin confirmar los datos queda como regla aplicada, no como error", () => {
  const r = { ok: false, error: "Todavía no registres. Primero lee en voz alta…" };
  const [tool, regla] = eventosDeTool("/tools/registrar-reclamo", {}, r);
  assert.ok(tool && regla);
  assert.equal(tool.actor, "agente_ia");
  assert.equal(regla.actor, "regla");
  assert.equal(regla.regla, REGLAS.confirmarDatos);
});

test("una urgencia que la IA no dio bien la corrige una regla, y queda dicho", () => {
  const eventos = eventosDeTool(
    "/tools/registrar-reclamo",
    { urgencia: "urgentísima", categoria: "humedad" },
    { ok: true, reclamo_id: "REC-1001", categoria: "humedad", urgencia: "media", proyecto: "P" },
  );
  assert.deepEqual(
    eventos.map((e) => [e.actor, e.tipo, e.regla?.id ?? null]),
    [
      ["agente_ia", "tool_llamada", null],
      ["agente_ia", "dato_extraido", null],
      ["regla", "regla_aplicada", REGLAS.urgenciaPorDefecto.id],
      ["sistema", "reclamo_registrado", null],
    ],
  );
  assert.ok(eventos.every((e) => e.reclamo_id === "REC-1001"));
});

test("si el técnico no puede, una regla bloquea esa hora", () => {
  const c = {
    id: "TEL-1",
    tecnico_id: "t",
    tecnico: "Ana Pérez",
    reclamo_id: "REC-1",
    inicio: AHORA.toISOString(),
    estado: "no_puede" as const,
    simulada: false,
    creado: AHORA.toISOString(),
    contestada: null,
    resuelta: null,
    pregunta: "",
    detalle: "",
    respuesta: "En la tarde sí",
    dialogo: [],
  };
  const eventos = eventosDeRespuesta(c, { ok: false });
  assert.deepEqual(
    eventos.map((e) => [e.actor, e.tipo]),
    [
      ["tecnico", "visita_rechazada"],
      ["regla", "regla_aplicada"],
    ],
  );
});

test("el flujo completo deja una cadena que se puede seguir hacia atrás, con costos", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  const llamada = new LlamadaEnVivo(almacen);
  const t = new Trazador(almacen, PRECIOS_POR_DEFECTO, { agenteTecnico: "agent_tecnico" });

  // El cliente llama; /llamada avisa el id de ElevenLabs.
  await llamada.evento({ llamada_id: "uuid-1", tipo: "inicio" }, AHORA);
  await t.llamada({ llamada_id: "uuid-1", tipo: "inicio" }, AHORA);
  await t.llamada({ llamada_id: "uuid-1", tipo: "conversacion", conversacion_id: "conv_1" }, AHORA);
  await llamada.evento(
    { llamada_id: "uuid-1", tipo: "mensaje", fuente: "user", texto: "Hola" },
    AHORA,
  );

  // La ficha en vivo anota algo: suma Workers AI y deja el campo nuevo (sin su valor personal).
  await t.notas("uuid-1", 1, {}, { cliente: "Pedro", urgencia: "media" }, mas(1));
  await t.notas("uuid-1", 1, { cliente: "Pedro", urgencia: "media" }, { cliente: "Pedro" }, mas(2));

  // El agente registra el reclamo y busca horas.
  const body = RECLAMO_PRUEBA;
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, body, mas(10));
  await t.tool("/tools/registrar-reclamo", body, r, mas(10));
  const pedido = { reclamo_id: "1001", preferencia_horario: "mañana" };
  const d = await ejecutarTool("/tools/buscar-disponibilidad", agenda, pedido, mas(20));
  await t.tool("/tools/buscar-disponibilidad", pedido, d, mas(20));

  // El cliente acepta una hora: se llama al técnico (simulado) y acepta.
  const [opcion] = (await agenda.disponibilidad("1001", "", mas(30))).opciones;
  assert.ok(opcion);
  const visita = {
    reclamo_id: "1001",
    tecnico_id: opcion.tecnico_id,
    inicio: opcion.inicio,
    confirmado_por_cliente: true,
  };
  const inicio = await iniciarConfirmacion(agenda, consultas, visita, mas(30), "Javi");
  await t.consulta(visita, inicio, mas(30));
  assert.ok(inicio.ok);
  const c = await consultas.consulta(inicio.consulta.id, mas(45));
  assert.equal(c?.estado, "aceptada");
  assert.ok(c);
  const fin = await terminarConfirmacion(agenda, c, visita, mas(45));
  await t.respuesta(c, visita, fin, mas(45));

  // Cuelga; después llega el post-llamada de ElevenLabs (dos veces: reintento).
  await llamada.evento({ llamada_id: "uuid-1", tipo: "fin" }, mas(60));
  await t.llamada({ llamada_id: "uuid-1", tipo: "fin" }, mas(60));
  const post = leerPostLlamada({
    type: "post_call_transcription",
    data: {
      conversation_id: "conv_1",
      agent_id: "agent_cliente",
      transcript: [{ role: "agent", message: "Hola" }],
      metadata: { call_duration_secs: 120, cost: 500 },
      analysis: { transcript_summary: "Humedad en el baño." },
    },
  });
  assert.ok(post);
  const sinConsultas = () => Promise.resolve(null);
  assert.deepEqual(await t.postLlamada(post, sinConsultas, mas(90)), { ok: true, eventos: 2 });
  assert.deepEqual(await t.postLlamada(post, sinConsultas, mas(95)), { ok: true, repetido: true });

  const v = await t.vista(null);
  assert.equal(v.reclamo_id, "REC-1001");
  assert.equal(v.falla, null);
  const tipos = v.eventos.map((e) => e.tipo);
  for (const tipo of [
    "llamada_iniciada",
    "dato_extraido",
    "reclamo_registrado",
    "regla_aplicada",
    "visita_propuesta",
    "llamada_tecnico",
    "visita_confirmada",
    "visita_agendada",
    "llamada_terminada",
    "costo",
  ])
    assert.ok(tipos.includes(tipo as never), tipo);
  // Solo un «dato extraído» de la ficha: la segunda lectura no trajo campos nuevos.
  const ficha = v.eventos.filter((e) => e.resumen.startsWith("La ficha en vivo"));
  assert.equal(ficha.length, 1);
  assert.equal(ficha[0]?.datos.campos, "cliente,urgencia");
  assert.ok(!JSON.stringify(v.eventos).includes("Pedro"), "la traza no guarda el nombre");

  // Desde la visita agendada se llega a la llamada del cliente siguiendo disparado_por.
  const porId = new Map(v.eventos.map((e) => [e.id, e]));
  let e = v.eventos.find((x) => x.tipo === "visita_agendada");
  const camino: string[] = [];
  while (e) {
    camino.push(`${e.actor}:${e.tipo}`);
    e = e.disparado_por ? porId.get(e.disparado_por) : undefined;
  }
  assert.deepEqual(camino, [
    "sistema:visita_agendada",
    "sistema:visita_confirmada",
    "agente_ia:llamada_tecnico",
    "cliente:visita_propuesta",
    "agente_ia:tool_llamada",
    "cliente:llamada_iniciada",
  ]);

  // Costos: voz (2 min × 0,10), LLM estimado y Workers AI; el reclamo está resuelto.
  const costos = v.costos_reclamo;
  assert.equal(costos.por_concepto.voz, 0.2);
  assert.ok(costos.por_concepto.llm > 0);
  assert.ok(costos.por_concepto.workers_ai > 0);
  assert.equal(costos.reclamos_resueltos, 1);
  assert.equal(costos.por_reclamo_resuelto_usd, costos.total_usd);

  // La página se arma, escapa y su script es JS sin plantillas sin reemplazar.
  const html = paginaTraza("Inmobiliaria <Prueba>", v);
  assert.ok(html.includes("Traza del reclamo REC-1001"));
  assert.ok(html.includes(REGLAS.ventanaYEspecialidad.id));
  assert.ok(html.includes("Inmobiliaria &#60;Prueba&#62;"));
  assert.ok(!html.includes("${"));
});

test("si anotar falla, el flujo sigue y la falla queda a la vista", async () => {
  const almacen = almacenEnMemoria();
  const roto = {
    get: <T>(k: string) => almacen.get<T>(k),
    put: (k: string, v: unknown) =>
      k.startsWith("traza_") && k !== "traza_falla"
        ? Promise.reject(new Error("disco lleno"))
        : almacen.put(k, v),
  };
  const t = new Trazador(roto, PRECIOS_POR_DEFECTO);
  await t.tool("/tools/registrar-reclamo", {}, { ok: false, error: "x" }, AHORA);
  assert.deepEqual(await t.ultimaFalla(), { hora: AHORA.toISOString(), error: "disco lleno" });
});
