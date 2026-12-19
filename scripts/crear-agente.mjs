#!/usr/bin/env node
// Crea (o actualiza) en ElevenLabs las tres tools y el agente de postventa.
//
//   pnpm run agente              crea las tools y el agente, y guarda los ids en .agente.json
//   pnpm run agente              (si ya existe .agente.json) actualiza prompt, voz y modelo del agente
//   pnpm run agente -- --forzar  vuelve a crear todo desde cero (por ejemplo si cambió TOOLS_URL)
//   pnpm run agente -- --mostrar imprime lo que enviaría, sin llamar a ElevenLabs
//
// Lee la configuración de .env (ver .env.example).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const archivoEnv = join(raiz, ".env");
const archivoAgente = join(raiz, ".agente.json");
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const args = new Set(process.argv.slice(2));
const mostrar = args.has("--mostrar");
const forzar = args.has("--forzar");

const config = {
  apiKey: process.env.ELEVENLABS_API_KEY ?? "",
  voiceId: process.env.ELEVENLABS_VOICE_ID ?? "",
  toolsUrl: (process.env.TOOLS_URL ?? "").replace(/\/+$/, ""),
  toolsSecret: process.env.TOOLS_SECRET ?? "",
  inmobiliaria: process.env.NOMBRE_INMOBILIARIA || "Inmobiliaria Altamira",
  nombreAgente: process.env.NOMBRE_AGENTE || "Javi",
  llm: process.env.LLM || "gpt-4.1-mini",
  ttsModel: process.env.TTS_MODEL || "eleven_flash_v2_5",
  api: (process.env.ELEVENLABS_API_URL || "https://api.elevenlabs.io").replace(/\/+$/, ""),
};

const faltan = [
  ["ELEVENLABS_API_KEY", config.apiKey],
  ["ELEVENLABS_VOICE_ID", config.voiceId],
  ["TOOLS_URL", config.toolsUrl],
  ["TOOLS_SECRET", config.toolsSecret],
].filter(([, v]) => !v && !mostrar);
if (faltan.length) {
  console.error(`Faltan en .env: ${faltan.map(([k]) => k).join(", ")}. Mira .env.example y el README.`);
  process.exit(1);
}

const prompt = readFileSync(join(raiz, "agent/prompt.md"), "utf8")
  .replaceAll("__INMOBILIARIA__", config.inmobiliaria)
  .replaceAll("__NOMBRE_AGENTE__", config.nombreAgente);

const primerMensaje = `Hola, buenas, te habla ${config.nombreAgente}, de postventa de ${config.inmobiliaria}. Cuéntame, ¿qué pasó?`;

const texto = (description) => ({ type: "string", description });

function webhook(name, description, ruta, properties, required) {
  return {
    tool_config: {
      type: "webhook",
      name,
      description,
      response_timeout_secs: 20,
      api_schema: {
        url: `${config.toolsUrl}${ruta}`,
        method: "POST",
        request_headers: { "x-tools-secret": config.toolsSecret },
        request_body_schema: { type: "object", required, properties },
      },
    },
  };
}

const tools = [
  webhook(
    "registrar_reclamo",
    "Registra el reclamo de postventa del propietario. Úsala cuando ya sabes el nombre, el proyecto, la unidad y el problema. Devuelve el reclamo_id.",
    "/tools/registrar-reclamo",
    {
      nombre_cliente: texto("Nombre del propietario que llama"),
      proyecto: texto("Proyecto inmobiliario: Edificio Mirador Ñuñoa, Condominio Los Robles Chicureo o Edificio Parque Providencia"),
      unidad: texto("Número de departamento o casa, por ejemplo 'depto 1204' o 'casa 15'"),
      categoria: texto("Una de: humedad, filtracion, electrico, gasfiteria, terminaciones, ventanas_puertas, otro"),
      descripcion: texto("Resumen del problema en una o dos frases, con lo que contó el cliente (desde cuándo, dónde, si empeora)"),
      urgencia: texto("alta (filtración activa, sin luz, gas, riesgo), media (humedad, un enchufe, una puerta) o baja (estético)"),
      telefono_contacto: texto("Teléfono de contacto si el cliente lo dio; si no, déjalo vacío"),
    },
    ["nombre_cliente", "proyecto", "unidad", "categoria", "descripcion", "urgencia"],
  ),
  webhook(
    "buscar_disponibilidad",
    "Busca horarios libres del equipo de postventa para la visita técnica de un reclamo ya registrado. Devuelve opciones con tecnico_id, inicio y cuando.",
    "/tools/buscar-disponibilidad",
    {
      reclamo_id: texto("El reclamo_id que devolvió registrar_reclamo, por ejemplo REC-1001"),
      preferencia_horario: texto("manana, tarde o cualquiera, según lo que prefiera el cliente"),
    },
    ["reclamo_id"],
  ),
  webhook(
    "agendar_visita",
    "Agenda la visita técnica en el calendario del equipo para la opción que eligió el cliente.",
    "/tools/agendar-visita",
    {
      reclamo_id: texto("El reclamo_id del reclamo"),
      tecnico_id: texto("El tecnico_id exacto de la opción elegida en buscar_disponibilidad"),
      inicio: texto("El campo inicio exacto (fecha ISO) de la opción elegida en buscar_disponibilidad"),
    },
    ["reclamo_id", "tecnico_id", "inicio"],
  ),
];

function conversationConfig(toolIds) {
  return {
    agent: {
      first_message: primerMensaje,
      language: "es",
      prompt: { prompt, llm: config.llm, temperature: 0.7, tool_ids: toolIds },
    },
    tts: {
      voice_id: config.voiceId,
      model_id: config.ttsModel,
      // Estabilidad baja = más expresiva y menos monótona.
      stability: 0.4,
      similarity_boost: 0.8,
    },
  };
}

async function api(metodo, ruta, body) {
  const r = await fetch(`${config.api}${ruta}`, {
    method: metodo,
    headers: { "xi-api-key": config.apiKey, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error(`ElevenLabs respondió ${r.status} en ${metodo} ${ruta}:`);
    console.error(JSON.stringify(datos, null, 2));
    process.exit(1);
  }
  return datos;
}

function sinSecreto(valor) {
  return JSON.parse(JSON.stringify(valor).replaceAll(config.toolsSecret || "\u0000", "***"));
}

if (mostrar) {
  console.log(JSON.stringify(sinSecreto({ tools, agente: { name: `Postventa ${config.inmobiliaria}`, conversation_config: conversationConfig(["<id>", "<id>", "<id>"]) } }), null, 2));
  process.exit(0);
}

const previo = existsSync(archivoAgente) && !forzar ? JSON.parse(readFileSync(archivoAgente, "utf8")) : null;

if (previo) {
  await api("PATCH", `/v1/convai/agents/${previo.agent_id}`, { conversation_config: conversationConfig(previo.tool_ids) });
  console.log(`Agente ${previo.agent_id} actualizado (prompt, voz y modelo).`);
  console.log("Si cambiaste TOOLS_URL o TOOLS_SECRET, corre `pnpm run agente -- --forzar`.");
} else {
  const toolIds = [];
  for (const tool of tools) {
    const { id } = await api("POST", "/v1/convai/tools", tool);
    console.log(`Tool ${tool.tool_config.name}: ${id}`);
    toolIds.push(id);
  }
  const { agent_id } = await api("POST", "/v1/convai/agents/create", {
    name: `Postventa ${config.inmobiliaria}`,
    tags: ["vibesolvers", "demo"],
    conversation_config: conversationConfig(toolIds),
  });
  writeFileSync(archivoAgente, JSON.stringify({ agent_id, tool_ids: toolIds, creado: new Date().toISOString() }, null, 2) + "\n");
  console.log(`\nAgente creado: ${agent_id} (guardado en .agente.json)`);
  console.log(`Pon AGENT_ID = "${agent_id}" en wrangler.jsonc y despliega con \`pnpm run deploy\`.`);
}
