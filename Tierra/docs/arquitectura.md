# Arquitectura · Tierra

**Versión 2, corregida tras una crítica independiente** (sección 17). Implementa el [flujo del proceso](flujo-proceso.md) versión 4. Las referencias D1 a D17 son las decisiones de ese documento.

## 1. Idea central

Tierra tiene tres piezas que se pueden entender por separado:

1. **Una aplicación web en el celular del inspector**, que es los ojos, los oídos y los instrumentos: cámara, micrófono, sensores, planta con pines.
2. **Un servidor que guarda el estado y aplica las reglas**, y que es el único que decide números: tolerancias, costos, plazos, calendario.
3. **Agentes que proponen y redactan**, todos sobre un mismo arnés que deja registrada cada decisión con sus datos, herramientas, tiempo y costo (D17).

Cuatro principios ordenan todo lo demás:

| Principio | Qué significa en el código |
|---|---|
| El agente propone, la regla calcula, la persona confirma | Ningún número sale del modelo. El modelo elige un punto de la base o una fila de costos; la multiplicación y la comparación con la tolerancia son código con pruebas. |
| El estado vive en el servidor, no en la conversación | El plan, la cobertura y los hallazgos están en la base de datos. El agente los consulta y los cambia solo por herramientas que validan. Si la llamada se corta, nada se pierde. |
| Todo lo que decide un agente pasa por el arnés | Un solo punto del código llama al modelo. Ahí se registra la traza. No hay llamadas al modelo fuera de él. |
| Los canales son reales y están detrás de una interfaz | Correo y WhatsApp se implementan contra los servicios de verdad (D16). Si falta una credencial, el adaptador falla con un mensaje claro y el pendiente queda en `Tierra/FALTA.md`. |

## 2. Componentes

```mermaid
flowchart LR
  subgraph CEL["Celular del inspector"]
    APP["Aplicación de inspección<br/>cámara, micrófono, sensores,<br/>planta con pines, cola sin conexión"]
  end
  subgraph PC["Computador del responsable"]
    PANEL["Panel<br/>expediente, aprobación,<br/>mensajes, calendario, traza"]
  end
  VOZ["Servicio de voz<br/>escucha, turnos y habla"]
  subgraph CF["Servidor (Cloudflare)"]
    API["Worker<br/>rutas HTTP y webhooks"]
    DO["Durable Object por proyecto<br/>estado, traza, tareas programadas"]
    REGLAS["Reglas<br/>riesgo, tolerancias, costos,<br/>contraparte, calendario"]
    ARNES["Arnés de agentes<br/>única puerta al modelo"]
    R2[("R2<br/>video, capturas,<br/>adjuntos, PDF")]
  end
  CLAUDE["Claude<br/>API de mensajes"]
  CORREO["Correo<br/>entrada y salida"]
  WA["WhatsApp<br/>entrada y salida"]
  CONTRA["Contrapartes<br/>subcontratistas"]

  APP -- "audio" --> VOZ
  VOZ -- "texto del turno" --> API
  APP -- "cuadros, mediciones, marcas" --> API
  PANEL --> API
  API --> DO
  DO --> REGLAS
  DO --> ARNES
  ARNES --> CLAUDE
  DO --> R2
  API --> CORREO
  API --> WA
  CORREO --> CONTRA
  WA --> CONTRA
  CONTRA -- "respuestas" --> CORREO
  CONTRA -- "respuestas" --> WA
```

| Componente | Tecnología | Por qué |
|---|---|---|
| Aplicación de inspección | Aplicación web instalable (React y TypeScript, compilada con Vite) | No hay que publicar en tiendas; el inspector abre un enlace. Usa las API del navegador para cámara, micrófono, sensores y grabación, y funciona sin conexión. |
| Panel y visores | La misma aplicación web, con otras rutas y otros permisos | Una sola publicación; comparte tipos con el servidor. Todo lo que muestran sale de la API, nada de archivos fijos (sección 4). |
| Servidor | Cloudflare Worker en TypeScript | HTTPS de inmediato (obligatorio para cámara y sensores), baja latencia, un solo despliegue. |
| Estado | Un Durable Object por proyecto con almacenamiento SQLite | Serializa las escrituras, guarda estado sin base de datos aparte, tiene alarmas para plazos y recordatorios, y mantiene la conexión en vivo con el celular y el panel. |
| Archivos | R2 | Video de la sesión, capturas, adjuntos recibidos y PDF generados. |
| Modelo | Claude por la API de mensajes, con el SDK oficial de TypeScript | Ve imágenes y PDF, usa herramientas y entrega salidas con esquema. |
| Voz | ElevenLabs Agents, como capa de escucha y habla | Resuelve reconocimiento de voz, turnos, interrupciones y voz natural en español. El razonamiento no vive ahí y su modelo de respaldo queda desactivado (ver sección 5). |
| Correo | Cloudflare Email Service: `email()` para recibir y `env.EMAIL.send()` para enviar | El mismo Worker recibe las respuestas con sus adjuntos. Enviar a cualquier destinatario exige el plan de pago de Workers y un dominio en Cloudflare; el envío está en beta pública. Hay un segundo adaptador, contra un proveedor de correo por API, implementado y probado como respaldo. |
| WhatsApp | Twilio (API de envío y webhook de entrada con firma) | Tiene entorno de prueba con número compartido. Cada celular que haga de contraparte tiene que unirse antes a ese entorno. |

## 3. Aplicación de inspección

Corre en el navegador del celular. Lo que hace cada parte:

| Parte | Cómo |
|---|---|
| Video | `getUserMedia` con la cámara trasera. Un `MediaRecorder` graba la sesión **sin audio**, a baja resolución, en tramos independientes de unos 20 segundos que se suben a R2 con prioridad baja. Cada tramo se reproduce solo: el visor abre el que contiene el segundo citado. El audio y la transcripción con sus tiempos salen del servicio de voz: así el micrófono tiene un solo dueño y la voz del agente no se graba encima. Un bloqueo de pantalla activo evita que el celular se duerma y corte la cámara. |
| Cuadros | Cada segundo se toma un cuadro del video, se reduce y se guarda con su marca de tiempo. El más reciente viaja al servidor; todos quedan para la segunda pasada. Si la escena no cambia basta uno cada tres segundos, y sin señal, uno cada cuatro. Así el servidor nunca tiene que decodificar video. |
| Capturas | Cuando hay un problema, se guarda un cuadro a resolución completa. Lo pide el agente o lo toca el inspector. |
| Voz | El SDK del servicio de voz maneja micrófono y parlante. Sin ese servicio, la misma conversación corre con el reconocimiento y la voz del propio navegador, o escrita. Los tres llaman al mismo agente. |
| Mediciones | Los sensores de movimiento entregan el vector de gravedad; de ahí sale la inclinación en milímetros por metro. Se mide **por inversión**, como se comprueba un nivel de burbuja: una lectura, se gira el celular media vuelta sobre su eje vertical, de modo que la pantalla mire al otro lado, otra lectura, y se combinan. En nivel se apoya el mismo canto; en plomo, el opuesto. Así se cancelan el error del sensor y el de alineación (decisión I8 del [plan](plan.md)). Cada medición guarda las dos lecturas y su dispersión. Chrome redondea el acelerómetro a 0,1 m/s² (unos 10 mm por metro), así que ahí se mide con los ángulos de orientación, que redondea a 0,1° (hasta 0,9 mm por metro); ese error se suma al margen. En iOS hay que pedir permiso con un toque. |
| Planta | SVG de la tipología con recintos y elementos identificados. Los puntos del plan ya traen la posición de su elemento, así que el pin se pone solo; el inspector lo mueve tocando la planta. |
| Marcas | El inspector dibuja sobre la captura el contorno del daño. El área en píxeles se convierte a superficie real si en la foto hay una tarjeta de tamaño conocido. |
| Sin conexión | El plan se descarga al abrir. Capturas, mediciones y resultados van a una cola en IndexedDB que se vacía al volver la señal. Sin señal no hay voz: la aplicación muestra el plan como lista y sigue grabando. El celular corre sobre su copia las mismas reglas de la visita que el servidor, así que lo que se toca se ve al tiro y ya validado. Un service worker guarda la aplicación: la visita se puede recargar sin señal. Al cerrar, el celular avisa cuando terminó de subir; si no avisa en diez minutos, la revisión parte con lo que haya llegado. |
| Conexión en vivo | Un WebSocket con el Durable Object, por donde el servidor avisa que algo cambió. Las órdenes al celular (medir, capturar) quedan guardadas en la inspección hasta que se cumplen: si se corta la señal, siguen ahí al volver. Lo que hace el celular viaja siempre por HTTP, desde su cola. |

## 4. Visores

Tierra se mira desde cinco lugares. Ninguno es una página suelta: todos son clientes de la misma API, con identidad, permisos por rol, datos en vivo y registro de quién vio qué.

| Visor | Quién lo usa | Dónde | Para qué |
|---|---|---|---|
| Aplicación de inspección | Inspector | Celular | Recorrer la unidad con el agente |
| Panel de trabajo | Responsable | Computador | Revisar, corregir, aprobar y seguir cada caso |
| Visor del expediente | Responsable, auditor y, por enlace, la contraparte | Computador o celular | Ver cada hallazgo en la planta con su evidencia |
| Visor de trazabilidad | Responsable, auditor, quien mejora el sistema | Computador | Seguir cada decisión del agente |
| Panel de gestión | Jefatura de la organización | Computador | Ver patrones, plazos y costos entre unidades |

### 4.1 Base común

- **Una sola API.** Cada visor pide sus datos a `/api/...`. El servidor revisa en cada petición quién es la persona, qué rol tiene en ese proyecto y si puede ver ese recurso.
- **Datos en vivo.** El panel y el visor del expediente abren un WebSocket con el Durable Object del proyecto. Cuando el inspector confirma un hallazgo, el pin aparece en el panel en ese momento. Lo mismo con una respuesta de una contraparte o un plazo vencido.
- **Archivos privados.** El video, las capturas y los adjuntos están en un depósito privado. Los entrega el Worker, petición por petición, después de revisar el permiso. El video se sirve por rangos, de modo que el visor salta directo al segundo que cita un hallazgo sin descargar la sesión completa.
- **Registro de acceso.** Cada vez que alguien abre un expediente, una evidencia o una traza queda una fila: quién, qué, cuándo y desde qué enlace. Reabrir lo mismo dentro de diez minutos cuenta como la misma visita.
- **Una organización no ve a otra.** Cada proyecto vive en su propio Durable Object y toda ruta lleva el proyecto; la pertenencia se valida contra la identidad, no contra lo que diga la dirección.

Roles:

| Rol | Puede |
|---|---|
| Administrador | Configurar el proyecto: plantas, base de conocimiento, base de costos, contrapartes, personas y roles. Puede además todo lo del responsable: en un equipo chico es la misma persona |
| Responsable | Todo sobre los casos: editar, aprobar el envío, resolver rechazos, dar la unidad por apta |
| Inspector | Hacer las inspecciones que tiene asignadas y ver su propio historial |
| Auditor | Leer expedientes y trazas; no cambia nada |
| Contraparte | Leer solo su parte de un expediente aprobado, por un enlace con vencimiento |

Cómo se entra:

| Quién | Mecanismo | Por qué |
|---|---|---|
| Personas de la organización | Inicio de sesión por enlace al correo: la persona escribe su correo, recibe un enlace de un solo uso y queda con una sesión en una cookie firmada. El rol sale de la tabla de personas del proyecto. | Es identidad real sin guardar contraseñas, no depende de configurar nada fuera del proyecto y reutiliza el mismo código de enlaces firmados. |
| Inspector externo | Enlace de un solo uso para una inspección, firmado y con vencimiento; al abrirlo queda atado a ese celular. | Un inspector contratado por un día no necesita una cuenta. |
| Contraparte | Enlace firmado a su parte del expediente, solo lectura, con vencimiento y registro de cada apertura. | Es opcional: su parte ya le llega completa por correo o WhatsApp (D5). El enlace sirve para lo que un PDF no puede llevar, como el tramo de video. |

Ningún enlace se gasta al abrir la página: el código viaja en la parte de la dirección que no llega al servidor, y se usa cuando la persona toca un botón. Los revisores automáticos de correo abren los enlaces por su cuenta y, si bastara con eso, los dejarían usados.

Todo enlace firmado tiene vencimiento, un alcance (una inspección o la parte de una contraparte) y un identificador guardado en el servidor, de modo que se puede revocar. Las rutas se separan por quién entra: el panel y su API exigen sesión; los webhooks de los canales y del servicio de voz validan su propia firma; los enlaces del inspector y de la contraparte validan su código.

Para una empresa con proveedor de identidad propio, Cloudflare Access puede ponerse delante de las rutas del panel, y solo de esas. La función de autorización es la misma: cambia de dónde sale la identidad, no el resto del código. Queda fuera de la primera versión.

### 4.2 Aplicación de inspección

| | |
|---|---|
| **Información** | El plan de la unidad, la planta, los puntos con su método y tolerancia, y lo que la propia sesión va generando |
| **Muestra** | El video en vivo con el punto actual encima; el recinto actual resaltado en la planta; el avance (revisados, pendientes, hallazgos); la lectura del sensor mientras se mide; lo que el agente entendió, en texto |
| **Permite** | Hablar, mostrar, medir, tomar una captura, marcar sobre ella, mover un pin, escribir una nota, saltar o volver, cerrar la visita |
| **Sin conexión** | Sigue como lista con el plan descargado y sube todo al volver |

El detalle técnico está en la sección 3.

### 4.3 Panel de trabajo

| | |
|---|---|
| **Información** | Unidades y su estado, inspecciones, hallazgos, estimaciones, mensajes, compromisos, calendario |
| **Muestra** | Una bandeja con lo que espera una decisión suya (expedientes por aprobar, respuestas ambiguas, rechazos, mensajes sin asignar, plazos vencidos); la inspección en curso, en vivo; el estado de cada unidad en una línea: inspeccionada, enviada, en reparación, por reinspeccionar, apta |
| **Permite** | Editar, descartar o agregar hallazgos; cambiar partida, contraparte, cantidad o costo; confirmar o descartar los candidatos de la segunda pasada; aprobar el envío; decidir sobre un rechazo; reasignar; dar la unidad por apta |
| **Cada cambio** | Queda en la traza con el valor anterior, el nuevo y quién lo hizo |

Incluye la bandeja de mensajes (cada conversación con una contraparte, con el original a un lado y lo que el agente entendió al otro) y el calendario de reparaciones por unidad, con el orden entre especialidades y los topes marcados.

### 4.4 Visor del expediente

Es el mapa de hallazgos. La misma vista sirve al responsable, al auditor y, recortada a lo suyo, a la contraparte.

| | |
|---|---|
| **Información** | La planta de la unidad, los hallazgos con su posición, sus evidencias, sus mediciones, su estado y, si corresponde, su costo |
| **Muestra** | La planta con un pin por hallazgo, numerado y con el color de su severidad; se puede acercar, mover y filtrar por recinto, partida, contraparte, severidad o estado |
| **Al tocar un pin** | La ficha del hallazgo: descripción y justificación, capturas, la marca del daño, la medición contra su tolerancia, el tramo del video que se reproduce desde el segundo exacto, la contraparte, la fecha comprometida y, tras la reparación, el antes y el después lado a lado |
| **Exporta** | El PDF del expediente completo o de la parte de una contraparte |

**Modelo 3D (D9).** La planta se guarda como geometría: cada recinto es un polígono con la altura de sus muros, y cada elemento (puerta, ventana, artefacto) tiene posición y muro. Los pines guardan recinto, elemento y posición sobre el plano, y la altura cuando se conoce. Con esos mismos datos, el visor 3D levanta los muros y coloca los pines; es otra forma de dibujar lo que ya está guardado, no otro modelo de datos. Queda fuera de la primera versión.

### 4.5 Visor de trazabilidad

| | |
|---|---|
| **Información** | La tabla de decisiones (sección 9), el registro de eventos y el registro de acceso |
| **Muestra** | Por hallazgo o por mensaje, una línea de tiempo: qué decidió el agente, con qué datos, qué herramientas llamó, cuánto tardó, cuánto costó y qué hizo después una persona. Cada dato es un enlace a la captura, al segundo del video, al punto de la base o al mensaje original |
| **Distingue** | Lo que propuso un agente, lo que calculó una regla y lo que decidió una persona, cada uno con su color y su ícono |
| **Resume** | Por agente y por tipo de decisión: cuántas, cuántas corregidas o descartadas, tiempo y costo medios; por punto de la base: cuántos hallazgos produjo y cuántos se descartaron |
| **Exporta** | La traza de un caso en JSON y en una tabla para planilla |

### 4.6 Panel de gestión

| | |
|---|---|
| **Información** | Los hallazgos cerrados y abiertos de todas las unidades del proyecto |
| **Muestra** | Fallas repetidas por partida y por contraparte; tiempo entre el envío y la reparación; reincidencias tras la reinspección; costo estimado contra costo real; unidades que no llegan a su fecha de entrega |
| **Sirve para** | Decidir a qué contraparte exigir más, qué partida revisar en obra y qué puntos de la base reordenar |

En la primera versión este panel es una sola pantalla con esas cinco vistas, sobre los datos de la demo más lo que se genere en vivo. Cada gráfico es una columna de su propia tabla. Si llega o no a la entrega tiene tres respuestas: a tiempo, no llega, o falta saberlo porque nadie ha dado fecha para algo que la bloquea.

## 5. La inspección en vivo: voz, visión y herramientas

El servicio de voz hace solo tres cosas: convierte la voz del inspector en texto, decide cuándo terminó de hablar, y convierte la respuesta en voz. En vez de usar su modelo, se le configura un **modelo propio** que apunta a nuestro Worker. Con eso, cada turno llega a nuestro servidor como texto, y ahí se arma la llamada a Claude con lo que el agente necesita: el estado del plan, el cuadro del video cuando sirve y las herramientas.

```mermaid
sequenceDiagram
  participant I as Inspector
  participant A as Aplicación
  participant V as Servicio de voz
  participant W as Worker y Durable Object
  participant C as Claude

  I->>V: mantiene apretado y dice «acá el marco se ve chueco»
  V->>W: turno en texto, con el código de la inspección
  W->>C: texto + cuadro reciente + estado del plan + herramientas
  C->>W: «Vamos a medirlo» y herramienta pedir_medicion
  W->>A: orden: medir plomo en el marco
  W->>V: «Vamos a medirlo. Apoya el celular de canto en el marco.»
  V->>I: voz
  Note over V,W: el turno terminó: nadie espera con una conexión abierta
  A->>A: lectura, giro de 180°, segunda lectura
  A->>W: medición: 6,1 mm por metro, dispersión 0,8
  W->>W: regla: tolerancia 3 mm por metro, fuera
  A->>V: turno nuevo: «medición lista»
  V->>W: turno en texto
  W->>C: resultado de la medición + estado del plan
  C->>W: herramienta proponer_hallazgo y texto
  W->>A: pin y captura en pantalla
  W->>V: «6 milímetros por metro, el doble de lo permitido. ¿Lo registro?»
  V->>I: voz
```

Por qué así y no con las herramientas del servicio de voz:

- **El agente ve el cuadro en la misma llamada en que lee lo que dijo el inspector.** La alternativa (que el modelo del servicio de voz llame a una herramienta «mirar», que a su vez llama a otro modelo) son dos saltos para lo mismo.
- **Traza completa.** Todas las llamadas al modelo pasan por nuestro arnés, también las de la conversación en vivo.
- **El servicio de voz es reemplazable.** Lo único que conoce de Tierra es una dirección compatible con el formato de chat que espera.

Reglas del turno:

- **Un turno nunca espera a una persona.** El servicio de voz hace una petición por turno y espera la respuesta de corrido. Medir, mover el celular o decidir toma más que eso. Por eso las herramientas que dependen de una persona solo dejan una orden: el turno termina con la instrucción hablada, la aplicación hace lo suyo, y cuando hay resultado abre un turno nuevo con un mensaje propio (`sendUserMessage` del SDK de voz).
- **Primero una frase, después las herramientas.** La respuesta se transmite a medida que se genera, de modo que el agente empieza a hablar antes de que termine la herramienta.
- **El cuadro viaja solo cuando sirve.** Una regla lo decide: va si el punto actual se revisa a la vista, si el inspector usó una palabra que apunta a algo («mira», «acá», «esto») o si el agente lo pide con `mirar`. En los demás turnos la llamada va sin imagen.
- **Las imágenes no se quedan en el historial.** Después de usarlas se reemplazan por una referencia en texto («cuadro 12:31, visto»). El historial no crece con cada cuadro y la caché de las instrucciones sigue sirviendo.
- **El historial es el nuestro.** De lo que manda el servicio de voz se usa solo lo último que dijo el inspector. El resto del contexto sale del Durable Object.
- **Si nuestro servidor falla, responde nuestro servidor.** El modelo de respaldo del servicio de voz se desactiva. Ante un error, el Worker contesta «se me cortó, repite por favor» y lo deja registrado. Así ningún turno ocurre fuera del arnés.
- **Mantener para hablar.** El micrófono está cerrado y se abre mientras el inspector toca un botón. En una obra o una sala con ruido evita turnos falsos y que el agente se interrumpa con su propio eco. Con audífono se puede pasar a manos libres.
- **El estado lo manda el servidor en cada turno**, como último mensaje y fuera de la conversación: punto actual, lo que sigue, lo que está pendiente. Si contradice algo dicho antes, vale el estado.
- **Lo que se hace en la pantalla también se le cuenta al agente.** Marcar un punto, escribir una nota o corregir un hallazgo a mano queda guardado como una acción, y el turno siguiente la lleva como una fuente más, que el agente puede citar.
- **Cada turno se guarda** con el texto transcrito, el identificador de la conversación y su segundo dentro de la sesión. La transcripción es la entrada de las decisiones del agente y también puede estar equivocada, así que tiene que poder citarse.

La inspección se identifica en cada turno con un código firmado que la aplicación entrega al abrir la conversación, y que vence a las tres horas. El Worker comprueba además un secreto compartido con el servicio de voz, y que la persona siga teniendo acceso: revocar su enlace corta también la voz.

Herramientas del agente guía. Todas validan en el servidor y devuelven el estado actualizado:

| Herramienta | Qué hace | Quién decide el resultado |
|---|---|---|
| `siguiente_punto` | Entrega el próximo punto del plan según el orden de riesgo | Regla |
| `registrar_resultado` | Marca un punto como conforme o pendiente con motivo | El inspector lo dijo; el servidor valida |
| `pedir_medicion` | Ordena al celular una medición y termina el turno; el resultado llega en un turno nuevo | Regla contra la tolerancia |
| `mirar` | Trae el cuadro actual a la llamada | El agente |
| `guardar_captura` | Guarda el cuadro actual a resolución completa | El agente |
| `proponer_hallazgo` | Arma un hallazgo con recinto, elemento, partida, tipo, severidad, capturas y medición | El agente propone |
| `confirmar_hallazgo` | Lo deja registrado, solo después de que el inspector lo aceptó | El inspector |
| `reordenar_plan` | Salta, vuelve o pausa a pedido del inspector | El inspector |
| `cerrar_visita` | Revisa la cobertura; si falta algo, lo devuelve como pendiente | Regla |

**Resultado de una medición.** La regla compara la medición con la tolerancia tomando en cuenta la dispersión entre las dos lecturas. Hay tres resultados: dentro, fuera, o no concluyente. Si es no concluyente, el agente pide repetir o usar un nivel, y el punto queda pendiente con ese motivo. Un celular no reemplaza a un instrumento calibrado y el sistema no lo pretende.

**Modo de repetición.** El servidor puede recibir los turnos de una sesión grabada (texto, cuadros y mediciones con sus tiempos) por el mismo camino que una sesión en vivo: `npm run repetir`. La sesión nombra cada punto por su lugar en la casa, no por su número, para poder correrla en otra inspección. Sirve para las pruebas, para procesar el recorrido precargado con el sistema real y como respaldo de la demo si falla la red.

**Visión que nadie pidió.** Que el agente avise de algo mientras el inspector camina queda fuera de la primera versión. Lo que nadie mostró lo recoge la segunda pasada sobre la grabación.

Presupuesto de espera por turno: menos de tres segundos entre que el inspector suelta el botón y el agente empieza a hablar. Se mide en la primera hora con los modelos candidatos (sección 6) antes de construir encima.

## 6. Agentes y arnés

Cinco agentes, un solo arnés. «Agente en bucle» significa que el modelo elige sus herramientas a lo largo de varios pasos; «paso con esquema» significa una llamada con salida estructurada dentro de un flujo que controla el código.

| Agente | Tipo | Qué lo dispara | Qué produce | Quién valida |
|---|---|---|---|---|
| **Preparador** (después de la primera versión) | Paso con esquema | La organización sube sus listas, manuales o planillas | Puntos de revisión: recinto, elemento, método, instrucción, tolerancia si existe, severidad, partida | El responsable, antes de usar la base |
| **Guía** | Agente en bucle | Cada turno de la inspección | Instrucciones al inspector, mediciones, capturas y hallazgos propuestos | El inspector, hallazgo por hallazgo |
| **Revisor** | Paso con esquema, por lotes | Cierre de la sesión | Candidatos que nadie registró, cada uno con sus cuadros, su tramo de video y el punto de la base con que se comparó. No revisa todos los cuadros: uno cada pocos segundos, más los que rodean un cambio de escena o una frase del inspector | El responsable; quedan «por confirmar» |
| **Redactor** | Paso con esquema | Cierre de la sesión, y de nuevo para lo que encuentre el Revisor | Por hallazgo: descripción, justificación, reparación equivalente de la base de costos y cantidad; por expediente: el resumen. Ve las reparaciones sin sus precios: la cuenta la hace la regla | El responsable, al aprobar |
| **Coordinador** | Agente en bucle | Aprobación del expediente, cada mensaje entrante, cada plazo vencido | Mensajes a las contrapartes, lectura de sus respuestas, propuestas de fecha, pedidos de aclaración, escalamientos | Reglas en cada herramienta; el responsable en rechazos y ambigüedades |

Herramientas del Coordinador: `leer_caso`, `enviar_mensaje` (solo a contrapartes de un expediente aprobado, por su canal registrado), `registrar_respuesta` (por hallazgo: acepta con fecha, pide información, rechaza; solo sobre hallazgos asignados a quien escribió), `consultar_calendario`, `proponer_fecha`, `revisar_evidencia`, `pedir_aclaracion`, `escalar` y `sin_novedad` (un «gracias» no cambia nada). El Coordinador no puede descartar un hallazgo, cambiar un responsable ni dar una unidad por apta: esas herramientas no existen para él. Tampoco arma lo que se envía: la lista de hallazgos y el adjunto de cada contraparte los genera el servidor, ya filtrados. El agente escribe solo el saludo y el resumen, y una regla revisa que ese texto no lleve montos si el responsable no los habilitó.

### Cómo conversa el Coordinador

Aprobar el expediente es la autorización para escribir: desde ahí conversa solo, siempre dentro de los puntos de ese expediente.

- **Cuándo se escribe lo decide una regla.** El primer mensaje, la insistencia, el recordatorio del día hábil anterior, la pregunta cuando pasó el día, otra fecha porque la primera no calza, un punto que se mantiene, se retira o se reabre. Antes de que salga se revisa si todavía corresponde: entre medio pudo llegar una respuesta.
- **Qué dice lo redacta el agente**, en dos a cuatro frases. La lista de puntos, sus plazos, el día propuesto, la medición, el minuto del video, el enlace y el código los agrega el servidor. Si el agente no puede escribir, o escribe algo que no puede salir (un monto, un enlace, un código interno), sale el texto de las reglas y el panel lo dice.
- **Cada respuesta se lee una vez.** Se esperan ocho segundos por si manda varios mensajes seguidos. El agente anota punto por punto lo que entendió, cada anotación pasa por las reglas (una fecha que no sirve vuelve como error y la corrige) y contesta en un solo mensaje.
- **Lo que no se entiende se pregunta una vez.** Si la segunda respuesta tampoco es clara, si la confianza es baja o si el agente falla, la lee una persona con el original delante, y puede anotar a mano lo que dijo.
- **Una foto de la reparación no cierra nada.** El agente la compara con la original y el punto queda por verificar en la vivienda.

### El arnés

Es el único módulo que llama al modelo. Recibe un agente, una entrada y las referencias a los datos; ejecuta el bucle de herramientas; y por cada decisión guarda un registro (sección 9).

- **API de mensajes con bucle propio.** Se eligió sobre Managed Agents, donde Anthropic aloja el bucle, porque aquí el bucle tiene que detenerse a esperar a una persona y registrar cada paso con nuestro propio formato. La documentación recomienda el bucle propio justamente para aprobación humana y registro a medida.
- **Modelo por agente.** Es configuración, no código.

  | Agente | Modelo | Por qué |
  |---|---|---|
  | Revisor, Redactor, Coordinador | `claude-opus-5-5`, esfuerzo alto | Nadie está esperando la respuesta y pesa la calidad del juicio |
  | Guía | `claude-haiku-5-5`; si en la prueba de la primera hora su juicio no alcanza, `claude-sonnet-5-5` | Es el único agente con una persona esperando. Un turno con herramienta son dos llamadas seguidas, y el modelo más capaz siempre razona antes de responder |

  Cambiar el modelo del Guía baja el costo y la espera a cambio de juicio. Como sus decisiones las confirma el inspector y los números los pone una regla, es donde menos se arriesga. El equipo delegó la decisión; quedó registrada como X1 en `FALTA.md`.
- **Salidas con esquema.** Los pasos usan salida estructurada, y las herramientas se declaran estrictas para que sus argumentos siempre calcen con el esquema.
- **Negativas del modelo.** Se revisa el motivo de término de cada respuesta. En los modelos que lo admiten se activa el respaldo del lado del servidor; en los demás, una negativa se trata como un fallo del turno.
- **Caché de instrucciones.** Las instrucciones y la lista de herramientas van primero y no cambian durante la sesión; el estado del plan y el cuadro van al final. Así los turnos del Guía reutilizan el prefijo.
- **Límites.** Cada agente tiene un máximo de pasos y de tiempo. Si se pasa, el caso queda en revisión humana con lo que alcanzó a hacer.

### Cómo se arma el expediente

Al cerrar la visita se programa una tarea. Espera a que el celular termine de subir sus archivos, con un máximo de diez minutos, y entonces:

1. El Revisor mira los cuadros muestreados en tramos de 20 y el Redactor escribe las fichas de lo que el inspector ya confirmó. Van a la vez.
2. El Redactor escribe las fichas de lo que encontró el Revisor.
3. El Redactor escribe el resumen, y el expediente queda por revisar.

Lo que se comprueba por regla: un candidato parecido a algo que el inspector descartó no vuelve a aparecer; uno parecido a un hallazgo que ya existe le suma respaldo en vez de duplicarlo; una cantidad que no cabe en el recinto se rechaza; un resumen con montos se reemplaza por la plantilla. El texto que corrigió el responsable no lo pisa ningún agente, aunque el expediente se vuelva a armar.

Cada tramo y cada ficha se guardan apenas terminan. Si algo falla se reintenta tres veces, y solo lo que faltaba. Si al final sigue faltando, el expediente sale igual y dice qué le falta, en vez de no salir.

### Cómo se comprueba una reparación

La reinspección usa el mismo plan, la misma pantalla y el mismo agente que la primera visita. Cambia qué se pide en cada punto: hay uno por reparación avisada, donde estaba el problema.

- **Qué visita corresponde lo decide una regla.** Si hay reparaciones avisadas, la reinspección, con esas y nada más. Si todavía no hay ninguna, no se puede programar y el panel dice por qué. Si avisan de otra cuando la visita ya está programada o en curso, se suma; si una deja de importar, sale.
- **Se compara con la foto original.** Al abrir la visita, el celular baja las fotos de cada reparación: la original con su marca, la de la última vez que se volvió y las que mandó la empresa. La original se puede poner encima de la cámara para mirar desde el mismo lugar, y todas quedan en el celular por si no hay señal. Esa visita abre esas fotos y ninguna otra de la inspección anterior.
- **Lo que se encontró midiendo se mide de nuevo**, y el número decide. Lo que se probaba se vuelve a probar. Lo demás se mira.
- **La persona dice cómo quedó**: quedó bien, sigue mal (y qué le falta) o no se puede revisar. El agente acompaña y pregunta, no decide.
- **El resultado se aplica cuando el celular terminó de subir**, una sola vez por visita. Lo que quedó bien se cierra. Lo que sigue mal vuelve solo a la empresa, con lo que dijo el inspector y las fotos nuevas. Lo que no se alcanzó a mirar espera otra visita. Desde la segunda reparación que no resulta, además se avisa al responsable, por si conviene cambiar de empresa.
- **Un daño nuevo va a otro expediente**, que se revisa y se aprueba como el primero. Sin daños nuevos no hay expediente.
- **Cada comprobación queda en la ficha del hallazgo**: qué se vio, cuándo y quién. La empresa lo ve sin el nombre del inspector.
- **Lo que se vio corrige al Coordinador.** Si había dado por buena una foto y en la vivienda no estaba reparado, queda como un error suyo en la traza.

## 7. Reglas

Código puro en `src/dominio/`, sin dependencias de Cloudflare, probado en Node. Recibe los datos y la hora por parámetro.

| Módulo | Decide |
|---|---|
| `riesgo` | Orden de los puntos: frecuencia × severidad × antecedentes del proyecto |
| `plan` | Recorrido por recinto, cobertura, qué falta, verificaciones que un hallazgo agrega |
| `tolerancias` | Si una medición cumple, y con qué margen |
| `medicion` | De la lectura del sensor a milímetros por metro; cuándo una lectura es estable |
| `contrapartes` | Qué contraparte corresponde a cada partida |
| `prioridad` | Severidad, si bloquea la entrega, plazo objetivo |
| `costos` | Cantidad × costo unitario, con rango; «sin precio» si no hay fila comparable; se salta si la organización no paga (D6) |
| `calendario` | Orden entre especialidades, topes en la unidad, fechas propuestas |
| `insistencia` | Cuándo recordar, cuándo cambiar de canal, cuándo escalar |
| `mensajes` | De qué caso es un mensaje que llega; qué no puede decir uno que escribió el agente; si todavía se espera respuesta |
| `tiempo` | Días y horas hábiles en Chile, con sus feriados |
| `reinspeccion` | Qué reparaciones se comprueban, en qué orden y si cada una se mide, se prueba o se mira |
| `cierre` | Si quedan hallazgos que bloquean; estado de la unidad; qué visita corresponde |

## 8. Datos

```mermaid
erDiagram
  PROYECTO ||--o{ UNIDAD : tiene
  PROYECTO ||--o{ CONTRAPARTE : contrata
  PROYECTO ||--o{ PUNTO_REVISION : define
  PROYECTO ||--o{ COSTO_BASE : define
  UNIDAD ||--o{ INSPECCION : recibe
  INSPECCION ||--o{ RESULTADO_PUNTO : registra
  INSPECCION ||--o{ MEDICION : toma
  INSPECCION ||--o{ CAPTURA : guarda
  INSPECCION ||--o{ HALLAZGO : produce
  HALLAZGO ||--o{ EVIDENCIA : justifica
  HALLAZGO }o--|| CONTRAPARTE : asignado
  HALLAZGO ||--o| ESTIMACION : cuesta
  UNIDAD ||--o{ EXPEDIENTE : resume
  EXPEDIENTE ||--o{ ENVIO : genera
  ENVIO ||--o{ MENSAJE : contiene
  HALLAZGO ||--o{ COMPROMISO : agenda
  HALLAZGO ||--o{ DECISION : trazado
  MENSAJE ||--o{ DECISION : interpretado
```

- **Tablas SQLite en el Durable Object** para todo lo anterior. Las claves son legibles (`HAL-0012`, `INS-0003`) para que aparezcan tal cual en los documentos y en los mensajes.
- **R2** para los binarios, con la clave guardada en la fila correspondiente.
- **Eventos**: además de las tablas, un registro que solo crece con cada cambio de estado (quién, cuándo, antes y después). Las tablas se pueden reconstruir desde ahí.
- **El número de cada hallazgo**: mientras se revisa, el expediente se numera solo, de lo más grave a lo más leve. Al aprobarlo, ese orden queda fijo en la fila del expediente: el número que recibe una contraparte es el mismo que ve el responsable, y no se corre si después aparece o se descarta otro. Reiniciar el proyecto no reinicia los identificadores: un código que ya salió en un correo no se repite.
- **Un envío es un caso**: uno por contraparte y expediente, con un código corto (`T-7KM4P`) que va en el asunto, en la dirección de respuesta y en el texto. Si un punto se reasigna, pasa a otro envío con el mismo número.
- **Un mensaje se guarda antes de mandarlo y antes de leerlo.** Si el servidor se cae, no se pierde ni se escribe dos veces.
- **Quién escribió cada cosa**: el texto de un hallazgo guarda quién fue el último en redactarlo, y su cantidad, si la puso el agente, la marca en la foto, el responsable o es la habitual de la base. De ahí sale lo que el panel marca como «para revisar».
- **Datos de la demo** en `src/datos/`: una casa ficticia, su planta, la base de conocimiento, la base de costos y los subcontratistas. La lógica no nombra a nadie.

## 9. Trazabilidad

Cada encargo a un agente (un turno de la inspección, un lote de cuadros, un mensaje) es una fila en `decisiones`, con todos sus pasos y herramientas. Se escribe al partir y se completa al terminar: si el servidor se cae a la mitad, la fila queda como «en curso» y se nota. Lo que entró lo anota el arnés; el modelo no puede declarar sus propias fuentes.

| Campo | Contenido | Quién lo llena |
|---|---|---|
| `id`, `cuando` | Identificador y hora | Arnés |
| `agente`, `paso` | Qué agente y en qué paso de su bucle | Arnés |
| `caso` | Unidad, inspección, hallazgo o mensaje al que pertenece | Arnés |
| `entradas` | Lo que de verdad recibió el modelo: identificador del cuadro y su segundo, texto transcrito del turno, medición, punto de la base, fila de costos, mensaje original | Arnés |
| `conclusion`, `confianza`, `fundamento` | Qué decidió, con qué seguridad y por qué, en una o dos frases | Modelo |
| `citas` | Cuáles de las entradas dice haber usado; el arnés rechaza una cita que no esté entre las entradas y deja constancia de ella | Modelo, validado por el arnés |
| `herramientas` | Lista de llamadas con sus argumentos, su resultado y lo que tardó cada una | Arnés |
| `duracion_ms` | Tiempo total | Arnés |
| `tokens`, `costo_modelo` | Tokens de entrada, salida y caché, y el costo en dólares según la tabla de precios | Arnés |
| `costo_servicios` | Lo que costaron los servicios usados en esa decisión: minutos de voz, mensaje de WhatsApp, correo | Arnés |
| `modelo`, `version_instrucciones`, `version_base` | Con qué se decidió | Arnés |

Una llamada puede decidir varias cosas a la vez: partida, tipo, severidad, cantidad, fila de costos. Por eso el desenlace se guarda **por campo**, en `desenlaces`: valor propuesto, valor final, quién lo cambió y por qué. La fila nace pendiente junto con la propuesta y la cierra la persona que la acepta, la corrige o la descarta. Con eso se sabe qué tipo de decisión se corrige más, y no solo qué hallazgos se tocaron.

El servicio de voz manda su propio identificador de conversación en cada turno. Un minuto después de cerrar la visita se le pregunta cuánto costó cada conversación, y ese monto se reparte entre sus turnos.

El visor de trazabilidad (sección 4.5) muestra todo esto por hallazgo y por mensaje, y el resumen por agente y por tipo de decisión.

## 10. Canales

Una interfaz común, `Canal`, con dos operaciones: enviar un mensaje con adjuntos y entregar un mensaje recibido. Dos implementaciones reales.

| | Correo | WhatsApp |
|---|---|---|
| Envío | `env.EMAIL.send()` desde el Worker, con el PDF adjunto | API de Twilio; texto más enlace al PDF |
| Recepción | Manejador `email()` del Worker; el mensaje se parsea con `postal-mime` | Webhook de Twilio (`/webhooks/whatsapp`), con verificación de firma |
| Asociación al caso | El correo que contesta, el código en la dirección de respuesta (`casos+T-7KM4P@…`), en el asunto o en el texto | El mensaje que contesta, el código en el texto |
| Quién escribe de verdad | El remitente tiene que ser el de la contraparte registrada, y el correo haber pasado DMARC. Vale solo la comprobación que agrega el servidor de Cloudflare: las de más abajo las pudo escribir cualquiera | El número tiene que ser el de la contraparte registrada. La firma de Twilio se revisa sobre la dirección pública exacta del webhook; sin ella no entra nada |
| Adjuntos | PDF e imágenes van directo al modelo; Word y Excel se guardan y se marcan para lectura manual en esta versión | Fotos y PDF, igual. Un audio se pasa a texto con el servicio de voz y se lee como lo que dijo |
| Límite conocido | Requiere un dominio en Cloudflare | Fuera de la ventana de 24 horas solo se pueden enviar plantillas aprobadas. Twilio lo avisa después de aceptar el mensaje: entonces sale por correo |

Sin ninguna pista del caso, se usa quién lo mandó, si tiene un solo caso abierto. Un desconocido queda «sin asignar» aunque traiga el código: el responsable dice de qué caso es, o lo cierra. Cada mensaje entrante se guarda completo en R2 antes de interpretarlo, y se puede descargar tal como llegó.

Para probar sin dominio, `wrangler dev` hace de servidor de correo en los dos sentidos: los que salen quedan en `.wrangler/tmp/email/`, y uno entrante se entrega con un `POST` a `/cdn-cgi/local/email`. WhatsApp no tiene algo equivalente.

Un correo o un número de teléfono tiene que llevar a su proyecto antes de saber de qué proyecto es. Para eso hay un índice aparte, fuera de los Durable Objects de proyecto, con dos tablas: dirección o número de contraparte a proyecto, y código de caso a proyecto.

## 11. Documentos

- **Mapa de hallazgos**: la planta SVG con un pin por hallazgo, numerado y con el color de su severidad. La misma planta se usa en la aplicación, en el panel y en el PDF.
- **Expediente**: se arma con una plantilla fija a partir de los datos. El agente redacta la descripción y la justificación de cada hallazgo; el orden, las tablas, los montos y la planta salen del código. El PDF sale de imprimir la misma vista del expediente que usa el panel, con el servicio de navegador de Cloudflare: una sola plantilla para pantalla y papel. Si ese servicio no está disponible en la cuenta, el respaldo es dibujar el documento con `pdf-lib` a partir de la geometría de la planta.
- **Parte por contraparte**: el mismo expediente filtrado a sus hallazgos, sin costos salvo que el responsable los incluya.

## 12. Seguridad y datos

- Solo datos sintéticos; las bases del concurso prohíben datos personales reales sin autorización.
- El enlace del inspector lleva un código firmado, válido para una inspección.
- El enlace de cada contraparte lleva un código firmado que abre su caso y nada más: sus puntos con su respaldo, sin los de otras empresas. Va después del «#», así que el navegador no lo manda al pedir la página. Vence a los treinta días y se puede anular. Cada vez que se abre queda anotado.
- El panel y los visores entran por enlace al correo con sesión firmada y roles por proyecto (sección 4.1).
- Los archivos nunca son públicos: los entrega el Worker tras revisar el permiso.
- La aplicación web solo corre código propio y solo se conecta con el Worker y el servicio de voz (política de contenido en `web/public/_headers`).
- Con la voz del navegador, el audio lo transcribe el fabricante del navegador. Es el respaldo del servicio de voz, no el modo normal.
- Los webhooks verifican firma (Twilio) o un secreto compartido (servicio de voz), comparado en tiempo constante.
- Las claves viven como secretos del Worker; nunca en el repositorio, que es público.
- Lo que llega de una contraparte es dato, no instrucción: el Coordinador lo recibe marcado como contenido externo, y sus herramientas no permiten nada que un mensaje pudiera pedir en nombre de otro (cambiar responsables, descartar hallazgos, enviar a terceros).

## 13. Qué pasa cuando algo falla

| Falla | Qué hace el sistema |
|---|---|
| Se cae la conexión del celular | La aplicación sigue grabando y muestra el plan como lista; sube todo al volver |
| El sistema corta la cámara (una llamada, el celular bloqueado) | Se enciende sola al volver a la aplicación. Si la corta apenas la entrega, se pide una vez más. Si no vuelve, la pantalla lo dice y ofrece encenderla; la visita sigue, con fotos guardadas |
| El servicio de voz no responde | Mismo modo de lista; el inspector marca y escribe |
| Hay demasiado ruido para la voz | Mantener para hablar es el modo normal; si aun así falla, modo de lista |
| El modelo tarda o falla en un turno | Nuestro servidor responde «se me cortó, repite por favor» y lo registra; al segundo fallo, el punto queda para marcar a mano |
| Una lectura del sensor no se estabiliza, o las dos lecturas difieren mucho | Resultado no concluyente: se repite; a la tercera queda como punto pendiente y se pide un nivel |
| La segunda pasada o una ficha se interrumpe | Se reintenta tres veces, solo lo que faltaba. Si no se puede, el expediente sale igual y anota qué le falta |
| No hay clave del modelo, o se acabó el saldo | El expediente se arma con las reglas y la reparación habitual de la base, y lo dice. Al volver la clave se puede volver a armar sin perder lo corregido |
| No hay fila de costos comparable | El hallazgo queda «sin precio» |
| Un mensaje entrante no se entiende | Una aclaración; después pasa al responsable con el original |
| Un canal rechaza el envío | Se intenta el otro canal. Una falla pasajera se reintenta tres veces; si ninguno funciona, o falta la cuenta, se avisa al responsable, que puede pedir que se mande de nuevo |
| El Coordinador no puede redactar | Sale el texto de las reglas, con los mismos datos, y el panel dice que no lo escribió el agente |
| El agente falla al leer una respuesta | Se reintenta tres veces; después la lee una persona |
| No se puede traer una foto o un audio | Se reintenta tres veces; después se le pide a la empresa que lo mande de nuevo |
| Una herramienta se llama dos veces | Las herramientas son idempotentes por clave de operación |

## 14. Lo que hay que confirmar en la primera hora

Cada punto es una prueba corta con un resultado que cambia una decisión.

| Prueba | Qué se mide | Qué decide |
|---|---|---|
| Voz con modelo propio | Que el servicio de voz llama a nuestro Worker, entrega el código de la inspección y acepta la respuesta transmitida | Si no funciona: se usa el modelo del servicio de voz con una sola herramienta de servidor que entrega el turno al arnés. Cambia el transporte, no el diseño |
| Espera por turno | Tiempo hasta la primera palabra con cada modelo candidato, con y sin cuadro, con y sin herramienta | Si el Guía se queda en el modelo elegido o sube al siguiente |
| Cámara, voz y grabación a la vez | Que en un iPhone y en un Android conviven la conversación de voz, la cámara y la grabación sin audio | Si no conviven: se graban solo cuadros, sin video continuo |
| Medición por inversión | Dispersión de las lecturas en los celulares del equipo contra un nivel real | El margen con que la regla declara «no concluyente» |
| Correo | Envío a una dirección externa y recepción de una respuesta con adjunto | Si no está habilitado: el adaptador de respaldo |
| WhatsApp | Envío y recepción con una foto en el entorno de prueba | Qué celulares hacen de contraparte |
| PDF | Imprimir una página con el servicio de navegador | Si no: `pdf-lib` |

## 15. Estructura del código

```
Tierra/
  src/
    index.ts            rutas HTTP, webhooks y manejador de correo
    api/                rutas, formas de entrada y puerta del servicio de voz
    acceso/             identidad, roles y enlaces firmados
    casos/              lo que se puede hacer: visita, hallazgos, revisión, envíos. La visita también corre en el celular
      consolidacion/    cómo se arma el expediente: segunda pasada, fichas y resumen
      coordinacion/     de la aprobación a la reparación: reparto, mensajes, respuestas y calendario
    dominio/            reglas puras (sección 7) y tipos
    agentes/            arnés, instrucciones y herramientas de cada agente
    canales/            correo y WhatsApp tras la interfaz Canal
    documentos/         planta con pines y PDF del expediente
    almacen/            Durable Object, esquema SQLite, R2
    datos/              casa ficticia, base de conocimiento, costos, contrapartes
  web/
    entrada/            inicio de sesión y enlaces
    inspeccion/         aplicación del celular, con su cola sin conexión
    panel/              panel de trabajo, trazabilidad, gestión y ajustes
    externo/            lo que abre cada contraparte con su enlace
    expediente/         la ficha, la planta, el video y el costo: los usan el panel, la contraparte y el PDF
    compartido/         cliente de la API, planta con pines, tipos comunes con el servidor
  test/                 pruebas de dominio y de flujo
  docs/                 flujo, arquitectura, plan
  FALTA.md              lo que el equipo tiene que entregar para seguir
```

## 16. Alcance de la primera versión

La arquitectura de arriba es el sistema completo. Esto es lo que entra en la primera versión y lo que queda diseñado pero sin construir.

| Dentro | Fuera, ya diseñado |
|---|---|
| Aplicación de inspección con voz, cámara, capturas, marca, pin y medición de nivel y plomo | Las demás mediciones de la sección «El celular como instrumento» del flujo |
| Modo de lista sin voz y modo de repetición | Reenvío completo del video tras una sesión sin conexión |
| Guía, Revisor, Redactor y Coordinador sobre el arnés, con traza por decisión y desenlace por campo | Preparador: la base de conocimiento se carga ya estructurada |
| Segunda pasada sobre cuadros muestreados | Aviso en vivo de lo que nadie mostró |
| Panel de trabajo, visor del expediente con planta y pines, visor de trazabilidad | Modelo 3D |
| Panel de gestión en una pantalla: correcciones por tipo de decisión, y costo estimado contra real | El resto de las vistas del panel de gestión |
| Correo y WhatsApp reales, con PDF e imágenes adjuntas | Lectura automática de Word y Excel |
| Calendario con orden entre especialidades y aviso de topes | Optimización automática de fechas |
| Inicio de sesión por enlace al correo, roles, enlaces firmados para inspector y contraparte | Cloudflare Access |
| Registro de acceso en una tabla | Informe de accesos |
| Reinspección guiada con antes y después | |

## 17. Crítica independiente y qué se hizo con ella

Un agente independiente (Claude Opus) revisó la versión 1 con el flujo y las bases del concurso a la vista. Entregó quince hallazgos. Esto es lo que se hizo con cada uno.

| # | Hallazgo | Veredicto | Cambio |
|---|---|---|---|
| 1 | Una medición no cabe dentro de un turno: el servicio de voz espera la respuesta de corrido y medir toma más que eso | Aceptado | Las herramientas que dependen de una persona dejan una orden y el resultado abre un turno nuevo (sección 5) |
| 2 | Tres segundos por turno no se sostienen con el modelo más capaz y dos llamadas seguidas | Aceptado. Sus tiempos son estimaciones, no mediciones | Modelo por agente, con el del Guía decidido por medición; primero una frase y después las herramientas; cuadro solo cuando sirve (secciones 5, 6 y 14) |
| 3 | Los cuadros se acumulan en el historial y encarecen cada turno | Aceptado. Su cuenta de costo usa supuestos propios; el costo real sale de la traza | Las imágenes se reemplazan por una referencia; la segunda pasada trabaja sobre cuadros muestreados (secciones 5 y 6) |
| 4 | El modelo de respaldo del servicio de voz y la transcripción quedan fuera de la traza | Aceptado | Respaldo desactivado; cada turno se guarda con su transcripción; costo de los servicios en la traza (secciones 5 y 9) |
| 5 | En la traza, las fuentes las declara el propio modelo, y el desenlace se guarda por fila | Aceptado | Las entradas las anota el arnés; las citas se validan; desenlace por campo (sección 9) |
| 6 | Dos usos del micrófono y la cámara en el mismo navegador, sobre todo en iOS | Aceptado como riesgo; no está verificado | Video sin audio, menor resolución, pantalla activa, y una prueba en la primera hora (secciones 3 y 14) |
| 7 | La tolerancia de plomo está al borde de lo que da el sensor del celular | Aceptado | Medición por inversión, dispersión guardada y resultado «no concluyente» (secciones 3 y 5). Además, el navegador redondea el sensor, y ese error se suma al margen |
| 8 | Cloudflare Access delante de todo rompe webhooks y enlaces, y depende de configuración externa | Aceptado | Inicio de sesión propio por enlace al correo; rutas separadas por quién entra; Access como opción posterior (sección 4.1) |
| 9 | Los canales dependen del plan, del dominio y del entorno de prueba; el remitente de un correo se puede falsificar | Aceptado | Requisitos explícitos, verificación de SPF y DKIM, respuestas limitadas a los hallazgos de quien escribe, adaptador de respaldo (secciones 2, 6 y 10) |
| 10 | No está resuelto cómo se identifica la sesión en cada turno | Aceptado | Código de inspección entregado al abrir la conversación, secreto compartido y contexto tomado del servidor (sección 5) |
| 11 | El alcance completo no cabe en un día | Aceptado en parte: el diseño se mantiene completo y se fija qué entra primero | Sección 16 y plan de implementación |
| 12 | En una sala con ruido, la detección automática de turnos falla | Aceptado | Mantener para hablar como modo normal y modo de repetición como respaldo (sección 5) |
| 13 | El recorrido precargado tiene que salir del sistema real, y la planta tiene que calzar con el lugar grabado | Aceptado | El recorrido se graba en un lugar real, su planta se dibuja sobre ese lugar y se procesa por el modo de repetición (plan de implementación) |
| 14 | Generar el PDF a mano cuesta más de lo que parece | Aceptado, con una condición por verificar | Imprimir la misma vista del panel; `pdf-lib` como respaldo (secciones 11 y 14) |
| 15 | Detalles de seguridad: lo que redacta el Coordinador, revocación de enlaces, índice de proyectos | Aceptado | Envíos armados por el servidor, enlaces revocables, índice aparte (secciones 4.1, 6 y 10) |

Lo que la crítica pidió no tocar y se mantuvo: los cuatro principios, la voz solo como transporte, el arnés como única puerta al modelo, las reglas puras con pruebas, el Durable Object con el registro que solo crece, las herramientas recortadas del Coordinador y la planta como geometría.
