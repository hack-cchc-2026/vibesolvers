# Consulta de disponibilidad por llamada (ElevenLabs)

Cuando WhatsApp y correo no bastan, Holgura **llama** al subcontratista con un agente de voz de ElevenLabs que pregunta qué fechas no tiene cuadrilla, repregunta si la respuesta es vaga, confirma lo entendido y cuelga. El texto que dijo la persona vuelve a Holgura, que lo interpreta (este módulo no interpreta nada). Se adaptó de lo que ya funciona en JUPITE (`scripts/crear-agente.mjs`, `src/dominio/postllamada.ts`, `/tecnico`).

| Archivo | Qué hace |
|---|---|
| `src/voz.js` | Configuración, variables dinámicas, llamada saliente, firma y lectura del webhook y del resultado web. Sin estado: todo por parámetros. |
| `public/telefono.html` + `telefono.js` | Teléfono simulado del subcontratista (modo web). |
| `agent/prompt-voz.md` | Prompt del agente de voz. |
| `scripts/crear-agente-voz.mjs` | Crea o actualiza el agente por API (`--mostrar` para ver el payload sin llamar). |
| `test/voz.test.js` | Pruebas sin red. |

## Modos (`HOLGURA_VOZ`)

- **`web`**: demo y pruebas, sin telefonía ni URL pública. Abre `/telefono.html` (opcional `?contacto=<id>`), aprieta «Activar teléfono» (desbloquea audio y micrófono). La página consulta `GET /api/voz/pendientes` cada 2,5 s; si hay una consulta, suena hasta 45 s o hasta `vence`. Al contestar abre una sesión **WebRTC** con el agente (`Conversation.startSession` de `@elevenlabs/client@1.44.0` desde jsdelivr) con las variables dinámicas, junta la transcripción con `onMessage` y, cuando el agente cuelga (o la persona aprieta Colgar), envía `POST /api/voz/resultado`. Si nadie contesta, si rechaza o si se cierra la pestaña (`sendBeacon`), también lo informa, con `contesto: false` y `motivo`.
  - **Modo manual**: sin `ELEVENLABS_AGENT_ID`, o si la voz no conecta (micrófono bloqueado, agente sin créditos), la página muestra la pregunta en texto y deja escribir la respuesta. Se demuestra todo el flujo sin cuenta de ElevenLabs.
- **`telefono`**: llamada real. Holgura llama a `iniciarLlamada({ telefono, variables })`, que hace `POST /v1/convai/twilio/outbound-call`; ElevenLabs marca desde el número de Twilio importado. Al terminar, ElevenLabs manda el webhook post-llamada firmado a `POST /api/entrada/elevenlabs`; el servidor verifica con `verificarFirma(cuerpoCrudo, cabecera 'elevenlabs-signature', secreto)` y lee con `leerPostLlamada`. Si la llamada no se pudo iniciar (ocupado, no contestó) llega `call_initiation_failure` → `tipo: 'falla'`. La página no suena en este modo.
- **Vacío** (por defecto): el teléfono de la página no suena. Con canales simulados la llamada la contesta la contraparte simulada; con `HOLGURA_CANALES=real` se usa la voz sintética de Twilio.

## Rutas que consume la página (las implementa `src/entrada.js`)

- `GET /api/voz/config` → `{ modo, agent_id|null, obra, contactos: [{ id, nombre }] }`
- `GET /api/voz/pendientes?contacto=<id>` → `[{ consulta, caso, contacto: { id, nombre }, pregunta, vence, variables }]`
- `POST /api/voz/resultado` ← `{ consulta, caso, contacto, contesto, conversation_id, transcripcion: [{ rol: 'agente'|'persona', texto }], texto?, motivo?, duracion_s }` (la página agrega `caso`, `contacto` y `duracion_s`; `leerResultadoWeb` los usa si vienen). Debe ser idempotente: puede llegar repetido (reintentos y `sendBeacon`).
- `POST /api/entrada/elevenlabs`: webhook post-llamada (modo teléfono). Verificar la firma con el **cuerpo crudo**, antes de `JSON.parse`.

`leerPostLlamada` y `leerResultadoWeb` devuelven la misma forma: `{ tipo: 'transcripcion'|'falla'|'ignorado', origen, conversation_id, consulta_id, caso_id, contacto_id, contesto, texto, transcripcion, resumen, exito, duracion_s, costo, datos_recogidos, motivo_falla }`. Los ids vuelven en `conversation_initiation_client_data.dynamic_variables` del webhook (por eso van en las variables).

## Variables de entorno

| Variable | Modo | Uso |
|---|---|---|
| `HOLGURA_VOZ` | todos | `web`, `telefono` o vacío. Vacío es apagado: la llamada la contesta la contraparte simulada. El servidor solo hace sonar el teléfono de la página con `HOLGURA_VOZ=web`. |
| `ELEVENLABS_AGENT_ID` | web, teléfono | id del agente (lo imprime el script) |
| `ELEVENLABS_API_KEY` | teléfono, script | clave con permiso de Agents (ConvAI) |
| `ELEVENLABS_PHONE_NUMBER_ID` | teléfono | id del número de Twilio importado en ElevenLabs |
| `ELEVENLABS_WEBHOOK_SECRET` | teléfono | secreto HMAC del webhook post-llamada |
| `HOLGURA_URL_PUBLICA` | script | URL HTTPS pública de Holgura; con ella el script crea el webhook |
| `ELEVENLABS_POST_CALL_WEBHOOK_ID` | script | reutiliza un webhook ya creado |
| `ELEVENLABS_VOICE_ID`, `ELEVENLABS_LLM`, `ELEVENLABS_TTS_MODEL` | script | voz (vacío = la predeterminada), LLM (`gpt-4.1-mini`), TTS (`eleven_flash_v2_5`) |

En modo web el agente debe ser **público** (se conecta con `agentId`, sin token), como en JUPITE. Para uno privado habría que pedir un `conversationToken` desde el servidor (no implementado).

## Crear el agente

1. En `.env`: `ELEVENLABS_API_KEY` (y `HOLGURA_URL_PUBLICA` si usarás modo teléfono).
2. `node scripts/crear-agente-voz.mjs --mostrar` para revisar el payload. Luego `node scripts/crear-agente-voz.mjs`.
3. Copiar el `ELEVENLABS_AGENT_ID` impreso a `.env`. Si creó el webhook, copiar el secreto (se muestra **una sola vez**) a `ELEVENLABS_WEBHOOK_SECRET`.
4. Los ids quedan en `.agente-voz.json`: **agregarlo a `.gitignore`**. Volver a correr el script actualiza prompt, voz y data collection; `--forzar` crea otro agente.

El agente queda con `first_message: "{{pregunta}}"`, idioma `es`, `end_call`, placeholders de las variables (para probarlo desde el panel), **data collection** (`disponible`, `fechas_no_disponible`, `desde_cuando`, `condiciones`, `confirmado`, `volver_a_llamar`) que llega en `datos_recogidos`, y el webhook en `platform_settings.workspace_overrides.webhooks` con eventos `transcript` y `call_initiation_failure`.

## Conectar un número de Twilio (modo teléfono)

1. Cuenta de Twilio con un número con voz (para llamar a móviles chilenos, habilitar Chile en *Voice → Geo permissions*; una cuenta de prueba solo llama a números verificados).
2. En ElevenLabs → Agents → **Phone numbers** → *Import number* → Twilio: número, Account SID y Auth Token. ElevenLabs configura el número en Twilio.
3. Copiar el id del número (`phnum_…`) a `ELEVENLABS_PHONE_NUMBER_ID`, asignarle el agente y poner `HOLGURA_VOZ=telefono`.
4. Holgura tiene que estar publicada en HTTPS (`HOLGURA_URL_PUBLICA`) para recibir el webhook.

## Verificado contra la documentación (19-12-2026)

- Llamada saliente: `POST /v1/convai/twilio/outbound-call` con `agent_id`, `agent_phone_number_id`, `to_number` y `conversation_initiation_client_data.dynamic_variables`; responde `success`, `message`, `conversation_id`, `callSid` ([doc](https://elevenlabs.io/docs/api-reference/twilio/outbound-call)). Existe además `telephony_call_config` (`ringing_timeout_secs`, detección de contestadora), no usado.
- Webhook: tipos `post_call_transcription`, `post_call_audio`, `call_initiation_failure`; cabecera `ElevenLabs-Signature`; `failure_reason` `busy|no-answer|unknown` con `metadata.type` `twilio|sip` ([doc](https://elevenlabs.io/docs/agents-platform/workflows/post-call-webhooks)).
- `data_collection_results`: mapa de `{ data_collection_id, value, rationale, … }`; `role` del transcript es `user|agent` ([doc](https://elevenlabs.io/docs/api-reference/conversations/get)).
- Data collection y webhook por agente: `platform_settings.data_collection` y `platform_settings.workspace_overrides.webhooks.{post_call_webhook_id, events}` ([doc](https://elevenlabs.io/docs/api-reference/agents/create)). Crear webhook: `POST /v1/workspace/webhooks` con `settings: { auth_type: 'hmac', name, webhook_url }` → `webhook_id`, `webhook_secret` ([doc](https://elevenlabs.io/docs/api-reference/webhooks/create)).
- SDK web: `@elevenlabs/client`, última versión **1.44.0** (registro de npm), `Conversation.startSession({ agentId, connectionType: 'webrtc' })`, `endSession`, `getId` ([doc](https://elevenlabs.io/docs/agents-platform/libraries/java-script)).

**No verificado en la documentación** (se tomó de JUPITE, que funciona en producción): el formato `t=<unix>,v0=<hex>` con HMAC-SHA256 de `t.cuerpo` y la tolerancia de 30 min (la doc solo remite al `constructEvent` del SDK); `dynamicVariables` y la forma de `onMessage` (`{ message, source: 'ai'|'user' }`) en el SDK; `built_in_tools.end_call`; `dynamic_variable_placeholders`; `conversation.max_duration_seconds`. Tampoco el endpoint SIP (`/v1/convai/sip-trunk/outbound-call`), que no se implementó. Nada se probó contra la API real (sin credenciales).

## Costos aproximados (no verificados en la página oficial)

ElevenLabs Agents: ~US$0,08 por minuto en planes pagados (Free: 15 min/mes), más el LLM, que se cobra aparte ([precios](https://elevenlabs.io/pricing/agents)). Twilio cobra aparte el número (~US$1–2/mes) y el minuto saliente a móviles de Chile (revisar su tarifa vigente). Una consulta típica dura 1–2 min: del orden de US$0,10–0,30 por llamada. El modo web no usa Twilio.
