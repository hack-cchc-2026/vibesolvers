# Mensajería: SMS y WhatsApp por Twilio

Cómo se conectan los avisos a un proveedor real sin saltarse ningún control. El código está en `src/dominio/mensajeria.ts` (la interfaz `ProveedorSalida` y la elección del canal), `src/dominio/salida.ts` (la salida controlada), `src/transporte/twilio.ts` (el adaptador REST y la firma) y `src/dominio/mensajeria-entrante.ts` con `src/transporte/mensajeria-rutas.ts` (el webhook de entrada).

Twilio es un servicio comercial de terceros y WhatsApp depende de Meta: el uso real queda sujeto a sus términos, a sus límites de API y a la aprobación de las plantillas de WhatsApp. El adaptador está apagado mientras falten las variables `TWILIO_*`; en el demo no sale ningún mensaje real y las pruebas nunca llaman a Twilio.

## Estado

| Pieza                               | Sin configuración                                                                          | Con Twilio configurado                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| SMS saliente                        | Simulado: bandeja (`enviado_demo`) o cola manual                                           | **Operativo** en piloto o producción, con telefonía verificada                     |
| WhatsApp saliente                   | Simulado                                                                                   | **Operativo** con plantilla aprobada, dentro de la ventana de 24 h o cayendo a SMS |
| Correo saliente                     | Simulado en demo (`enviado_demo`); fuera del demo, cola manual («Sin proveedor de correo») | Igual: todavía no hay proveedor de correo                                          |
| SMS y WhatsApp entrantes            | `/webhooks/twilio` responde 403 (sin token no se verifica nada)                            | **Operativo**: al chat del reclamo o tarea del ejecutivo                           |
| Confirmación de entrega al teléfono | —                                                                                          | **No**: «enviado» significa que Twilio lo aceptó                                   |

«Operativo» es lo que hace el código con esa configuración, probado con un `fetch` simulado (`test/proveedor-salida.test.ts`) y el webhook con firmas calculadas con el token de prueba en `pnpm run dev`. **No se ha probado contra la cuenta real de Twilio**: eso es justamente la prueba con un destinatario interno de más abajo.

## Cuándo sale un mensaje de verdad

La salida controlada revalida justo antes de cada envío, en este orden:

1. Pausa global, del caso o de la campaña → `detenido_pausa`.
2. Modo demo → `enviado_demo` (queda en la bandeja; nada sale). Modo observación → `bloqueado_observacion`.
3. Piloto con un edificio no habilitado, o una salida sin edificio → `fuera_de_piloto`.
4. Sin telefonía verificada → `cola_manual`.
5. Sin proveedor para ese canal (o correo) → `cola_manual` con el motivo.
6. Recién entonces se llama a Twilio. Si lo acepta: `enviado`, `via: "twilio"` y su `id_proveedor` (el SID `SM…`).

Excepción: la alerta del protocolo de crisis va al propio equipo (`interno` y `urgente` en `src/dominio/salida.ts`). No la detiene la pausa, sale también en observación y no pasa por el filtro de edificios del piloto. Para salir de verdad necesita la telefonía verificada, el proveedor y un teléfono de destino en los protocolos de `/gobernanza`. En todos los casos queda una tarea para la jefatura y el evento en la traza.

Nunca se cuenta como enviado lo que no salió: mientras se espera la respuesta, el mensaje queda en `cola_manual` con «Enviando al proveedor…». Si el Worker se cae justo ahí, queda así, a la vista de una persona.

### Si Twilio falla

- **Reintentable** (HTTP 429, 5xx, red o plazo de 5 s): queda `pendiente` con el error en el motivo y se reintenta a los 2 y a los 10 minutos por el mismo camino de los pendientes (la alarma del Durable Object). Cada reintento vuelve a revalidar modo, pausa, piloto y telefonía. Después de 2 reintentos fallidos, `cola_manual`.
- **No reintentable** (número inválido, plantilla rechazada, credenciales, etc.): `cola_manual` de inmediato, con el código y el mensaje de Twilio en el motivo.
- Un plazo vencido puede haber salido igual en Twilio: el reintento podría duplicar el SMS. Es poco probable y se acepta para no perder el aviso; en la bandeja queda solo el SID del intento que Twilio aceptó.

### WhatsApp y las plantillas

Fuera de la ventana de 24 horas desde el último mensaje de la persona, WhatsApp solo acepta plantillas aprobadas por Meta. Por eso:

- Si la persona escribió por WhatsApp en las últimas 24 horas (lo anota el webhook), sale con texto libre.
- Si no, y hay plantilla para ese tipo de aviso en `TWILIO_WHATSAPP_PLANTILLAS`, sale con `ContentSid` y `ContentVariables` `{"1": "<texto del aviso>"}`. Cada plantilla tiene una sola variable `{{1}}` con el texto.
- Si no hay plantilla, sale por SMS si hay remitente de SMS. Si tampoco, `cola_manual` con el motivo («sin plantilla aprobada de WhatsApp para …»).

Los tipos de aviso que hoy existen: `visita_confirmada` (al agendar), `alerta_gas`, `alerta_crisis`, `contacto_preventivo` y `prueba_interna`. Un mensaje sin tipo usa `aviso_<destinatario>` (por ejemplo `aviso_cliente`).

## Configuración en Twilio

Estos pasos se hacen en la consola de Twilio, fuera de este repositorio. Los precios, los límites de la API y las condiciones de uso los fijan Twilio y Meta (WhatsApp); el uso real debe cumplirlos.

1. **Cuenta.** En la consola de Twilio, copia el _Account SID_ (`AC…`) y el _Auth Token_. El token es un secreto: firma los webhooks y autoriza los envíos.
2. **SMS.** Compra un número con SMS habilitado para Chile, o crea un _Messaging Service_ (`MG…`) con ese número en su pool. Con Messaging Service se usa `TWILIO_MESSAGING_SERVICE_SID` y se ignora `TWILIO_SMS_FROM`.
3. **WhatsApp.** Registra un remitente de WhatsApp en Twilio (_WhatsApp Senders_), que requiere una cuenta de WhatsApp Business verificada por Meta para la empresa. Para pruebas existe el _Sandbox_ de Twilio (cada destinatario debe unirse con el código del sandbox).
4. **Plantillas.** En _Content Template Builder_, crea una plantilla por tipo de aviso con una variable `{{1}}`, mándala a aprobación de Meta y copia su `ContentSid` (`HX…`).
5. **Webhook de entrada.** En el número (y en el remitente de WhatsApp o el Messaging Service), configura _A message comes in_ → `https://<tu-worker>/webhooks/twilio`, método `POST`. La URL debe ser exactamente la pública: la firma se calcula sobre ella.

## Configuración en el Worker

En `wrangler.jsonc` (`vars`, ver `wrangler.example.jsonc`):

| Variable                       | Qué es                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `TWILIO_ACCOUNT_SID`           | `AC…`                                                                        |
| `TWILIO_SMS_FROM`              | Número de Twilio en E.164 (`+56…`), o vacío si usas Messaging Service        |
| `TWILIO_MESSAGING_SERVICE_SID` | `MG…` (opcional; si está, manda sobre `TWILIO_SMS_FROM`)                     |
| `TWILIO_WHATSAPP_FROM`         | Remitente de WhatsApp en E.164 (con o sin `whatsapp:`); vacío = sin WhatsApp |
| `TWILIO_WHATSAPP_PLANTILLAS`   | JSON `{"visita_confirmada":"HX…","alerta_gas":"HX…"}`                        |

Y el secreto:

```bash
pnpm exec wrangler secret put TWILIO_AUTH_TOKEN
```

Sin `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` o algún remitente **no hay proveedor**: todo queda como antes (en piloto, cola manual). En local, `.dev.vars.example` trae solo un `TWILIO_AUTH_TOKEN` de prueba, para probar la firma del webhook sin que salga nada.

## Prueba con un destinatario interno

Antes de marcar la telefonía como verificada:

1. Configura las variables y el secreto, y despliega (lo hace quien tiene permiso: toca producción).
2. Sal del modo demo, donde la prueba no corre: en `/gobernanza`, como **jefatura**, pasa a **Producción** (sin telefonía verificada nada sale: todo queda en la cola manual), o a observación con la API (`docs/activacion.md`, sección 1).
3. En la tarjeta «Mensajería», elige el canal, escribe el celular de alguien del equipo que lo haya autorizado y un motivo, y pulsa **Enviar prueba**. La prueba no mira el modo ni la telefonía, pero sí la pausa global, y no se reintenta.
   - Para WhatsApp sin plantilla `prueba_interna`, la persona de prueba debe escribir primero al número de WhatsApp (abre la ventana de 24 h).
4. Revisa en la bandeja de `/gobernanza` que quedó `enviado` con su `SM…`, y **en el teléfono** que llegó. El registro de cambios guarda la prueba sin el número completo; el mensaje de la bandeja sí conserva su destino.
5. Responde desde ese teléfono: el mensaje debe llegar a `/webhooks/twilio` (si el teléfono no calza con un reclamo, aparece como tarea en `/conversaciones`).
6. Con todo eso confirmado, en la misma tarjeta, **Marcar verificada** con el motivo. Desde ahí los avisos salen de verdad: en producción, en todos los edificios; en piloto, solo en los habilitados. `/activacion` muestra el requisito «Proveedor de mensajería configurado y probado con un destinatario interno» cumplido (proveedor configurado y telefonía verificada).

Para cortar: pausa global (nada sale, lo programado queda retenido) o **Quitar la verificación** (todo vuelve a la cola manual).

## Mensajes entrantes

`POST /webhooks/twilio`:

- Verifica `X-Twilio-Signature` (HMAC-SHA1 en base64 de la URL completa más los parámetros POST ordenados, con `TWILIO_AUTH_TOKEN`, comparada en tiempo constante). Sin firma válida, o sin token configurado: **403** y no se registra nada.
- Si el teléfono calza con el de un reclamo (el más reciente), el texto entra al chat del cliente (`/chat`, conversación `cliente:REC-…`) como mensaje de la persona, con los topes del chat (largo, ráfagas). Los adjuntos no se descargan: queda una nota para pedirlos por el chat.
- Si no calza con ningún reclamo, o el chat no lo guardó por un tope, queda una **tarea para el ejecutivo** (`mensaje_entrante`, visible en `/conversaciones`), una por teléfono mientras esté pendiente. Nunca se crea un reclamo desde aquí.
- Un reenvío de Twilio con el mismo `MessageSid` se ignora.
- Responde TwiML vacío (`<Response/>`): no contesta nada por SMS. Lo que el asistente del chat responda queda en el chat, no sale por SMS.

En local se prueba con `pnpm run dev` y un POST firmado con el token de `.dev.vars` sobre `http://localhost:8787/webhooks/twilio`.

## Pendiente

- Confirmación de entrega (`StatusCallback` de Twilio): hoy «enviado» es «aceptado por Twilio».
- Proveedor de correo (Cloudflare Email Service u otro): el correo sigue a la cola manual.
- Contestar por SMS o WhatsApp desde `/chat` (hoy la respuesta de postventa queda solo en el chat).
- Plantillas con variables por campo (fecha, técnico) en vez del texto completo en `{{1}}`.
- Topes de gasto y de frecuencia por destinatario (requisito «Límites de gasto y de frecuencia» en `/activacion`).
