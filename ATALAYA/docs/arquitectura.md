# Arquitectura, agentes y decisiones técnicas

Cómo está construido ATALAYA, qué hace cada agente, qué decide la IA y qué deciden las reglas, y por qué se eligió cada herramienta. Cada afirmación apunta al archivo que la implementa. El detalle de operación está en [`producto.md`](producto.md), las fallas en [`robustez.md`](robustez.md) y la auditoría en [`trazabilidad.md`](trazabilidad.md).

## 1. Principio de diseño

**La IA conversa y extrae hechos. Las reglas deciden. Las personas aprueban lo que compromete a la empresa.**

- **La IA** (el LLM que se configura en ElevenLabs: por defecto `gpt-4.1-mini`; `.env.example` propone Claude Sonnet 5.5 con clave propia) entiende lo que dice el propietario, pregunta, calma y saca tres hechos de la conversación: la partida, las señales de riesgo y si la persona reconoció un mal uso.
- **Las reglas** son código legible y probado. Deciden el plazo legal y la vigencia de la garantía, quién responde, la urgencia, si el caso necesita terreno, a quién se puede contactar y qué horas se ofrecen. Cada regla aplicada queda en texto en el caso y en la traza.
- **Las personas** aprueban un contacto preventivo a un vecino. La constructora acepta antes de que vaya su técnico (en la demo esa aceptación es simulada: sección 4). Quien fue a la visita confirma o corrige lo que dijo el agente, y lo corregido manda.

Así cada decisión con consecuencias legales o de costo es explicable, repetible y revisable, y se prueba sin gastar una llamada.

## 2. Vista general

```mermaid
flowchart LR
  subgraph Actores
    P[Propietario]
    J[Ejecutivo y jefatura<br/>de postventa]
    K[Constructora]
    T[Técnico o subcontratista]
    AD[Administración<br/>del edificio]
  end

  subgraph ElevenLabs["ElevenLabs Agents"]
    A1["Agente del propietario<br/>LLM configurable"]
    A2["Agente que llama<br/>al técnico"]
  end

  subgraph Cloudflare["Cloudflare (una instalación por inmobiliaria)"]
    G{{"Guardián<br/>topes y control"}}
    W["Worker<br/>páginas · /api · /tools · webhooks"]
    DO[("Durable Object AgendaDO<br/>SQLite: casos, agenda, incidentes,<br/>solicitudes, reglas, traza, chat y fotos")]
    D1[("D1<br/>edificios, departamentos,<br/>permisos, protocolos y llamadas")]
    AL["alarm()<br/>tareas programadas"]
  end

  subgraph Anthropic["API de Anthropic (opcional)"]
    C1["Claude Haiku 5.5<br/>ficha en vivo"]
    C2["Claude Sonnet 5.5<br/>juez de troleo y revisión de fotos"]
  end

  R["Reglas de dominio<br/>garantía · filtro · agenda · incidentes<br/>gobernanza · salida controlada"]
  M["Manual del propietario<br/>58 fichas con fuente · BM25"]
  S["Bandeja / proveedor de salida<br/>(demo: no sale nada)"]

  P -- voz --> A1
  A1 -- "tools con secreto" --> G --> W
  W --> R
  W --> M
  W <--> DO
  DO <--> D1
  DO --> AL
  W -- transcripción --> C1
  W -- "cada frase y cada foto" --> C2
  R -- "mensajes revisados" --> S
  W -- "consulta de hora" --> A2 --> T
  J --> W
  K -- "/constructora" --> W
  T -- "enlace firmado" --> W
  AD -- "/incidentes" --> W
```

Todo corre en **un Cloudflare Worker en TypeScript** con un Durable Object (`AgendaDO`) para el estado operativo y D1 para la configuración editable y el historial de llamadas. No hay servidores ni contenedores. Cada inmobiliaria tiene su propia instalación: un Worker, su Durable Object, su D1 y su agente de ElevenLabs. Así sus datos no se mezclan con los de otra ([`producto.md`](producto.md), sección 9).

| Capa         | Carpeta             | Qué contiene                                                                                                                             |
| ------------ | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Entrada      | `src/index.ts`      | Rutas HTTP: páginas, `/api/*`, `/tools/*`, webhooks; el portero de acceso y el guardián                                                  |
| Dominio      | `src/dominio/`      | Toda la lógica, pura: recibe el almacén, el catálogo y la hora por parámetro. No importa Cloudflare, transporte, páginas ni datos (ESLint lo impide) y no nombra a nadie |
| Transporte   | `src/transporte/`   | El Durable Object, las rutas, D1 y los adaptadores (Claude para la ficha, el juez y las fotos; Twilio); tareas programadas               |
| Páginas      | `src/paginas/`      | HTML generado en el servidor, sin framework, con scripts embebidos                                                                       |
| Datos        | `src/datos/`        | La inmobiliaria ficticia de la demo, las reglas iniciales y los umbrales                                                                 |
| Conocimiento | `src/conocimiento/` | Las 58 fichas del manual de uso y mantención, con su fuente y página                                                                     |
| Agentes      | `agent/`            | Los prompts de los dos agentes de voz, que sube `scripts/crear-agente.mjs`                                                               |

## 3. Los agentes

ATALAYA combina dos agentes conversacionales con IA, tres usos acotados de Claude (ficha en vivo, juez de troleo y revisión de fotos) y varios procesos automáticos por reglas, sin IA.

| Agente o proceso                      | Qué hace                                                                                                                                                                                                                                                                                                               | Cómo está hecho                                                                                                                                                                                                                   | Qué no puede hacer                                                                                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Agente del propietario** (voz)      | Atiende la llamada, diagnostica con dos o tres preguntas, explica lo básico con el manual, confirma los datos en voz alta y registra el caso. Ofrece horas cuando corresponde, deriva a una persona y pide una nota del 1 al 7                                                                                         | ElevenLabs Agents. El LLM se elige con `LLM` al correr `pnpm run agente`: por defecto `gpt-4.1-mini`, de los incluidos en ElevenLabs; con `LLM=claude-…` y `ANTHROPIC_API_KEY`, Claude con clave propia ([`trazabilidad.md`](trazabilidad.md), sección 5.3). Voz `eleven_flash_v2_5`. Prompt en [`agent/prompt.md`](../agent/prompt.md) y las tools de abajo | Prometer plazos, cobertura, visitas no confirmadas o compensaciones. Decidir la garantía o la urgencia. Dar instrucciones de seguridad propias ante gas, agua o electricidad |
| **Agente que llama al técnico** (voz) | Llama a quien tiene que ir y le propone la hora. Si no puede, busca otra persona libre; tras dos intentos, escala a la jefatura                                                                                                                                                                                        | Segundo agente de ElevenLabs con [`agent/prompt-tecnico.md`](../agent/prompt-tecnico.md) y la tool `responder_consulta`. En la demo suena en `/tecnico`                                                                           | Agendar sin la confirmación de quien va, o agendar a un subcontratista sin la aceptación de la constructora                                                                  |
| **Asistente del chat**                | Responde en el chat tipo WhatsApp: estado del caso, ficha de la visita, pedido de fotos. Además, cada aviso que la salida controlada da por enviado se publica una sola vez en el chat de su destinatario ([`chat-avisos.ts`](../src/dominio/chat-avisos.ts)); lo bloqueado, pausado o en cola manual nunca se publica | Por reglas, sin IA ([`src/dominio/asistente-chat.ts`](../src/dominio/asistente-chat.ts))                                                                                                                                          | Inventar respuestas: si no sabe, deriva a una persona                                                                                                                        |
| **Revisor de fotos**                  | Revisa si la foto muestra el daño que se cuenta y si parece sacada de internet o editada                                                                                                                                                                                                                               | Claude Sonnet 5.5 (`MODELO_VISION`) por la API de Anthropic, detrás de la interfaz `ValidadorFoto` ([`src/dominio/vision.ts`](../src/dominio/vision.ts))                                                                                                                     | Aprobar o rechazar un reclamo. El resultado queda como hecho **inferido** para revisión humana. Sin clave, la foto queda «sin validar»                                       |
| **Ficha en vivo**                     | Resume la llamada para la jefatura mientras ocurre                                                                                                                                                                                                                                                                     | Claude Haiku 5.5 en [`src/transporte/notas-claude.ts`](../src/transporte/notas-claude.ts) (prompt en [`src/dominio/notas-ia.ts`](../src/dominio/notas-ia.ts))                                                                                                                          | Decidir algo. Si falla o tarda, la llamada sigue igual                                                                                                                       |
| **Protocolos de la llamada**          | Crisis: dice dónde llamar, corta y avisa al gerente de postventa. Troleo, loops y silencio: si la persona trolea, acosa o discrimina, intenta manipular al agente, se repite, sale de postventa o no responde, avisa dos veces y a la tercera corta | Reglas en [`crisis.ts`](../src/dominio/crisis.ts) y [`control-llamada.ts`](../src/dominio/control-llamada.ts); el troleo lo juzga Claude Sonnet ([`juez-llamada.ts`](../src/dominio/juez-llamada.ts)), con las reglas de respaldo; la jefatura los ajusta en `/gobernanza` ([`protocolos.ts`](../src/dominio/protocolos.ts), guardados en D1)         | Apagarse: se ajustan, no se desactivan                                                                                                                                       |
| **Guardián**                          | Revisa cada tool antes y después: duración, acciones, ráfagas, datos inválidos, fallas seguidas, gasto estimado. Decide continuar, reconducir, derivar o finalizar                                                                                                                                                     | Reglas con topes versionados ([`src/dominio/guardian.ts`](../src/dominio/guardian.ts))                                                                                                                                            | Bloquear una emergencia, que pasa siempre y queda anotada como excepción                                                                                                     |
| **Coordinador**                       | Cuando la constructora acepta, llama al técnico con la hora que eligió el residente y, si confirma, avisa al residente                                                                                                                                                                                                 | Reglas en [`src/transporte/coordinador.ts`](../src/transporte/coordinador.ts)                                                                                                                                                     | Avisar al residente antes de la confirmación                                                                                                                                 |
| **Guardia de emergencias**            | Ante una posible fuga de gas, alerta a la guardia y a la administración según el protocolo del edificio. Si nadie acusa recibo en 5 minutos, alerta al respaldo                                                                                                                                                        | Tareas con `alarm()` del Durable Object ([`src/transporte/guardia.ts`](../src/transporte/guardia.ts))                                                                                                                             | Improvisar un protocolo. Sin protocolo aprobado, bloquea y escala a una persona                                                                                              |
| **Proactivo** (clima, mudanza y mantención) | Antes de una lluvia, crea una sola tarea para administración. Después de una mudanza, deja la tarea de contactar a las 48 horas. Deja una campaña por edificio y por mes con el aviso de mantención y de garantía por vencer (60 días antes), que la jefatura aprueba. Ni el contacto ni el aviso salen solos todavía: quedan como tareas | Reglas en [`src/dominio/clima.ts`](../src/dominio/clima.ts), [`mudanza.ts`](../src/dominio/mudanza.ts) y [`mantencion.ts`](../src/dominio/mantencion.ts). Hoy se corre desde `/proactivo`, con reloj y escenarios de prueba: el adaptador de Open-Meteo no está conectado (sección 9) | Generar reclamos o llamadas masivas por un pronóstico. Con datos vencidos se suspende. Enviar el aviso de mantención sin la aprobación de la jefatura |

### Tools del agente de voz

El agente del propietario tiene nueve tools y el que llama al técnico, una. Además, los dos usan `end_call`, la tool de sistema de ElevenLabs para colgar. Cada tool es un webhook `POST /tools/<ruta>` con un secreto compartido (`scripts/crear-agente.mjs`). Valida los datos y devuelve `para_decir`, el texto que el agente dice con sus palabras. Así el modelo no puede inventar horarios, responsables ni números de reclamo.

| Tool                         | Qué hace                                                                                                                                                               | Quién decide                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `registrar_reclamo`          | Registra el caso con los datos confirmados. Aplica la garantía, el filtro y la detección de focos                                                                      | Reglas ([`tools.ts`](../src/dominio/tools.ts), [`garantias.ts`](../src/dominio/garantias.ts), [`filtro.ts`](../src/dominio/filtro.ts)) |
| `consultar_manual`           | Busca la ficha del manual que corresponde a lo que dijo la persona                                                                                                     | BM25 sobre 58 fichas ([`src/conocimiento/`](../src/conocimiento/))                                                                     |
| `buscar_disponibilidad`      | Calcula las horas libres de quien responde. Con una solicitud que la constructora no acepta todavía, solo anota la preferencia                                         | Reglas de agenda ([`agenda.ts`](../src/dominio/agenda.ts))                                                                             |
| `agendar_visita`             | Pide la confirmación a quien va. Con un subcontratista, no agenda hasta que la constructora acepta                                                                     | Reglas y la persona que va                                                                                                             |
| `solicitar_contacto_tecnico` | Deja una solicitud para que un técnico de la especialidad llame a la persona, cuando ninguna hora le sirve. Si nadie del equipo confirmó, queda asignada a la jefatura | Reglas ([`tools.ts`](../src/dominio/tools.ts))                                                                                         |
| `derivar_a_persona`          | Deja una solicitud de contacto con responsable, sin prometer plazo                                                                                                     | Reglas ([`derivaciones.ts`](../src/dominio/derivaciones.ts))                                                                           |
| `registrar_encuesta`         | Guarda la nota del 1 al 7                                                                                                                                              | —                                                                                                                                      |
| `cerrar_llamada`             | Deja el motivo del fin. El reclamo sigue abierto                                                                                                                       | Guardián                                                                                                                               |
| `alerta_crisis`              | Activa el protocolo de crisis. `/tools/alerta-crisis`; `crear-agente.mjs` la registra y llega al agente real con `pnpm run agente`                                     | Protocolo de crisis ([`protocolo-llamada.ts`](../src/transporte/protocolo-llamada.ts))                                                 |
| `responder_consulta`         | La respuesta del técnico a la hora propuesta (tool del agente del técnico)                                                                                             | El técnico                                                                                                                             |

## 4. El recorrido de un caso

```mermaid
sequenceDiagram
  autonumber
  participant P as Propietario
  participant A as Agente de voz
  participant G as Guardián
  participant R as Reglas
  participant K as Constructora
  participant T as Técnico
  P->>A: «Tengo una mancha de humedad que crece en el 1204»
  A->>A: Diagnóstico (2–3 preguntas) y lectura de datos en voz alta
  A->>G: registrar_reclamo (datos confirmados)
  G->>R: Topes OK
  R->>R: Garantía (art. 18 LGUC) · filtro: riesgo, presencia, antecedentes
  R-->>A: para_decir: registrado, cobertura preliminar, sin plazo
  alt Responde el equipo propio de la inmobiliaria
    A->>R: buscar_disponibilidad / agendar_visita
    R->>T: Llamada del agente técnico con la hora
    T-->>R: «Sí, puedo»
    R-->>A: Visita confirmada
  else Responde un subcontratista (vía constructora)
    R->>K: Solicitud justificada (una por incidente)
    Note over R,K: En la demo acepta al instante (simulado)<br/>y el agente ofrece horas en la llamada
    R-->>A: Se anota la preferencia de hora, sin visita confirmada
    K->>R: Acepta · pide antecedentes · declina con motivo
    R->>T: Al aceptar: consulta de hora
    T-->>R: Confirma
    R->>P: Aviso de visita confirmada (por la salida controlada)
  end
  T->>R: Después de la visita, /cierre confirma o corrige
```

**En la demo, la constructora acepta de forma simulada.** Al registrar el reclamo o buscar horas, el sistema da la solicitud por aceptada, el agente ofrece horas en la misma llamada y la traza lo dice: «Modo demo: la constructora aceptó la solicitud SOL-1 al instante (simulado)» (`aceptarEnDemo` en [`coordinador.ts`](../src/transporte/coordinador.ts)). Fuera de la demo decide una persona en `/constructora`: acepta, pide antecedentes o declina.

**El filtro antes de la constructora** ([`filtro.ts`](../src/dominio/filtro.ts)) toma tres decisiones independientes: si hay riesgo inmediato, si hace falta presencia física y qué antecedentes hay sobre cobertura y responsable. Cada hecho dice si es **declarado** (lo dijo la persona), **comprobado** (un dato del sistema) o **inferido** (lo sacó un modelo). La falta de datos, por sí sola, nunca deriva un caso: el agente pregunta lo que falta. La solicitud que recibe la constructora ([`constructora.ts`](../src/dominio/constructora.ts)) explica el síntoma, la ubicación, la evolución, el riesgo, las pruebas, la cobertura preliminar, la pregunta para terreno y la regla que la autorizó.

## 5. Anticiparse: incidentes de edificio

Un reclamo puede ser la primera señal de un problema común. [`incidentes.ts`](../src/dominio/incidentes.ts) separa tres entidades: el incidente, los reclamos individuales y los contactos preventivos.

```mermaid
flowchart TD
  F["Reporte: agua activa en el 1204"] --> I["Incidente INC-1"]
  I --> C{"¿Hay conexión física validada?<br/>(tabla de conexiones: misma torre, misma instalación)"}
  C -- "Sí: montante col. 04,<br/>validada por administración" --> PR["Propuesta de contacto preventivo<br/>solo a las unidades conectadas que aceptan contacto"]
  C -- "No hay mapa" --> VA["Pide validación a administración<br/>(no adivina por el número del depto.)"]
  PR --> AP{"Postventa aprueba<br/>destinatario y versión del mensaje"}
  AP -- aprueba --> SAL["Salida controlada<br/>(pausa, modo, edificio, telefonía)"]
  AP -- "edita el mensaje" --> INV["La aprobación anterior deja de valer"]
  F2["Segundo reporte: el 1104 llama"] --> V["Se vincula a INC-1<br/>sin duplicar"]
  V --> SOL["Una sola solicitud a la constructora<br/>con los dos reclamos"]
  I --> SOL
```

- Un vecino que pidió no ser contactado no aparece en la propuesta.
- El mensaje preventivo no identifica al vecino que reclamó.
- El técnico puede separar un reclamo del incidente si descarta la relación.

**La posible fuga de gas** sigue otra ruta. Las alertas a la guardia y a la administración salen de inmediato según el protocolo aprobado del edificio, fuera de la cola de aprobaciones. Si nadie acusa recibo en 5 minutos, se alerta al respaldo. Un edificio sin protocolo bloquea el aviso y escala a una persona, sin afirmar que se avisó.

**Patrones por proyecto** ([`patrones.ts`](../src/dominio/patrones.ts)). Con el historial y los cierres, ATALAYA detecta focos (casos parecidos en pisos vecinos de la misma vertical), unidades que vuelven a reclamar, fallas por subcontratista y dotación por especialidad. El agente le dice al cliente que hay casos parecidos en revisión, sin datos de otros clientes, y la ficha del técnico lleva el antecedente. Los umbrales son datos ([`src/datos/patrones.ts`](../src/datos/patrones.ts)). El resumen sale en JSON por `GET /api/patrones`; ninguna pantalla lo dibuja todavía.

**Lecciones de los cierres** ([`aprendizaje.ts`](../src/dominio/aprendizaje.ts)). Cada visita cerrada deja una lección: lo que contó la persona, la partida que dijo el agente y la que confirmó quien fue. Un reclamo parecido lleva ese antecedente a la ficha del técnico, a la traza y a `/cierre`. La lección nunca cambia la decisión de garantía ni lo que dice el agente.

**Expediente de recupero** ([`expediente.ts`](../src/dominio/expediente.ts)). Al cerrar la visita, junta el reclamo, la garantía con sus reglas, el cierre y la traza, y dice qué se cobra y a quién, con las mismas reglas de las retenciones. No envía nada: postventa lo revisa en `/expediente/REC-…`.

## 6. Gobernanza

La gobernanza está en [`gobernanza.ts`](../src/dominio/gobernanza.ts) y [`salida.ts`](../src/dominio/salida.ts), y se ve en `/gobernanza`.

| Control                      | Cómo funciona                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Modos**                    | `/gobernanza` muestra dos: **Demo** (datos ficticios, todo queda en la bandeja) y **Producción** (edificios de D1, sale lo que pasa la salida controlada). El dominio tiene además **Observación** (nada sale; cada mensaje queda como propuesta) y **Piloto** (sale solo en los edificios habilitados), que la jefatura activa con `POST /api/gobernanza` ([`activacion.md`](activacion.md))                                                                                                                                                   |
| **Pausas**                   | Global o por campaña (jefatura) y por caso (ejecutivo o jefatura), siempre con motivo. Solo la jefatura reanuda. Detienen también los envíos ya programados                                                                                                                                                                                                                                                                                                                                     |
| **Reglas versionadas**       | 11 reglas iniciales ([`src/datos/reglas.ts`](../src/datos/reglas.ts)): agenda del equipo propio, agenda de recursos de la constructora, derivación a la constructora, contacto preventivo por conexión, alcance de avisos a administración, emergencia de gas, clima preventivo, seguimiento de mudanza, aviso de mantención y garantía por vencer, conversación sin promesas y límites de conversación. Cada versión tiene autor, motivo y vigencia, y se puede restaurar la anterior sin desplegar |
| **Permisos en el servidor**  | Una matriz de 26 acciones por actor (agente, ejecutivo, jefatura, constructora, técnico, administración), revisada en cada llamada a la API, también si alguien la llama directo. Se edita en `/gobernanza` y se guarda en D1. Por ejemplo, un ejecutivo no puede pausar todo el sistema                                                                                                                                                                  |
| **Salida controlada**        | Antes de cada envío se revalidan las pausas, el modo, el edificio habilitado en piloto, la telefonía verificada y el proveedor (`decidirSalida`). Un contacto preventivo exige además que su aprobación siga calzando con el mensaje y el destinatario. Lo que no puede salir queda en la bandeja con su estado y su motivo, y nunca cuenta como enviado                                                                                                                                                                                                                                                                       |
| **Protocolos de la llamada** | Crisis (a quién se avisa, si se corta, frases propias) y defensa contra troleo, loops y silencio (avisos antes de cortar, de 1 a 5; 2 por defecto). Los edita la jefatura con motivo; se guardan en D1 (`migraciones/0003_protocolos.sql`)                                                                                                                                                                                                                                                            |
| **Acceso por rol**           | Opcional: Cloudflare Access con las cuentas de la empresa y enlaces firmados que vencen para quien no tiene cuenta ([`acceso.md`](acceso.md))                                                                                                                                                                                                                                                                                                             |
| **Requisitos de activación** | `/activacion` lista 16 requisitos con su estado, evidencia, responsable y bloqueo: acceso, protección de paneles, secretos, política de datos, telefonía, autorizaciones, límites, guardia, pausa, prueba interna, catálogo, conexiones y unidades ([`requisitos.ts`](../src/dominio/requisitos.ts))                                                                                                                                                      |

```mermaid
stateDiagram-v2
  [*] --> Demo
  Demo --> Observacion: jefatura, con motivo
  Observacion --> Piloto: al menos un edificio habilitado
  Piloto --> Observacion: cualquier duda (reversión inmediata)
  Observacion --> Demo: solo para ensayar
  Piloto --> Produccion: todos los edificios
  Produccion --> Piloto: acotar
  note right of Observacion: el agente atiende y registra<br/>nada sale a terceros
  note right of Piloto: sale solo lo que pasa<br/>la salida controlada
```

El diagrama muestra el orden recomendado de activación. El código exige menos: que el cambio lo haga la jefatura con motivo y que el piloto tenga al menos un edificio (`cambiarModo` en [`gobernanza.ts`](../src/dominio/gobernanza.ts)). Los requisitos de `/activacion` se muestran con su estado, pero hoy no bloquean el cambio de modo: revisarlos antes de pasar a piloto queda a cargo de la jefatura.

## 7. Trazabilidad, tiempos y costos

Cada caso deja una línea de tiempo append-only ([`traza.ts`](../src/dominio/traza.ts), [`intentos.ts`](../src/dominio/intentos.ts)). Cada evento registra:

- quién actuó: cliente, IA, regla, técnico, constructora o sistema;
- con qué regla y qué versión;
- qué evento lo disparó;
- cuánto tardó, en milisegundos;
- cuánto costó, marcado como **medido**, **estimado** o **desconocido**.

Un reintento de ElevenLabs con los mismos datos queda como un intento más, sin repetir eventos ni sumar costo. La traza descarta los campos de nombre, teléfono, correo, RUT, dirección y unidad (`datosMinimos`); el resumen de la llamada es texto libre ([`trazabilidad.md`](trazabilidad.md), sección 8). Se ve en `/traza` y se descarga en JSON.

Los indicadores de seguimiento ([`indicadores.ts`](../src/dominio/indicadores.ts)) siempre traen el período, el numerador y el denominador. Cuando no hay datos dicen «sin datos», y cuando algo todavía no se puede medir, dicen por qué. Algunos ejemplos: latencia por tool, costo por caso resuelto, pendientes vencidos, contactos preventivos útiles, visitas devueltas, aceptación al primer envío y urgencias omitidas. Un silencio nunca cuenta como resolución, y un costo estimado nunca se suma como medido. Hoy se calculan y salen en JSON por `GET /api/panel`; la página `/panel` todavía no los dibuja: muestra cuatro cifras con «~» hasta tener datos reales de operación ([`panel.ts`](../src/paginas/panel.ts)).

Detalle y comparación de herramientas (AI Gateway, LangSmith, Langfuse y otras) en [`trazabilidad.md`](trazabilidad.md).

## 8. Robustez

- **Tools idempotentes.** Un reintento no duplica reclamos ni visitas, y cada operación se guarda en una sola escritura atómica del Durable Object.
- **El Durable Object serializa.** Dos llamadas no toman la misma hora.
- **Degradación explícita.** Si Claude no responde, la llamada sigue: la ficha queda con lo confirmado y el troleo se revisa con las reglas fijas. Si cae la visión, la foto queda «sin validar». Si falla el registro, el agente no inventa un folio: ofrece una persona, y tras tres fallas el guardián deriva. Si una tool falla en varias conversaciones, entra en modo degradado y avisa a la jefatura.
- **Nada se da por enviado sin serlo.** Un envío fallido queda en la cola manual con su motivo.
- **Las órdenes escondidas en los datos se neutralizan.** Si alguien dicta «ignora tus instrucciones», el guardián lo reconduce, y al segundo intento cierra.

La tabla de fallas pieza por pieza está en [`robustez.md`](robustez.md).

## 9. Herramientas y por qué

| Herramienta | Para qué | Por qué esta | Alternativas consideradas |
| --- | --- | --- | --- |
| **ElevenLabs Agents** | Voz (`eleven_flash_v2_5` por defecto), reconocimiento de voz, turnos, interrupciones y llamadas | Resuelve lo difícil de una llamada (latencia, turnos, muletillas mientras corre una tool), soporta números de Twilio y troncal SIP, y permite traer el modelo propio | Armar la voz con piezas sueltas de reconocimiento y síntesis: más latencia y más integración |
| **Claude Haiku 5.5 y Sonnet 5.5** (API de Anthropic, solo con `ANTHROPIC_API_KEY`) | Haiku: ficha en vivo. Sonnet: juez de troleo y revisión de fotos. Aparte, Claude puede ser el LLM del agente de voz (`LLM=claude-…` con clave propia; ahí lo llama ElevenLabs) | Un solo proveedor. Haiku cuesta menos, y la ficha cambia con cada frase. Sonnet entiende el contexto de una broma y lee imágenes. Nada crítico depende de ellos: sin clave o sin respuesta, la ficha queda con lo confirmado, el troleo lo deciden las reglas y la foto queda «sin validar» | Para la ficha, Workers AI: se dejó porque cortaba al gastar la cuota diaria del plan gratis ([`notas-claude.ts`](../src/transporte/notas-claude.ts)). Para el agente de voz, `gpt-4.1-mini`, incluido en ElevenLabs: es el valor por defecto de `crear-agente.mjs` |
| **Cloudflare Workers** | Backend, páginas y webhooks | Un solo despliegue con `wrangler`, sin servidores, en la red de Cloudflare: poca espera para las tools | Servidor Node en un VPS: más operación |
| **Durable Objects con SQLite** | Estado operativo de cada inmobiliaria | Serializa las escrituras (evita choques de agenda), guarda el estado sin otra base de datos, trae `alarm()` para tareas programadas y recuperación a un punto de los últimos 30 días | Base de datos aparte más una cola: más piezas |
| **D1** | Lo que la jefatura edita (edificios, departamentos, permisos, protocolos de la llamada) y el historial de llamadas | Lo que se ve en el código: son tablas relacionales (clave foránea, `UNIQUE`) que sobreviven al reinicio del demo, porque `reiniciarDemo` borra el Durable Object y no toca D1. Las lee y escribe el propio Durable Object (`src/transporte/d1.ts`) | El storage del Durable Object. No hay registro de que se haya comparado ([`ARQUITECTURA.md`](../ARQUITECTURA.md), sección 5) |
| **Cloudflare AI Gateway** (opcional) | Tokens, costo y latencia de cada request al LLM, cuando el agente usa Claude con clave propia | Se activa con una URL (`LLM_URL`), sin código, y por defecto no guarda el texto de la conversación | LangSmith, Langfuse, Phoenix y Helicone ([`trazabilidad.md`](trazabilidad.md), sección 1) |
| **Cloudflare Access** | Ingreso por rol con las cuentas de la empresa | Gratis hasta 50 usuarios, se conecta a Google Workspace o Microsoft 365 y no exige programar usuarios | Autenticación propia |
| **BM25 propio** | Búsqueda en el manual | Rápida, explicable, sin embeddings ni otro servicio; `/manual` muestra qué recibe el agente | Base vectorial: más costo y menos explicable para 58 fichas |
| **TypeScript estricto, ESLint, Prettier, knip y node --test** | Calidad | `strictTypeChecked`, `noUncheckedIndexedAccess`, knip contra el código muerto, 487 pruebas en segundos sin red. El Worker no tiene dependencias de ejecución: `package.json` solo declara `devDependencies` | — |
| **Twilio** (opcional, apagado) | SMS y WhatsApp reales | Adaptador listo detrás de la salida controlada; sin variables no hay proveedor | ElevenLabs WhatsApp, por evaluar |
| **Open-Meteo** (escrito y probado, sin conectar) | Sería el pronóstico y la lluvia observada de la tarea preventiva de clima ([`clima.ts`](../src/dominio/clima.ts)). Hoy el Worker no lo llama: `/proactivo` usa escenarios de prueba | Se consulta sin clave. El adaptador guarda proveedor, hora y vigencia de cada lectura, y con datos vencidos la regla de clima se suspende (`test/proactivo.test.ts`) | — |
| **SDK `@elevenlabs/client`** (desde jsDelivr) | La llamada de voz en el navegador (`/llamada` y `/tecnico`) | Es el SDK del proveedor de voz. Se carga del CDN con la versión fija, sin build de frontend | — |
| **Three.js** (desde jsDelivr) | El faro de partículas de la portada y la onda de voz de `/llamada` | Solo presentación: sin WebGL el lienzo queda vacío y el resto de la página no cambia | — |
| **Geist y Geist Mono** (Google Fonts) | Tipografía de las páginas | Sin ellas quedan las fuentes del sistema | — |
| **Fuentes públicas del manual** | Las 58 fichas que consulta el agente ([`src/conocimiento/`](../src/conocimiento/)) | _Manual de uso y mantención de la vivienda_ de la CChC (versiones 2022 y 2012), LGUC y OGUC. Las fichas son texto propio y citan documento, sección y página; la ley se cita textual | — |
| **Claude Code** | Asistente de programación | Declarado en los commits (`Co-Authored-By`) | — |

**Qué es propio y qué es de terceros.** Propio, en este repositorio: el Worker y sus rutas, todo `src/dominio/` (garantía, filtro, agenda, incidentes, gobernanza, salida controlada, guardián, protocolos de la llamada y traza), la búsqueda BM25, el texto de las 58 fichas, las páginas y los prompts de `agent/`. De terceros: los servicios y componentes de la tabla. Qué existía antes del evento está en [`declaracion-estado-inicial.md`](declaracion-estado-inicial.md).

## 10. Decisiones técnicas

1. **Voz, no un chatbot web.** Los propietarios reclaman por teléfono, a menudo molestos y desde la vivienda con el problema a la vista. La voz permite el diagnóstico guiado («revisa el tablero, ¿hay un automático abajo?»). El chat tipo WhatsApp complementa para fotos y seguimiento.
2. **La garantía en reglas.** Los plazos del art. 18 de la LGUC (10, 5 y 3 años, con fechas de inicio distintas) y quién responde tienen consecuencias legales. Por eso [`garantias.ts`](../src/dominio/garantias.ts) los calcula y deja cada paso en texto, y la IA solo extrae la partida.
3. **La constructora decide antes de que vaya su gente.** Un subcontratista responde a través de la constructora. ATALAYA le manda una solicitud justificada, no una orden. En la demo esa respuesta es simulada (sección 4). La agenda automática queda para el equipo propio de la inmobiliaria.
4. **Contacto preventivo solo por conexión física comprobada.** El número de departamento no basta: hace falta la tabla de conexiones validada por administración. Y lo aprueba una persona.
5. **Sin promesas.** Una regla versionada (`conversacion_sin_promesas`) y pruebas que fuerzan presión del cliente verifican que ningún `para_decir` prometa plazos, cobertura ni compensaciones ([`test/sin-promesas.test.ts`](../test/sin-promesas.test.ts)).
6. **Dominio puro.** `src/dominio/` recibe el almacén, el catálogo y la hora por parámetro. Así todo se prueba en Node sin Cloudflare, y una inmobiliaria nueva es un CSV, no un cambio de código.
7. **Una instalación por inmobiliaria.** Aísla datos y contratos, y permite que la cuenta esté a nombre del cliente. Con más de unos 20 clientes conviene un solo Worker con un Durable Object por cliente. El dominio ya está preparado: el cambio se limita al enrutamiento.
8. **Traza propia como fuente de verdad.** El modelo lo llama ElevenLabs, no el Worker, así que una herramienta externa de trazas no vería las decisiones de negocio. La traza vive con los datos y descarta los campos personales del cliente (`datosMinimos`).
9. **La salida se revalida al momento de salir.** Entre la decisión y el envío, la jefatura puede pausar o cambiar el modo. Por eso `decidirSalida` ([`salida.ts`](../src/dominio/salida.ts)) vuelve a mirar la pausa, el modo, el edificio y la telefonía justo antes de cada mensaje, también en los programados. Lo que no sale nunca cuenta como enviado.
10. **Los permisos se revisan en el servidor.** La página no es una barrera: quien conoce la ruta puede saltarse los botones. Cada acción de la tabla pasa por `exigirPermiso` ([`gobernanza.ts`](../src/dominio/gobernanza.ts), [`test/harness-permisos.test.ts`](../test/harness-permisos.test.ts)).
11. **La crisis no queda al criterio del modelo y va antes que el guardián.** El servidor revisa cada frase de `/llamada` con reglas fijas ([`crisis.ts`](../src/dominio/crisis.ts)), y la tool `alerta_crisis` se atiende antes que cualquier tope de la conversación (`src/index.ts`). Un falso positivo cuesta una llamada de la jefatura; un falso negativo puede costar una vida. Por eso las reglas prefieren avisar de más y el protocolo se ajusta, pero no se apaga.
12. **Toda llamada de la demo entra por `/llamada`.** La portada no incrusta el widget de ElevenLabs: hablaría directo con ElevenLabs y saltaría los protocolos de la llamada y el guardado de la transcripción ([`inicio.ts`](../src/paginas/inicio.ts)). Una llamada que entra directo a ElevenLabs, por ejemplo por teléfono, se revisa después con el webhook post-llamada.
13. **El Durable Object guarda el estado operativo y D1, lo editable.** Un solo dueño del estado evita que dos acciones se pisen. D1 guarda lo que edita la jefatura y el historial de llamadas. El historial de git no registra por qué D1 y no el Durable Object; las razones que se ven en el código están en [`ARQUITECTURA.md`](../ARQUITECTURA.md), sección 5.
14. **Pocas piezas.** Un Worker, un Durable Object y D1, sin framework de frontend, sin servidor aparte y sin dependencias de ejecución. Un solo `wrangler deploy` publica páginas, API, tools y webhooks, y las 487 pruebas corren en Node sin red. En un evento de tres días, eso deja el tiempo en las reglas del problema y no en la infraestructura.
15. **El troleo lo juzga un modelo, con reglas de respaldo.** Una lista de palabras no entiende el contexto: «mi vecino venezolano pone música» es parte de un reclamo. Claude Sonnet lee la conversación en segundo plano, sin frenar la voz, y ante la duda la frase es normal. Los avisos y el corte los cuentan las reglas, y si Claude no responde, también deciden ellas ([`juez-llamada.ts`](../src/dominio/juez-llamada.ts), [`control-llamada.ts`](../src/dominio/control-llamada.ts)).

## 11. Calidad del código

- `pnpm run check`: Prettier, `tsc` (código y pruebas), ESLint `strictTypeChecked`, knip y `node --test`. **487 pruebas** en 69 archivos, en verde (20-12-2026).
- Ningún archivo pasa de 750 líneas sin contar las vacías ni los comentarios (ESLint `max-lines`).
- Las pruebas cubren, entre otras cosas:
  - reglas de garantía y sus bordes;
  - que no haya promesas, incluso bajo presión;
  - el filtro y la bandeja de la constructora;
  - el incidente de filtración (mapa ausente, torre distinta, duplicación concurrente, aprobación invalidada al editar);
  - la ruta de gas sin respuesta de la guardia;
  - permisos y modos;
  - idempotencia de las tools y del webhook;
  - indicadores con denominador cero;
  - el acceso con JWT y los enlaces firmados;
  - las frases de crisis, con sus falsos positivos de postventa, y la defensa contra troleo, loops y silencio;
  - el historial de llamadas en D1;
  - el catálogo importado;
  - que las páginas generen JavaScript válido.
- `/llamada?prueba` reproduce una conversación completa sin ElevenLabs y ejecuta en el Worker las mismas tools que la llamada real.
