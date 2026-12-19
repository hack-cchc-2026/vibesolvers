# Flujo del proceso · Tierra

**Versión 4**, con las definiciones del 19 de diciembre. Todavía no hay arquitectura ni código: primero se cierra el proceso.

Tierra es un sistema de agentes que acompaña la inspección de una vivienda terminada y todo lo que viene después. Una persona recorre la unidad con su celular; el agente ya tiene preparado qué revisar y en qué orden, la guía en vivo, mira y escucha lo que la persona muestra y dice, usa el celular como instrumento de medición y guarda capturas de cada problema con su ubicación en la planta. Con eso levanta el mapa de hallazgos, redacta el expediente con la justificación de cada uno, estima el costo de reparación cuando la organización es quien paga, y cuando una persona lo aprueba coordina a quienes tienen que reparar: les envía su parte, entiende sus respuestas por correo, WhatsApp o documento, ordena las fechas y sigue cada hallazgo hasta comprobar en terreno que quedó reparado. Cada decisión del agente queda trazada: en qué datos se basó, qué herramientas usó, cuánto tardó y cuánto costó.

## Quién usa Tierra

El proceso es el mismo para cualquier actor. Lo que cambia es quién inspecciona y quién repara, y eso es configuración, no otro flujo. Lo que Tierra ahorra es tiempo, dolores de cabeza y, al final, dinero.

| Quién lo usa | Qué inspecciona | Contrapartes que reparan | Qué gana |
|---|---|---|---|
| **Constructora** | Sus unidades antes de entregarlas, y las visitas de postventa | Sus subcontratistas, uno por partida | Deja de armar informes y de perseguir a cada subcontrato a mano, y sabe cuánto le va a costar reparar, porque es quien paga |
| **Inmobiliaria** | Las unidades que recibe, antes de entregarlas al comprador | La constructora | Entrega con menos observaciones y deja de documentar y de insistir a mano |
| **Cliente** | Su vivienda al recibirla o durante la garantía | La postventa de la inmobiliaria | Un reclamo completo y con evidencia desde el primer día, sin tener que contratar ni coordinar a nadie |

La estimación de costos es relevante, en principio, solo para la constructora: es quien paga las reparaciones. La inmobiliaria y el cliente no necesariamente pagan por los arreglos, así que para ellos ese paso queda apagado.

En el resto del documento, **la organización** es quien usa Tierra, **el responsable** es la persona de la organización que aprueba, y **las contrapartes** son quienes reparan.

## Decisiones tomadas

| # | Decisión |
|---|---|
| D1 | Tierra es **agnóstico al actor**: constructora, inmobiliaria o cliente usan el mismo flujo con distinta configuración de contrapartes. |
| D2 | El plan de inspección está **listo antes de la visita**. El recorrido tiene dos partes: **en vivo**, el agente guía e inspecciona con el inspector; y **guardado**, la sesión se graba y el agente guarda capturas de lo que está mal para el procesamiento posterior. |
| D3 | El **responsable aprueba el expediente** una vez. Después el agente envía, insiste, coordina y hace seguimiento solo. |
| D4 | El agente **coordina a todas las contrapartes** configuradas: una sola (la constructora) o varias (los subcontratistas). Cada una recibe solo lo suyo. |
| D5 | Las contrapartes responden por sus **canales de siempre: correo, WhatsApp o documentos adjuntos**. No se les pide entrar a ninguna página. El agente tiene que entender esas respuestas. |
| D6 | La estimación de costos es para **quien paga las reparaciones**, que en principio es la constructora. Se calcula con los costos de reparación y construcción que esa organización ya tiene, y cada cifra guarda de dónde salió. |
| D7 | La **base de conocimiento la arma la organización**. Cada punto de revisión puede tener tolerancia o no. |
| D8 | El **celular es un instrumento**: además de video y voz, mide (nivel, plomo, largo, tiempo) cuando el punto lo requiere. |
| D9 | Cada hallazgo se ubica con un **pin en la planta 2D**. El modelo 3D queda para después. |
| D10 | El proceso llega **hasta la reinspección en terreno**; la evidencia que manda la contraparte no basta para cerrar. |
| D11 | El inspector **no necesita ser especialista**: el agente le dice qué mirar y cómo. |
| D12 | Una unidad puede quedar apta con hallazgos menores abiertos; solo la detienen los que **bloquean la entrega**. |
| D13 | Tierra es un **proyecto independiente** de los otros del repositorio. |
| D14 | La demo combina un **tramo corto en vivo** con un **recorrido completo precargado**, sobre una **casa ficticia** cuya planta se dibuja al final. |
| D15 | La demo se cuenta con el **perfil constructora**: inspecciona sus unidades y coordina a sus subcontratistas. |
| D16 | Los canales (correo y WhatsApp) se desarrollan **como reales**. Si algo depende del equipo (una cuenta, una credencial, un dato), el desarrollo no lo simula en silencio: deja un archivo que dice qué falta para continuar. |
| D17 | **Toda decisión del agente es trazable**: en qué datos se basó, qué herramientas usó, cuánto tardó y cuánto costó. Ese seguimiento sirve además para ver dónde falla el sistema y mejorarlo. |

## Quién hace cada paso

Los colores de los diagramas indican quién actúa:

| Color | Quién |
|---|---|
| Azul | El agente (IA): conversa, mira, interpreta, redacta |
| Verde | Reglas, sensores y sistema: mediciones, cálculos y decisiones repetibles, sin IA |
| Amarillo | Personas de la organización: inspector y responsable |
| Rosado | Las contrapartes que reparan |
| Gris | Datos y documentos |

## 0. Vista general

```mermaid
flowchart TD
  F0["0 · Preparación<br/>planta, contrapartes y canales,<br/>base de conocimiento, base de costos"]:::reg
  F1["1 · Plan de inspección<br/>el agente ordena qué revisar primero<br/>y agenda al inspector"]:::ia
  F2["2 · Inspección guiada en terreno<br/>en vivo: video, voz, marcas y mediciones;<br/>se graba y se guardan capturas"]:::ia
  F3["3 · Consolidación<br/>segunda pasada, partida, costo trazable,<br/>ubicación en la planta y documentos"]:::ia
  F4{"4 · Revisión del responsable<br/>¿aprueba el expediente?"}:::hum
  F5["5 · Envío y coordinación<br/>cada contraparte recibe lo suyo, responde<br/>por su canal y compromete fecha"]:::ia
  F6["6 · Seguimiento y reinspección<br/>evidencia de reparación<br/>y verificación en terreno"]:::ia
  F7(["Unidad apta para entrega<br/>acta final"]):::hum
  F8[("7 · Aprendizaje<br/>patrones por partida, contraparte<br/>y tipología; costos reales")]:::dato

  F0 --> F1 --> F2 --> F3 --> F4
  F4 -- "sí" --> F5 --> F6
  F4 -- "corrige" --> F3
  F6 -- "reparación no conforme" --> F5
  F6 -- "todo cerrado" --> F7
  F6 --> F8
  F8 -. "ordena los próximos planes" .-> F1

  classDef ia fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
  classDef reg fill:#dcfce7,stroke:#15803d,color:#0a3018
  classDef hum fill:#fde68a,stroke:#b45309,color:#3b2500
  classDef ext fill:#fce7f3,stroke:#be185d,color:#4a0a2a
  classDef dato fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

## 1. Preparación y plan de inspección

La preparación se hace una vez por proyecto. La organización entrega lo que ya tiene (sus listas de revisión, manuales o planillas) y el agente lo convierte en puntos de revisión con una estructura común. El plan se arma cada vez que una unidad queda lista para revisar, de modo que el inspector llega con todo definido (D2).

```mermaid
flowchart TD
  E1[/"Planta 2D por tipología<br/>(PDF o imagen)"/]:::dato
  E3[/"Lo que la organización sabe:<br/>listas de revisión, manuales, planillas"/]:::dato
  E2[/"Partidas, contrapartes<br/>y sus canales de contacto"/]:::dato
  H1[("Historial y patrones<br/>del proyecto")]:::dato

  M1["Prepara la planta de la unidad:<br/>recintos y elementos marcados"]:::ia
  B1["Convierte el material en puntos de revisión:<br/>qué mirar, cómo medirlo<br/>y la tolerancia si existe"]:::ia
  M2{"¿La organización valida<br/>planta y puntos?"}:::hum

  T1(["Disparador: unidad lista para revisar<br/>(aviso de término, entrega cercana<br/>o solicitud del cliente)"]):::ext
  P1["Arma el plan: recorrido por recinto<br/>y puntos ordenados por riesgo"]:::ia
  P2["Asigna inspector y propone hora"]:::reg
  P3{"¿El inspector<br/>confirma?"}:::hum
  P4["Envía el enlace de la inspección<br/>al celular del inspector"]:::reg
  P5["Escala al responsable"]:::hum
  P6(["A la inspección en terreno"])

  E1 --> M1 --> M2
  E3 --> B1 --> M2
  M2 -- "corrige" --> B1
  M2 -- "sí" --> P1
  E2 --> P1
  H1 --> P1
  T1 --> P1 --> P2 --> P3
  P3 -- "sí" --> P4 --> P6
  P3 -- "no puede" --> P2
  P3 -- "sin respuesta tras 2 intentos" --> P5

  classDef ia fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
  classDef reg fill:#dcfce7,stroke:#15803d,color:#0a3018
  classDef hum fill:#fde68a,stroke:#b45309,color:#3b2500
  classDef ext fill:#fce7f3,stroke:#be185d,color:#4a0a2a
  classDef dato fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

Cada punto de revisión de la base dice: recinto y elemento, qué revisar, **cómo se revisa** (a la vista, con una medición o con una prueba), la instrucción para el inspector, la **tolerancia si la organización la definió**, la severidad y la partida.

El riesgo de cada punto combina tres cosas: qué tan seguido falla ese elemento, qué tan grave es si falla, y los antecedentes del proyecto (por ejemplo, la misma contraparte ya tuvo ese problema en otras unidades).

## 2. Inspección guiada en terreno

Es el centro del sistema y funciona en vivo (D2): el agente habla, escucha y mira mientras el inspector recorre. Toda la sesión queda grabada. El inspector puede responder mostrando en el video, hablando, marcando en la pantalla o escribiendo. Cuando el punto pide una medición, el agente le dice cómo usar el celular («apoya el celular de canto en el marco de la puerta») y el celular mide (D8).

```mermaid
flowchart TD
  I0(["El inspector abre el enlace en su celular"]):::hum
  I1["Verifica cámara, micrófono, sensores y conexión;<br/>identifica la unidad y empieza a grabar"]:::reg
  I2["Indica el siguiente recinto y el punto a revisar<br/>(voz y pantalla)"]:::ia
  J1{"¿Cómo se revisa<br/>el punto?"}:::reg

  N1["Indica cómo usar el celular: apoyarlo,<br/>poner la tarjeta de referencia, cronometrar"]:::ia
  N2["El celular mide: nivel, plomo,<br/>largo, tiempo o sonido"]:::reg
  N3{"¿Lectura válida?<br/>(celular quieto, valor estable)"}:::reg
  N4{"¿Dentro de<br/>la tolerancia?"}:::reg

  I3["El inspector revisa y responde:<br/>muestra en video, lo dice,<br/>marca en pantalla o escribe"]:::hum
  I4["Interpreta voz, video,<br/>marcas y mediciones"]:::ia
  I5{"¿Resultado<br/>del punto?"}:::ia
  I6["Registra el punto conforme<br/>(con su medición, si la hubo)"]:::reg
  I7["Registra el punto pendiente<br/>con su motivo"]:::reg
  I8["Pide acercar la cámara y guarda<br/>capturas nítidas del problema"]:::ia
  I9["Arma el hallazgo: recinto, elemento,<br/>pin en la planta, partida, tipo,<br/>severidad, medida y cantidad"]:::ia
  I10{"Lo lee de vuelta:<br/>¿el inspector confirma?"}:::hum
  I11["Hallazgo registrado con capturas,<br/>pin, medición y minuto del video"]:::reg
  I12{"¿El hallazgo exige<br/>revisar algo más?"}:::reg
  I13["Agrega verificaciones al plan<br/>(humedad: recinto contiguo)"]:::reg
  I14{"¿Quedan puntos<br/>o recintos?"}:::reg

  V1["El agente ve en el video algo<br/>que no se había pedido revisar"]:::ia
  V2["El inspector reporta algo<br/>por su cuenta"]:::hum

  C1{"Control de cobertura:<br/>¿falta algo sin revisar?"}:::reg
  C2["Lee el resumen de la visita"]:::ia
  C3{"¿El inspector da<br/>por cerrada la visita?"}:::hum
  C4(["Sesión cerrada: grabación, hallazgos,<br/>mediciones, puntos conformes y pendientes"]):::reg

  I0 --> I1 --> I2 --> J1
  J1 -- "a la vista" --> I3
  J1 -- "con medición o prueba" --> N1 --> N2 --> N3
  N3 -- "no" --> N1
  N3 -- "sí" --> N4
  N4 -- "dentro" --> I6
  N4 -- "fuera" --> I8
  N4 -- "el punto no tiene tolerancia" --> I4
  I3 --> I4 --> I5
  I5 -- "conforme" --> I6
  I5 -- "no se puede revisar" --> I7
  I5 -- "no quedó claro" --> I3
  I5 -- "problema" --> I8 --> I9 --> I10
  V1 -. "pregunta al inspector" .-> I8
  V2 -.-> I8
  I10 -- "sí" --> I11
  I10 -- "corrige" --> I9
  I10 -- "no era un problema" --> I6
  I11 --> I12
  I12 -- "sí" --> I13 --> I14
  I12 -- "no" --> I14
  I6 --> I14
  I7 --> I14
  I14 -- "sí" --> I2
  I14 -- "no" --> C1
  C1 -- "sí" --> I2
  C1 -- "no" --> C2 --> C3
  C3 -- "agrega o corrige" --> I3
  C3 -- "sí" --> C4

  classDef ia fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
  classDef reg fill:#dcfce7,stroke:#15803d,color:#0a3018
  classDef hum fill:#fde68a,stroke:#b45309,color:#3b2500
  classDef ext fill:#fce7f3,stroke:#be185d,color:#4a0a2a
  classDef dato fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

Reglas del bucle:

- **Nada se registra como hallazgo sin que el inspector lo confirme.** Si el agente ve algo y el inspector dice que no es un problema, queda como punto conforme y la decisión queda en la traza.
- **Si hay tolerancia, decide el número y no el modelo.** La medición se compara con la tolerancia de la base por regla. Si el punto no tiene tolerancia, la medición queda como evidencia y el agente propone el resultado.
- **El inspector manda sobre el orden.** Puede decir «salta», «vuelve al baño» o «pausa»; el plan se reordena y el control de cobertura evita que algo se pierda.
- **Si se cae la conexión**, el celular sigue grabando, midiendo y mostrando el plan como lista. Al volver la señal sube lo acumulado y el agente lo procesa.

### El celular como instrumento

Lo que el agente puede pedirle al inspector, además de mostrar y describir. La columna «Madurez» es una estimación que se confirma al definir la arquitectura, porque depende del teléfono y de si la aplicación corre en el navegador.

| Capacidad | Cómo se hace | Qué se revisa con eso | Madurez |
|---|---|---|---|
| **Nivel y plomo** | Sensores de inclinación del celular apoyado en la superficie | Marcos de puertas y ventanas, muros, cubiertas de muebles, pendiente de la ducha y de la terraza hacia el desagüe | Directa |
| **Largo, ancho y área** | Foto con una tarjeta de tamaño conocido junto al problema | Ancho de una fisura, tamaño de una mancha, separación de juntas, metros de pintura a rehacer (alimenta el costo) | Con referencia en la foto |
| **Marca sobre la captura** | El inspector dibuja con el dedo el contorno del daño | Delimita el área exacta que hay que reparar | Directa |
| **Tiempo** | Cronómetro que el agente inicia y detiene por voz | Llegada del agua caliente, llenado del estanque del WC, vaciado del lavamanos | Directa |
| **Lectura de números y etiquetas** | La cámara lee y el agente compara | Medidor de agua al inicio y al final con las llaves cerradas (fuga oculta); modelo de los artefactos contra la especificación | Visión |
| **Conteo y presencia** | La cámara recorre y el agente cuenta | Enchufes, artefactos y accesorios contra lo que dice la planta o la especificación | Visión |
| **Luz rasante** | Linterna del celular pegada al muro | Ondulaciones de pintura y empaste que de frente no se ven | Visión |
| **Sonido** | Micrófono mientras el inspector golpea o deja correr | Cerámica suelta (suena hueco), goteo, ruido del extractor | Experimental |
| **Energía en enchufes** | El celular detecta si empieza a cargar al conectarlo | Que cada enchufe tenga corriente | Depende del teléfono |
| **Antes y después** | En la reinspección se superpone la captura original | Que la foto nueva sea del mismo punto y muestre la reparación | Visión |

Para la primera versión basta con nivel y plomo, medida con tarjeta de referencia y marca sobre la captura; el resto son extensiones sobre el mismo mecanismo: el punto de revisión declara su método y el celular entrega un número.

## 3. Consolidación del expediente

Ocurre sola al cerrar la sesión. Trabaja sobre lo guardado en la visita: la grabación completa, las capturas y las mediciones de cada hallazgo (D2).

```mermaid
flowchart TD
  K0(["Sesión cerrada"]):::reg
  K1["Segunda pasada sobre la grabación completa:<br/>busca fallas no registradas en vivo"]:::ia
  K2{"¿Aparecen candidatos<br/>nuevos?"}:::ia
  K3["Quedan «por confirmar»<br/>para la revisión del responsable"]:::reg
  K4["Une evidencias del mismo hallazgo<br/>y elimina duplicados"]:::ia
  K5["Por cada hallazgo: contraparte según partida,<br/>prioridad, si bloquea la entrega<br/>y plazo objetivo"]:::reg
  K5a{"¿La organización paga<br/>las reparaciones?"}:::reg
  K6["Busca en la base de costos<br/>la reparación equivalente"]:::ia
  K6a{"¿Hay un costo<br/>comparable?"}:::reg
  K6b["Calcula: cantidad × costo unitario, con rango;<br/>guarda la fila de origen de cada cifra"]:::reg
  K6c["Queda «sin precio» para que<br/>el responsable lo complete"]:::reg
  K7["Ubica cada hallazgo<br/>con su pin en la planta"]:::reg
  K8{"¿Evidencia, ubicación y<br/>confianza suficientes?"}:::reg
  K9["Marca el hallazgo<br/>«requiere revisión»"]:::reg
  K10["Genera el expediente de la unidad"]:::ia
  D1[/"Informe de hallazgos con su justificación<br/>y el mapa sobre la planta"/]:::dato
  D2[/"Una parte por cada contraparte,<br/>solo con sus hallazgos"/]:::dato
  D3[/"Si se estimó: costos por partida<br/>y contraparte, con sus fuentes"/]:::dato
  K11(["A revisión del responsable"]):::hum

  Q1[/"Partidas y contrapartes"/]:::dato
  Q2[/"Base de costos de la organización:<br/>reparaciones anteriores, presupuestos,<br/>precios unitarios"/]:::dato

  K0 --> K1 --> K2
  K2 -- "sí" --> K3 --> K4
  K2 -- "no" --> K4
  K4 --> K5 --> K5a
  K5a -- "sí" --> K6 --> K6a
  K5a -- "no" --> K7
  Q1 --> K5
  Q2 --> K6
  K6a -- "sí" --> K6b --> K7
  K6a -- "no" --> K6c --> K7
  K7 --> K8
  K8 -- "no" --> K9 --> K10
  K8 -- "sí" --> K10
  K10 --> D1 --> K11
  K10 --> D2 --> K11
  K10 --> D3 --> K11

  classDef ia fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
  classDef reg fill:#dcfce7,stroke:#15803d,color:#0a3018
  classDef hum fill:#fde68a,stroke:#b45309,color:#3b2500
  classDef ext fill:#fce7f3,stroke:#be185d,color:#4a0a2a
  classDef dato fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

Cada hallazgo del expediente lleva su justificación (capturas, tramo del video, medición) y su ubicación en la planta. Lo que el agente levanta en la segunda pasada lleva además su fundamento exacto: el tramo del video, la captura, la medición y el punto de la base de conocimiento con que lo comparó (ver [Trazabilidad](#trazabilidad)).

Cómo se estima el costo (D6):

- Solo se estima cuando la organización paga las reparaciones; en principio, la constructora. Para los demás perfiles el paso se salta.
- La organización carga los costos que ya maneja: reparaciones anteriores, presupuestos de obra o precios unitarios. El agente no inventa precios.
- El agente elige la reparación equivalente en esa base y propone la cantidad a partir de la medición o de la marca sobre la captura. La multiplicación la hace una regla.
- Cada cifra del expediente muestra su origen: la fila de la base que se usó, la cantidad, cómo se midió y quién la corrigió si alguien lo hizo.
- Si no hay un costo comparable, el hallazgo queda «sin precio». No se rellena con una suposición.
- El costo es interno de la organización. Se incluye en lo que se envía a una contraparte solo si el responsable lo decide.

## 4. Aprobación, envío y coordinación de las contrapartes

El agente coordina a todas las contrapartes (D4): una si quien usa Tierra es la inmobiliaria o el cliente, varias si es la constructora con sus subcontratistas. Cada una responde como siempre lo hace: un correo, un mensaje de WhatsApp o un documento adjunto (D5).

```mermaid
flowchart TD
  A0(["Expediente listo"]):::reg
  A1["El responsable revisa en el panel:<br/>edita, descarta o agrega hallazgos;<br/>ajusta partida, contraparte y costo"]:::hum
  A2{"¿Aprueba<br/>el envío?"}:::hum
  A3["Vuelve a consolidación o pide<br/>reinspeccionar un punto"]:::hum
  A4["Envía a cada contraparte su parte por su canal<br/>(correo o WhatsApp), con código de caso;<br/>pide acuse y fecha"]:::ia
  A6{"¿Llega una respuesta<br/>en el plazo?"}:::ext
  A7["Insiste por el mismo canal<br/>y luego por el otro"]:::ia
  A8{"¿Se agotaron<br/>los intentos?"}:::reg
  A9["Escala al responsable"]:::hum

  R1["Lee la respuesta: correo, WhatsApp<br/>o documento adjunto; la asocia<br/>al caso y a cada hallazgo"]:::ia
  R2{"¿Se entiende<br/>con certeza?"}:::reg
  R3["Pide aclaración por el mismo canal;<br/>si sigue ambigua, la pasa al responsable"]:::ia

  A10{"Por cada hallazgo:<br/>¿qué responde?"}:::ia
  A11["Registra la fecha comprometida"]:::reg
  A12["Responde con las capturas,<br/>la medición y el minuto del video"]:::ia
  A13{"El responsable<br/>decide"}:::hum
  A15["Descarta el hallazgo<br/>con su motivo"]:::reg
  A16{"¿Todos los hallazgos<br/>tienen fecha?"}:::reg
  A17["Arma el calendario de reparaciones:<br/>orden entre especialidades<br/>y acceso a la unidad"]:::reg
  A18{"¿Hay topes o un orden<br/>que no se cumple?"}:::reg
  A19["Propone nuevas fechas<br/>a las contrapartes afectadas"]:::ia
  A14(["A seguimiento"])

  A0 --> A1 --> A2
  A2 -- "no" --> A3
  A2 -- "sí" --> A4 --> A6
  A6 -- "no" --> A7 --> A8
  A8 -- "no" --> A6
  A8 -- "sí" --> A9 --> A13
  A6 -- "sí" --> R1 --> R2
  R2 -- "no" --> R3 --> A6
  R2 -- "sí" --> A10
  A10 -- "acepta con fecha" --> A11 --> A16
  A10 -- "pide más información" --> A12 --> A6
  A10 -- "rechaza el hallazgo" --> A13
  A13 -- "insiste" --> A12
  A13 -- "reasigna a otra contraparte" --> A4
  A13 -- "descarta" --> A15 --> A16
  A16 -- "no" --> A6
  A16 -- "sí" --> A17 --> A18
  A18 -- "sí" --> A19 --> A6
  A18 -- "no" --> A14

  classDef ia fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
  classDef reg fill:#dcfce7,stroke:#15803d,color:#0a3018
  classDef hum fill:#fde68a,stroke:#b45309,color:#3b2500
  classDef ext fill:#fce7f3,stroke:#be185d,color:#4a0a2a
  classDef dato fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

Reglas de esta etapa:

- **Las respuestas llegan en texto libre.** El agente las lee, las asocia al caso por el código o por el hilo, y extrae por cada hallazgo si lo aceptan, para cuándo, si piden algo o si lo rechazan. Una respuesta puede cubrir solo una parte; lo que falta se sigue pidiendo.
- **Lo que no se entiende no se adivina.** Si la respuesta es ambigua, el agente pide una aclaración; si sigue sin entenderse, la pasa al responsable con el mensaje original.
- **El agente no discute responsabilidades.** Si una contraparte rechaza un hallazgo, decide una persona.
- **Coordinar es más que avisar.** Cuando un hallazgo necesita varias especialidades (una filtración: primero gasfitería, después yeso y al final pintura), el calendario respeta ese orden, evita que dos contrapartes coincidan en la unidad y avisa a quien tiene que abrirla.

## 5. Seguimiento, reinspección y cierre

```mermaid
flowchart TD
  S0(["Reparaciones agendadas"]):::reg
  S1["Recuerda la fecha comprometida<br/>a cada contraparte"]:::ia
  S2{"¿La contraparte avisa<br/>que reparó en la fecha?"}:::ext
  S3["Avisa el atraso y pide nueva fecha;<br/>si se repite, escala al responsable"]:::ia
  S4["Lee el aviso y la evidencia que llega<br/>por correo o WhatsApp (foto o video)"]:::ia
  S5{"¿La evidencia muestra<br/>ese punto reparado?"}:::ia
  S6["Rechaza la evidencia<br/>y explica qué falta"]:::ia
  S7["Reinspección guiada en terreno:<br/>el agente muestra la captura original<br/>de cada hallazgo y repite la medición"]:::hum
  S8{"¿Reparación<br/>conforme?"}:::hum
  S9["Reabre el hallazgo, cuenta la reincidencia<br/>y vuelve a la contraparte"]:::reg
  S10["Cierra el hallazgo<br/>con el antes y el después"]:::reg
  S11{"¿Quedan hallazgos que<br/>bloquean la entrega?"}:::reg
  S12{"¿El responsable da<br/>la unidad por apta?"}:::hum
  S13(["Unidad apta para entrega:<br/>acta final"]):::hum
  L1["Guarda hallazgos confirmados,<br/>correcciones y costo real"]:::reg
  L2[("Base de conocimiento, patrones<br/>y base de costos")]:::dato
  L3["Panel: fallas repetidas por partida<br/>y contraparte, costo estimado y real"]:::reg
  L4(["Ordena los próximos<br/>planes de inspección"]):::ia
  L5["Seguimiento del agente: dónde lo corrigen,<br/>cuánto tarda y cuánto cuesta cada decisión"]:::reg
  L6(["Ajustes a la base, las reglas<br/>y las instrucciones del agente"]):::hum

  S0 --> S1 --> S2
  S2 -- "no" --> S3 --> S2
  S2 -- "sí" --> S4 --> S5
  S5 -- "no" --> S6 --> S2
  S5 -- "sí" --> S7 --> S8
  S8 -- "no" --> S9 --> S2
  S8 -- "sí" --> S10 --> S11
  S11 -- "sí" --> S2
  S11 -- "no" --> S12
  S12 -- "sí" --> S13
  S12 -- "no" --> S7
  S10 --> L1 --> L2 --> L4
  L1 --> L3
  L1 --> L5 --> L6

  classDef ia fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
  classDef reg fill:#dcfce7,stroke:#15803d,color:#0a3018
  classDef hum fill:#fde68a,stroke:#b45309,color:#3b2500
  classDef ext fill:#fce7f3,stroke:#be185d,color:#4a0a2a
  classDef dato fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

El costo real de cada reparación cerrada vuelve a la base de costos, de modo que las siguientes estimaciones se apoyan en lo que de verdad costó. El seguimiento del agente muestra en qué tipo de decisión se equivoca más, y con eso una persona ajusta la base de conocimiento, las reglas o las instrucciones.

## Qué decide cada parte

| Decisión | Quién la toma |
|---|---|
| Qué revisar y en qué orden | Reglas de riesgo sobre la base de conocimiento y el historial; el inspector puede cambiar el orden |
| Qué decirle al inspector, cuándo pedir un acercamiento, qué captura guardar | El agente |
| Si una medición cumple | Regla contra la tolerancia de la base; sin tolerancia, lo propone el agente |
| Si lo que se ve es un problema | El agente lo propone; el inspector lo confirma |
| Partida, tipo y severidad del hallazgo | El agente los propone; el inspector y el responsable pueden corregir |
| Contraparte, prioridad, si bloquea la entrega, plazo | Reglas |
| Qué reparación de la base de costos corresponde, y la cantidad | El agente lo propone; el responsable puede corregir |
| El monto | Regla (cantidad × costo unitario de la base) |
| Qué se envía y a quién | El responsable aprueba; el agente envía |
| Qué quiso decir una contraparte en su respuesta | El agente; si no hay certeza, el responsable |
| Si una contraparte tiene razón al rechazar un hallazgo | El responsable |
| El orden y las fechas de las reparaciones | Reglas sobre las fechas que comprometió cada contraparte |
| Si la reparación quedó bien | El inspector en la reinspección |
| Si la unidad se puede entregar | El responsable |

## Trazabilidad

Tierra le hace seguimiento al agente. Cada vez que el agente concluye algo (un hallazgo, una partida, una cantidad, lo que quiso decir una contraparte), esa decisión queda fundamentada y se puede auditar.

Qué guarda cada decisión del agente:

| Qué | Con qué detalle |
|---|---|
| Qué decidió | La conclusión en una frase y su nivel de confianza |
| En base a qué datos | La referencia exacta: tramo del video (minuto y segundo), captura, medición del sensor, punto de la base de conocimiento, fila de la base de costos o mensaje original |
| Por qué | El fundamento resumido: qué vio o leyó y con qué lo comparó |
| Qué herramientas usó | Cada herramienta que llamó, con lo que le entregó y lo que recibió |
| Cuánto tardó | Tiempo total y tiempo de cada herramienta |
| Cuánto costó | Uso del modelo y de cada servicio, en dinero |
| Con qué versión | Modelo, instrucciones y versión de la base de conocimiento vigentes en ese momento |
| Qué pasó después | Si una persona la confirmó, la corrigió o la descartó, y el motivo |

Un ejemplo, con valores ilustrativos. En el procesamiento posterior del video el agente levanta un hallazgo que nadie registró en vivo:

> **Decisión:** el marco de la puerta del dormitorio 2 está fuera de plomo.
> **Datos:** video de 12:31 a 12:36, captura 14, medición de plomo de 6 mm por metro, punto «plomo de marcos» de la base con tolerancia de 3 mm por metro.
> **Fundamento:** la medición duplica la tolerancia y el desaplome se ve en la captura.
> **Herramientas:** revisión del tramo de video, lectura de la medición, consulta a la base de conocimiento.
> **Tiempo:** 9 segundos. **Costo:** $12.
> **Después:** confirmado por el responsable.

El registro cubre también el resto del flujo, no solo al agente:

| Qué se registra | Con qué detalle |
|---|---|
| Cada punto revisado | Quién, cuándo, resultado, minuto del video |
| Cada medición | Valor del sensor, tolerancia aplicada y resultado de la regla |
| Cada hallazgo | Lo que propuso el agente y lo que confirmó o corrigió el inspector |
| Cada costo | Fila de la base usada, cantidad, cómo se midió, rango y quién lo corrigió |
| Cada mensaje enviado o recibido | El original completo, el canal, y lo que el agente entendió de él |
| Cada decisión de una persona | Qué aprobó, descartó o reasignó, y el motivo |

El registro solo crece: nada se borra ni se sobrescribe. Sirve para auditar un caso y también para mejorar el sistema, porque muestra en qué paso se concentran las correcciones, qué punto de la base produce hallazgos que después se descartan y qué decisiones tardan o cuestan más.

## Las cinco preguntas de las bases

| Pregunta | Respuesta |
|---|---|
| Quién es su dueño | El responsable de entregas o de postventa de la organización que lo usa: constructora, inmobiliaria o, en su versión más simple, el propio cliente |
| Cuándo actúa | Cuando una unidad queda lista para revisar; después, con cada respuesta de una contraparte, cada evidencia y cada plazo vencido |
| Qué hace solo | Planifica y guía la inspección en vivo, mide e identifica los problemas de la vivienda; levanta el mapa de hallazgos sobre la planta 2D (más adelante, sobre el modelo 3D) con la ubicación de cada uno; redacta los documentos con cada hallazgo y su justificación (fotos, video, mediciones); estima costos cuando corresponde; y tras la aprobación envía, interpreta respuestas, insiste, coordina fechas y hace seguimiento |
| Qué necesita aprobación | El envío del expediente, las respuestas que no se entienden, los hallazgos que una contraparte rechaza y declarar la unidad apta |
| Cómo se corrige | El inspector confirma o corrige cada hallazgo en terreno; el responsable edita el expediente antes de enviarlo; cada cambio queda en la traza con el valor del agente y el valor corregido. Además de la aprobación humana, el sistema le hace seguimiento a cada decisión del agente: como todo es trazable, se ve en qué paso ocurren los problemas y se ajusta la base, las reglas o las instrucciones para mejorar el sistema completo |
| Qué necesita para funcionar | Planta por tipología, la base de conocimiento de la organización, las contrapartes con su correo o WhatsApp y un celular con datos; si la organización paga las reparaciones, también su base de costos |

## Qué muestra la demo (D14)

Referencial: la demo se define cuando el sistema esté terminado. La historia es la de una constructora que revisa una casa antes de entregarla y coordina a sus subcontratistas (D15). La casa es ficticia; su planta se dibuja al final.

| Parte | Qué se ve | De qué diagrama |
|---|---|---|
| En vivo, en la sala | El plan ya preparado para un recinto; el agente guía por voz; el inspector muestra dos o tres fallas simuladas y hace una medición de nivel con el celular; el agente guarda la captura, pone el pin en la planta y lee el hallazgo de vuelta | 2 |
| Precargado | Un recorrido completo grabado antes: expediente con planta y pines, costos con su fuente, aprobación, envío, una respuesta por correo y otra por WhatsApp que el agente interpreta, el calendario de reparaciones y una reinspección con antes y después | 3, 4 y 5 |

El hallazgo creado en vivo tiene que aparecer en el mismo panel que el recorrido precargado, para que se vea que es un solo sistema.

## Preguntas abiertas

Ninguna sobre el proceso. Lo siguiente es la arquitectura y el plan de implementación.
