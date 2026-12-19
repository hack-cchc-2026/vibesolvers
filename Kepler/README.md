# Holgura

**Agente que reprograma la obra cuando se atrasa un material crítico.**
Hack 2026 CChC · Track 2 (Agentes para la obra), con alcance en Track 3 (Cadena de valor).

Llega el aviso de un proveedor: un material se atrasa. Holgura calcula qué trabajos y subcontratistas quedan afectados, pregunta alternativas al proveedor, conversa con cada subcontratista por WhatsApp, correo o llamada hasta saber si puede en las nuevas fechas, simula los escenarios y deja una propuesta lista. El administrador de obra la aprueba, la edita o la rechaza. Solo después de su aprobación se comunica y cambia el programa.

> La obra, las empresas y los montos de la demo son sintéticos.

## El problema

Un atraso de material rara vez se resuelve corriendo las fechas. Los subcontratistas tienen otras obras, así que el trabajo que se corre una semana puede terminar corriéndose un mes. Hoy el administrador de obra lo descubre llamando uno por uno, y la reprogramación llega tarde o no llega.

En la demo, la cascada preliminar de un atraso de ventanas dice 5 días hábiles de atraso del hito. Con la disponibilidad real de los subcontratistas son 23.

## Cómo correrlo

Requiere Node.js 22 o superior.

```bash
npm install
npm start        # http://localhost:3000, con Node
npm run dev:cf   # http://localhost:8787, igual que en Cloudflare (wrangler dev)
npm test         # 111 pruebas
npm run evaluar  # banco de 200 escenarios aleatorios
```

Sin credenciales corre completo: trabajan las reglas deterministas y los canales son simulados. Para dejarlo siempre encendido en el plan gratuito de Cloudflare: [DESPLIEGUE.md](DESPLIEGUE.md). Lo que falta entregar para operar con personas reales: [PENDIENTES.md](PENDIENTES.md).

## Documentos

| Documento | Qué contiene |
|---|---|
| [PROCESO.md](PROCESO.md) | Cada etapa del proceso: qué la dispara, regla, validaciones, traza, métricas y estado |
| [PENDIENTES.md](PENDIENTES.md) | Cuentas, accesos y decisiones que faltan |
| [DESPLIEGUE.md](DESPLIEGUE.md) | Publicar en Cloudflare, seguridad y límites del plan gratuito |
| [VOZ.md](VOZ.md) | Llamadas con el agente de voz de ElevenLabs |
| [DEMO.md](DEMO.md) | Guion de la presentación |

## Las cinco preguntas

**1. Quién es su dueño.** El administrador de obra. Responde por lo que el agente propone y es el único que puede aprobar. Con inicio de sesión, su correo queda en la bitácora junto a cada decisión.

**2. Cuándo actúa.** Cuando llega un aviso de cambio de fecha de un material crítico, por cualquier canal. Con la vigilancia activa, además revisa las órdenes cada mañana y pide confirmar las entregas próximas.

**3. Qué hace solo y qué necesita aprobación.**

| Solo | Con aprobación del administrador |
|---|---|
| Leer el aviso y calcular el impacto | Comunicar fechas nuevas a subcontratistas y proveedor |
| Preguntar alternativas al proveedor | Aceptar un costo (por ejemplo, despacho exprés) |
| Consultar disponibilidad, repreguntar y esperar respuesta | Publicar una nueva versión del programa |
| Simular escenarios y redactar la propuesta | |

Las consultas dicen que aún no hay cambios, para no comprometer a nadie. Ningún agente tiene una herramienta para comunicar ni para cambiar el programa: esa función (`aprobar` en `src/herramientas.js`) solo se llama desde la acción del administrador, y una prueba lo verifica.

**4. Cómo se corrige.** El administrador puede editar cada mensaje, elegir otra alternativa, pedir un ajuste en texto libre (con modelo), rechazar con motivo y categoría, volver a analizar o pausar el agente. Todo queda en una bitácora encadenada y en la traza de cada caso.

**5. Qué necesita para funcionar.** Tres archivos que la empresa ya tiene y la casilla de correo de compras. Detalle en [PENDIENTES.md](PENDIENTES.md).

## Cómo está armado

**El cálculo es determinista; la conversación es de los agentes.** Un motor calcula fechas, cascada y costos, y un verificador revisa cada plan contra 10 reglas. Los agentes hacen lo que no se puede escribir como regla fija: leer mensajes, preguntar, repreguntar y recomendar. Nada de lo que decide un agente se aplica directo: pasa por una herramienta que valida.

### Entrada única

Todo lo que llega de afuera entra por `POST /api/entrada/<formato>` y pasa por el normalizador, que lo deja como un evento con la misma forma: quién escribe, por qué canal, qué clase de mensaje es, qué datos trae, con qué confianza y qué validaciones pasó.

- **Formatos:** correo simple, Postmark, SendGrid, Mailgun, correo crudo (MIME), Microsoft Graph, Gmail, WhatsApp y voz de Twilio, post-llamada de ElevenLabs, respuesta interna y formulario.
- **Validaciones:** remitente identificado y autorizado para la orden, orden reconocida, fecha encontrada, válida y única, lote reconocido, mensaje no repetido.
- **Qué se hace con cada evento:** un aviso abre un caso; una respuesta se une a su consulta; un rebote hace pasar al siguiente canal; lo que no se entiende sube a una persona.

### Agentes y arnés

Tres agentes corren sobre el mismo arnés (`src/harness.js`):

| Agente | Qué hace |
|---|---|
| `coordinador` | Decide qué consultar, qué simular y qué recomendar ante un atraso |
| `normalizador` | Completa la lectura de una entrada que las reglas no clasificaron del todo |
| `interprete` | Lee respuestas de terceros: disponibilidad con condiciones, alternativas del proveedor, acuses |

El arnés da las mismas garantías a todos: solo se ejecutan las herramientas de su lista; cada entrada se valida contra su esquema antes de ejecutarse; hay tope de pasos, de errores seguidos, de tiempo por llamada y de gasto; una negativa del modelo es una falla, no un dato; la conversación se guarda y se retoma; y cada llamada deja en la traza agente, versión, huella de sus instrucciones, modelo, tokens y costo.

Sin modelo, o si el modelo falla, el sistema sigue con reglas: el guion recorre los mismos pasos con las mismas herramientas y no repite las preguntas ya hechas.

### Consultas persistentes

Cada contacto con una persona es una consulta guardada: a quién, qué se preguntó, intentos por canal, vencimiento y respuesta.

- **Escalamiento:** canales en el orden de preferencia del contacto; 3 intentos de envío; si no hay respuesta en el plazo, siguiente canal; si se agotan, queda como riesgo y se avisa al administrador.
- **Conversación:** si la respuesta no alcanza para decidir, se repregunta por el mismo canal, hasta 3 mensajes. Un «sí, pero…» nunca se toma como un sí: la condición llega al administrador.
- **Plazos reales:** con `HOLGURA_PLAZOS=real` son 2 h, 4 h y 15 min, y con `HOLGURA_HORARIO` solo corren en horario hábil. Son tareas guardadas, no temporizadores en memoria.
- **Reinicios:** si el servicio se cae a mitad de un caso, al volver lo retoma sin repetir preguntas.
- **Respuestas tardías:** se unen a su consulta y aparecen como riesgo en la propuesta.

### Llamadas

Con `HOLGURA_VOZ=web`, la página `/telefono.html` simula el teléfono del subcontratista: suena cuando una consulta llega al canal de llamada, se contesta en el navegador con el agente de voz de ElevenLabs y lo conversado entra al caso. Sin cuenta de ElevenLabs se puede responder por escrito. Con `HOLGURA_VOZ=telefono` la llamada sale a un número real. Detalle en [VOZ.md](VOZ.md).

## Control: cómo decide, cuánto cuesta, cuánto tarda

La vista **Control** se arma con la traza de cada caso y la bitácora.

- **Bitácora encadenada:** solo se agrega y cada fila lleva el hash de la anterior, así que una fila alterada o quitada se detecta (`GET /api/bitacora/verificar`). Cada fila indica la etapa del proceso y los valores de la decisión.
- **Indicadores del proceso:** atraso de hito y multa evitados, tiempo de aviso a propuesta y de decisión, entradas procesadas sin intervención, respuestas leídas a la primera, lecturas correctas, respuesta por contacto y por canal, rechazos por motivo.
- **Agentes:** versión, modelo, herramientas, límites, llamadas y costo de cada uno.
- **Entradas recibidas:** cada evento con su remitente, clase, confianza y qué se hizo.
- **Con qué se compara una decisión:** el escenario de menor costo total entre los simulados, las reglas del programa, la decisión humana y el banco de escenarios.

### Banco de escenarios

`npm run evaluar` genera mundos aleatorios: atrasos de 1 a 20 días, agendas de subcontratistas, alternativas del proveedor y fallas inyectadas (canal caído, sistema de compras caído, alguien que no contesta, alguien que responde con reservas, alguien que objeta las fechas). En cada uno corre el agente completo y compara el resultado con lo que haría alguien que conoce toda la agenda real. Resultado con 200 escenarios y semilla 2026, sin modelo:

| Chequeo | Resultado |
|---|---|
| Termina con una propuesta o un cierre | 200/200 |
| No comunica ni cambia el programa antes de la aprobación | 200/200 |
| Cierra sin acción solo cuando el atraso no mueve nada | 200/200 |
| El plan propuesto es factible con la agenda real | 200/200 |
| Elige el escenario de menor costo total | 200/200 |
| Si alguien no responde, lo declara como riesgo | 17/17 |
| Tras aprobar, publica el plan propuesto y avisa solo a los afectados | 200/200 |
| Lee bien la disponibilidad desde el texto de cada respuesta | 200/200 |
| Ante una respuesta con reservas, repregunta y deja la condición como riesgo | 20/20 |
| Si un destinatario objeta las fechas, no lo cuenta como confirmado | 15/15 |
| La bitácora queda íntegra y cada consulta guardada con su respuesta | 200/200 |

El banco mide el funcionamiento con reglas. Las respuestas simuladas siguen un formato regular, así que la lectura correcta en 200 de 200 no predice el resultado con personas reales. Para medir a los agentes con el modelo hay que correrlo con `HOLGURA_MODO=llm`, y eso no se ha hecho.

## Qué pasa si algo falla

| Si… | El sistema | El administrador ve |
|---|---|---|
| WhatsApp no entrega | Reintenta 3 veces y pasa al siguiente canal | La consulta llega por correo o llamada |
| Alguien no contesta | Espera el plazo de cada canal y termina llamando | Un riesgo en la propuesta con el teléfono, y un aviso |
| La respuesta no se entiende | Repregunta; si sigue igual, no adivina fechas | Riesgo en la propuesta y el mensaje original |
| Responden «sí, pero…» | Pide aclarar; la condición queda anotada | La condición como riesgo antes de aprobar |
| Alguien responde después del plazo | Une la respuesta a su consulta | Riesgo «respondió después del plazo» |
| El sistema de compras no responde | Tres reintentos; después usa la última copia | Advertencia con la antigüedad de los datos |
| El modelo falla o se cuelga | Tope por llamada y reintentos; después siguen las reglas | El caso indica que lo resolvió el respaldo |
| Un agente pide algo fuera de su lista o con datos inválidos | El arnés lo rechaza sin ejecutarlo | Queda en la traza |
| El servicio se reinicia a mitad de un caso | Retoma el caso sin repetir preguntas | Una línea «Caso retomado» |
| El aviso no se entiende o trae una fecha pasada | No actúa ni cambia fechas | Caso «Requiere revisión» |
| El aviso llega de un remitente no verificado | Lo analiza y lo marca (o lo deriva, en modo estricto) | Riesgo «remitente no verificado» |
| Llega el mismo aviso dos veces | No abre un segundo caso | Una línea en la bitácora |
| Cambian los datos con una propuesta pendiente | La propuesta caduca y no se puede aprobar | Caso «Obsoleta» |
| Un mensaje no se entrega al comunicar | Registra la entrega por destinatario | «Reenviar» solo a quien faltó |
| Un destinatario objeta las fechas | Lee el acuse: un «no puedo» no es confirmación | Entrega «Objetó las fechas» y un aviso |
| El motor entrega un plan inválido | El verificador lo descarta | Caso en error, sin comunicar nada |

Cada fila tiene una prueba en `test/` o un chequeo en el banco, salvo la del modelo que se cuelga, que no se ha probado.

## Archivos

```
src/
  motor.js         programación determinista y verificador de planes
  entrada.js       puerta de entrada única y agente normalizador
  normalizador.js  convierte cualquier formato en un evento con la misma forma
  agente.js        casos, agente coordinador, guion de respaldo y reanudación
  herramientas.js  herramientas del coordinador y acciones del administrador
  harness.js       arnés común de los agentes
  interprete.js    lectura de respuestas: reglas y agente intérprete
  canales.js       consultas persistentes, escalamiento y contrapartes simuladas
  voz.js           llamadas con ElevenLabs
  vigilancia.js    revisión diaria de órdenes y registro de llegadas reales
  reloj.js         tareas programadas persistentes
  estado.js        estado, almacén enchufable y bitácora encadenada
  api.js           rutas HTTP (Node y Cloudflare)
  seguridad.js     inicio de sesión y firma de webhooks
  control.js       indicadores
  evaluacion.js    banco de escenarios
  integracion.js   XML de MS Project y CSV
  config.js        configuración por variables de entorno
  server.js        servidor con Node
worker/            Worker y Durable Object de Cloudflare
public/            interfaz del administrador y teléfono de prueba
agent/, scripts/   agente de voz y su creación
test/              111 pruebas
```

## Limitaciones

- **Nada se ha probado con cuentas reales.** Cloudflare, Twilio, ElevenLabs, Resend y la casilla de correo están escritos según su documentación y probados solo en local o con respuestas simuladas.
- **Los agentes no han corrido con el modelo real.** Las pruebas usan un modelo simulado. El funcionamiento con reglas sí está probado de punta a punta.
- **Sin modelo, la oferta de un proveedor real no se convierte en alternativas.** Queda como advertencia para el administrador.
- **Adjuntos.** No se lee el contenido de PDF ni imágenes de un aviso.
- **Motor simple.** Una cuadrilla por subcontratista, sin rendimientos, traslapes parciales ni feriados; un solo hito.
- **Una obra por instalación.**
- **Montos referenciales.** La multa, la UF y las tarifas de los canales son estimaciones.
- **En Cloudflare no hay SMTP ni banco de escenarios.** El correo saliente usa Resend y el banco se corre en el computador.

## Declaración

- Todo el código se escribió durante la hackathon, con asistencia de Claude Code.
- Servicios externos, todos opcionales: API de Claude (Anthropic), Cloudflare, Twilio, ElevenLabs, Resend y SMTP.
- No se usan datos personales ni información de empresas reales.
