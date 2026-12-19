# Robustez: qué pasa cuando algo falla

Análisis de modos de falla del agente de postventa, hecho recorriendo el código real (`src/`, `agent/`, `scripts/crear-agente.mjs`). Para cada falla: qué ve cada actor **hoy** (antes de este trabajo), qué **debería** pasar, y **cómo se probó** el arreglo. La regla de fondo es la misma del resto del proyecto: la IA conversa, pero lo que queda registrado y lo que se le dice al cliente sale del Worker (que no promete plazos, cobertura ni visitas sin confirmar: `test/sin-promesas.test.ts`), que nunca debe dejar al agente sin algo útil que decir.

Actores: **cliente** (llama), **agente** (ElevenLabs + Claude), **técnico** (subcontratista, `/tecnico`), **postventa** (la agenda `/agenda` y la jefatura).

Estado: ✅ cubierto con prueba · 🟡 cubierto en parte / depende de configuración externa · ⬜ no cubierto (queda documentado).

## 1. Proveedores de IA y voz

| Falla | Hoy | Debería | Cómo se probó | Estado |
| --- | --- | --- | --- | --- |
| **Claude (Anthropic) caído o lento** | ElevenLabs espera al LLM; tras 1,2 s dice una muletilla (soft timeout) y, si el LLM no responde, la llamada queda en silencio o se corta con error. Nada se registra. | Reintento con otro proveedor/modelo (AI Gateway con *fallback*, lo hace `atalaya-traza`). Si todo falla, la llamada termina y el *post-call webhook* deja registrada una **solicitud de devolución de llamada** con el teléfono que entrega la telefonía (con vencimiento de seguimiento interno, sin plazo prometido al cliente). | Fuera del Worker: lo cubre la configuración de AI Gateway (`atalaya-traza`). La devolución de llamada queda registrada con la tool `derivar_a_persona` cuando el agente alcanza a usarla. | 🟡 |
| **ElevenLabs caído** | `/llamada` no conecta y muestra el error del SDK. Por teléfono real la llamada no contesta. | Por teléfono: la troncal (Twilio/SIP) tiene una URL de respaldo que dice un mensaje y graba nombre y teléfono → solicitud de devolución registrada, con seguimiento interno y sin plazo prometido (ver `integracion-real.md`). En el demo: mensaje claro en `/llamada`. | Documentado en `integracion-real.md` (respaldo de la troncal). | 🟡 |
| **Workers AI (ficha en vivo) caído o lento** | Se registra el error en el log; la ficha de `/agenda` queda vacía o vieja toda la llamada. | La ficha se completa con lo que el cliente **confirmó** en `registrar_reclamo` (datos que mandan sobre lo que adivinó la IA), y la consulta a la IA tiene un plazo para no acumular pedidos colgados. | `test/robustez-ficha.test.ts`: la IA que no responde vence a los 8 s y la falla queda marcada sin borrar lo anotado. El relleno con el reclamo está en el script de `/agenda` (chip «IA de notas sin respuesta»), revisado a mano. | ✅ |

## 2. Webhooks de las tools

| Falla | Hoy | Debería | Cómo se probó | Estado |
| --- | --- | --- | --- | --- |
| **Error inesperado en el Worker** (excepción que no es de datos) | El Worker responde 500 con HTML de Cloudflare; el agente no sabe qué decir y puede inventar un número de reclamo. | Siempre JSON `{ ok: false, error, para_decir }` con instrucciones: disculparse, no inventar folios ni decir que algo quedó registrado, y ofrecer un canal humano: dejar registrada una devolución de llamada (`derivar_a_persona`) o volver a llamar al número de postventa. | `test/robustez-tools.test.ts` (tool que lanza → respuesta con `para_decir`) y `test/sin-promesas.test.ts` (sin folio ni promesas). | ✅ |
| **Errores de datos sin `para_decir`** | `{ ok: false, error }`: el agente lee el error pero no tiene el texto guía. | Todo error de datos trae `para_decir` con qué preguntar o qué ofrecer. | `test/robustez-tools.test.ts`. | ✅ |
| **Teléfono inválido** | `registrar_reclamo` guarda cualquier texto; `solicitar_contacto` acepta 8 dígitos cualesquiera. | Se valida como número chileno (9 dígitos, celular o fijo, con o sin +56) y se guarda normalizado (`+56 9 1234 5678`); si no calza, se pide de nuevo dígito por dígito. | `test/robustez-datos.test.ts`. | ✅ |
| **Unidad inexistente / proyecto desconocido** | El proyecto ya se valida contra el catálogo; la unidad solo exige un número (el depto 9999 se registra). | El catálogo trae las unidades de cada proyecto; si el número no existe, el agente lo vuelve a preguntar con el rango válido. | `test/robustez-datos.test.ts`. | ✅ |
| **Reintento de `registrar_reclamo`** (ElevenLabs reintenta, o el LLM la llama dos veces porque la respuesta tardó) | Se crean dos reclamos con números distintos. | **Idempotente por conversación**: misma conversación + mismo proyecto, unidad y categoría devuelve el mismo reclamo (`repetido: true`). La conversación llega en `conversation_id` (variable de sistema de ElevenLabs). | `test/robustez-idempotencia.test.ts`. | ✅ |
| **Reintento de `agendar_visita` mientras se espera al técnico** | Se crea una **segunda llamada al técnico, que corta la primera** (queda `sin_respuesta`) y la primera respuesta dice «no contestó» aunque haya contestado. | El reintento se suma a la llamada en curso (misma visita, mismo técnico, misma hora). Si la visita ya quedó agendada, devuelve la misma sin volver a llamar ni crear otra. | `test/robustez-idempotencia.test.ts`. | ✅ |
| **Reintento de `solicitar_contacto`** | Reemplaza el contacto pero gasta otro número. | Mismo reclamo y mismo teléfono devuelve el mismo contacto. | `test/robustez-idempotencia.test.ts`. | ✅ |
| **Reclamo a medias** (el storage falla entre dos escrituras) | El número correlativo se guarda antes que el reclamo: si falla la segunda escritura, se pierde un número; si se corta entre medio, quedan datos inconsistentes. | Cada operación escribe todas sus claves en **una sola escritura atómica** (`storage.put({ ... })` del Durable Object). | `test/robustez-atomico.test.ts` (almacén que falla en la escritura N). | ✅ |
| **Timeout de la tool** | `agendar_visita` espera hasta 52 s (ElevenLabs corta a los 60 s); las demás tienen 20 s y responden en milisegundos. | Igual, pero si el Worker se reinicia a mitad de la espera, el reintento del agente retoma la misma llamada al técnico (fila anterior). | Ver fila anterior y sección 5. | ✅ |
| **Choque de horario mientras se espera al técnico** (otra llamada toma la misma hora) | El técnico dijo que sí, pero al agendar la hora ya está tomada: «ese horario ya no está disponible». | La respuesta lo explica y el agente ofrece otra hora. Lo ideal sería reservar la hora durante la consulta. | Se maneja como error de datos con `para_decir`; la reserva no se implementó (en el demo hay una sola llamada a la vez). | ⬜ |

## 3. El técnico / subcontratista

| Falla | Hoy | Debería | Cómo se probó | Estado |
| --- | --- | --- | --- | --- |
| **No contesta** | Suena 15 s → `sin_respuesta`; el agente se disculpa y busca otra hora. | Igual, y además la respuesta propone **al siguiente del equipo libre a esa misma hora**, para no hacer elegir de nuevo al cliente. | `test/robustez-tecnico.test.ts`. | ✅ |
| **Rechaza o no puede** | `rechazada` / `no_puede` (la hora se bloquea para no volver a ofrecerla). | Igual + siguiente del equipo a la misma hora. | `test/robustez-tecnico.test.ts`. | ✅ |
| **Se corta a la mitad** (la página del técnico pierde conexión) | Espera 35 s completos antes de darla por perdida, con el cliente en línea. | Si `/tecnico` deja de dar señales 8 s con la llamada en curso, se da por cortada (`sin_respuesta`, «se cortó la llamada») y el agente sigue. | `test/robustez-tecnico.test.ts`. | ✅ |
| **Nadie del equipo confirma** | El agente puede seguir probando horas indefinidamente. | Después de **dos** técnicos sin confirmar, el caso se **escala** a la jefatura de postventa: queda registrada una solicitud de contacto asignada a la jefatura (o se pide el teléfono si no lo hay), con vencimiento de seguimiento interno; al cliente se le dice que quedó registrada, sin plazo prometido. | `test/robustez-tecnico.test.ts`. | ✅ |

Estados de una llamada al técnico: `sonando` → `en_curso` → `aceptada` | `no_puede` | `rechazada` | `sin_respuesta`. Si el caso se escala, la respuesta de la tool trae `escalada: true` y el contacto queda en la agenda con `escalado: true` (lo ve la jefatura).

## 4. El cliente no responde lo esperado

| Falla | Hoy | Debería | Cómo se probó | Estado |
| --- | --- | --- | --- | --- |
| Datos que no calzan (proyecto, unidad, teléfono) | Ver sección 2. | El Worker devuelve qué preguntar; el prompt pide confirmar dígito por dígito. | `test/robustez-datos.test.ts`. | ✅ |
| **Pide hablar con una persona** | El prompt dice que agende y anote en la descripción que quiere que lo llame la supervisora. Nada queda registrado aparte. | Tool `derivar_a_persona`: deja registrada una solicitud de devolución de llamada de una persona de postventa, aunque no haya reclamo; el agente dice que quedó registrada, sin prometer plazo. | `test/robustez-derivar.test.ts` + regla en `agent/prompt.md`. | ✅ |
| Fuera de alcance (no es postventa, otra empresa, pide plata) | Sin regla explícita. | Decirlo con amabilidad, no prometer y ofrecer `derivar_a_persona`. | Regla en `agent/prompt.md` (no se puede probar sin gastar créditos de ElevenLabs). | 🟡 |
| Silencio | ElevenLabs espera; sin configuración de silencio. | El agente pregunta «¿sigues ahí?» y, tras un silencio largo, se despide diciendo que puede volver a llamar con su número de reclamo. | Regla en `agent/prompt.md`. No se activó el corte automático por silencio de ElevenLabs: el cliente también calla mientras se espera al técnico (hasta 60 s) y lo cortaría. Verificar en vivo después de `pnpm run agente`. | 🟡 |
| Cambia de tema / enojado / amenaza | Ya cubierto por el prompt (sección «Gente furiosa»). | Igual; se agrega volver al punto pendiente después de responder. | Regla en `agent/prompt.md`. | 🟡 |
| Herramienta sin respuesta (timeout de ElevenLabs) | Sin regla: el agente podría inventar un número de reclamo. | Nunca inventar números ni horas; reintentar una vez y, si sigue fallando, `derivar_a_persona`. | Regla en `agent/prompt.md`. | 🟡 |

## 5. Red del navegador y reinicios

| Falla | Hoy | Debería | Cómo se probó | Estado |
| --- | --- | --- | --- | --- |
| **Sin internet o conexión inestable** en `/agenda`, `/llamada`, `/tecnico` | Las páginas consultan cada 1 s y se tragan el error: la pantalla se congela sin aviso. Los envíos (frases de la llamada, botones del técnico) se **pierden**. | Aviso visible «Sin conexión · reconectando…», reintento con espera creciente (1 s → 2 s → 4 s… hasta 10 s) y **cola de envíos** que se reintenta en orden; al volver la red, todo llega. | `test/robustez-conexion.test.ts` corre el script del navegador (`src/paginas/conexion-script.ts`) con un `fetch` que falla. En `wrangler dev`: cortando `fetch` 10 s a mitad del guion de `/llamada?prueba`, el aviso aparece, la transcripción llega completa y sin duplicados, y el reclamo y la visita se registran. | ✅ |
| Una frase llega dos veces (se reintentó un envío que sí había llegado) | Se duplicaría en la transcripción. | Cada frase lleva un número correlativo; el Durable Object ignora las repetidas. | `test/robustez-conexion.test.ts`. | ✅ |
| **El Durable Object se reinicia o el Worker se despliega a mitad de llamada** | El estado está en el storage del DO (sobrevive), pero la llamada RPC en curso lanza «Durable Object reset» y la tool responde 500. | Reintentar la llamada al DO con un *stub* nuevo cuando el error es `retryable` (máx. 3 veces, con espera); como las tools son idempotentes, reintentar no duplica. Si el agente reintenta `agendar_visita`, retoma la misma llamada al técnico. | `test/robustez-reintentos.test.ts` (stub que falla con `retryable`). | ✅ |
| La llamada de voz del navegador se corta (ElevenLabs/WebRTC) | `/llamada` muestra que terminó. Lo registrado queda. | Igual; si el reclamo alcanzó a registrarse, el cliente tiene su número; si no, el *post-call webhook* (`atalaya-traza`) deja la devolución. | — | 🟡 |

## Qué falta para producción

- Reservar la hora mientras se espera al técnico (hoy solo se detecta el choque).
- Alertas a la jefatura (correo/WhatsApp) cuando un caso se escala; hoy queda en la agenda.
- Pruebas de voz de punta a punta con ElevenLabs (silencio, garabatos, fuera de alcance) antes de cada cambio de prompt: gastan créditos y las corre el integrador.
