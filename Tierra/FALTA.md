# Lo que falta de parte del equipo

Lista de accesos y datos que el desarrollo no puede resolver solo, y de las decisiones ya tomadas. Cada punto dice para qué sirve y qué pasa mientras no esté. El desarrollo sigue con lo demás y esta lista se actualiza a medida que aparecen topes.

**Las claves nunca van en el chat ni en el repositorio**, que es público. Cada una la escribe quien la tiene, en su archivo `Tierra/.dev.vars`, que Git ignora (la plantilla es `.dev.vars.example`). `npm run claves` las sube todas como secretos del Worker, y muestra los nombres, no los valores.

## Accesos

| # | Qué | Para qué | Mientras no esté |
|---|---|---|---|
| A1 | Cuenta de Cloudflare con sesión iniciada en esta máquina (`wrangler login`) | Publicar el Worker, el Durable Object y R2 | Solo se puede probar en local, sin celular |
| A2 | Confirmar si la cuenta tiene el plan de pago de Workers | Enviar correo a cualquier destinatario y generar el PDF con el servicio de navegador | Correo por el adaptador de respaldo (A6) y PDF con `pdf-lib` |
| A3 | Un dominio con sus DNS en Cloudflare. En *Email Routing*: activar la recepción y las direcciones con «+» (*subaddressing*), y una regla que mande `casos@…` a este Worker | Recibir las respuestas por correo y enviar con dirección propia. La dirección va en `CORREO_DESDE` y la del sitio en `URL_PUBLICA`, ambas en `wrangler.jsonc` | No hay correo entrante real: lo que conteste una empresa hay que anotarlo a mano en el panel |
| A4 | Clave de la API de Anthropic, guardada como `ANTHROPIC_API_KEY`. Los planes Max, Ultra y Team de claude.ai traen créditos de API al mes, que se reclaman en claude.ai; si no, la compra mínima es de US$ 5 | Todos los agentes. Lo primero que hay que correr con ella es `npm run medir:guia` | Ningún agente corre; solo reglas y pantallas |
| A5 | Cuenta de ElevenLabs con créditos: clave como `ELEVENLABS_API_KEY` y el identificador de la voz a usar | La voz de la inspección. Con la clave, `npm run voz:crear -- --voces` muestra las voces y `npm run voz:crear -- --url … --voz …` deja creado el agente | Conversa con la voz del propio navegador, que suena peor y no existe en todos los celulares. Sin ella, modo de lista. Un audio de WhatsApp queda para que lo escuche una persona |
| A6 | Clave de un proveedor de correo por API, como respaldo (Resend, X9): `CORREO_API_CLAVE` | Enviar correo si A2 o A3 no están | Sin correo saliente |
| A7 | Cuenta de Twilio con el entorno de prueba de WhatsApp: `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN`. El número del entorno va en `WHATSAPP_DESDE`, en `wrangler.jsonc`. En Twilio, *When a message comes in* apunta a `<URL_PUBLICA>/webhooks/whatsapp`, con `POST` | Enviar y recibir WhatsApp | Solo correo |
| A8 | Los celulares que harán de subcontratistas, unidos al entorno de prueba de WhatsApp | Que las contrapartes de la demo reciban y respondan | Los mensajes de WhatsApp no llegan |

## Datos

| # | Qué | Para qué |
|---|---|---|
| D1 | Los correos de las personas del equipo y su rol (administrador, responsable, inspector, auditor) | El inicio de sesión por enlace al correo |
| D2 | Correo y número de WhatsApp de cada subcontratista de la demo (personas del equipo) | Las contrapartes |
| D3 | Quién graba el recorrido completo en el recinto del evento, y cuándo (decisión X5) | La planta de la casa se dibuja sobre ese lugar, para que los pines calcen con el video |

## Decisiones ya tomadas

El 19 de diciembre de 2026 el equipo delegó las decisiones que quedaban abiertas. Cada una dice qué la haría cambiar.

| # | Decisión | Qué la cambia |
|---|---|---|
| X1 | El agente guía usa `claude-haiku-5-5`; los demás agentes, `claude-opus-5-5` | Si en la prueba de la primera hora su juicio no alcanza (confunde recintos o propone hallazgos sin base), pasa a `claude-sonnet-5-5` |
| X2 | El inicio de sesión de la primera versión es por enlace al correo. Cloudflare Access queda como opción posterior | Nada en esta versión |
| X3 | La demo en vivo se hace con un Android en Chrome; el iPhone se prueba igual, como segundo equipo | Si el Android del equipo falla la prueba de cámara, voz y grabación a la vez |
| X4 | La demo se diseña para cinco minutos en total, con un tramo en vivo de noventa segundos: un recinto, una medición y dos hallazgos. El resto se muestra sobre el recorrido precargado | Si la organización informa otra duración, se ajusta el tramo en vivo, no el orden |
| X5 | El recorrido completo se graba el sábado en el mismo recinto del evento (una sala, un baño y un pasillo con puertas), y la planta de la casa se dibuja sobre esos espacios. Así el tramo en vivo y el precargado usan la misma planta | Si alguien del equipo puede grabar en una vivienda real esa noche, se reemplaza |
| X6 | La base de conocimiento de la demo se escribe como ejemplo, con unos veinticinco puntos y tolerancias marcadas como ilustrativas | Si el equipo o un mentor entrega una base real |
| X7 | La base de costos de la demo sale de los precios que reúne el [scraper de costos](scraper/README.md) (tablas DS 27 del MINVU, costo directo) | Si la constructora de la demo tuviera costos propios |
| X8 | Las contrapartes de la demo son tres subcontratistas ficticios: gasfitería, terminaciones y pintura, y carpintería de puertas y ventanas. Cada uno es una persona del equipo con su correo o su WhatsApp | Nada |
| X9 | El adaptador de correo de respaldo se implementa contra Resend | Si el equipo ya tiene cuenta en otro proveedor |

## Equipamiento para la demo

- Un iPhone y un Android para las pruebas de la primera hora.
- Audífono con micrófono para quien inspeccione en vivo.
- Datos móviles propios, para no depender del Wi-Fi del recinto.
- Un nivel de burbuja, para contrastar la medición del celular.
