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
import {
  eventoDeDecision,
  eventosDeCierre,
  eventosDeRespuesta,
  eventosDeTool,
  REGLAS,
} from "../src/dominio/trazar.ts";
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

  // La ficha en vivo anota algo: suma la ficha en vivo y deja el campo nuevo (sin su valor personal).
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

  // Costos: voz (2 min × 0,08), LLM estimado y la ficha en vivo; el reclamo está resuelto.
  const costos = v.costos_reclamo;
  assert.equal(costos.por_concepto.voz, 0.16);
  assert.ok(costos.por_concepto.llm > 0);
  assert.ok(costos.por_concepto.ficha > 0);
  assert.equal(costos.reclamos_resueltos, 1);
  assert.equal(costos.por_reclamo_resuelto_usd, costos.total_usd);

  // La página se arma, escapa y su script es JS sin plantillas sin reemplazar.
  const html = paginaTraza("Inmobiliaria <Prueba>", v);
  assert.ok(html.includes("Traza del reclamo REC-1001"));
  assert.ok(html.includes(REGLAS.ventanaYEspecialidad.id));
  assert.ok(html.includes("Inmobiliaria &#60;Prueba&#62;"));
  assert.ok(!html.includes("${"));
});

test("un evento suelto queda disparado por lo último que pasó en su reclamo", async () => {
  const t = new Trazador(almacenEnMemoria(), PRECIOS_POR_DEFECTO);
  await t.evento(
    { actor: "sistema", tipo: "reclamo_registrado", reclamo_id: "REC-7", resumen: "a" },
    AHORA,
  );
  await t.evento(
    { actor: "sistema", tipo: "cierre", reclamo_id: "REC-8", resumen: "otro" },
    mas(1),
  );
  await t.evento(
    { actor: "agente_ia", tipo: "llamada_subcontratista", reclamo_id: "REC-7", resumen: "b" },
    mas(2),
  );
  const eventos = await t.traza.todos();
  assert.equal(eventos[2]?.disparado_por, eventos[0]?.id);
  assert.equal(eventos[1]?.disparado_por, null);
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

test("la garantía, el manual, la derivación y el escalamiento quedan con su actor y su regla", () => {
  const decision = {
    partida: { id: "instalaciones_sanitarias", nombre: "Instalaciones sanitarias" },
    tipo: "instalaciones" as const,
    plazoAnios: 5,
    entrega: "2024-03-01",
    vence: "2029-03-01",
    vigente: true,
    responsable: { tipo: "subcontratista" as const, nombre: "Gasfitería Andes" },
    urgencia: "alta" as const,
    malUso: [],
    consejo: null,
    reglas: ["Instalaciones: 5 años desde la entrega (art. 18 LGUC)."],
  };
  const g = eventoDeDecision(decision);
  assert.equal(g.actor, "regla");
  assert.equal(g.tipo, "decision_garantia");
  assert.match(g.resumen, /vigente.*responde Gasfitería Andes/);
  assert.equal(g.regla?.texto, decision.reglas[0]);
  // Si registrar_reclamo trae la decisión en la respuesta, se traza sola.
  const conDecision = eventosDeTool(
    "/tools/registrar-reclamo",
    { urgencia: "alta", categoria: "gasfiteria" },
    { ok: true, reclamo_id: "REC-1", categoria: "gasfiteria", urgencia: "alta", decision },
  );
  assert.ok(conDecision.some((e) => e.tipo === "decision_garantia"));
  // La IA propuso «baja» y la regla decidió «alta»: la IA no aparece decidiendo la urgencia
  // ni salta R-URGENCIA-DEFECTO (la urgencia la puso la regla de garantía, no un valor por defecto).
  const propuesta = eventosDeTool(
    "/tools/registrar-reclamo",
    { urgencia: "baja", categoria: "gasfiteria", partida: "agua_desagues" },
    { ok: true, reclamo_id: "REC-1", categoria: "gasfiteria", urgencia: "alta", decision },
  );
  const extraido = propuesta.find((e) => e.tipo === "dato_extraido");
  assert.ok(extraido);
  assert.doesNotMatch(extraido.resumen, /urgencia (alta|media|baja)/);
  assert.match(extraido.resumen, /las deciden las reglas/);
  assert.equal(extraido.datos?.urgencia_propuesta, "baja");
  assert.ok(!propuesta.some((e) => e.regla?.id === REGLAS.urgenciaPorDefecto.id));

  const manual = eventosDeTool(
    "/tools/consultar-manual",
    { pregunta: "vidrios mojados" },
    {
      ok: true,
      encontradas: 1,
      fichas: [{ id: "condensacion", titulo: "Condensación", tipo_tipico: "uso" }],
    },
  );
  assert.deepEqual(
    manual.map((e) => [e.actor, e.tipo]),
    [
      ["agente_ia", "tool_llamada"],
      ["agente_ia", "dato_extraido"],
    ],
  );
  const derivar = eventosDeTool(
    "/tools/derivar-persona",
    { reclamo_id: "REC-1", motivo: "pide hablar con la supervisora", telefono: "+56 9 1234 5678" },
    { ok: true, derivacion_id: "DER-1", plazo: "lunes" },
  );
  assert.equal(derivar[1]?.tipo, "contacto_solicitado");
  assert.equal(derivar[1].reclamo_id, "REC-1");
  assert.ok(!JSON.stringify(derivar).includes("1234"), "sin el teléfono");

  const c = {
    id: "TEL-2",
    tecnico_id: "t",
    tecnico: "Ana Pérez",
    reclamo_id: "REC-1",
    inicio: AHORA.toISOString(),
    estado: "sin_respuesta" as const,
    simulada: false,
    creado: AHORA.toISOString(),
    contestada: null,
    resuelta: null,
    pregunta: "",
    detalle: "",
    respuesta: null,
    dialogo: [],
  };
  const escalada = eventosDeRespuesta(c, { ok: false, escalada: true, contacto_id: "CON-1" });
  assert.equal(escalada.at(-1)?.regla, REGLAS.escalar);
  const otro = eventosDeRespuesta(c, {
    ok: false,
    alternativa: { tecnico: "Jorge Pérez", tecnico_id: "jorge" },
  });
  assert.equal(otro.at(-1)?.regla, REGLAS.alternativa);
});

test("el cierre deja quién cerró y cada corrección a lo que dijo el agente", () => {
  const eventos = eventosDeCierre({
    id: "CIE-1",
    reclamo_id: "REC-1",
    visita_id: "VIS-1",
    por: { tipo: "subcontratista", nombre: "Pedro Soto" },
    creado: AHORA.toISOString(),
    categoria: "filtracion",
    partida: null,
    causa: "mal_uso",
    resuelto: true,
    comentario: "",
    correcciones: [{ campo: "causa", agente: "falla de construcción", corregido: "mal uso" }],
    acierto: false,
    estado: "cerrado",
  });
  assert.deepEqual(
    eventos.map((e) => [e.actor, e.tipo]),
    [
      ["subcontratista", "cierre"],
      ["subcontratista", "correccion"],
    ],
  );
  assert.match(eventos[1]?.resumen ?? "", /«falla de construcción» → «mal uso»/);
});

test("las tools con el id de ElevenLabs se unen a la llamada de /llamada por el alias", async () => {
  const almacen = almacenEnMemoria();
  const llamada = new LlamadaEnVivo(almacen);
  const t = new Trazador(almacen, PRECIOS_POR_DEFECTO);
  await llamada.evento({ llamada_id: "uuid-9", tipo: "inicio" }, AHORA);
  await t.llamada({ llamada_id: "uuid-9", tipo: "inicio" }, AHORA);
  await t.llamada({ llamada_id: "uuid-9", tipo: "conversacion", conversacion_id: "conv_9" }, AHORA);
  await t.tool(
    "/tools/buscar-disponibilidad",
    { reclamo_id: "1001", conversation_id: "conv_9" },
    { ok: true, reclamo_id: "REC-1001", opciones: [] },
    mas(5),
  );
  const v = await t.vista("REC-1001");
  const [inicio, tool] = v.eventos;
  assert.ok(inicio && tool);
  assert.equal(inicio.tipo, "llamada_iniciada");
  assert.equal(tool.disparado_por, inicio.id);
});

test("si ElevenLabs repite agendar_visita, la traza no duplica la llamada ni la respuesta", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  const t = new Trazador(almacen, PRECIOS_POR_DEFECTO);
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO_PRUEBA, mas(10));
  await t.tool("/tools/registrar-reclamo", RECLAMO_PRUEBA, r, mas(10));
  const [opcion] = (await agenda.disponibilidad("1001", "", mas(20))).opciones;
  assert.ok(opcion);
  const visita = {
    reclamo_id: "1001",
    tecnico_id: opcion.tecnico_id,
    inicio: opcion.inicio,
    confirmado_por_cliente: true,
  };
  // Primera llamada a la tool (ElevenLabs la abandona porque la persona habló) y el reintento.
  const primera = await iniciarConfirmacion(agenda, consultas, visita, mas(30), "Javi");
  assert.equal(await t.consulta(visita, primera, mas(30)), false);
  const segunda = await iniciarConfirmacion(agenda, consultas, visita, mas(32), "Javi");
  assert.equal(await t.consulta(visita, segunda, mas(32)), true);
  assert.ok(primera.ok && segunda.ok);
  assert.equal(segunda.consulta.id, primera.consulta.id);
  const c = await consultas.consulta(primera.consulta.id, mas(45));
  assert.ok(c);
  // Las dos esperas terminan con la misma respuesta del técnico.
  for (const s of [45, 46]) {
    const fin = await terminarConfirmacion(agenda, c, visita, mas(s));
    await t.respuesta(c, visita, fin, mas(s));
  }
  const tipos = (await t.vista(null)).eventos.map((e) => e.tipo);
  const cuenta = (tipo: string) => tipos.filter((x) => x === tipo).length;
  assert.equal(cuenta("llamada_tecnico"), 1);
  assert.equal(cuenta("visita_propuesta"), 1);
  assert.equal(cuenta("visita_confirmada"), 1);
  assert.equal(cuenta("visita_agendada"), 1);
  assert.equal(cuenta("reintento"), 1);
});
