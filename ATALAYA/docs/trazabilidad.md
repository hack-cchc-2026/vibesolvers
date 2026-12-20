# Trazabilidad: quién decidió qué, con qué regla, qué lo disparó y cuánto costó

Cada reclamo deja una **línea de tiempo** que se puede mostrar en el proyector (`/traza?reclamo=REC-1001`) o descargar en JSON. Cada paso de esa línea responde cuatro preguntas:

| Pregunta         | Campo del evento                                                                                | Ejemplo                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ¿Quién actuó?    | `actor`: `cliente`, `agente_ia`, `regla`, `tecnico`, `subcontratista`, `supervisor`, `constructora`, `administracion`, `ejecutivo` o `sistema` | La IA extrajo «categoría: humedad»; una **regla** fijó la urgencia                                    |
| ¿Con qué regla?  | `regla: { id, texto }`                                                                          | `R-CONFIRMAR-HORA`: «la visita queda agendada solo si el técnico confirma la hora»                    |
| ¿Qué lo disparó? | `disparado_por`: el id del evento que lo causó                                                  | `visita_agendada` ← `visita_confirmada` ← `llamada_tecnico` ← `visita_propuesta` ← `llamada_iniciada` |
| ¿Cuánto costó?   | `costo: { usd, concepto, detalle, tipo }`, con `tipo` medido o estimado                         | voz 3,1 min · LLM 14.200 tokens de entrada / 640 de salida                                            |

Esto calza con el principio del proyecto: **la IA conversa y extrae datos, pero la urgencia, la garantía y la asignación salen de reglas revisables en código**. En la traza se ve dónde termina una y dónde empieza la otra: los pasos de la IA aparecen en morado y los de las reglas en naranjo claro, con el texto de la regla al lado. Lo simulado también se nota: en modo demo, la aceptación automática de la constructora queda con actor `sistema` y la marca «(simulado)».

Fecha de esta evaluación y de todas las fuentes consultadas: **19-12-2026**.

## 1. Herramientas evaluadas

Antes de elegir hay que tener claro el contexto. **El LLM no lo llama el Worker, lo llama ElevenLabs**: uno de sus modelos incluidos (`gpt-4.1-mini` por defecto en `scripts/crear-agente.mjs`) o, con `LLM=claude-…` y clave propia, Claude como custom LLM. Lo que sigue sobre AI Gateway y sobre los precios de Claude vale para ese segundo caso. El Worker solo ve las tools (`/tools/*`), los eventos de `/llamada`, la ficha en vivo, el juez de troleo y la revisión de fotos (los tres con Claude) y, al final de la llamada, el post-call webhook. No usamos LangChain ni LangGraph. El Worker corre en workerd (no en Node), con un Durable Object (`AgendaDO`) que ya guarda el estado del demo.

| Herramienta                                                              | Qué trazaría aquí                                                                                                                  | Esfuerzo de integración                                                                                                                                      | Costo (dic-2026)                                                                                                 | Dónde quedan los datos                                                                                   | Ley 19.628 / 21.719                                                                                                                                |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Registro propio en el DO** (`src/dominio/traza.ts`)                    | Todo lo que decide el sistema: actor, regla, causa y costo de cada paso, con el vocabulario del negocio                            | Medio, pero ya hecho: un módulo puro con pruebas y una llamada por punto de acción                                                                           | $0 extra (storage del DO que ya existe)                                                                          | Cloudflare, en el mismo DO que la agenda                                                                 | Lo controlamos nosotros: sin nombre, teléfono, RUT, correo ni dirección (`datosMinimos`)                                                           |
| **Post-call webhook de ElevenLabs**                                      | Duración, costo en créditos, tokens del LLM, resumen y resultado de cada llamada                                                   | Bajo: un endpoint con HMAC (hecho) y configurarlo en el workspace                                                                                            | Incluido                                                                                                         | ElevenLabs (EE. UU. por defecto; 2 años de retención por defecto) y luego nuestro DO, solo con lo mínimo | La traza guarda solo el resumen (recortado a 240 caracteres) y los números. La transcripción completa queda en ElevenLabs y en el historial de llamadas de D1 |
| **Historial de ElevenLabs** (`GET /v1/convai/conversations/{id}`, panel) | Transcripción, tool calls, `metadata.cost`, `charging.llm_usage` y trazas OTel propias (`?format=opentelemetry`)                   | Ninguno (ya existe)                                                                                                                                          | Incluido                                                                                                         | ElevenLabs                                                                                               | Hay que configurar la retención y la redacción en ElevenLabs                                                                                       |
| **Cloudflare AI Gateway** (delante de Claude)                            | Cada request al LLM: tokens, costo, latencia, estado, modelo; opcionalmente prompt y respuesta                                     | Bajo: cambiar la URL del custom LLM (`LLM_URL`, hecho en `scripts/crear-agente.mjs`)                                                                         | Gratis (analytics, caché, rate limit). Los logs cuentan en el pool de Observability                              | Cloudflare. Los gateways creados desde el 24-09-2026 guardan logs en Workers Logs (7 días)               | Con `cf-aig-collect-log-payload: false` guarda solo tokens, costo y estado, sin texto (es lo que configura el script por defecto)                  |
| **Workers Observability** (Logs + Traces)                                | Logs JSON indexados (cada tool: `{evento, tool, ok, reclamo_id, conversacion_id, error}`) y spans automáticos de fetch, DO y RPC   | Mínimo: ya está `observability.enabled` en `wrangler.example.jsonc`. Traces con `observability.traces.enabled` (beta)                                        | Free: 0,5 GB/día y 7 días. Paid: 50 GB + 10 GB-mes, luego $0,25/GB y $0,10/GB-mes (desde 01-12-2026)             | Cloudflare                                                                                               | El log de tools ya **no** lleva el body (antes llevaba nombre y teléfono del cliente)                                                              |
| **Logpush / Tail Workers**                                               | Exportar logs a R2, un SIEM, etc.                                                                                                  | Medio. Tail Workers solo en el plan Paid                                                                                                                     | Según el volumen                                                                                                 | Donde se exporte                                                                                         | Más copias = más superficie. No hace falta para el demo                                                                                            |
| **OpenTelemetry GenAI / OpenLLMetry**                                    | Spans `gen_ai.*` estándar                                                                                                          | Medio-alto: las convenciones GenAI siguen en estado _Development_. OpenLLMetry apunta a Node (sin confirmar en workerd). ServiceNow compró Traceloop en 2026 | Abierto (Apache-2.0)                                                                                             | Donde se exporte (Cloudflare exporta OTLP/HTTP JSON)                                                     | Depende del destino                                                                                                                                |
| **LangSmith**                                                            | Trazas de lo que el Worker instrumente (tools) o lo que se reingiera desde el webhook. No vería el LLM, porque lo llama ElevenLabs | Medio: SDK JS con soporte declarado para Workers (no probado aquí) o OTLP                                                                                    | Developer gratis (5k trazas/mes, 14 días); Plus $39/usuario/mes. Fuentes secundarias: ~$5 por 1.000 trazas extra | EE. UU. o UE. Self-host solo Enterprise                                                                  | Transferencia internacional más un proveedor extra                                                                                                 |
| **Langfuse cloud**                                                       | Igual que LangSmith (trazas, scores, costos)                                                                                       | Medio: el SDK no confirma soporte de workerd. Se puede vía OTLP con `fetch`                                                                                  | Hobby gratis (50k unidades/mes, 30 días); Core $29/mes. ClickHouse lo compró el 16-01-2026                       | UE, EE. UU. o Japón                                                                                      | Transferencia internacional más un proveedor extra                                                                                                 |
| **Langfuse self-host**                                                   | Ídem                                                                                                                               | Alto: Postgres + Redis + ClickHouse + S3 + dos contenedores                                                                                                  | Infraestructura propia                                                                                           | Donde lo alojemos (podría ser en Chile)                                                                  | El mejor control, pero es infraestructura que nadie va a mantener en una hackathon                                                                 |
| **Arize Phoenix / AX**                                                   | Trazas OpenInference                                                                                                               | Medio-alto. OTLP protobuf/gRPC; sin confirmar si acepta OTLP JSON (lo único que exporta Cloudflare)                                                          | Phoenix self-host gratis (Elastic 2.0); AX Free 25k spans                                                        | Propio o EE. UU./UE/Canadá                                                                               | Ídem                                                                                                                                               |
| **Helicone**                                                             | Proxy de requests al LLM                                                                                                           | Bajo (cambiar la base URL), pero ElevenLabs habla con el LLM, no el Worker                                                                                   | Hobby gratis (10k req/mes, 7 días)                                                                               | EE. UU. o UE                                                                                             | Dos cambios de dueño en 2026 (Mintlify en marzo, Experiential Labs en diciembre): riesgo de continuidad alto                                       |

## 2. Recomendación

**Registro de eventos propio en el DO como fuente de verdad + post-call webhook de ElevenLabs + AI Gateway delante de Claude + logs JSON en Workers Observability.** LangSmith, Langfuse, Phoenix y Helicone **sobran** para este caso. Las dos primeras piezas y los logs están en el código; AI Gateway es opcional y solo aplica si el agente usa Claude con clave propia (sección 5.3).

Esto confirma la expectativa inicial, con dos matices.

1. **La pregunta central («quién decidió qué, con qué regla») no la responde ninguna herramienta externa.** LangSmith o Langfuse muestran llamadas a modelos y spans. No saben que `R-CONFIRMAR-HORA` es una regla del negocio ni que un técnico apretó «Sí, puedo». Ese vocabulario vive en nuestro dominio, así que el registro tiene que ser nuestro. Además, el DO ya es la fuente de verdad de la agenda, con escrituras atómicas, sin proveedor nuevo ni datos que salgan de donde ya están.
2. **Las herramientas de trazas de LLM no ven nuestro LLM.** Lo llama ElevenLabs, no el Worker. Para verlo con LangSmith o Langfuse habría que poner el Worker como proxy del LLM (ver la opción B abajo) o reingerir el webhook. Lo primero ya lo resuelve AI Gateway sin código y lo segundo ya lo hacemos en el DO. Sumar otro SaaS también suma otra transferencia internacional de datos personales sin aportar una pregunta nueva.
3. **Matiz sobre AI Gateway: hoy da logs y costo por request, pero no por conversación.** ElevenLabs permite headers extra en el custom LLM, pero una variable dinámica reemplaza el header completo, así que no se puede armar el JSON de `cf-aig-metadata` con `system__conversation_id`. El script manda metadata fija (`{"app":"postventa","agente":"cliente"}` o `"tecnico"`). El costo **por reclamo** sale del webhook post-llamada (`charging.llm_usage`), que sí trae el id de la conversación.
4. **Matiz sobre OTel.** Los logs ya son JSON plano con nombres estables (`evento`, `tool`, `reclamo_id`, `conversacion_id`), así que se filtran en Workers Logs y se pueden exportar por OTLP. No adoptamos las convenciones `gen_ai.*` porque siguen en estado _Development_ y el Worker no hace las llamadas al LLM.

**A futuro (opción B, no implementada):** que el custom LLM apunte a un endpoint del Worker (`/llm/v1/chat/completions`) que reciba `X-Conversation-Id` como variable dinámica y reenvíe en streaming a AI Gateway con `cf-aig-metadata: {"conversation_id": "...", "reclamo": "..."}`. Daría costo medido por conversación en el gateway y permitiría usar la API nativa de Anthropic con _prompt caching_ (la capa compatible con OpenAI no lo tiene). Queda fuera por ahora porque mete un salto más en la ruta más sensible a la latencia (la voz) y porque, para lo que hay que mostrar, el webhook ya entrega el uso medido.

## 3. Qué quedó implementado

| Pieza                          | Archivo                                                       | Qué hace                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------ | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registro append-only           | `src/dominio/traza.ts`                                        | Eventos `EVT-n` en bloques de 100 en el storage del DO. Nunca se editan: una corrección es un evento nuevo (`correccion`). Vincula la conversación con el reclamo (también el id de ElevenLabs como alias del id de `/llamada`). `datosMinimos` descarta nombre, teléfono, RUT, correo, dirección y unidad                                                                 |
| Qué evento sale de cada acción | `src/dominio/trazar.ts`                                       | Traduce cada tool, la consulta al técnico, su respuesta y el cierre a eventos con actor, regla y causa. Reglas: `R-CONFIRMAR-DATOS`, `R-URGENCIA-DEFECTO`, `R-CATEGORIA-DEFECTO`, `R-AGENDA`, `R-CONFIRMAR-HORA`, `R-HORA-BLOQUEADA`, `R-OTRO-TECNICO`, `R-ESCALAR`, `R-CONTACTO` y las de garantía (`R-GARANTIA-*`, con el texto que devuelve `src/dominio/garantias.ts`) |
| Enganche                       | `src/dominio/trazador.ts`                                     | Lo llama `AgendaDO` con una línea por punto de acción. **Nunca corta el flujo**: si anotar falla, el reclamo sigue y la falla queda visible arriba en `/traza`                                                                                                                                                                                                             |
| Costos                         | `src/dominio/costos.ts`                                       | Tabla de precios configurable y totales por reclamo, por día (hora de Chile) y por reclamo resuelto; cada costo dice si es medido o estimado                                                                                                                                                                                                                               |
| Intentos de tools              | `src/dominio/intentos.ts`                                     | Cada intento con ids, actor, versión de agente y de reglas (`id@vN`), inicio, fin, duración (procesamiento y espera humana), resultado, reintentos y costo (desconocido por intento). La misma tool repetida en la misma conversación queda como `reintento`, sin repetir eventos ni costo                                                                                 |
| Indicadores                    | `src/dominio/indicadores.ts`                                  | Los indicadores de seguimiento: latencia mediana y p95 por tool, costo por incidente y por caso resuelto, pendientes vencidos, contactos preventivos útiles, visitas devueltas, aceptación al primer envío, recurrencias y urgencias omitidas, cada uno con período, numerador y denominador. Salen en JSON por `GET /api/panel`; la página `/panel` todavía no los dibuja (muestra cuatro cifras con «~») |
| Webhook post-llamada           | `src/dominio/postllamada.ts`, `src/transporte/traza-rutas.ts` | `POST /webhooks/elevenlabs`: verifica la firma HMAC (`ElevenLabs-Signature: t=…,v0=…`, ventana de 30 min, acepta varios `v0` al rotar el secreto, comparación en tiempo constante). Guarda en la traza duración, créditos, tokens, resumen y resultado, y es idempotente por conversación. Además deja la transcripción en el historial de llamadas de D1 y la tarea de lo que quedó pendiente (`src/dominio/fin-llamada.ts`)                                                                                                |
| Página                         | `src/paginas/traza.ts`                                        | `/traza` y `/traza?reclamo=…`: línea de tiempo legible en proyector, actualización cada 3 s, enlaces «disparado por», resumen de costos y «quién actuó». Se llega desde el menú lateral («Traza») y desde «Ver la traza» en cada reclamo de la agenda                                                                                                                                           |
| Exportar                       | `GET /api/traza?reclamo=…&descargar=1`                        | El mismo contenido en JSON (`traza-REC-1001.json`)                                                                                                                                                                                                                                                                                                                         |
| Logs                           | `src/index.ts`                                                | Una línea JSON por tool, sin el body                                                                                                                                                                                                                                                                                                                                       |

Para engancharse desde otro módulo del DO: `await this.trazador().evento({ actor, tipo, resumen, reclamo_id, regla?, datos? }, new Date())`.

## 4. Costos

Los costos se calculan con una tabla de precios que se cambia sin tocar código (variable `PRECIOS` del Worker, JSON parcial: lo que no se indique usa el valor por defecto). Son precios de lista en dólares, consultados el 19-12-2026 (sección 9): lo que muestra la traza es una estimación con esas tarifas, no la factura del proveedor.

Atención: los precios por defecto del LLM son los de Claude Sonnet 5.5, y el modelo por defecto del agente es `gpt-4.1-mini`. Si el agente no usa Claude Sonnet 5.5, hay que poner en `PRECIOS` las tarifas del modelo que sí usa; si no, el costo del LLM sale calculado con las de Sonnet. El evento de la traza dice siempre «LLM (Claude)» (`src/dominio/trazador.ts`).

| Clave                                             | Por defecto     | De dónde sale                                                                          |
| ------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------- |
| `voz_usd_por_minuto`                              | 0,08            | ElevenLabs Agents, minuto adicional en todos los planes                                |
| `llm_usd_por_millon_entrada` / `_salida`          | 2 / 10          | Claude Sonnet 5.5 (Haiku 5.5: 0,10 / 0,50; Opus 5.5: 4 / 20). Con otro `LLM`, ajústalo |
| `llm_tokens_prompt`                               | 4000            | Tamaño aproximado del prompt del agente, para estimar cuando no hay uso medido         |
| `ficha_usd_por_millon_entrada` / `_salida`        | 0,10 / 0,50     | Claude Haiku 5.5, el modelo de la ficha en vivo                                        |
| `clp_por_usd`                                     | 950             | Solo para mostrar en pesos                                                             |

- **Voz**: `metadata.call_duration_secs` del webhook × precio por minuto.
- **LLM**: si el webhook trae `charging.llm_usage` se usan esos tokens (en la traza dice «medido por ElevenLabs»). Si no, se estima desde la transcripción: en cada turno del agente se suma el prompt más la historia como entrada y el turno como salida (en la traza dice «estimado»).
- **Ficha en vivo**: se cuentan los caracteres que entran y salen de la ficha en vivo durante la llamada (≈4 caracteres por token) y se anotan como un costo al terminarla.
- **Fotos del chat**: Claude Sonnet 5.5, con los tokens que informa la API y los precios `llm_*`. Entra en la traza con el concepto «llm», como estimado. Si cambias `llm_*` por el modelo del agente, cambia también este costo.
- **Juez de troleo**: Claude Sonnet 5.5 revisa cada frase de quien llama. Su costo todavía no entra en la traza. A precio de lista son unos US$0,005 por frase (≈1.000 tokens de entrada y ≈300 de salida, contando lo que piensa).
- **Por reclamo resuelto**: costo total ÷ reclamos con visita agendada, cierre o resueltos en la llamada.

Ejemplo de `PRECIOS` para usar Haiku 5.5 con dólar a 940:

```json
{ "llm_usd_por_millon_entrada": 0.1, "llm_usd_por_millon_salida": 0.5, "clp_por_usd": 940 }
```

## 5. Activación paso a paso (integrador)

Nada de esto lo corre el repo solo: son pasos manuales con las cuentas del equipo. **Ningún id de cuenta, gateway o agente va al repo**: van en `.env` (local, no se sube) o en los secretos del Worker.

### 5.1 Secreto del webhook en el Worker

1. En ElevenLabs → _Agents Platform_ → _Settings_ → _Webhooks_ (nivel workspace), crea un webhook con URL `https://<tu-worker>/webhooks/elevenlabs`. ElevenLabs genera el **secreto HMAC**: cópialo.
2. Guárdalo en el Worker:

   ```bash
   pnpm exec wrangler secret put ELEVENLABS_WEBHOOK_SECRET
   ```

3. En _Post-call webhooks_ elige ese webhook con el evento **transcript** (`post_call_transcription`). No hace falta `audio`.
4. Opcional: activa los reintentos (`retry_enabled`). El endpoint es idempotente: un reintento responde `{"ok":true,"repetido":true}` y no duplica el costo.

Si el secreto no está configurado, el endpoint responde 401 «Falta ELEVENLABS_WEBHOOK_SECRET». No acepta nada sin firma.

### 5.2 Precios (opcional)

En `wrangler.jsonc`, `vars.PRECIOS` con el JSON parcial de la sección 4 (vacío = valores por defecto). Los precios en uso se ven en `/api/traza` → `precios`.

### 5.3 Claude a través de AI Gateway

1. En el dashboard de Cloudflare → _AI_ → _AI Gateway_, crea un gateway (p. ej. `postventa`). Los gateways nuevos son **autenticados**: crea un token de API con permiso **AI Gateway Run**.
2. En `.env` (local, no se sube):

   ```bash
   LLM=claude-sonnet-5-5
   ANTHROPIC_API_KEY=sk-ant-…
   LLM_URL=https://gateway.ai.cloudflare.com/v1/<id-de-cuenta>/<gateway>/compat
   AI_GATEWAY_TOKEN=<token con AI Gateway Run>
   AI_GATEWAY_GUARDAR_TEXTO=false
   ```

   - Con una URL de `/compat`, el script manda el modelo como `anthropic/claude-sonnet-5-5`, que es lo que pide AI Gateway.
   - `AI_GATEWAY_TOKEN` queda como secreto de ElevenLabs (`cf-aig-token-postventa`) y viaja en el header `cf-aig-authorization`. La key de Anthropic sigue en `Authorization`, como hoy.
   - Con `AI_GATEWAY_GUARDAR_TEXTO=false` (por defecto) el gateway guarda tokens, costo, latencia y estado, pero **no el texto** de la conversación (`cf-aig-collect-log-payload: false`).
   - También manda `cf-aig-metadata: {"app":"postventa","agente":"cliente"}` (o `"tecnico"`) para filtrar los logs por agente.

3. Revisa lo que se va a enviar, sin llamar a ElevenLabs:

   ```bash
   pnpm run agente -- --mostrar
   ```

4. Aplica el cambio en los dos agentes (esto sí modifica los agentes reales):

   ```bash
   pnpm run agente
   ```

5. Haz una llamada de prueba y revisa en el dashboard del gateway que aparezca el request con sus tokens y su costo.

**Respaldo si Claude falla.** Sin configurar nada más, el script deja a ElevenLabs con su LLM por defecto como respaldo: si Claude no responde en 8 s, la llamada sigue con ese modelo (`backup_llm_config` y `cascade_timeout_seconds` en `scripts/crear-agente.mjs`; es configuración de ElevenLabs, sin prueba automática). Opcional, entre modelos de Claude: en el gateway, crea una _ruta dinámica_ (p. ej. `postventa`) con un nodo Model a `anthropic/claude-sonnet-5-5` y otro de respaldo (p. ej. `anthropic/claude-haiku-5-5`), y usa `LLM=dynamic/postventa`. Las rutas dinámicas solo funcionan con el formato chat completions, que es el que usa ElevenLabs. No está probado el respaldo entre proveedores distintos.

Para volver atrás: borra `LLM_URL` del `.env` y corre de nuevo `pnpm run agente`. La URL vuelve a `https://api.anthropic.com/v1`.

### 5.4 Logs y trazas del Worker

`observability.enabled` ya viene en `wrangler.example.jsonc`. En _Workers & Pages_ → el Worker → _Observability_, filtra por `evento = "tool"` o por `reclamo_id`. Para spans automáticos (fetch, DO), agrega `"traces": { "enabled": true }` dentro de `observability` (beta).

### 5.5 Probar en local, sin gastar créditos

```bash
pnpm run dev
```

Abre `/llamada?prueba` y luego `/traza`. Para probar el webhook con una firma válida, usa el secreto de `.dev.vars` (`ELEVENLABS_WEBHOOK_SECRET`) y firma `"<t>.<cuerpo>"` con HMAC-SHA256. `test/postllamada.test.ts` tiene el ejemplo.

## 6. Datos personales (Ley 19.628; Ley 21.719 desde el 15-10-2027)

La Ley 21.719 debía entrar en vigor el 01-12-2026. La **Ley 21.855** (D.O. 23-11-2026) la postergó al **15-10-2027**. Hasta entonces rige la Ley 19.628. Igual conviene diseñar para la 21.719 (minimización, seguridad, transferencias internacionales con garantías, aviso de brechas):

- **Minimización**: la traza guarda ids (`REC-…`, `TEL-…`, conversación), categorías, urgencias, reglas y números. Del cliente no guarda nombre, teléfono, RUT, correo, dirección ni unidad (se descartan solos aunque alguien los pase). Sí aparecen el técnico y la empresa subcontratista que responde (son contactos de trabajo y parte de la decisión). La ficha en vivo solo deja los **nombres** de los campos que la IA llenó, no sus valores.
- **La transcripción completa queda fuera de la traza**, pero no fuera del sistema. ElevenLabs la guarda con su retención y redacción configurables. El historial de llamadas (tabla `llamadas` de D1, `src/dominio/historial-llamadas.ts`) guarda la transcripción completa de cada llamada, con nombre y teléfono si la persona los dijo, para que la jefatura revise en `/conversaciones` qué pasó. Solo la leen las rutas de operación, que quedan detrás de Cloudflare Access cuando está configurado. No tiene purga automática. La traza guarda solo el resumen, que es texto libre y puede traer datos personales; ver limitaciones.
- **Logs**: el log de cada tool ya no lleva el body. AI Gateway guarda sin texto por defecto.
- **Transferencia internacional**: ElevenLabs, Anthropic y Cloudflare procesan fuera de Chile. Chile aún no tiene lista de países adecuados (la Agencia no opera), así que en una empresa real hay que apoyarse en los DPA y cláusulas contractuales de cada proveedor. Por eso **no** sumamos un cuarto proveedor (LangSmith o Langfuse) solo para ver trazas.
- **Retención**: hoy la traza vive mientras viva el demo (`/api/reiniciar` la borra). El historial de llamadas en D1 sobrevive al reinicio. En una empresa real hay que definir un plazo para los dos (p. ej. la garantía de la partida más un margen) y una purga.

## 7. Las cinco preguntas de las bases, aplicadas a la traza

| Pregunta                               | Respuesta                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **¿Quién es su dueño?**                | La jefatura de postventa: la traza es su evidencia de qué pasó con cada reclamo. El equipo de TI es dueño del código de las reglas (`src/dominio/`), que se revisa como cualquier cambio.                                                                                                                                                   |
| **¿Cuándo actúa?**                     | En cada acción del sistema, en el momento: la tool que llama el agente, la regla que se aplica, la llamada al técnico y su respuesta, el cierre. El costo llega al cortar la llamada (webhook).                                                                                                                                             |
| **¿Hasta dónde llega sola?**           | Solo anota: no decide nada ni cambia el flujo. Si anotar falla, el reclamo sigue y la falla queda a la vista. Lo que decide la IA aparece como «IA» y lo que decide una regla, como «Regla», con su texto.                                                                                                                                  |
| **¿Cómo se corrige?**                  | Nunca se edita un evento. Una corrección es un evento nuevo (`correccion`) con quién la hizo y qué cambió, enlazado al cierre. Si una regla está mal: las 11 reglas versionadas se publican como versión nueva en `/gobernanza`, sin desplegar, y cada intento cita la versión vigente (`id@vN`); las reglas `R-*` de `src/dominio/trazar.ts` se cambian en código, y la traza muestra desde cuándo aplica el texto nuevo.                                                                                                            |
| **¿Qué necesita para funcionar en una empresa real?** | Retención y purga definidas. Exportar a un almacenamiento de largo plazo (Logpush o R2) si se auditan reclamos de años atrás. Acceso por rol a `/traza` con Cloudflare Access (sin configurarlo, es pública como el resto del demo; ver `acceso.md`). Costo por conversación medido en el gateway (opción B). Y los DPA de los proveedores. |

## 8. Limitaciones y lo que no está confirmado

- **Costos estimados vs. medidos**: si el webhook no trae `charging.llm_usage`, el costo del LLM es una estimación desde la transcripción. No está confirmado si ElevenLabs llena ese campo (o cobra LLM) cuando se usa un custom LLM. Hay que revisarlo en la primera llamada real (`metadata.charging.llm_charge`). La ficha en vivo y las fotos siempre son estimadas, y el juez de troleo no suma.
- **AI Gateway**: el endpoint `/compat` está marcado como _deprecated_ para integraciones nuevas, aunque Cloudflare dice que sigue funcionando. Se infiere, sin confirmar, que ElevenLabs agrega `/chat/completions` a la URL del custom LLM, como hace hoy con `api.anthropic.com/v1`. Si fallara, se vuelve atrás borrando `LLM_URL`.
- **Correlación del gateway por conversación**: no es posible sin la opción B (ver sección 2).
- **Resumen de la llamada**: lo escribe ElevenLabs en texto libre y podría incluir un nombre. En la traza se guarda recortado a 240 caracteres (`datosMinimos`); el historial de llamadas de D1 lo guarda hasta 600. Si se quiere cero datos personales en la traza, se puede dejar de guardar.
- **Sin Cloudflare Access, `/traza` no tiene autenticación**, igual que `/agenda` en el demo. Con Access, solo la ven jefatura y ejecutivos (`acceso.md`).
- **El webhook necesita el Worker desplegado** y el secreto configurado. En local se prueba con firmas generadas a mano (sección 5.5).

## 9. Fuentes (consultadas el 19-12-2026)

- ElevenLabs, post-call webhooks: https://elevenlabs.io/docs/agents-platform/workflows/post-call-webhooks
- ElevenLabs, firma del webhook (SDK oficial): https://github.com/elevenlabs/elevenlabs-js/pull/509 y https://github.com/elevenlabs/elevenlabs-js/pull/512
- ElevenLabs, conversación (`metadata.cost`, `charging`): https://elevenlabs.io/docs/api-reference/conversations/get
- ElevenLabs, custom LLM y `request_headers`: https://elevenlabs.io/docs/agents-platform/customization/llm/custom-llm y https://elevenlabs.io/docs/api-reference/agents/create
- ElevenLabs, variables dinámicas de sistema: https://elevenlabs.io/docs/agents-platform/customization/personalization/dynamic-variables
- ElevenLabs, reintentos de webhooks (changelog 14-12-2026): https://elevenlabs.io/docs/eleven-api/resources/webhooks
- ElevenLabs, residencia de datos: https://elevenlabs.io/docs/overview/administration/data-residency
- ElevenLabs, precios de agentes: https://elevenlabs.io/pricing/agents
- Cloudflare AI Gateway, chat completions (`/compat`): https://developers.cloudflare.com/ai-gateway/usage/chat-completion/
- Cloudflare AI Gateway, autenticación: https://developers.cloudflare.com/ai-gateway/configuration/authentication/
- Cloudflare AI Gateway, metadata: https://developers.cloudflare.com/ai-gateway/configuration/custom-metadata/
- Cloudflare AI Gateway, logs: https://developers.cloudflare.com/ai-gateway/observability/logging/
- Cloudflare AI Gateway, rutas dinámicas: https://developers.cloudflare.com/ai-gateway/features/dynamic-routing/
- Cloudflare AI Gateway, precios: https://developers.cloudflare.com/ai-gateway/reference/pricing/
- Cloudflare Observability, precios (desde 01-12-2026): https://developers.cloudflare.com/observability/pricing/
- Workers Logs: https://developers.cloudflare.com/workers/observability/logs/workers-logs/
- Workers Traces: https://developers.cloudflare.com/workers/observability/traces/
- Exportar OTLP desde Workers: https://developers.cloudflare.com/workers/observability/exporting-opentelemetry-data/
- Tail Workers: https://developers.cloudflare.com/workers/observability/logs/tail-workers/
- Anthropic, precios: https://platform.claude.com/docs/en/about-claude/pricing
- Anthropic, capa compatible con OpenAI (sin prompt caching): https://platform.claude.com/docs/en/api/openai-sdk
- LangSmith, precios: https://www.langchain.com/pricing · Workers: https://support.langchain.com/articles/1885761495-how-do-i-use-langsmith-tracing-with-cloudflare-workers · OTel: https://docs.langchain.com/langsmith/trace-with-opentelemetry
- Langfuse, precios: https://langfuse.com/pricing · self-host: https://langfuse.com/self-hosting · compatibilidad de SDK: https://langfuse.com/docs/compatibility · adquisición: https://langfuse.com/handbook/chapters/story
- Arize: https://arize.com/pricing/ y https://arize.com/docs/phoenix/self-hosting
- Helicone: https://www.helicone.ai/pricing y https://www.experientiallabs.ai/blog/observability-and-helicone
- OpenTelemetry GenAI: https://opentelemetry.io/docs/specs/semconv/gen-ai/ y https://github.com/open-telemetry/semantic-conventions-genai
- Ley 21.855 (posterga la 21.719): https://www.diarioconstitucional.cl/estudios-juridicos/se-publica-ley-que-posterga-la-entrada-en-vigencia-de-la-ley-de-proteccion-de-datos-personales-al-15 y https://actualidadjuridica.doe.cl/ley-21-855-posterga-vigencia-de-nueva-ley-de-datos-personales/
- Guía de la Ley 21.719 (gobierno digital): https://wikiguias.digital.gob.cl/datos-personales/guia-practica-implementacion-nueva-ley-datos-personales
