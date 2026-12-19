#!/usr/bin/env node
// Crea o actualiza en ElevenLabs el agente de voz «Holgura · consulta de disponibilidad»: el que
// llama a un subcontratista para preguntarle qué fechas no tiene cuadrilla (src/voz.js).
//
//   node scripts/crear-agente-voz.mjs              crea el agente o lo actualiza si ya existe
//                                                  (ids en .agente-voz.json, que va en .gitignore)
//   node scripts/crear-agente-voz.mjs --forzar     crea uno nuevo, con id nuevo
//   node scripts/crear-agente-voz.mjs --mostrar    imprime lo que enviaría, sin secretos y sin
//                                                  llamar a ElevenLabs
//
// Webhook post-llamada (modo teléfono): si hay HOLGURA_URL_PUBLICA, se crea un webhook HMAC del
// workspace apuntando a <url>/api/entrada/elevenlabs y se asigna al agente. El secreto se muestra
// una sola vez: va en ELEVENLABS_WEBHOOK_SECRET. Con ELEVENLABS_POST_CALL_WEBHOOK_ID se reutiliza
// uno que ya existe.
//
// Lee .env (ver VOZ.md). Solo usa fetch: sin dependencias.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const archivoEnv = join(raiz, '.env');
const archivoAgente = join(raiz, '.agente-voz.json');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const args = new Set(process.argv.slice(2));
const mostrar = args.has('--mostrar');
const forzar = args.has('--forzar');

const config = {
  apiKey: (process.env.ELEVENLABS_API_KEY ?? '').trim(),
  voiceId: (process.env.ELEVENLABS_VOICE_ID ?? '').trim(),
  llm: process.env.ELEVENLABS_LLM || 'gpt-4.1-mini',
  ttsModel: process.env.ELEVENLABS_TTS_MODEL || 'eleven_flash_v2_5',
  urlPublica: (process.env.HOLGURA_URL_PUBLICA ?? '').trim().replace(/\/+$/, ''),
  webhookId: (process.env.ELEVENLABS_POST_CALL_WEBHOOK_ID ?? '').trim(),
  api: (process.env.ELEVENLABS_API_URL || 'https://api.elevenlabs.io').replace(/\/+$/, ''),
};

if (!config.apiKey && !mostrar) {
  console.error('Falta ELEVENLABS_API_KEY en .env. Mira VOZ.md.');
  process.exit(1);
}

const NOMBRE = 'Holgura · consulta de disponibilidad';
const prompt = readFileSync(join(raiz, 'agent/prompt-voz.md'), 'utf8');

// Valores de ejemplo: ElevenLabs los usa cuando se prueba el agente desde su panel, sin variables.
const variablesEjemplo = {
  pregunta: 'Hola, le llamo de la coordinación de la obra Edificio Los Aromos. Es solo una consulta, todavía no hay cambios: ¿qué días entre el 4 de enero y el 4 de abril no tendría cuadrilla disponible para la instalación de ventanas?',
  detalle: 'Período consultado: 2027-01-04 a 2027-04-04. Motivo: posible atraso de un material que podría mover su partida.',
  consulta_id: 'CON-0',
  caso_id: 'CASO-0',
  contacto_id: 'sub_ejemplo',
  subcontratista: 'Cristales del Sur',
  rubro: 'Instalación de ventanas',
  obra: 'Edificio Los Aromos',
  constructora: 'Constructora Andes Sur',
  desde: '2027-01-04',
  hasta: '2027-04-04',
};

// Data collection: después de la llamada, ElevenLabs extrae estos campos de la transcripción y los
// manda en analysis.data_collection_results del webhook. Es un apoyo: Holgura interpreta igual el
// texto de la persona y compara (src/voz.js no decide nada).
const campo = (type, description) => ({ type, description });
const dataCollection = {
  disponible: campo('boolean', 'true si la persona dijo que su cuadrilla está disponible en todo el período consultado; false si mencionó al menos un día o período en que no puede. Vacío si no respondió.'),
  fechas_no_disponible: campo('string', 'Los días o rangos en que dijo que NO tiene cuadrilla, en formato AAAA-MM-DD, separados por coma; un rango como AAAA-MM-DD..AAAA-MM-DD. Usa el período consultado para completar el año. Vacío si no dio fechas.'),
  desde_cuando: campo('string', 'La primera fecha (AAAA-MM-DD) desde la que dijo que podría partir o estar disponible, si la mencionó. Vacío si no.'),
  condiciones: campo('string', 'Condiciones o problemas que mencionó, en una frase cada uno separados por punto y coma: cuadrilla reducida, otra obra, costo o recargo, aviso previo necesario, material o frente faltante. Vacío si no mencionó ninguno.'),
  confirmado: campo('boolean', 'true si el agente leyó de vuelta lo entendido y la persona lo confirmó.'),
  volver_a_llamar: campo('string', 'Si pidió que la llamen en otro momento, cuándo, tal como lo dijo. Vacío si no.'),
};

function conversationConfig() {
  return {
    agent: {
      first_message: '{{pregunta}}',
      language: 'es',
      dynamic_variables: { dynamic_variable_placeholders: variablesEjemplo },
      prompt: {
        prompt,
        llm: config.llm,
        temperature: 0.4,
        // Cuelga solo, después de confirmar y despedirse.
        built_in_tools: {
          end_call: { name: 'end_call', description: '', params: { system_tool_type: 'end_call' } },
        },
      },
    },
    tts: {
      ...(config.voiceId ? { voice_id: config.voiceId } : {}),
      model_id: config.ttsModel,
      stability: 0.5,
      similarity_boost: 0.8,
    },
    // Si la persona no contesta o se queda callada, el agente no queda esperando para siempre.
    conversation: { max_duration_seconds: 300 },
  };
}

function platformSettings(webhookId) {
  return {
    data_collection: dataCollection,
    ...(webhookId
      ? { workspace_overrides: { webhooks: { post_call_webhook_id: webhookId, events: ['transcript', 'call_initiation_failure'] } } }
      : {}),
  };
}

async function api(metodo, ruta, body) {
  const r = await fetch(`${config.api}${ruta}`, {
    method: metodo,
    headers: { 'xi-api-key': config.apiKey, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error(`ElevenLabs respondió ${r.status} en ${metodo} ${ruta}:`);
    console.error(JSON.stringify(datos, null, 2));
    process.exit(1);
  }
  return datos;
}

if (mostrar) {
  const webhook = config.webhookId || (config.urlPublica ? '<webhook-id que se crearía>' : null);
  console.log(JSON.stringify({
    agente: { name: NOMBRE, tags: ['holgura', 'kepler'], conversation_config: conversationConfig(), platform_settings: platformSettings(webhook) },
    ...(config.urlPublica && !config.webhookId
      ? { webhook: { settings: { auth_type: 'hmac', name: 'Holgura · post-llamada', webhook_url: `${config.urlPublica}/api/entrada/elevenlabs` } } }
      : {}),
  }, null, 2));
  process.exit(0);
}

const previo = existsSync(archivoAgente) && !forzar ? JSON.parse(readFileSync(archivoAgente, 'utf8')) : {};

let webhookId = config.webhookId || previo.webhook_id || null;
if (!webhookId && config.urlPublica) {
  const url = `${config.urlPublica}/api/entrada/elevenlabs`;
  const creado = await api('POST', '/v1/workspace/webhooks', { settings: { auth_type: 'hmac', name: 'Holgura · post-llamada', webhook_url: url } });
  webhookId = creado.webhook_id;
  console.log(`Webhook post-llamada creado (${webhookId}) → ${url}`);
  if (creado.webhook_secret) {
    console.log('\nSecreto del webhook (se muestra solo esta vez). Ponlo en .env como:');
    console.log(`ELEVENLABS_WEBHOOK_SECRET=${creado.webhook_secret}\n`);
  } else {
    console.log('ElevenLabs no devolvió el secreto: cópialo desde el panel (Settings → Webhooks) a ELEVENLABS_WEBHOOK_SECRET.');
  }
} else if (!webhookId) {
  console.log('Sin HOLGURA_URL_PUBLICA: el agente queda sin webhook post-llamada (basta para el modo web).');
}

const cuerpo = { conversation_config: conversationConfig(), platform_settings: platformSettings(webhookId) };
let agentId = previo.agent_id;
if (agentId) {
  await api('PATCH', `/v1/convai/agents/${agentId}`, cuerpo);
  console.log(`Agente ${agentId} actualizado (prompt, voz, data collection${webhookId ? ' y webhook' : ''}).`);
} else {
  ({ agent_id: agentId } = await api('POST', '/v1/convai/agents/create', { name: NOMBRE, tags: ['holgura', 'kepler'], ...cuerpo }));
  console.log(`\nAgente creado: ${agentId}`);
}
console.log(`Pon en .env: ELEVENLABS_AGENT_ID=${agentId}`);
console.log(`LLM: ${config.llm}. Voz: ${config.voiceId || 'la predeterminada de ElevenLabs'}.`);

writeFileSync(archivoAgente, JSON.stringify({ agent_id: agentId, webhook_id: webhookId, actualizado: new Date().toISOString() }, null, 2) + '\n');
