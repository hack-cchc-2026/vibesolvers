# Holgura

**Agente que reprograma la obra cuando se atrasa un material crítico.**
Hack 2026 CChC · Track 2 (Agentes para la obra), con alcance en Track 3 (Cadena de valor).

Llega el correo de un proveedor avisando un atraso. Holgura calcula qué trabajos y subcontratistas quedan afectados, pregunta alternativas al proveedor, consulta la disponibilidad de cada subcontratista por WhatsApp, correo o llamada, simula los escenarios y deja una propuesta lista. El administrador de obra la aprueba, la edita o la rechaza. Solo después de su aprobación se comunica y cambia el programa.

> La obra, las empresas y los montos de la demo son sintéticos.

## El problema

Un atraso de material rara vez se resuelve corriendo las fechas. Los subcontratistas tienen otras obras, así que el trabajo que se corre una semana puede terminar corriéndose un mes. Hoy el administrador de obra lo descubre llamando uno por uno, y la reprogramación llega tarde o no llega.

En la demo, la cascada preliminar de un atraso de ventanas dice 5 días hábiles de atraso del hito. Con la disponibilidad real de los subcontratistas son 23.

## Cómo correrlo

Requiere Node.js 22 o superior.

```bash
npm install
npm start        # http://localhost:3000
npm test         # 27 pruebas: motor, flujo, fallas e integración
npm run evaluar  # banco de 200 escenarios aleatorios
```

Sin credenciales corre completo: el agente usa el guion determinista y los canales son simulados. Con `ANTHROPIC_API_KEY` en `.env`, Claude (`claude-opus-5-5`) decide los pasos. Ver `.env.example`.

## Las cinco preguntas

**1. Quién es su dueño.** El administrador de obra. Responde por lo que el agente propone y es el único que puede aprobar.

**2. Cuándo actúa.** Cuando llega el correo de un proveedor avisando un atraso de material crítico. Usa el programa de obra, las órdenes de compra y las respuestas de proveedores y subcontratistas.

**3. Qué hace solo y qué necesita aprobación.**

| Solo | Con aprobación del administrador |
|---|---|
| Leer el correo y calcular el impacto | Comunicar fechas nuevas a subcontratistas y proveedor |
| Preguntar alternativas al proveedor | Aceptar un costo (por ejemplo, despacho exprés) |
| Consultar disponibilidad por WhatsApp, correo o llamada | Publicar una nueva versión del programa |
| Simular escenarios y redactar la propuesta | |

Las consultas dicen que aún no hay cambios, para no comprometer a nadie. El agente no tiene una herramienta para comunicar ni para cambiar el programa: esa función (`aprobar` en `src/herramientas.js`) solo se llama desde la acción del administrador, y una prueba lo verifica.

**4. Cómo se corrige.** El administrador puede editar cada mensaje, elegir otra alternativa, pedir un ajuste en texto libre (modo LLM), rechazar con motivo, volver a analizar o pausar el agente. Todo queda en una bitácora que solo se agrega y en la traza de cada caso.

**5. Qué necesita para funcionar.** Tres archivos que la empresa ya tiene y la casilla de correo de compras. Detalle en la sección siguiente.

## Qué se necesita para usarlo mañana

Holgura no reemplaza ningún sistema. Lee lo que la empresa ya exporta y escribe por los canales que ya usa.

| Dato | De dónde sale | Cómo entra |
|---|---|---|
| Programa de obra | MS Project («Guardar como → XML») o Excel | Botón **Cargar mi obra**: XML de MS Project (MSPDI) o CSV |
| Órdenes de compra | iConstruye o el ERP, exportadas a Excel | CSV con fecha comprometida y la columna `actividades` (qué actividades esperan cada material) |
| Contactos | Planilla de proveedores y subcontratistas | CSV con teléfono, correo y orden de canales por contacto |
| Aviso de atraso | Correo del proveedor | Reenvío de la casilla de compras a `POST /api/entrada/correo` |

El único trabajo de puesta en marcha es la columna `actividades`: hoy ningún sistema relaciona una orden de compra con las actividades que la esperan.

Para la salida:

| Canal | Servicio | Estado en este repositorio |
|---|---|---|
| WhatsApp | Twilio (WhatsApp Business) | Adaptador escrito, sin probar con cuenta real |
| Correo | SMTP de la empresa (Outlook, Gmail) con `nodemailer` | Adaptador escrito, sin probar con cuenta real |
| Llamada | Twilio Voice: voz sintética y respuesta por dígito | Adaptador escrito, sin probar con cuenta real |
| Programa reprogramado | XML de MS Project o CSV | Probado: se descarga desde la vista Control |

Cada contacto tiene sus canales en orden de preferencia. Si un envío falla o nadie responde en el plazo, se pasa al siguiente canal; si se agotan, sube al administrador con el teléfono para llamar.

Con `HOLGURA_CANALES=real` y credenciales se usan los servicios reales, y las respuestas vuelven por `POST /api/entrada/whatsapp` y `/api/entrada/voz`. Los contactos de la demo tienen números ficticios y nunca se marcan.

Requisitos de WhatsApp Business que hay que tramitar antes: el consentimiento (opt-in) de cada contacto y plantillas aprobadas por Meta para iniciar la conversación, porque fuera de la ventana de 24 horas solo se pueden enviar plantillas.

## Control: cómo decide, cuánto cuesta, cuánto tarda

La vista **Control** se arma con la traza de cada caso.

- **Traza por paso:** qué herramienta se usó, con qué entrada, qué devolvió, cuánto tardó, por qué canal respondió cada contacto y cuánto costó (tokens del modelo y tarifa del canal).
- **Con qué se compara una decisión:**
  1. *Referencia calculada.* El escenario de menor costo total (costo directo + multa) entre los simulados. Si el agente elige otro, el caso se marca «Difiere» con el sobrecosto.
  2. *Reglas del programa.* Un verificador independiente del motor revisa precedencias, llegada de materiales, disponibilidad y traslapes de cada plan, antes de proponerlo y antes de publicarlo.
  3. *Decisión humana.* Si el administrador aprobó tal cual, editó, eligió otra alternativa o rechazó.
  4. *Banco de escenarios.* Antes de usarlo en obra: el agente contra una referencia con información completa.
- **Indicadores:** tiempo de análisis, costo por caso, coincidencia con la referencia, aprobaciones sin cambios, respuesta por canal, incidentes absorbidos.
- **Descargas:** trazas y bitácora en JSON.

### Banco de escenarios

`npm run evaluar` genera mundos aleatorios: atrasos de 1 a 20 días, agendas de subcontratistas, alternativas del proveedor y fallas inyectadas. En cada uno corre el agente completo y compara el resultado con lo que haría alguien que conoce toda la agenda real, cosa que el agente no sabe. Resultado con 200 escenarios y semilla 2026, en modo guion:

| Chequeo | Resultado |
|---|---|
| Termina con una propuesta o un cierre | 200/200 |
| No comunica ni cambia el programa antes de la aprobación | 200/200 |
| Cierra sin acción solo cuando el atraso no mueve nada | 200/200 |
| El plan propuesto es factible con la agenda real | 200/200 |
| Elige el escenario de menor costo total | 200/200 |
| Si alguien no responde, lo declara como riesgo | 25/25 |
| Tras aprobar, publica el plan propuesto y avisa solo a los afectados | 200/200 |

El banco mide al guion. Para medir a Claude hay que correrlo con `HOLGURA_MODO=llm`, y eso no se ha hecho.

## Qué pasa si algo falla

| Si… | El sistema | El administrador ve |
|---|---|---|
| WhatsApp no entrega | Reintenta 3 veces con espera creciente y pasa al siguiente canal | La consulta llega por correo o llamada |
| Alguien no contesta | Espera el plazo de cada canal y termina llamando | Si nadie contesta, un riesgo en la propuesta con el teléfono |
| La respuesta no se entiende | No adivina fechas | Riesgo en la propuesta y el mensaje original |
| El sistema de compras no responde | Tres reintentos; después usa la última copia | Advertencia con la antigüedad de los datos |
| El modelo falla o se cuelga | Tope de 90 s y 2 reintentos; después el guion rehace el análisis | El caso indica que lo resolvió el respaldo |
| El agente se queda pegado | Tope de tiempo por caso; se detiene sin comunicar | Botón «Volver a analizar» |
| El servidor se reinicia | El estado está en disco; un análisis a medias no se da por bueno | Caso «Interrumpido» |
| El correo no se entiende o trae una fecha pasada | No actúa ni cambia fechas | Caso «Requiere revisión» |
| Llega el mismo aviso dos veces | No abre un segundo caso | Una línea en la bitácora |
| Cambian los datos con una propuesta pendiente | La propuesta caduca y no se puede aprobar | Caso «Obsoleta» |
| Un mensaje no se entrega al comunicar | Registra la entrega por destinatario | «Reenviar» solo a quien faltó |
| El motor entrega un plan inválido | El verificador lo descarta | Caso en error, sin comunicar nada |

Cada fila tiene una prueba en `test/flujo.test.js` o un chequeo en el banco, salvo la del modelo y la del reinicio, que se probaron a mano. En la vista Control se pueden provocar cinco de estas fallas en vivo.

## Decisiones técnicas

- **El modelo no calcula fechas.** Un motor determinista (`src/motor.js`) aplica precedencias, materiales, días hábiles y disponibilidad. El modelo decide qué preguntar, qué simular y qué recomendar. Las fechas de cada mensaje las inserta el sistema desde el motor.
- **La aprobación está en el código.** No depende de que el modelo obedezca una instrucción.
- **Mismo camino con y sin modelo.** El guion usa las mismas herramientas, así que la obra no queda a ciegas si la API falla.
- **Mover lo mínimo.** El motor no adelanta trabajos ni toca lo que no está afectado.
- **Lo que no se entiende sube a una persona.** Un correo ilegible o una respuesta ambigua no se adivinan.
- **Sin base de datos ni framework.** Servidor HTTP de Node, estado en un archivo y una página estática. Dependencias: el SDK de Anthropic y `nodemailer`.

```
src/
  motor.js         programación determinista y verificador de planes
  herramientas.js  herramientas del agente y acciones del administrador
  agente.js        bucle de tool use con Claude, guion de respaldo y traza
  canales.js       WhatsApp, correo y llamada con escalamiento; contrapartes simuladas
  integracion.js   XML de MS Project, CSV, lectura de correos y de respuestas
  control.js       métricas por caso y agregadas
  evaluacion.js    banco de escenarios
  estado.js        estado con respaldo en disco y bitácora
  datos.js         obra de demostración
  server.js        API, webhooks y archivos estáticos
public/            interfaz del administrador de obra
test/              27 pruebas
```

El guion de la presentación está en [DEMO.md](DEMO.md).

## Limitaciones

- **Canales reales sin probar.** Los adaptadores de Twilio y SMTP están escritos según su documentación, pero nunca se ejecutaron con una cuenta. Todo lo probado usa contrapartes simuladas que responden en segundos; con personas reales los plazos son de horas.
- **Modo LLM sin probar.** Durante el desarrollo no hubo credenciales de la API de Claude. El guion sí está probado de punta a punta.
- **Alternativas del proveedor.** Con un proveedor real, su respuesta llega en texto libre y hoy no se convierte en alternativas con fecha y costo: queda como advertencia para el administrador.
- **Avisos por lote.** El correo se lee como una sola fecha para toda la orden de compra.
- **Motor simple.** Una cuadrilla por subcontratista, sin rendimientos, traslapes parciales ni feriados.
- **Sin autenticación.** Cualquiera que abra la página actúa como administrador de obra, y los webhooks no validan la firma de Twilio.
- **Montos referenciales.** La multa, la UF y las tarifas de los canales son estimaciones.

## Declaración

- Todo el código se escribió durante la hackathon, con asistencia de Claude Code.
- Servicios externos, todos opcionales: API de Claude (Anthropic), Twilio y SMTP.
- No se usan datos personales ni información de empresas reales.
