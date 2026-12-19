import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { leerPostLlamada, verificarFirma } from "../src/dominio/postllamada.ts";

const SECRETO = "wsec_prueba";
const AHORA = new Date("2026-12-18T18:00:00Z");
const T = Math.floor(AHORA.getTime() / 1000);

function firmar(cuerpo: string, t = T, secreto = SECRETO): string {
  return `t=${t},v0=${createHmac("sha256", secreto).update(`${t}.${cuerpo}`).digest("hex")}`;
}

test("la firma de ElevenLabs vale solo con el secreto, el cuerpo exacto y a tiempo", async () => {
  const cuerpo = JSON.stringify({ type: "post_call_transcription", data: {} });
  assert.deepEqual(await verificarFirma(firmar(cuerpo), cuerpo, SECRETO, AHORA), { ok: true });
  const malas: [string | null, string, string][] = [
    [firmar(cuerpo), cuerpo + " ", "Firma inválida"],
    [firmar(cuerpo, T, "otro"), cuerpo, "Firma inválida"],
    [firmar(cuerpo, T - 31 * 60), cuerpo, "Firma vencida"],
    ["v0=abc", cuerpo, "Firma mal formada"],
    [null, cuerpo, "Falta la firma"],
  ];
  for (const [cabecera, c, motivo] of malas) {
    assert.deepEqual(await verificarFirma(cabecera, c, SECRETO, AHORA), { ok: false, motivo });
  }
  assert.equal((await verificarFirma(firmar(cuerpo), cuerpo, "", AHORA)).ok, false);
});

test("con el secreto rotado llegan dos v0 (y espacios): basta que uno calce", async () => {
  const cuerpo = "{}";
  const buena = firmar(cuerpo).split(",")[1] ?? "";
  const vieja = firmar(cuerpo, T, "secreto_viejo").split(",")[1] ?? "";
  const cabecera = `t=${String(T)}, ${vieja}, ${buena}`;
  assert.deepEqual(await verificarFirma(cabecera, cuerpo, SECRETO, AHORA), { ok: true });
});

const PAYLOAD = {
  type: "post_call_transcription",
  event_timestamp: T,
  data: {
    agent_id: "agent_cliente",
    conversation_id: "conv_123",
    status: "done",
    transcript: [
      { role: "agent", message: "Hola, soy Javi de postventa." },
      { role: "user", message: "Tengo una mancha de humedad." },
      {
        role: "agent",
        message: "Listo, quedó registrado.",
        tool_calls: [{ tool_name: "registrar_reclamo", params_as_json: "{}" }],
        tool_results: [{ result_value: '{"ok":true,"reclamo_id":"REC-1001"}' }],
      },
      { role: "agent", message: null },
    ],
    metadata: {
      call_duration_secs: 95,
      cost: 412,
      charging: {
        llm_usage: {
          model_usage: {
            "claude-sonnet-5-5": {
              input: { tokens: 9000 },
              input_cache_read: { tokens: 1000 },
              output_total: { tokens: 300 },
            },
          },
        },
      },
    },
    analysis: {
      transcript_summary: "Reclamo por humedad, visita agendada.",
      call_successful: "success",
    },
  },
};

test("del post-llamada se saca duración, costo, uso del LLM, resumen y los reclamos", () => {
  const d = leerPostLlamada(PAYLOAD);
  assert.ok(d);
  assert.equal(d.conversacion_id, "conv_123");
  assert.equal(d.duracion_s, 95);
  assert.equal(d.costo_creditos, 412);
  assert.deepEqual(d.llm, { entrada: 10_000, salida: 300 });
  assert.equal(d.resumen, "Reclamo por humedad, visita agendada.");
  assert.equal(d.exito, "success");
  assert.equal(d.turnos.length, 3);
  assert.deepEqual(d.reclamos, ["REC-1001"]);
});

test("otros tipos de webhook, o sin conversación, no se leen", () => {
  assert.equal(leerPostLlamada({ type: "post_call_audio", data: { conversation_id: "x" } }), null);
  assert.equal(leerPostLlamada({ type: "post_call_transcription", data: {} }), null);
  assert.equal(leerPostLlamada("basura"), null);
  const sinUso = leerPostLlamada({
    ...PAYLOAD,
    data: { ...PAYLOAD.data, metadata: { call_duration_secs: 10 } },
  });
  assert.equal(sinUso?.llm, null);
  const anidado = leerPostLlamada({
    ...PAYLOAD,
    data: {
      ...PAYLOAD.data,
      metadata: {
        charging: {
          llm_usage: {
            initiated_generation: {
              model_usage: { m: { input: { tokens: 7 }, output_total: { tokens: 3 } } },
            },
          },
        },
      },
    },
  });
  assert.deepEqual(anidado?.llm, { entrada: 7, salida: 3 });
});

test("del fin se lee el motivo, el estado, el error, end_call y el número que llamó", () => {
  const d = leerPostLlamada({
    ...PAYLOAD,
    data: {
      ...PAYLOAD.data,
      status: "failed",
      transcript: [
        ...PAYLOAD.data.transcript,
        { role: "agent", message: "Chao", tool_calls: [{ tool_name: "end_call" }] },
      ],
      metadata: {
        ...PAYLOAD.data.metadata,
        termination_reason: "Client disconnected: 1006",
        error: { code: 1006, reason: "abnormal closure" },
        phone_call: { external_number: "+56 9 1111 2222", call_result: "answered" },
      },
    },
  });
  assert.deepEqual(d?.termino, {
    razon: "Client disconnected: 1006",
    estado: "failed",
    error: "1006: abnormal closure",
    resultado_llamada: "answered",
    end_call: true,
  });
  assert.equal(d.telefono, "+56 9 1111 2222");
  const sinFin = leerPostLlamada(PAYLOAD);
  assert.equal(sinFin?.termino.razon, "");
  assert.equal(sinFin.termino.end_call, false);
  assert.equal(sinFin.telefono, null);
});
