# Lo que falta de parte del equipo

Lista de accesos, datos y decisiones que el desarrollo no puede resolver solo. Cada punto dice para qué sirve y qué pasa mientras no esté. El desarrollo sigue con lo demás y esta lista se actualiza a medida que aparecen topes.

**Las claves nunca van en el chat ni en el repositorio**, que es público. Cada una se guarda como secreto del Worker con `wrangler secret put NOMBRE`, y la escribe quien la tiene.

## Accesos

| # | Qué | Para qué | Mientras no esté |
|---|---|---|---|
| A1 | Cuenta de Cloudflare con sesión iniciada en esta máquina (`wrangler login`) | Publicar el Worker, el Durable Object y R2 | Solo se puede probar en local, sin celular |
| A2 | Confirmar si la cuenta tiene el plan de pago de Workers | Enviar correo a cualquier destinatario y generar el PDF con el servicio de navegador | Correo por el adaptador de respaldo (A6) y PDF con `pdf-lib` |
| A3 | Un dominio con sus DNS en Cloudflare | Recibir las respuestas por correo y enviar con dirección propia | No hay correo entrante real |
| A4 | Clave de la API de Anthropic, guardada como `ANTHROPIC_API_KEY` | Todos los agentes | Ningún agente corre; solo reglas y pantallas |
| A5 | Cuenta de ElevenLabs con créditos: clave como `ELEVENLABS_API_KEY` y el identificador de la voz a usar | La voz de la inspección | La aplicación funciona en modo de lista, sin voz |
| A6 | Clave de un proveedor de correo por API, como respaldo | Enviar correo si A2 o A3 no están | Sin correo saliente |
| A7 | Cuenta de Twilio con el entorno de prueba de WhatsApp: `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN` | Enviar y recibir WhatsApp | Solo correo |
| A8 | Los celulares que harán de subcontratistas, unidos al entorno de prueba de WhatsApp | Que las contrapartes de la demo reciban y respondan | Los mensajes de WhatsApp no llegan |

## Datos

| # | Qué | Para qué |
|---|---|---|
| D1 | Los correos de las personas del equipo y su rol (administrador, responsable, inspector, auditor) | El inicio de sesión por enlace al correo |
| D2 | Correo y número de WhatsApp de cada subcontratista de la demo (personas del equipo) | Las contrapartes |
| D3 | El lugar donde se grabará el recorrido completo | La planta de la casa se dibuja sobre ese lugar, para que los pines calcen con el video |
| D4 | La base de conocimiento de la demo: puntos de revisión con su método y su tolerancia. Si no la entregan, se escribe una de ejemplo marcada como ilustrativa | El plan de inspección |
| D5 | La base de costos de la demo: reparaciones con su unidad y su costo. Puede partir de los precios que ya reúne el [scraper de costos](scraper/README.md) (tablas DS 27 del MINVU, que son costo directo: sin gastos generales, utilidad ni IVA). Falta confirmar si esa es la base que usaría la constructora de la demo | La estimación de costos |

## Decisiones

| # | Qué hay que decidir | Propuesta |
|---|---|---|
| X1 | Modelo del agente guía | `claude-haiku-5-5`, por la espera en cada turno; los demás agentes en `claude-opus-5-5`. Se confirma con la medición de la primera hora |
| X2 | Inicio de sesión por enlace al correo como mecanismo de la primera versión | Sí; Cloudflare Access queda como opción posterior para empresas con proveedor de identidad |
| X3 | Celular de la demo en vivo: iOS o Android | El que pase mejor la prueba de cámara, voz y grabación a la vez |
| X4 | Cuánto dura la demo | Define cuánto del tramo en vivo va con voz y cuánto con el modo de repetición |

## Equipamiento para la demo

- Un iPhone y un Android para las pruebas de la primera hora.
- Audífono con micrófono para quien inspeccione en vivo.
- Datos móviles propios, para no depender del Wi-Fi del recinto.
- Un nivel de burbuja, para contrastar la medición del celular.
