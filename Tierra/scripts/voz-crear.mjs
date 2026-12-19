/**
 * Crea o actualiza el agente de voz en ElevenLabs, apuntando a nuestro Worker.
 *
 *   npm run voz:crear -- --url https://tierra.ejemplo.workers.dev --voz ID_DE_LA_VOZ
 *   npm run voz:crear -- --voces          muestra voces en español para elegir
 *
 * Necesita ELEVENLABS_API_KEY en .dev.vars (FALTA.md, A5) y el Worker publicado: el servicio le
 * habla a él. Deja el agente en wrangler.jsonc y el secreto compartido en .dev.vars. Después hay
 * que publicar de nuevo y subir las claves con `npm run claves`.
 */
import { parseArgs } from 'node:util';
import { alAzar } from '../src/acceso/firmas.ts';
import { ajuste, clave, claves, guardarAjuste, guardarClave, salir } from './apoyo.mjs';

const { values } = parseArgs({
  options: {
    url: { type: 'string' },
    voz: { type: 'string' },
    voces: { type: 'boolean', default: false },
  },
});

const llave = clave('ELEVENLABS_API_KEY', 'A5');

async function pedir(metodo, camino, cuerpo) {
  const r = await fetch(`https://api.elevenlabs.io${camino}`, {
    method: metodo,
    headers: { 'xi-api-key': llave, ...(cuerpo && { 'content-type': 'application/json' }) },
    ...(cuerpo && { body: JSON.stringify(cuerpo) }),
  });
  if (!r.ok) salir(`ElevenLabs respondió ${r.status} a ${metodo} ${camino}:\n${(await r.text()).slice(0, 800)}`);
  return r.json();
}

if (values.voces) {
  const propias = await pedir('GET', '/v2/voices?language=es&page_size=30');
  console.log('\nEn tu cuenta, en español:');
  for (const v of propias.voices) console.log(`  ${v.voice_id}  ${v.name}  ${v.labels?.accent ?? ''}`);
  const otras = await pedir('GET', '/v1/shared-voices?language=es&page_size=30&sort=usage_character_count_1y');
  console.log('\nEn la biblioteca (hay que agregarlas a tu cuenta desde la página antes de usarlas):');
  for (const v of otras.voices) console.log(`  ${v.voice_id}  ${v.name}  ${v.accent ?? ''}  ${v.gender ?? ''}`);
  process.exit(0);
}

const url = (values.url ?? ajuste('URL_PUBLICA')).replace(/\/$/, '');
if (!url.startsWith('https://')) {
  salir('Falta --url con la dirección pública del Worker. ElevenLabs no puede llamar a este computador.');
}

// El secreto compartido se crea una vez. ElevenLabs lo guarda y lo manda en cada turno.
let secreto = claves().VOZ_SECRETO;
if (!secreto) {
  secreto = alAzar();
  guardarClave('VOZ_SECRETO', secreto);
}
const { secrets } = await pedir('GET', '/v1/convai/secrets');
const previo = secrets.find((s) => s.name === 'tierra-voz');
const guardado = previo
  ? await pedir('PATCH', `/v1/convai/secrets/${previo.secret_id}`, { type: 'update', name: 'tierra-voz', value: secreto })
  : await pedir('POST', '/v1/convai/secrets', { type: 'new', name: 'tierra-voz', value: secreto });

const configuracion = {
  name: 'Tierra · Guía de inspección',
  conversation_config: {
    agent: {
      // Vacío: abre la conversación nuestra aplicación, cuando la cámara ya está lista.
      first_message: '',
      language: 'es',
      prompt: {
        // Las instrucciones del Guía viven en nuestro servidor. Aquí no hay nada que decidir.
        prompt: 'Transmite lo que responde el modelo propio.',
        llm: 'custom-llm',
        custom_llm: {
          url: `${url}/voz/v1`,
          model_id: 'tierra-guia',
          api_key: { secret_id: guardado.secret_id ?? previo.secret_id },
          api_type: 'chat_completions',
          // Para pedirle después cuánto costó cada conversación.
          request_headers: {
            'x-tierra-conversacion': { variable_name: 'system__conversation_id' },
          },
        },
        temperature: null,
        // Si nuestro servidor falla, contesta nuestro servidor. Ningún turno ocurre fuera del arnés.
        backup_llm_config: { preference: 'disabled' },
        cascade_timeout_seconds: 15,
        built_in_tools: {
          skip_turn: { type: 'system', name: 'skip_turn', description: '', params: { system_tool_type: 'skip_turn' } },
        },
      },
    },
    asr: { quality: 'high', keywords: ['Tierra', 'guardapolvo', 'sifón', 'fragüe', 'plomo', 'desagüe', 'palmeta'] },
    turn: {
      // Quien inspecciona pasa ratos callado mientras prueba algo. No hay que apurarlo.
      turn_timeout: 30,
      silence_end_call_timeout: -1,
      turn_eagerness: 'normal',
      interruption_ignore_terms: ['ya', 'ok', 'okey', 'mm', 'ajá', 'dale'],
      soft_timeout_config: { timeout_seconds: 3.5, message: 'Un momento.', disable_until_first_user_message: true },
    },
    tts: {
      model_id: 'eleven_v4_turbo',
      ...(values.voz && { voice_id: values.voz }),
      speed: 1.05,
      text_normalisation_type: 'elevenlabs',
    },
    conversation: {
      max_duration_seconds: 5400,
      client_events: [
        'conversation_initiation_metadata',
        'ping',
        'audio',
        'interruption',
        'user_transcript',
        'tentative_user_transcript',
        'agent_response',
        'agent_response_correction',
        'client_error',
      ],
    },
  },
  platform_settings: {
    // El código firmado de la visita viaja en el cuerpo adicional de cada turno.
    overrides: { custom_llm_extra_body: true },
    auth: { enable_auth: true },
    // La voz de las personas no se guarda allá; las transcripciones, una semana.
    privacy: { record_voice: false, retention_days: 7 },
    call_limits: { agent_concurrency_limit: 4, daily_limit: 100 },
  },
};

const agente = ajuste('VOZ_AGENTE_ID');
if (agente) {
  await pedir('PATCH', `/v1/convai/agents/${agente}`, configuracion);
  console.log(`\nAgente ${agente} actualizado.`);
} else {
  const { agent_id } = await pedir('POST', '/v1/convai/agents/create', configuracion);
  guardarAjuste('VOZ_AGENTE_ID', agent_id);
  console.log(`\nAgente ${agent_id} creado y anotado en wrangler.jsonc.`);
}
if (!values.voz && !agente) console.log('Quedó con la voz por defecto. Para elegir otra: npm run voz:crear -- --voces');
console.log('\nFalta subir las claves y publicar:\n\n  npm run claves\n  npm run deploy\n');
