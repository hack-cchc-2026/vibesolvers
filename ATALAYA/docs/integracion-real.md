# Integración en una empresa real

El demo corre con datos inventados y pantallas que reemplazan teléfonos, calendarios y correos. Este documento dice, pieza por pieza, **de dónde salen esos datos en una inmobiliaria real, en qué formato y cómo se conectan**, y qué parte ya está implementada detrás de una interfaz chica con un adaptador de demo.

Leyenda: ✅ implementado y probado · 🔌 interfaz lista, falta el adaptador real · 📄 solo diseño.

## Resumen

| Pieza                                                     | En el demo                                                  | En producción                                                                                        | Estado                                          |
| --------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Clientes, unidades, entregas, subcontratistas por partida | `src/datos/demo.ts` y `src/datos/garantias.ts` (inventados) | Sincronización nocturna desde el CRM/ERP de postventa o la planilla de entrega                       | 🔌 `Catalogo` y `DatosGarantia`                 |
| Agenda de técnicos                                        | Calendario en el Durable Object                             | Google Calendar / Microsoft 365, o `.ics` por correo para quien no tenga integración                 | ✅ `.ics` · 📄 API de calendario                |
| Llamada del cliente                                       | Navegador (`/llamada`) con ElevenLabs                       | Número real (Twilio o troncal SIP) conectado a ElevenLabs                                            | 📄                                              |
| Llamada al subcontratista                                 | Página `/tecnico`                                           | Llamada saliente de ElevenLabs por Twilio, con SMS/WhatsApp de respaldo                              | 📄                                              |
| Avisos a cada actor                                       | Bandeja de salida (`/api/bandeja`): no se envía nada        | SMS/WhatsApp (Twilio, WhatsApp Business) y correo                                                    | ✅ SMS/WhatsApp (`ProveedorSalida`) · 📄 correo |
| Orden de trabajo                                          | `/orden/VIS-…` (imprimible/PDF) y `.json`                   | Igual, adjunta en el correo al subcontratista                                                        | ✅                                              |
| Reporte a la constructora                                 | `/api/reporte.csv`                                          | Igual, más envío semanal programado                                                                  | ✅ CSV · 📄 envío                               |
| Acceso                                                    | Todo público sin configuración (datos inventados)           | Cloudflare Access por rol; enlaces firmados para subcontratistas y clientes ([acceso.md](acceso.md)) | ✅ con `ACCESO_*` y `ENLACES_SECRET`            |

## 1. Datos maestros: clientes, unidades, entregas y subcontratistas

**De dónde salen.** Las inmobiliarias chilenas ya tienen esto en su ERP o CRM de postventa, o como mínimo en la **planilla de entrega** de cada proyecto (acta de entrega por unidad) y en los **contratos de subcontrato por partida** de la constructora. No hace falta un sistema nuevo: basta exportar.

**Formato mínimo** (CSV con «;» o JSON; una fila por unidad y una por subcontrato):

```text
unidades.csv
proyecto;unidad;propietario;telefono;correo;fecha_entrega;recepcion_municipal
Edificio Mirador Ñuñoa;1204;Nombre Apellido;+56 9 1234 5678;nombre@correo.cl;2024-03-15;2024-01-30

subcontratos.csv
proyecto;partida;subcontratista;rut_empresa;contacto;telefono;correo
Edificio Mirador Ñuñoa;impermeabilizacion;Empresa X SpA;76.123.456-7;Jefe de obra;+56 2 2345 6789;postventa@empresax.cl
```

**Cómo se conecta.** El dominio ya recibe estos datos por parámetro (`Catalogo` en `src/dominio/tipos.ts`, con `unidades` y `jefatura`, y `DatosGarantia` en `src/dominio/garantias.ts`); hoy salen de `src/datos/`. En producción, un **Cron Trigger** del Worker (una vez por noche) lee la exportación — un CSV que el ERP deja en un bucket R2, la API del ERP, o una planilla de Google Sheets vía su API — la valida con las mismas reglas (teléfono chileno, unidad con número) y la guarda en el Durable Object. Si la sincronización falla, se sigue con la última copia buena y se avisa a la jefatura.

**Qué valida el agente con esto** (ya implementado con los datos de demo): que el proyecto exista, que la unidad exista en ese proyecto (`unidadInexistente`), el teléfono (`normalizarTelefono`), la garantía vigente por partida y quién responde (`evaluarGarantia`).

## 2. Calendario de técnicos y subcontratistas

Tres niveles, según lo que tenga cada empresa:

1. **Google Workspace** — `freeBusy.query` para saber qué bloques están libres y `events.insert` para crear la visita en el calendario del técnico, con una cuenta de servicio y delegación de dominio.
2. **Microsoft 365** — Microsoft Graph: `POST /users/{id}/calendar/getSchedule` para la disponibilidad y `POST /users/{id}/events` para crear la visita.
3. **Sin integración** (el caso típico de un subcontratista chico) — **invitación iCalendar (`.ics`) por correo**. Funciona con cualquier cliente de correo y calendario (Gmail, Outlook, Apple) sin que el subcontratista instale nada.

**Lo implementado** (✅, `icsDeVisita` en `src/dominio/documentos.ts`, prueba en `test/integracion.test.ts`): `/api/orden/VIS-….ics` genera la visita según RFC 5545 — líneas con CRLF plegadas a 75 octetos, texto escapado, fechas en UTC, alarma una hora antes, la dirección en `LOCATION` y la ficha (problema, lo revisado en la llamada, garantía, contacto) en `DESCRIPTION`. El `UID` es por reclamo y el `SEQUENCE` crece en cada reagendamiento, así que el calendario del técnico **actualiza** el evento en vez de duplicarlo.

**Para producción:** hoy el `.ics` va con `METHOD:PUBLISH` (se agrega al calendario). Para que el subcontratista pueda **aceptar o rechazar desde su correo**, se cambia a `METHOD:REQUEST` con `ORGANIZER` (postventa) y `ATTENDEE` (el subcontratista); su respuesta llega como `METHOD:REPLY` a un buzón que el Worker lee con Cloudflare Email Routing y la registra igual que el «sí, puedo» de `/tecnico`. La disponibilidad se seguiría llevando en el Durable Object (la fuente de verdad), y Google/Microsoft serían un reflejo: si su API falla, la visita queda igual y se reintenta.

## 3. Teléfonos y llamadas

**Cliente → agente.** Un número chileno real (Twilio, o una troncal SIP de un operador local) conectado a ElevenLabs, que tiene integración nativa con Twilio y con troncales SIP. El agente, los prompts y las tools son los mismos que en el demo; cambia solo la entrada de audio. El número del que llama llega como variable de sistema (`system__caller_id`) y puede pasarse a las tools como `telefono_contacto`, sin preguntarlo.

**Agente → subcontratista.** En vez de la página `/tecnico`, el Worker pide a ElevenLabs una **llamada saliente** (por Twilio) con el agente del técnico y las mismas variables que hoy (`pregunta`, `detalle`, `consulta_id`); el técnico contesta en su celular y la tool `responder_consulta` registra lo que dijo. Si no contesta en el plazo, el flujo ya implementado sigue igual: se ofrece a otro del equipo a la misma hora y, tras dos intentos, se escala a la jefatura (`docs/robustez.md`). Como respaldo para quien no puede hablar en el momento, un SMS/WhatsApp con dos respuestas («1 = voy», «2 = no puedo») que llegan a un webhook del Worker.

**Si ElevenLabs no responde**, el número de Twilio tiene una _fallback URL_ con un TwiML que dice un mensaje corto, graba nombre y teléfono, y el Worker los deja como solicitud de devolución de llamada registrada, con un vencimiento de seguimiento interno y sin plazo prometido a la persona (`derivar_a_persona` ya existe para eso).

## 4. Qué documento recibe cada actor

| Actor                        | Cuándo                               | Qué recibe                                                                                        | Formato y canal                                                                                                                                       | Estado                                    |
| ---------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Cliente**                  | Al agendar                           | Número de reclamo, fecha y ventana de la visita, quién va                                         | SMS (o WhatsApp con plantilla aprobada), máx. 2 SMS                                                                                                   | ✅ texto (`avisosDeRespuesta`) · 🔌 envío |
| **Cliente**                  | Al quedar «por contactar» o derivado | Quién lo llama y hasta cuándo                                                                     | SMS                                                                                                                                                   | 📄                                        |
| **Subcontratista / técnico** | Al agendar                           | Orden de trabajo con ficha, dirección, garantía y contacto del cliente + invitación al calendario | Correo con `VIS-….ics` y `VIS-….json` adjuntos y enlace a la versión imprimible (`/orden/VIS-…`, guardable como PDF desde el navegador)               | ✅ documentos · 🔌 envío                  |
| **Jefatura de postventa**    | Al escalar un caso                   | Caso, motivo, teléfono del cliente y vencimiento del seguimiento interno                          | Correo o WhatsApp; además el panel `/panel` y «Por contactar» en `/agenda`                                                                            | ✅ texto · 🔌 envío                       |
| **Constructora**             | Semanal (o a pedido)                 | Reclamos por partida y responsable, estado y fechas                                               | `/api/reporte.csv` (separado por «;» y con BOM para Excel con configuración chilena), **sin nombres ni teléfonos**; celdas con fórmulas neutralizadas | ✅ CSV · 📄 envío programado              |

**Cómo se ve en el demo.** Cada vez que una visita queda agendada o un caso se escala, los mensajes se generan de verdad y pasan por `SalidaControlada` (`src/dominio/salida.ts`). En modo demo **no sale nada**: quedan como `enviado_demo` en `/api/bandeja` (sin el contenido de los adjuntos, que se regeneran desde `/api/orden/…`). Los correos del equipo son de un dominio reservado (`.example`).

**Para producción**, SMS y WhatsApp ya tienen adaptador: Twilio por REST detrás de `SalidaControlada` (`src/transporte/twilio.ts`), que solo envía en piloto, con el edificio habilitado, sin pausa y con la telefonía verificada; una falla reintentable se reintenta hasta 2 veces como pendiente y si no, queda en la cola manual con el error. Los SMS y WhatsApp entrantes llegan por `/webhooks/twilio` (firma verificada) al chat del reclamo. Configuración, prueba con un destinatario interno y estado en `docs/mensajeria.md`. Falta el correo (Cloudflare Email Service o el proveedor que ya use la empresa): hoy va a la cola manual. Si un envío falla, la visita ya está guardada; la respuesta de la tool lo marca (`avisos_pendientes: true`).

## 5. Autenticación y permisos por actor

| Actor                | Qué ve                                      | Cómo entra (producción)                                                                                                                               |
| -------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agente de ElevenLabs | Solo las rutas `/tools/*`                   | Hoy, secreto compartido en el header `x-tools-secret` (comparación en tiempo constante). El _post-call webhook_ verifica la firma HMAC de ElevenLabs. |
| Equipo de postventa  | `/agenda`, `/cierre`                        | Cloudflare Access (Zero Trust) con el SSO de la empresa (Google o Microsoft), grupo «postventa».                                                      |
| Jefatura             | Lo anterior + `/panel`, `/traza`, escalados | Access, grupo «jefatura».                                                                                                                             |
| Subcontratista       | Solo **su** orden (`/orden/VIS-…`)          | Enlace firmado (HMAC con fecha de expiración) en el correo, sin cuenta: no ve otras órdenes ni la agenda.                                             |
| Constructora         | `/panel` y el CSV, sin datos personales     | Access, grupo «constructora».                                                                                                                         |
| Cliente              | Nada en la web                              | Solo recibe SMS/WhatsApp; para cambiar algo vuelve a llamar con su número de reclamo.                                                                 |

En el demo todo es público porque los datos son inventados; `/api/reiniciar` es lo primero que se cierra. Con `ACCESO_EQUIPO` y `ACCESO_AUD` el Worker exige Cloudflare Access, el actor sale del rol (`ACCESO_ROLES`) y los externos entran con enlaces firmados: ver [acceso.md](acceso.md).

## 6. Datos personales (Ley 19.628 y su reforma)

Rige la Ley 19.628 sobre protección de la vida privada, reformada por la Ley 21.719 (rige desde el 15 de octubre de 2027, tras la postergación de la Ley 21.855; revisar con asesoría legal los deberes que agrega, como el registro de tratamientos y la notificación de brechas). Cómo se aplica aquí:

- **Mínimo necesario.** El reclamo guarda nombre, teléfono, proyecto, unidad y el problema; no pide RUT, correo ni dirección (la dirección es la del proyecto). El subcontratista recibe nombre y teléfono solo para coordinar la llegada. El reporte de la constructora **no lleva** nombre ni teléfono (probado en `test/integracion.test.ts`). Los logs del Worker no guardan el cuerpo de las tools.
- **Consentimiento de grabación al inicio.** El primer mensaje del agente debe avisarlo, por ejemplo: «Hola, te habla Javi, de postventa de Inmobiliaria Altamira. Esta llamada se graba y se transcribe para registrar tu reclamo. Cuéntame, ¿qué pasó?». Si la persona no acepta, se ofrece `derivar_a_persona` y no se registra la transcripción. (Hoy el texto del primer mensaje está en `scripts/crear-agente.mjs`; cambiarlo requiere `pnpm run agente`.)
- **Retención.** Audio y transcripción: 90 días (configurable en ElevenLabs y en el Durable Object). Reclamo y visita: mientras dure la garantía legal de la partida (3, 5 o 10 años, art. 18 de la LGUC), porque es la evidencia ante un reclamo. Bandeja de salida y llamada en vivo: se sobrescriben (el demo guarda las últimas 30 y la llamada actual).
- **Derechos del titular** (acceso, rectificación, supresión): la jefatura puede exportar o borrar los datos de un reclamo por su número; falta la pantalla para hacerlo (📄).
- **Encargados.** ElevenLabs, Anthropic, Cloudflare y Twilio procesan datos por cuenta de la inmobiliaria: se necesitan sus acuerdos de tratamiento de datos (DPA) y saber en qué región procesan.

## 7. Qué falta para producción (lista corta)

1. Proveedor de correo. SMS y WhatsApp ya tienen adaptador con reintentos (`docs/mensajeria.md`); falta probarlos contra la cuenta real.
2. Número real conectado a ElevenLabs y llamada saliente al subcontratista en vez de `/tecnico`.
3. Cron de sincronización del catálogo desde el ERP/planilla, con validación y última copia buena.
4. Aislamiento por proyecto dentro de una inmobiliaria (Access por rol y enlaces firmados ya están: [acceso.md](acceso.md)).
5. `.ics` con `METHOD:REQUEST` y lectura de las respuestas por Email Routing (o integración con Google/Microsoft).
6. Primer mensaje con aviso de grabación, y políticas de retención configuradas.
