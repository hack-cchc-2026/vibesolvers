# Integración en una empresa real

El demo corre con datos inventados y pantallas que reemplazan teléfonos, calendarios y correos. Este documento dice, pieza por pieza, **de dónde salen esos datos en una inmobiliaria real, en qué formato y cómo se conectan**, y qué parte ya está implementada detrás de una interfaz chica con un adaptador de demo.

Estado: **Implementado** y probado · **Interfaz lista**, falta el adaptador real · **Diseño**, sin código.

## Resumen

| Pieza                                                     | En el demo                                                     | En producción                                                                                        | Estado                                                                                             |
| --------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Clientes, unidades, entregas, subcontratistas por partida | `src/datos/demo.ts` y `src/datos/garantias.ts` (inventados)    | Importación CSV en `/activacion`; después, sincronización nocturna desde el CRM/ERP o la planilla    | Implementado: CSV · Diseño: sincronización                                                         |
| Agenda de técnicos                                        | Calendario en el Durable Object                                | Google Calendar / Microsoft 365, o `.ics` por correo para quien no tenga integración                 | Implementado: `.ics` · Diseño: API de calendario                                                   |
| Aceptación de la constructora                             | El sistema acepta al instante: es simulado y queda en la traza | Una persona de la constructora responde en `/constructora`                                           | Implementado                                                                                       |
| Llamada del cliente                                       | Navegador (`/llamada`) con ElevenLabs                          | Número real (Twilio o troncal SIP) conectado a ElevenLabs                                            | Diseño                                                                                             |
| Llamada al subcontratista                                 | Página `/tecnico`                                              | Llamada saliente de ElevenLabs por Twilio, con SMS/WhatsApp de respaldo                              | Diseño                                                                                             |
| Avisos a cada actor                                       | Bandeja de salida (`/api/bandeja`): no se envía nada           | SMS/WhatsApp (Twilio, WhatsApp Business) y correo                                                    | Implementado: SMS/WhatsApp (`ProveedorSalida`), sin probar contra una cuenta real · Diseño: correo |
| Orden de trabajo                                          | `/orden/VIS-…` (imprimible/PDF) y `.json`                      | Igual, adjunta en el correo al subcontratista                                                        | Implementado                                                                                       |
| Reporte a la constructora                                 | `/api/reporte.csv`                                             | Igual, más envío semanal programado                                                                  | Implementado: CSV · Diseño: envío                                                                  |
| Acceso                                                    | Todo público sin configuración (datos inventados)              | Cloudflare Access por rol; enlaces firmados para subcontratistas y clientes ([acceso.md](acceso.md)) | Implementado con `ACCESO_*` y `ENLACES_SECRET`, sin probar con un Access real                      |

## 1. Datos maestros: clientes, unidades, entregas y subcontratistas

**De dónde salen.** Las inmobiliarias chilenas ya tienen esto en su ERP o CRM de postventa, o como mínimo en la **planilla de entrega** de cada proyecto (acta de entrega por unidad) y en los **contratos de subcontrato por partida** de la constructora. No hace falta un sistema nuevo: basta exportar.

**Lo implementado.** La jefatura o un ejecutivo importa en `/activacion` los CSV de `proyectos`, `equipo`, `subcontratos` y `unidades` (más `contactos`, `conexiones`, `responsables`, `turnos`, `preferencias` y `mudanzas`). Las columnas están en [`producto.md`](producto.md), sección 6. Cada archivo se valida fila por fila y queda como una versión; si una fila falla, no se guarda nada. Fuera del modo demo, el agente trabaja con ese catálogo (`src/dominio/catalogo-importado.ts`, `src/transporte/catalogo-vivo.ts`). Si además hay edificios creados en el mantenedor de `/gobernanza` (D1), los proyectos y las unidades salen de ahí, y el equipo y la garantía, del CSV (`src/dominio/edificios.ts`).

**Lo que falta.** Una sincronización automática: un Cron Trigger del Worker que lea cada noche la exportación (un CSV en un bucket R2, la API del ERP o una planilla de Google Sheets), la valide con las mismas reglas y la importe. Si falla, sigue la última versión buena y se avisa a la jefatura.

**Qué valida el agente con esto:** que el proyecto exista, que la unidad exista en ese proyecto (`unidadInexistente`), el teléfono (`normalizarTelefono`), la garantía vigente por partida y quién responde (`evaluarGarantia`).

## 2. Calendario de técnicos y subcontratistas

Tres niveles, según lo que tenga cada empresa:

1. **Google Workspace**: `freeBusy.query` para saber qué bloques están libres y `events.insert` para crear la visita en el calendario del técnico, con una cuenta de servicio y delegación de dominio.
2. **Microsoft 365**, con Microsoft Graph: `POST /users/{id}/calendar/getSchedule` para la disponibilidad y `POST /users/{id}/events` para crear la visita.
3. **Sin integración** (el caso típico de un subcontratista chico): **invitación iCalendar (`.ics`) por correo**. Funciona con cualquier cliente de correo y calendario (Gmail, Outlook, Apple) sin que el subcontratista instale nada.

**Lo implementado** (`icsDeVisita` en `src/dominio/documentos.ts`, prueba en `test/integracion.test.ts`): `/api/orden/VIS-….ics` genera la visita según RFC 5545: líneas con CRLF plegadas a 75 octetos, texto escapado, fechas en UTC, alarma una hora antes, la dirección en `LOCATION` y la ficha (problema, lo revisado en la llamada, garantía, contacto) en `DESCRIPTION`. El `UID` es por reclamo y el `SEQUENCE` crece en cada reagendamiento, así que el calendario del técnico **actualiza** el evento en vez de duplicarlo.

**Para producción:** hoy el `.ics` va con `METHOD:PUBLISH` (se agrega al calendario). Para que el subcontratista pueda **aceptar o rechazar desde su correo**, se cambia a `METHOD:REQUEST` con `ORGANIZER` (postventa) y `ATTENDEE` (el subcontratista); su respuesta llega como `METHOD:REPLY` a un buzón que el Worker lee con Cloudflare Email Routing y la registra igual que el «sí, puedo» de `/tecnico`. La disponibilidad se seguiría llevando en el Durable Object (la fuente de verdad), y Google/Microsoft serían un reflejo: si su API falla, la visita queda igual y se reintenta.

## 3. Teléfonos y llamadas

**Cliente → agente.** Un número chileno real (Twilio, o una troncal SIP de un operador local) conectado a ElevenLabs, que tiene integración nativa con Twilio y con troncales SIP. El agente, los prompts y las tools son los mismos que en el demo; cambia solo la entrada de audio. El número del que llama llega como variable de sistema (`system__caller_id`) y puede pasarse a las tools como `telefono_contacto`, sin preguntarlo. Atención: por teléfono las frases no pasan por el servidor, como sí pasan en `/llamada`. Ahí la crisis depende de la tool `alerta_crisis` del agente y de la revisión de la transcripción al colgar, y el troleo, del prompt y de los cortes de ElevenLabs por duración y silencio. Tampoco hay ficha en vivo.

**Agente → subcontratista.** En vez de la página `/tecnico`, el Worker pide a ElevenLabs una **llamada saliente** (por Twilio) con el agente del técnico y las mismas variables que hoy (`pregunta`, `detalle`, `consulta_id`); el técnico contesta en su celular y la tool `responder_consulta` registra lo que dijo. Si no contesta en el plazo, el flujo ya implementado sigue igual: se ofrece a otro del equipo a la misma hora y, tras dos intentos, se escala a la jefatura (`docs/robustez.md`). Como respaldo para quien no puede hablar en el momento, un SMS/WhatsApp con dos respuestas («1 = voy», «2 = no puedo») que llegan a un webhook del Worker.

**Si ElevenLabs no responde**, el número de Twilio tiene una _fallback URL_ con un TwiML que dice un mensaje corto, graba nombre y teléfono, y el Worker los deja como solicitud de devolución de llamada registrada, con un vencimiento de seguimiento interno y sin plazo prometido a la persona (`derivar_a_persona` ya existe para eso).

## 4. Qué documento recibe cada actor

| Actor                        | Cuándo                               | Qué recibe                                                                                        | Formato y canal                                                                                                                                       | Estado                                                                            |
| ---------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Cliente**                  | Al agendar                           | Número de reclamo, fecha y ventana de la visita, quién va                                         | SMS (o WhatsApp con plantilla aprobada), máx. 2 SMS                                                                                                   | Implementado: texto (`avisosDeRespuesta`) y envío por Twilio, si está configurado |
| **Cliente**                  | Al quedar «por contactar» o derivado | Quién lo llama y hasta cuándo                                                                     | SMS                                                                                                                                                   | Diseño                                                                            |
| **Subcontratista / técnico** | Al agendar                           | Orden de trabajo con ficha, dirección, garantía y contacto del cliente + invitación al calendario | Correo con `VIS-….ics` y `VIS-….json` adjuntos y enlace a la versión imprimible (`/orden/VIS-…`, guardable como PDF desde el navegador)               | Implementado: documentos · Interfaz lista: correo                                 |
| **Jefatura de postventa**    | Al escalar un caso                   | Caso, motivo, teléfono del cliente y vencimiento del seguimiento interno                          | Correo o WhatsApp; además «Por contactar» en `/agenda`                                                                                                | Implementado: texto · Interfaz lista: correo                                      |
| **Constructora**             | Semanal (o a pedido)                 | Reclamos por partida y responsable, estado y fechas                                               | `/api/reporte.csv` (separado por «;» y con BOM para Excel con configuración chilena), **sin nombres ni teléfonos**; celdas con fórmulas neutralizadas | Implementado: CSV · Diseño: envío programado                                      |

**Cómo se ve en el demo.** Cada vez que una visita queda agendada o un caso se escala, los mensajes se generan de verdad y pasan por `SalidaControlada` (`src/dominio/salida.ts`). En modo demo **no sale nada**: quedan como `enviado_demo` en `/api/bandeja` (sin el contenido de los adjuntos, que se regeneran desde `/api/orden/…`). Los correos del equipo son de un dominio reservado (`.example`).

**Para producción**, SMS y WhatsApp ya tienen adaptador: Twilio por REST detrás de `SalidaControlada` (`src/transporte/twilio.ts`), que envía en piloto (solo en los edificios habilitados) o en producción, sin pausa y con la telefonía verificada; una falla reintentable se reintenta hasta 2 veces como pendiente y si no, queda en la cola manual con el error. Los SMS y WhatsApp entrantes llegan por `/webhooks/twilio` (firma verificada) al chat del reclamo. Configuración, prueba con un destinatario interno y estado en `docs/mensajeria.md`. Falta el correo (Cloudflare Email Service o el proveedor que ya use la empresa): hoy va a la cola manual. Si un envío falla, la visita ya está guardada; la respuesta de la tool lo marca (`avisos_pendientes: true`).

## 5. Autenticación y permisos por actor

Sin configuración, todo es público porque los datos son inventados, y el actor se elige en la página. Con `ACCESO_EQUIPO` y `ACCESO_AUD`, el Worker exige Cloudflare Access, el actor sale del rol del correo (`ACCESO_ROLES`) y quien no tiene cuenta entra con un enlace firmado. Qué ve cada rol y cómo entra cada actor está en [acceso.md](acceso.md). El agente de ElevenLabs usa solo `/tools/*`, con el secreto `x-tools-secret`, y el webhook post-llamada verifica la firma HMAC de ElevenLabs.

## 6. Datos personales (Ley 19.628 y su reforma)

Rige la Ley 19.628 sobre protección de la vida privada, reformada por la Ley 21.719 (rige desde el 15 de octubre de 2027, tras la postergación de la Ley 21.855; revisar con asesoría legal los deberes que agrega, como el registro de tratamientos y la notificación de brechas). El demo usa solo datos inventados. Lo que sigue son medidas técnicas, no una revisión legal: ningún abogado las ha revisado, y hace falta esa revisión antes de un piloto con datos reales. Cómo se aplica aquí:

- **Mínimo necesario.** El reclamo guarda nombre, teléfono, proyecto, unidad y el problema; no pide RUT, correo ni dirección (la dirección es la del proyecto). El subcontratista recibe nombre y teléfono solo para coordinar la llegada. El reporte de la constructora **no lleva** nombre ni teléfono (probado en `test/integracion.test.ts`). Los logs del Worker no guardan el cuerpo de las tools.
- **Consentimiento de grabación al inicio.** Hoy el primer mensaje presenta al agente como asistente virtual, pero no avisa la grabación. Debe avisarlo, por ejemplo: «Hola, te habla Javi, de postventa de Inmobiliaria Altamira. Esta llamada se graba y se transcribe para registrar tu reclamo. Cuéntame, ¿qué pasó?». Si la persona no acepta, habría que ofrecer `derivar_a_persona` y no registrar la transcripción: eso tampoco está construido. (Hoy el texto del primer mensaje está en `scripts/crear-agente.mjs`; cambiarlo requiere `pnpm run agente`.)
- **Retención.** Audio y transcripción en ElevenLabs: configurable por agente. La transcripción completa también queda en D1 (tabla `llamadas`), sin purga automática: hay que definir el plazo y la purga antes de operar con datos reales. Reclamo y visita: tampoco tienen purga; se propone conservarlos mientras dure la garantía legal de la partida (3, 5 o 10 años, art. 18 de la LGUC), porque son la evidencia ante un reclamo. La bandeja de salida guarda los últimos 80 envíos. Una llamada terminada sale del Durable Object a los 10 minutos; su registro sigue en D1.
- **Derechos del titular** (acceso, rectificación, supresión): hoy la jefatura descarga el respaldo completo del Durable Object (`GET /api/respaldo`, que no incluye las transcripciones de D1) y la traza de un reclamo (`/api/traza?reclamo=…`). No hay forma de borrar los datos de un reclamo ni una pantalla para estos derechos.
- **Encargados.** ElevenLabs (y el proveedor del modelo del agente que se configure en `LLM`), Anthropic, Cloudflare y Twilio procesan datos por cuenta de la inmobiliaria: se necesitan sus acuerdos de tratamiento de datos (DPA) y saber en qué región procesan. Con `ANTHROPIC_API_KEY`, Anthropic recibe la conversación de `/llamada` con cada frase (ficha en vivo y juez de troleo) y las fotos del chat con su relato.

## 7. Qué falta para producción (lista corta)

1. Proveedor de correo. SMS y WhatsApp ya tienen adaptador con reintentos (`docs/mensajeria.md`); falta probarlos contra la cuenta real.
2. Número real conectado a ElevenLabs y llamada saliente al subcontratista en vez de `/tecnico`.
3. Cron de sincronización del catálogo desde el ERP/planilla, con validación y última copia buena.
4. Aislamiento por proyecto dentro de una inmobiliaria (Access por rol y enlaces firmados ya están: [acceso.md](acceso.md)).
5. `.ics` con `METHOD:REQUEST` y lectura de las respuestas por Email Routing (o integración con Google/Microsoft).
6. Primer mensaje con aviso de grabación, y políticas de retención configuradas.

La lista completa para un primer piloto, con su esfuerzo, su orden y lo que no es código (contrato, tratamiento de datos, dueño y adopción), está en [piloto-en-terreno.md](piloto-en-terreno.md).
