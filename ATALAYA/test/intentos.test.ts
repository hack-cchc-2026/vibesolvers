// Cada intento de tool queda medido (inicio, fin, duración, resultado, reintentos, costo y su tipo,
// versión de agente y de reglas), y una entrega repetida (la misma tool o el mismo webhook) no
// cuenta dos veces ni los eventos ni el costo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import { claveIntento } from "../src/dominio/intentos.ts";
import { LlamadaEnVivo } from "../src/dominio/llamada.ts";
import { leerPostLlamada } from "../src/dominio/postllamada.ts";
import { ejecutarTool, iniciarConfirmacion, terminarConfirmacion } from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import { paginaTraza } from "../src/paginas/traza.ts";
import { almacenEnMemoria, CATALOGO_BASE } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const mas = (ms: number) => new Date(AHORA.getTime() + ms);

function armar() {
  const almacen = almacenEnMemoria();
  const t = new Trazador(almacen, PRECIOS_POR_DEFECTO, {
    versionAgente: "agente agent_cliente",
    reglasDeTool: (ruta) =>
      Promise.resolve(ruta === "/tools/registrar-reclamo" ? ["derivacion_constructora@v2"] : []),
  });
  return { almacen, t, agenda: new Agenda(almacen, CATALOGO_BASE) };
}

test("la clave de un intento: misma conversación, tool y datos; sin conversación no hay clave", () => {
  const a = claveIntento("/tools/x", { b: 1, a: { d: 2, c: 3 } }, "conv");
  assert.equal(
    a,
    claveIntento("/tools/x", { a: { c: 3, d: 2 }, b: 1, conversation_id: "c" }, "conv"),
  );
  assert.notEqual(a, claveIntento("/tools/x", { b: 2, a: { d: 2, c: 3 } }, "conv"));
  assert.notEqual(a, claveIntento("/tools/x", { b: 1, a: { d: 2, c: 3 } }, "otra"));
  assert.equal(claveIntento("/tools/x", { b: 1 }, null), null);
  // Con el id de la llamada de tool, manda el id (aunque cambie algún dato).
  assert.equal(
    claveIntento("/tools/x", { tool_call_id: "tc-1", b: 1 }, "conv"),
    claveIntento("/tools/x", { tool_call_id: "tc-1", b: 2 }, "conv"),
  );
});

test("el intento guarda inicio, fin, duración, resultado, reglas, agente y costo desconocido", async () => {
  const { t, agenda } = armar();
  const body = { ...RECLAMO_PRUEBA, conversation_id: "conv_1" };
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, body, AHORA);
  await t.tool("/tools/registrar-reclamo", body, r, mas(42), { inicio: AHORA, fin: mas(42) });
  const fallida = { ok: false, error: "Todavía no agendes: confirma la hora" };
  await t.tool("/tools/agendar-visita-falsa", { conversation_id: "conv_1" }, fallida, mas(50), {
    inicio: mas(45),
    fin: mas(50),
  });
  const eventos = (await t.vista(null)).eventos;
  const [registro, falla] = eventos.flatMap((e) => (e.intento ? [e.intento] : []));
  assert.ok(registro && falla);
  assert.deepEqual(
    {
      tool: registro.tool,
      reclamo: registro.reclamo_id,
      conversacion: registro.conversacion_id,
      inicio: registro.inicio,
      fin: registro.fin,
      ms: registro.duracion_ms,
      espera: registro.espera_humana_ms,
      resultado: registro.resultado,
      reintentos: registro.reintentos,
      reglas: registro.reglas,
      agente: registro.version_agente,
      fuente: registro.fuente,
      costo: registro.costo.tipo,
      usd: registro.costo.usd,
    },
    {
      tool: "registrar_reclamo",
      reclamo: r.reclamo_id,
      conversacion: "conv_1",
      inicio: AHORA.toISOString(),
      fin: mas(42).toISOString(),
      ms: 42,
      espera: 0,
      resultado: "ok",
      reintentos: 0,
      reglas: ["derivacion_constructora@v2"],
      agente: "agente agent_cliente",
      fuente: "elevenlabs",
      costo: "desconocido",
      usd: null,
    },
  );
  assert.equal(falla.resultado, "error");
  assert.equal(falla.duracion_ms, 5);
  assert.match(falla.error ?? "", /Todavía no agendes/);
  // Va en el evento de la tool, no en los que vienen después.
  assert.equal(eventos.find((e) => e.intento)?.tipo, "tool_llamada");
});

test("la misma tool entregada dos veces no duplica eventos ni costo: queda como reintento", async () => {
  const { t, agenda } = armar();
  const body = { ...RECLAMO_PRUEBA, conversation_id: "conv_2" };
  const r1 = await ejecutarTool("/tools/registrar-reclamo", agenda, body, AHORA);
  await t.tool("/tools/registrar-reclamo", body, r1, mas(30), { inicio: AHORA, fin: mas(30) });
  const antes = await t.vista(null);
  const r2 = await ejecutarTool("/tools/registrar-reclamo", agenda, body, mas(100));
  assert.equal(r2.repetido, true);
  await t.tool("/tools/registrar-reclamo", body, r2, mas(120), {
    inicio: mas(100),
    fin: mas(120),
  });
  const despues = await t.vista(null);
  const tipos = (v: typeof antes) => v.eventos.map((e) => e.tipo);
  // Un solo evento nuevo, del tipo reintento, con su intento medido y sin costo.
  assert.deepEqual(tipos(despues).slice(0, -1), tipos(antes));
  const ultimo = despues.eventos.at(-1);
  const repetido = ultimo?.intento;
  assert.ok(ultimo && repetido);
  assert.equal(ultimo.tipo, "reintento");
  assert.equal(ultimo.costo, null);
  assert.equal(repetido.reintentos, 1);
  assert.equal(repetido.duracion_ms, 20);
  assert.equal(repetido.reintento_de, antes.eventos.find((e) => e.intento)?.id);
  assert.equal(ultimo.disparado_por, repetido.reintento_de);
  assert.equal(despues.eventos.filter((e) => e.tipo === "reclamo_registrado").length, 1);
  assert.equal(despues.costos_total.total_usd, antes.costos_total.total_usd);

  // Sin conversación no hay cómo saber si es repetición: cada llamado cuenta por sí solo.
  const sin = { ...RECLAMO_PRUEBA, telefono_contacto: "+56 9 1111 2222" };
  const r3 = await ejecutarTool("/tools/registrar-reclamo", agenda, sin, mas(200));
  await t.tool("/tools/registrar-reclamo", sin, r3, mas(210), { inicio: mas(200), fin: mas(210) });
  assert.equal((await t.vista(null)).eventos.at(-1)?.tipo, "reclamo_registrado");
});

test("el mismo webhook post-llamada entregado dos veces no suma dos veces el costo", async () => {
  const { t } = armar();
  const payload = {
    type: "post_call_transcription",
    data: {
      conversation_id: "conv_3",
      agent_id: "agent_cliente",
      transcript: [
        { role: "user", message: "Tengo humedad en el baño" },
        { role: "agent", message: "Lo registro" },
      ],
      metadata: {
        call_duration_secs: 90,
        cost: 300,
      },
      analysis: { transcript_summary: "Humedad." },
    },
  };
  const post = leerPostLlamada(payload);
  assert.ok(post);
  const nada = () => Promise.resolve(null);
  assert.deepEqual(await t.postLlamada(post, nada, mas(1000)), { ok: true, eventos: 2 });
  const una = await t.vista(null);
  // Otra entrega (ElevenLabs reintenta), con el cuerpo igual pero parseado de nuevo.
  const otra = leerPostLlamada(structuredClone(payload));
  assert.ok(otra);
  assert.deepEqual(await t.postLlamada(otra, nada, mas(5000)), { ok: true, repetido: true });
  const dos = await t.vista(null);
  assert.equal(dos.eventos.length, una.eventos.length);
  assert.equal(dos.costos_total.total_usd, una.costos_total.total_usd);
  assert.ok(una.costos_total.total_usd > 0);
  // La voz es medida (duración de ElevenLabs); el LLM sin uso informado queda estimado.
  const [voz, llm] = dos.eventos.map((e) => e.costo);
  assert.equal(voz?.tipo, "medido");
  assert.equal(llm?.tipo, "estimado");
  assert.equal(dos.costos_total.tipo, "estimado");
  assert.ok(dos.costos_total.por_tipo.estimado > 0);
});

test("agendar_visita separa la espera del técnico del procesamiento, y /traza lo muestra", async () => {
  const { almacen, t, agenda } = armar();
  const consultas = new Consultas(almacen, CATALOGO_BASE);
  await new LlamadaEnVivo(almacen).evento(
    { llamada_id: "uuid-9", tipo: "inicio", prueba: true },
    AHORA,
  );
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO_PRUEBA, AHORA);
  await t.tool("/tools/registrar-reclamo", RECLAMO_PRUEBA, r, mas(10), {
    inicio: AHORA,
    fin: mas(10),
  });
  const reclamo = aTexto(r.reclamo_id);
  const [opcion] = (await agenda.disponibilidad(reclamo, "", AHORA)).opciones;
  assert.ok(opcion);
  const visita = {
    reclamo_id: reclamo,
    tecnico_id: opcion.tecnico_id,
    inicio: opcion.inicio,
    confirmado_por_cliente: true,
  };
  const inicio = await iniciarConfirmacion(agenda, consultas, visita, mas(1000), "Javi");
  assert.ok(inicio.ok);
  await t.consulta(visita, inicio, mas(1000));
  // La consulta simulada se resuelve sola; se lee después de que pasó el tiempo del técnico.
  const c = await consultas.consulta(inicio.consulta.id, mas(20_000));
  assert.ok(c?.resuelta);
  const fin = await terminarConfirmacion(agenda, c, visita, mas(20_500));
  await t.respuesta(c, visita, fin, mas(20_500));
  const v = await t.vista(null);
  const agendar = v.eventos.find((e) => e.intento?.tool === "agendar_visita")?.intento;
  assert.ok(agendar);
  assert.equal(agendar.fuente, "guion_prueba");
  assert.equal(agendar.version_agente, "guion de prueba (sin ElevenLabs)");
  const total = mas(20_500).getTime() - Date.parse(c.creado);
  const espera = Date.parse(c.resuelta) - Date.parse(c.creado);
  assert.equal(agendar.duracion_ms, total);
  assert.equal(agendar.espera_humana_ms, espera);
  assert.equal(agendar.procesamiento_ms, total - espera);

  const html = paginaTraza("Inmobiliaria", v);
  assert.ok(html.includes('data-intento="agendar_visita"'));
  assert.ok(html.includes("espera humana"));
  assert.ok(html.includes("reintentos"));
  assert.ok(html.includes("derivacion_constructora@v2"));
  assert.ok(html.includes('class="tipo-costo desconocido"'));
});

/** La fuente que la traza le pone a registrar_reclamo con estas llamadas en vivo. */
async function fuenteDe(cuerpo: Record<string, unknown>, pruebas: string[]) {
  const { almacen, t, agenda } = armar();
  const vivo = new LlamadaEnVivo(almacen);
  for (const id of pruebas)
    await vivo.evento({ llamada_id: id, tipo: "inicio", prueba: true }, AHORA);
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, cuerpo, AHORA);
  await t.tool("/tools/registrar-reclamo", cuerpo, r, mas(10), { inicio: AHORA, fin: mas(10) });
  return (await t.vista(null)).eventos.find((e) => e.intento?.tool === "registrar_reclamo")?.intento
    ?.fuente;
}

test("con conversation_id, la tool del guion de prueba sigue marcada como guion_prueba", async () => {
  // Dos llamadas de prueba a la vez: cada tool dice de qué llamada viene.
  const prueba = { ...RECLAMO_PRUEBA, conversation_id: "uuid-2" };
  assert.equal(await fuenteDe(prueba, ["uuid-1", "uuid-2"]), "guion_prueba");
  // Un id que no es de una llamada de prueba viene de ElevenLabs, aunque haya pruebas en curso.
  const real = { ...RECLAMO_PRUEBA, conversation_id: "conv_elevenlabs", agent_id: "agent_x" };
  assert.equal(await fuenteDe(real, ["uuid-1"]), "elevenlabs");
});
