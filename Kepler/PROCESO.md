# Holgura · Definición del proceso

Este documento define cada etapa del proceso: qué la dispara, qué entra, qué regla se aplica, cómo se valida, quién decide, qué queda registrado y con qué se mide. En cada etapa se separa **lo que el código hace hoy** de **lo que falta** para operar en una empresa.

Los valores marcados *(propuesto)* son valores iniciales sugeridos; deben quedar como parámetros configurables por obra.

## 1. Quién hace qué

El sistema tiene tres tipos de trabajo y cada uno tiene un responsable distinto.

| Tipo de trabajo | Quién lo hace | Por qué |
|---|---|---|
| Calcular fechas, cascada, costos y validar planes | **Motor determinista** | Una fecha mal calculada cuesta una multa. Debe ser reproducible y auditable. |
| Hablar con personas: leer avisos, preguntar, repreguntar, entender respuestas libres, hacer seguimiento | **Agente (modelo de lenguaje)** | Es lenguaje natural, de varias vueltas, con plazos de horas. No se puede escribir como regla fija. |
| Aceptar costos, comunicar fechas, publicar el programa | **Administrador de obra** | Compromete a la empresa frente a terceros. |

### Por qué se necesita un agente

Calcular el impacto de un atraso **no** necesita un agente: es un cálculo determinista y así debe seguir. Si el problema fuera solo ese, bastaría el programa de planificación.

El problema real es que el cálculo parte de un supuesto falso: que los subcontratistas están disponibles en las fechas nuevas. Esa información no está en ningún sistema. Está en la cabeza de 6 o 10 personas externas, y hoy el administrador la obtiene llamando uno por uno. En la obra de demostración, correr las fechas da 5 días hábiles de atraso del hito; con la agenda real de los subcontratistas son 23.

El agente existe para hacer ese trabajo de forma autónoma:

1. Entender el aviso del proveedor, que llega como texto libre.
2. Conversar con cada subcontratista y con el proveedor hasta tener una respuesta utilizable: preguntar por fechas concretas, repreguntar si la respuesta es ambigua, confirmar lo entendido.
3. Convertir lo que le dicen («puedo, pero con media cuadrilla», «parcial el 15 con un cargo de despacho») en datos que el motor pueda simular.
4. Detectar los problemas que la gente menciona de paso (falta de material propio, cobro por cuadrilla parada).
5. Insistir durante horas o días, cambiando de canal, sin que nadie lo empuje.

**Estado:** la conversación de varias vueltas, la lectura de respuestas con condiciones, la conversión de la oferta del proveedor y la insistencia durante horas ya están construidas (etapas E4 y E5). Funcionan con reglas sin modelo, y con modelo suman tres agentes sobre un arnés común (sección 4). Lo que no se ha hecho es correrlos con el modelo real ni con personas reales: faltan las credenciales.

## 2. Sistemas conectados

| Qué | Sistema de la empresa | Conexión objetivo | Hoy |
|---|---|---|---|
| Programa de obra | MS Project de escritorio / Primavera | Carpeta de SharePoint u OneDrive vigilada; se lee el XML cada vez que cambia | Carga manual desde la página |
| Órdenes de compra | iConstruye o ERP | Exportación programada a CSV en la misma carpeta | Carga manual |
| Contactos | Planilla de proveedores y subcontratistas | CSV en la misma carpeta, con opt-in de WhatsApp | Carga manual |
| Avisos del proveedor | Casilla de compras (Outlook o Gmail) | Lectura directa de la casilla (Microsoft Graph o Gmail API) | Se pega el texto en la página |
| WhatsApp | Número de la empresa | Twilio con plantillas aprobadas por Meta | Adaptador sin probar |
| Llamadas | Número de la empresa | Twilio Voice, respuesta por dígitos | Adaptador sin probar |
| Correo saliente | Casilla de la empresa | Graph o SMTP | Adaptador sin probar |
| Administrador | Cuenta corporativa | Inicio de sesión con Microsoft o Google | Sin autenticación |

## 3. Etapas

### E0 · Vigilancia continua *(etapa nueva)*

No esperar a que el proveedor avise.

- **Disparador:** tarea programada diaria *(propuesto: 08:00)* y cada vez que cambia el programa o las órdenes en la carpeta vigilada.
- **Qué hace:** recalcula la holgura de cada lote de material crítico. A los proveedores con entrega en los próximos *10 días hábiles (propuesto)* les pide confirmar la fecha.
- **Validación:** un lote es crítico si alguna actividad pendiente lo espera.
- **Registro:** fecha de la revisión, lotes revisados, holgura de cada uno, confirmaciones pedidas y recibidas.
- **Métricas:** atrasos detectados por confirmación propia frente a atrasos avisados por el proveedor; días de anticipación ganados.
- **Hoy:** implementado en `src/vigilancia.js`. Se activa con `HOLGURA_VIGILANCIA=1` (revisión diaria a las 08:00 de Chile) o a mano con `POST /api/vigilancia`. Pide confirmar las entregas de los próximos 5 días hábiles, una vez por fecha; si el proveedor responde con otra fecha, entra como aviso y abre un caso. Con `HOLGURA_FECHA=real` la fecha de obra es la del día.
- **Falta:** probarlo con proveedores reales y afinar con cuántos días de anticipación preguntar.

### E1 · Recepción del aviso

- **Disparador:** llega un correo a la casilla de compras. También vale un WhatsApp o una respuesta a una confirmación de E0.
- **Entradas:** remitente, asunto, cuerpo, adjuntos, identificador del mensaje, hora de recepción.
- **Qué hace:** extrae orden de compra, lote o material, fecha nueva y motivo.
- **Validaciones:**
  1. El remitente pertenece al proveedor de esa orden. Si no, va a revisión humana.
  2. Se reconoce la orden y una fecha. Si no, revisión humana.
  3. La fecha no es pasada.
  4. No es un duplicado (mismo mensaje o misma fecha ya registrada).
  5. Si el aviso habla de un lote, la fecha se aplica solo a ese lote.
  6. Confianza de la extracción. Bajo el umbral *(propuesto: 0,8)* el agente pregunta al proveedor antes de seguir.
- **Quién:** extracción por reglas; si las reglas no alcanzan, el agente; si tampoco, una persona.
- **Registro:** mensaje original completo, candidatos evaluados, valor elegido y por qué método (regla, agente, persona), confianza, fecha anterior del lote, resultado de cada validación.
- **Métricas:** avisos recibidos, % procesado sin intervención, % a revisión humana y su motivo, tiempo desde la recepción hasta abrir el caso.
- **Hoy:** todo entra por una puerta única (`src/entrada.js`, `POST /api/entrada/<formato>`). El normalizador (`src/normalizador.js`) acepta 12 formatos (correo simple, Postmark, SendGrid, Mailgun, MIME crudo, Microsoft Graph, Gmail, WhatsApp y voz de Twilio, post-llamada de ElevenLabs, respuesta interna y formulario) y los deja como un evento con la misma forma, con candidatos, validaciones y confianza. Cumple las seis validaciones: remitente (contra los `remitentes` autorizados del contacto), orden y fecha, fecha no pasada, duplicados por identificador del mensaje, fecha solo para el lote nombrado, y confianza. Si las reglas no alcanzan y hay modelo, completa el agente `normalizador`, y lo que devuelve se vuelve a validar. La fecha anterior de cada lote queda en la bitácora.
- **Falta:** leer el contenido de adjuntos (PDF, imágenes): hoy solo se listan. Conectar la casilla real (ver PENDIENTES.md). Por defecto un remitente no verificado no bloquea el aviso, solo lo marca como riesgo; con `HOLGURA_REMITENTE=estricto` va a revisión humana.

### E2 · Cálculo de impacto

Determinista. No interviene el modelo.

- **Entradas:** programa vigente (con su versión), fechas de llegada de materiales, calendario, bloqueos conocidos de subcontratistas.
- **Regla:** cada actividad pendiente parte en la fecha más tardía entre su inicio vigente, hoy, el día hábil siguiente al fin de cada predecesora y el día hábil siguiente a la llegada de su material. Luego se ubica en el primer hueco libre de la cuadrilla de su subcontratista. Nunca se adelanta una actividad.
- **Salidas:**
  - actividades que cambian, con fecha anterior, nueva y días de corrimiento;
  - subcontratistas afectados;
  - atraso del hito respecto de la fecha contractual, en días hábiles;
  - multa = días de atraso × multa diaria en UF × valor de la UF.
- **Validación:** el plan pasa por el verificador (E6) antes de usarse.
- **Registro:** versión del programa y de los datos usados, parámetros (UF, multa, calendario), versión del motor, plan completo sin truncar.
- **Métricas:** tiempo de cálculo; diferencia entre el impacto preliminar y el impacto con disponibilidad real.
- **Hoy:** implementado y con pruebas. Multa fija de 20 UF por día con UF en $40.000, es decir $800.000 por día hábil. Cada cálculo deja en la bitácora la versión del programa, los parámetros y el resultado del verificador.
- **Falta:** feriados; vínculos distintos de fin-comienzo y desfases (hoy se ignoran al leer MS Project); más de un hito; avance parcial; multa en días corridos si el contrato lo dice; valor de la UF actualizado.

### E3 · Decisión de actuar

- **Regla hoy:** si la cascada no cambia ninguna fecha, el caso se cierra sin acción. Cualquier corrimiento, aunque sea de un día y no toque el hito, dispara consultas. El cierre lo valida el código: la herramienta de cierre rechaza cerrar un caso con actividades afectadas, también cuando lo pide el modelo. La bitácora guarda la regla aplicada y la holgura mínima como campos.
- **Regla objetivo:** tres salidas, con umbrales por obra.
  - *Sin efecto:* no cambia ninguna fecha. Se cierra y se vuelve a revisar en E0.
  - *Menor:* mueve actividades pero no el hito y el corrimiento es de hasta *2 días hábiles (propuesto)*. Se informa al administrador, sin consultar a terceros.
  - *Con impacto:* mueve el hito o supera el umbral. Sigue a E4.
- **Validación:** el cierre lo decide la regla, no el modelo.
- **Falta:** la salida «menor» con umbral no está implementada: se decidió no cerrar en silencio un caso que mueve actividades, porque a esos subcontratistas igual hay que avisarles. Queda como decisión de la empresa.
- **Registro:** holgura, corrimiento máximo, atraso del hito, umbral aplicado y salida elegida, como campos, no solo como texto.
- **Métricas:** distribución de casos por salida; casos cerrados sin efecto que después generaron atraso (falsos negativos).

### E4 · Consulta de disponibilidad

Es la etapa donde trabaja el agente.

- **A quién:** al proveedor (alternativas) y a cada subcontratista con actividades movidas, todos a la vez. Si un escenario mueve a otros, se consulta también a ellos.
- **Qué se pregunta (objetivo):** no «qué días no puede en tres meses», sino lo concreto: «su partida X pasaría del 12 al 26 de enero, 5 días. ¿Puede en esas fechas? Si no, ¿desde cuándo?». Al proveedor: entrega parcial, adelanto, despacho exprés, con fecha y costo.
- **Cómo se contacta:** por el orden de canales de cada contacto.

  | Canal | Plazo de espera *(propuesto)* | Reintentos de envío |
  |---|---|---|
  | WhatsApp (plantilla aprobada) | 2 horas hábiles | 3 |
  | Correo | 4 horas hábiles | 3 |
  | Llamada (voz sintética, responde con dígitos) | 2 intentos, con 1 hora entre ellos | — |

  Solo en horario hábil *(propuesto: 08:30 a 18:00)*. Agotados los canales, se avisa al administrador con el teléfono y el contacto queda como riesgo en la propuesta.
- **Conversación:** hasta *3 vueltas (propuesto)* por contacto para aclarar. Toda consulta dice que aún no hay cambios, para no comprometer a nadie.
- **Límites del agente:** puede preguntar y aclarar. No puede prometer fechas, aceptar costos ni dar un cambio por hecho.
- **Registro:** por cada mensaje, el canal, el identificador del servicio (Twilio, correo), el estado de entrega y lectura, la hora, y a qué caso y a qué pregunta responde.
- **Métricas:** tasa de respuesta por contacto y por canal, tiempo hasta la respuesta, vueltas por conversación, % que termina en llamada, % que termina en el administrador.
- **Hoy:** cada consulta es un registro persistente (`estado.consultas`): a quién, qué se preguntó, intentos por canal, vencimiento y respuesta. Los plazos son tareas guardadas (`src/reloj.js`), así que una consulta puede durar horas y sobrevive a un reinicio. Con `HOLGURA_PLAZOS=real` rigen 2 h, 4 h y 15 min, y con `HOLGURA_HORARIO=08:30-18:00` solo corren en horario hábil y nadie es contactado fuera de él. Con cada persona se conversa de a una consulta a la vez, y cada mensaje lleva el identificador de su consulta. Si la respuesta no alcanza, se repregunta por el mismo canal (hasta 3 mensajes). Una respuesta fuera de plazo se une a su consulta y queda como riesgo. El administrador recibe aviso si alguien no responde (bitácora siempre; correo o WhatsApp si se configura su contacto).
- **Falta:** la pregunta sigue siendo abierta («qué fechas no puede») en modo guion; preguntar por fechas concretas de cada partida queda para el modo con modelo. Plantillas de WhatsApp aprobadas y cuentas reales (ver PENDIENTES.md).

### E5 · Interpretación y validación de respuestas

- **Qué se extrae de cada respuesta:**
  - disponibilidad: sí, no, o parcial;
  - fechas bloqueadas y fecha desde la que puede;
  - condiciones: capacidad reducida, otra cuadrilla, costo adicional;
  - problemas que menciona;
  - del proveedor: alternativas con fecha, cantidad y costo.
- **Validaciones:**
  1. La respuesta viene del contacto consultado y corresponde a una consulta abierta.
  2. Las fechas caen dentro del período consultado.
  3. No contradice lo que el mismo contacto dijo antes en el caso.
  4. Confianza de la interpretación. Bajo el umbral *(propuesto: 0,8)*, o si hay una condición, el agente **repregunta y confirma lo entendido** («Entiendo que no puede del 12 al 20 y sí desde el 21. ¿Es correcto?»).
  5. Si tras las vueltas permitidas sigue sin entenderse, pasa al administrador con el texto original. No se adivina.
- **Registro:** texto original, lo extraído, método (regla, agente, persona), confianza, si el contacto confirmó, e historial de cambios (no se sobrescribe).
- **Métricas:** % interpretado sin repregunta, % confirmado por el contacto, % corregido después por el administrador (mide la exactitud de la interpretación).
- **Hoy:** la lectura por reglas (`src/interprete.js`) entiende rangos, días sueltos, «a partir del…» y sí/no, y detecta condiciones («pero», «media cuadrilla», «depende», un cobro). Una respuesta con condición nunca se toma como un sí: se repregunta y la condición llega al administrador como riesgo. Con modelo, el agente `interprete` lee lo que las reglas no pueden, incluida la oferta del proveedor en texto libre, que se convierte en alternativas con fecha por lote y costo; su salida se valida (fechas reales, lotes que existen) y, si falta un dato, repregunta. El acuse de cada comunicación también se lee. Cada lectura guarda método, confianza y vueltas.
- **Falta:** probar el intérprete con el modelo real (las pruebas usan un cliente simulado). Sin modelo, la oferta de un proveedor real no se convierte en alternativas: queda como advertencia.

### E6 · Simulación y propuesta

Determinista. El modelo solo redacta la justificación y los mensajes.

- **Qué se simula:** el escenario «sin gestión» (solo correr fechas, con la disponibilidad real) y un escenario por cada alternativa del proveedor.
- **Cómo se compara:** costo total = costo directo de la alternativa + multa por atraso del hito. Se recomienda el de menor costo total.
- **Validación de cada plan (verificador):** toda actividad tiene fechas; días hábiles; duración correcta; precedencias; material llegado antes de partir; sin traslapes de cuadrilla ni con fechas bloqueadas; nada terminado o en curso se movió; nada se adelantó. Un plan que falla se descarta.
- **Requisito:** no se propone mientras queden subcontratistas afectados sin consultar o sin declarar como riesgo.
- **Registro:** escenarios con su plan, costo y resultado de cada regla del verificador; la recomendación y su motivo; riesgos declarados.
- **Métricas:** días de atraso del hito evitados y multa evitada frente a «sin gestión»; número de escenarios; tiempo desde el aviso hasta la propuesta.
- **Hoy:** implementado. La lista de escenarios es «sin gestión» más las alternativas del proveedor. Cada simulación deja en la bitácora costos, hito y las 10 reglas verificadas.
- **Falta:** palancas internas (segunda cuadrilla, horas extra, cambio de secuencia, proveedor alternativo), que el agente podría proponer y el motor validar; costos de cuadrilla parada y gastos generales. La comparación «coincide con la referencia» sigue siendo circular: la referencia sale de los mismos escenarios.

### E7 · Decisión del administrador

- **Qué ve:** impacto, alternativas con su costo, recomendación, riesgos, y el borrador de cada mensaje.
- **Qué puede hacer:** aprobar, editar mensajes, elegir otra alternativa, pedir un ajuste, rechazar con motivo, volver a analizar, pausar el agente.
- **Validaciones:** al aprobar se comprueba que el programa y las órdenes no cambiaron desde la propuesta (si cambiaron, la propuesta caduca) y se vuelve a verificar el plan.
- **Aviso:** el administrador recibe un aviso cuando hay una propuesta lista, con plazo de decisión *(propuesto: recordatorio a las 4 horas hábiles)*.
- **Registro:** quién decidió (usuario autenticado), cuándo, qué decidió, el texto original y el editado de cada mensaje, el motivo del rechazo por categoría.
- **Métricas:** % aprobado sin cambios, % editado, % con otra alternativa, % rechazado y sus motivos, tiempo de decisión.
- **Hoy:** todas las acciones funcionan y la aprobación está impuesta por el código. Hay inicio de sesión (Cloudflare Access o clave propia con cookie firmada) y el correo de quien decide queda en la bitácora. Al editar se conserva el texto original. El rechazo lleva una categoría (costo, fechas, datos, negociar, otro). Se avisa al administrador cuando hay una propuesta lista y, con plazos reales, se le recuerda a las 4 horas.
- **Falta:** el aviso al administrador solo sale por correo o WhatsApp si se configuran `HOLGURA_ADMIN_CORREO` o `HOLGURA_ADMIN_TELEFONO` y canales reales.

### E8 · Publicación y comunicación

- **Qué hace:** escribe las fechas nuevas, sube la versión del programa, deja el XML o CSV en la carpeta compartida y envía a cada afectado sus fechas. Las fechas de los mensajes las pone el motor, no el modelo.
- **A quién:** proveedor, cada subcontratista con actividades movidas y el equipo de obra. También a los consultados que finalmente no se mueven, para cerrar la conversación.
- **Validación:** cada destinatario debe **confirmar**. El agente lee el acuse; un «no puedo en esas fechas» reabre el caso.
- **Registro:** entrega y lectura por destinatario, texto del acuse y su interpretación, versión publicada.
- **Métricas:** % confirmado, tiempo hasta la confirmación, casos reabiertos por rechazo.
- **Hoy:** envía por la misma escalera de canales, lee el acuse (un «no puedo» queda como «objetado», con aviso al administrador) y permite reenviar a quien falló. Si el servicio se reinicia a mitad del envío, termina de avisar a quienes faltaban sin duplicar.
- **Falta:** seguimiento automático a quien no acusa; avisar a los consultados que finalmente no se mueven; escribir el programa de vuelta en la carpeta compartida (hoy se descarga desde la página).

### E9 · Seguimiento y cierre *(etapa nueva)*

- **Qué hace:** cuando llega el material y cuando parten las actividades, compara lo ocurrido con lo propuesto.
- **Registro:** fecha real de llegada, fechas reales de inicio, diferencia con el plan.
- **Métricas:** exactitud de la fecha informada por cada proveedor; cumplimiento de cada subcontratista respecto de lo que respondió; atraso real del hito frente al previsto.
- **Hoy:** se puede registrar la llegada real de un lote (`POST /api/llegadas`) y el sistema calcula el desvío frente a lo informado y la exactitud por proveedor (`GET /api/proveedores/exactitud`).
- **Falta:** registrar inicios reales de actividades y compararlos con el plan publicado; una pantalla para ingresarlo (hoy es solo por API).

## 4. Trazabilidad

Cada caso debe poder reconstruirse completo y responder: qué se sabía, qué se decidió, quién o qué lo decidió y con qué versión.

- **Registro de eventos que solo se agrega**, uno por hecho, con: caso, etapa, hora, actor (regla, agente, persona con su usuario), entrada, salida, método, confianza.
- **Versiones en cada caso:** programa, órdenes, motor, modelo, instrucciones del agente, parámetros.
- **Nada se borra:** volver a analizar crea una nueva pasada; las anteriores quedan.
- **Mensajes:** identificador del servicio externo y estado de entrega.
- **Exportación:** por caso y por rango de fechas.
- **Hoy:** la bitácora solo se agrega y cada fila encadena el hash de la anterior, así que una fila alterada o quitada se detecta (`GET /api/bitacora/verificar`). Cada fila lleva la etapa (E0 a E9) y los valores de la decisión como campos. Cada llamada a un modelo guarda agente, versión, huella de sus instrucciones, modelo, tokens y costo. Quien aprueba queda con su correo. Volver a analizar abre una nueva pasada; las consultas y mensajes de la anterior se conservan.
- **Falta:** la entrada y la salida de cada paso de la traza se siguen recortando a 4.000 caracteres; exportación por caso y por rango de fechas; política de retención.

### Arnés de agentes

Los tres agentes corren en el mismo marco (`src/harness.js`):

| Agente | Qué hace | Herramientas | Cierra con |
|---|---|---|---|
| `coordinador` | Decide qué consultar, qué simular y qué recomendar | Las 8 del caso | Propuesta o cierre |
| `normalizador` | Completa la lectura de una entrada que las reglas no clasificaron | `registrar_evento` | Un evento |
| `interprete` | Lee respuestas de terceros: disponibilidad, alternativas, acuses | `registrar_lectura` | Una lectura |

El arnés garantiza lo mismo para todos: solo se ejecutan las herramientas de la lista del agente; cada entrada se valida contra su esquema antes de ejecutarla; hay tope de pasos, de errores seguidos, de tiempo por llamada y de gasto por ejecución; una negativa o una respuesta truncada del modelo es una falla, no un dato; la conversación se guarda y se retoma donde quedó; y cada llamada deja su fila de traza. Lo que decide un agente nunca se aplica directo: pasa por una herramienta o una validación determinista, y si el modelo no está disponible el sistema sigue con reglas.

## 5. Indicadores del tablero

| Pregunta de la empresa | Indicador |
|---|---|
| ¿Sirve? | Días de atraso de hito y multa evitados frente a «sin gestión» |
| ¿Es rápido? | Tiempo de aviso a propuesta, y de propuesta a decisión |
| ¿Trabaja solo? | % de casos sin intervención antes de la propuesta |
| ¿Entiende bien? | % de interpretaciones confirmadas por el contacto; % corregidas por el administrador |
| ¿Le contestan? | Tasa y tiempo de respuesta por contacto y canal |
| ¿Decide bien? | % aprobado sin cambios; atraso real frente al previsto (E9) |
| ¿Quién cumple? | Exactitud de fechas por proveedor; cumplimiento por subcontratista |
| ¿Cuánto cuesta? | Costo por caso: modelo y canales |

## 6. Operación siempre encendida

- **Hospedaje:** plan gratuito de Cloudflare: un Worker más un Durable Object con SQLite (`worker/`, `wrangler.jsonc`). Probado en local con `wrangler dev`; no desplegado, porque falta la cuenta. Los pasos están en DESPLIEGUE.md. El modo local con Node sigue funcionando igual.
- **Estado:** el estado se guarda en un almacén enchufable: disco con Node, almacenamiento del Durable Object en Cloudflare. Incluye casos, consultas, entradas y tareas programadas.
- **Tareas programadas persistentes:** plazos de espera, vigilancia de casos en análisis, recordatorios y revisión diaria (`src/reloj.js`). En Cloudflare las despierta una alarma, con un cron cada 15 minutos de respaldo.
- **Recuperación:** si el servicio se reinicia a mitad de un caso, lo retoma: lo ya consultado no se vuelve a preguntar y lo que faltaba comunicar se termina de enviar.
- **Seguridad:** inicio de sesión del administrador (Cloudflare Access o clave propia); firma de Twilio y de ElevenLabs en sus webhooks y secreto compartido en los demás; secretos fuera del repositorio.
- **Falta:** alerta externa si el servicio se cae (hoy solo existe `GET /api/salud`); varias obras (hoy es una obra por instalación).

## 7. Avance

| Paso | Estado |
|---|---|
| Consultas persistentes y por caso | Hecho y probado con contrapartes simuladas |
| Conversación e interpretación | Hecho con reglas; con modelo, probado solo con un modelo simulado |
| Trazabilidad e indicadores | Hecho |
| Entrada única y validaciones de E1 y E3 | Hecho |
| Puesta en línea | Listo para desplegar en Cloudflare; probado en local |
| Conexiones reales (casilla, WhatsApp, llamadas) | Adaptadores escritos; sin probar por falta de cuentas |
| Vigilancia y seguimiento (E0, E9) | Versión inicial hecha |

Lo que depende de la empresa está en PENDIENTES.md.

## 8. Qué se necesita de la empresa

| Para | Se necesita |
|---|---|
| Que el agente converse | Clave de la API de Claude con límite de gasto |
| Que esté siempre encendido | Cuenta de hospedaje (Fly.io o Render) y un dominio o subdominio |
| Leer los avisos | Saber si usan Microsoft 365 o Google; un administrador que dé acceso de lectura solo a la casilla de compras |
| WhatsApp | Cuenta de Twilio de pago, negocio verificado en Meta, número dedicado, aprobación de 2 o 3 plantillas, opt-in de cada contacto |
| Llamadas | En Chile, las llamadas automatizadas deben salir de numeración 600, que exige documentos de la empresa. Para pruebas sirve un número extranjero |
| Inicio de sesión | Lista de correos corporativos de quienes pueden aprobar |
| Datos | Carpeta compartida con el XML del programa, el CSV de órdenes (con la columna que relaciona cada orden con sus actividades) y la planilla de contactos; un responsable de exportarlos |
| Parámetros | Multa del contrato y cómo se cuenta, calendario y feriados, horario para contactar, umbrales de E3 |
