# ATALAYA como producto: qué hace una inmobiliaria para usarlo el lunes

Este documento responde a una inmobiliaria que dice: «Me interesa, quiero implementarlo el lunes, ¿qué tengo que hacer?». Explica qué recibe, dónde corre cada pieza, cuánto cuesta, cómo entra cada persona, cómo se conecta el teléfono, cómo se cargan los datos y cómo se opera y mantiene. Al final hay una tabla con qué está operativo, qué está simulado, qué requiere configuración y qué falta integrar.

Documentos relacionados: `docs/piloto-en-terreno.md` (qué falta para validar en terreno: dueño, etapas, tareas pendientes y cómo se mide), `docs/activacion.md` (pasos de activación, pausa y reversión), `docs/acceso.md` (Cloudflare Access y enlaces firmados), `docs/mensajeria.md` (SMS y WhatsApp con Twilio), `docs/integracion-real.md` (de dónde salen los datos de una empresa real), `docs/robustez.md` y `docs/trazabilidad.md`.

## 1. La respuesta corta

**Sí, el lunes se puede empezar, en modo observación.** El agente atiende y registra los casos. Nada sale a clientes, técnicos ni constructora sin que una persona lo revise. El piloto con salidas reales se habilita edificio por edificio cuando la telefonía y los canales estén probados. `/gobernanza` muestra los modos Demo y Producción; observación y piloto se activan con la API (`docs/activacion.md`, sección 1).

Esto vale para instalar, cargar los datos y probar. Antes de atender llamadas de clientes reales faltan tareas de código y requisitos legales (exigir el acceso por rol, el aviso de grabación, una cola para los casos sin visita, el contrato y el tratamiento de datos): están en `docs/piloto-en-terreno.md`, con su esfuerzo. La demo usa solo datos ficticios.

| Cuándo        | Quién              | Qué                                                                                                                                   | Resultado                                          |
| ------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Jueves        | Nosotros           | `pnpm run alta -- <id> "Nombre"` y despliegue de su Worker (sección 9)                                                                | URL propia, datos aislados                         |
| Jueves        | La inmobiliaria    | Planillas de proyectos, equipo, subcontratos y unidades (sección 6); lista de correos y roles                                         | Archivos CSV                                       |
| Viernes       | Nosotros con su TI | Cloudflare Access con su Google Workspace o Microsoft 365 y los roles (`docs/acceso.md`)                                              | Cada persona entra con su cuenta y ve lo de su rol |
| Viernes       | La inmobiliaria    | Importa los CSV en `/activacion` y corrige lo que el validador marque fila por fila                                                   | Catálogo propio vigente                            |
| Viernes       | Nosotros           | Agente de voz con su nombre y su voz (`pnpm run agente -- --cliente <id>`); el aviso de grabación hay que agregarlo al primer mensaje | Agente listo en `/llamada`                         |
| Lunes, mañana | La inmobiliaria    | Desvío de su número actual al número del agente, primero «si no contesta» (sección 5)                                                 | Las llamadas que no se atienden llegan al agente   |
| Lunes         | Jefatura           | Pasa a **observación** con la API (`docs/activacion.md`)                                                                              | El agente registra; nada sale                      |
| Semana 1      | Ejecutivos         | Revisan cada caso en `/constructora`, `/incidentes`, `/chat` y «Por contactar»                                                        | Validación con casos reales                        |
| Semana 2 o 3  | Jefatura           | Prueba de canales con un destinatario interno; marca la telefonía como verificada; **piloto** con un edificio                         | Primeros avisos reales                             |

Lo que la inmobiliaria **no** tiene que cambiar: su número de teléfono, su ERP o CRM, su planilla de entregas, su correo ni la forma en que la constructora recibe solicitudes.

## 2. Qué recibe la inmobiliaria

- **Un agente de voz** con su nombre, que atiende en su número (por desvío o en un número nuevo). Se identifica como asistente virtual, registra el caso, orienta con el manual y no promete plazos, cobertura ni compensaciones. El aviso de grabación todavía no está en su primer mensaje (sección 10). Ante una crisis da los números de emergencia, corta y alerta a la jefatura; una llamada de troleo, en círculos o en silencio recibe dos avisos y se corta a la tercera. En `/llamada` el servidor revisa esto en cada frase: la crisis, la repetición y el silencio, con reglas fijas; el troleo, con Claude Sonnet (sin la clave de Anthropic, también con reglas). Una llamada telefónica entra directo a ElevenLabs: ahí la crisis depende de la tool `alerta_crisis` del agente y de la revisión de la transcripción al colgar, y el troleo, del prompt y de los cortes de ElevenLabs por duración y silencio.
- **Una aplicación web propia** (`https://postventa-<id>.<subdominio>.workers.dev` o un subdominio suyo). Tiene:
  - la bandeja de casos y la agenda (`/agenda`);
  - la bandeja de la constructora (`/constructora`);
  - incidentes de edificio (`/incidentes`);
  - chat con clientes, técnicos y constructora, con fotos revisadas (`/chat`);
  - indicadores en JSON (`GET /api/panel`); la pantalla `/panel` todavía no los dibuja;
  - la traza de cada caso con tiempos y costos (`/traza`);
  - el historial de llamadas con su transcripción y el control de las conversaciones (`/conversaciones`);
  - los controles de activación (`/gobernanza`, `/activacion`).
- **Acceso por rol** con las cuentas que ya usan: ejecutivo, jefatura, constructora, administración y técnico. Clientes y subcontratistas no necesitan cuenta: reciben enlaces firmados que vencen.
- **Sus datos aislados**: un Worker, un Durable Object y una base D1 propios por inmobiliaria. Ninguna consulta cruza datos entre clientes.
- **Instalación, documentación y soporte** (sección 10).

## 3. Arquitectura

```mermaid
flowchart LR
  subgraph Personas
    C[Cliente propietario]
    E[Ejecutivo / jefatura]
    K[Constructora]
    T[Técnico o subcontratista]
  end
  subgraph Telefonía
    N[Número actual de la inmobiliaria] -- desvío **61* / **21* --> TW[Número Twilio o troncal SIP]
  end
  subgraph ElevenLabs
    A[Agente de voz<br/>LLM configurable]
    AT[Agente que llama al técnico]
  end
  subgraph Cloudflare
    AC[Cloudflare Access<br/>SSO por rol]
    W[Worker postventa-id<br/>páginas, /tools, webhooks]
    DO[(Durable Object SQLite<br/>casos, agenda, traza, reglas)]
    D1[(D1<br/>edificios, permisos, protocolos, llamadas)]
  end
  AN[API de Anthropic<br/>ficha en vivo, juez de troleo y revisión de fotos]
  TS[Twilio SMS / WhatsApp]

  C -- llama --> N
  TW --> A
  A -- tools con secreto --> W
  W --> DO
  DO --> D1
  W -- frases y fotos --> AN
  W -- avisos --> TS --> C
  C -- responde por WhatsApp/SMS --> TS -- webhook firmado --> W
  E --> AC --> W
  K --> AC
  T -- enlace firmado --> W
  W -- llamada saliente --> AT --> T
  A -- webhook post-llamada firmado --> W
```

**Dónde se guarda cada dato**

| Dato                                                                         | Dónde                                                                                                                                  | Retención                                                                                                                                                                                                                                  | Quién lo ve                               |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Casos, visitas, incidentes, solicitudes, tareas, reglas, traza, chat y fotos | Durable Object (SQLite) de la cuenta Cloudflare de la inmobiliaria o la nuestra (decisión de contrato)                                 | Sin purga automática (se propone conservar mientras dure la garantía del caso). Tareas, bandeja y chat guardan solo los últimos registros (200, 80 y 200 por conversación). Cloudflare permite recuperar a un punto de los últimos 30 días | Según rol (Access)                        |
| Audio y transcripción de la llamada                                          | ElevenLabs                                                                                                                             | Configurable por agente (`retention_days`; sin confirmar en su página oficial: 2 años por defecto). `scripts/crear-agente.mjs` no lo fija                                                                                                  | Jefatura en ElevenLabs                    |
| Mensajes SMS y WhatsApp                                                      | Twilio (registro del envío)                                                                                                            | Política de Twilio                                                                                                                                                                                                                         | TI                                        |
| Foto enviada a revisión                                                      | API de Anthropic, solo para la revisión                                                                                                | Política de la API de Anthropic                                                                                                                                                                                                            | Nadie más                                 |
| Conversación de `/llamada` enviada a Claude                                  | API de Anthropic, con cada frase (las últimas 40 para la ficha en vivo, 30 para el juez de troleo), solo si existe `ANTHROPIC_API_KEY` | Política de la API de Anthropic                                                                                                                                                                                                            | Nadie más                                 |
| Catálogo (proyectos, equipo, subcontratos, unidades)                         | Durable Object, versionado por importación                                                                                             | Hasta la próxima importación (las versiones quedan)                                                                                                                                                                                        | Jefatura y ejecutivos                     |
| Edificios, departamentos, permisos y protocolos de la llamada                | D1 de la misma cuenta                                                                                                                  | Hasta que la jefatura los cambie; sobrevive al reinicio del demo                                                                                                                                                                           | Jefatura                                  |
| Historial de llamadas con la transcripción completa                          | D1 de la misma cuenta (tabla `llamadas`)                                                                                               | Sin purga automática: hay que definirla; sobrevive al reinicio del demo                                                                                                                                                                    | Jefatura y ejecutivos (`/conversaciones`) |

ElevenLabs (y el proveedor del modelo del agente que se configure en `LLM`), Twilio, Anthropic y Cloudflare procesan datos por cuenta de la inmobiliaria: hacen falta sus acuerdos de tratamiento de datos (DPA). Con `ANTHROPIC_API_KEY`, Anthropic recibe la conversación de `/llamada` y las fotos del chat. Ver la sección 10.

## 4. Infraestructura y costos

Precios publicados, consultados en diciembre de 2026, en dólares y sin IVA. Las cifras marcadas «sin confirmar» salieron de terceros: verificarlas antes de cotizar.

| Servicio                             | Para qué                                 | Precio                                                                                                                             |
| ------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare Workers Paid              | Worker, Durable Object (SQLite), alarmas | US$5/mes por cuenta. Incluye 10 M solicitudes y 30 M ms de CPU; DO: 1 M solicitudes, 400.000 GB-s y 5 GB de SQLite                 |
| Cloudflare Access                    | Inicio de sesión por rol                 | Gratis hasta 50 usuarios; luego US$7 por usuario al mes                                                                            |
| ElevenLabs Agents                    | Voz del agente                           | US$0,08 por minuto. Planes: Creator US$22 (275 min), Pro US$99 (1.238 min), Scale US$299 (3.738 min)                               |
| LLM del agente (`LLM`)               | Lo que «piensa» el agente                | Aparte de los minutos. Sin confirmar: US$0,005 a 0,045 por minuto                                                                  |
| Twilio, número local chileno         | Recibir llamadas                         | US$7/mes más US$0,0107 por minuto entrante. Exige documentos de la empresa en Chile                                                |
| Twilio SMS                           | Avisos                                   | US$0,0797 por SMS a Chile                                                                                                          |
| WhatsApp vía Twilio                  | Avisos y conversación                    | US$0,005 de Twilio por mensaje, más la tarifa de Meta. Sin confirmar: utility US$0,02; service gratis dentro de la ventana de 24 h |
| API de Anthropic (Claude Sonnet 5.5) | Juez de troleo y revisión de fotos       | US$2 por millón de tokens de entrada y US$10 por millón de salida; una foto de 1000×1000 son unos 1.300 tokens                     |
| API de Anthropic (Claude Haiku 5.5)  | Ficha en vivo de la llamada              | US$0,10 por millón de tokens de entrada y US$0,50 por millón de salida                                                             |

El modelo del agente se fija con `LLM` en el `.env` con que se crea el agente (`scripts/crear-agente.mjs`). `.env.example`, y el `.env` que deja `pnpm run alta`, proponen `claude-sonnet-5-5`; si `LLM` falta, el script usa `gpt-4.1-mini`. Con `ANTHROPIC_API_KEY`, Claude corre con la clave propia; sin ella, el modelo es uno de los incluidos en ElevenLabs. La tabla de precios de la traza (`src/dominio/costos.ts`) trae por defecto los de Claude Sonnet 5.5: con otro modelo hay que ajustarla con `PRECIOS` para que el costo por caso sea correcto.

**Estimación para una inmobiliaria mediana** (300 llamadas de 4 minutos, 600 SMS, 400 WhatsApp, 200 fotos y 15 usuarios al mes):

| Rubro                                                                              | US$/mes                     |
| ---------------------------------------------------------------------------------- | --------------------------- |
| ElevenLabs Pro                                                                     | 99                          |
| LLM del agente (supuesto, rango 6 a 54)                                            | 24                          |
| Número Twilio y voz entrante                                                       | 20                          |
| SMS                                                                                | 48                          |
| WhatsApp (Twilio y Meta; supuesto: la mitad de los mensajes con plantilla utility) | 6                           |
| Fotos con Claude                                                                   | 1,4                         |
| Cloudflare (Access gratis hasta 50 usuarios)                                       | 5                           |
| **Total**                                                                          | **≈ 203** (rango 180 a 250) |

Es una estimación con precios de lista, no una cotización. El total es la suma de los rubros (203,4); solo el supuesto del LLM lo mueve entre 185 y 233. Los minutos de voz y los SMS son lo que más pesa. Pasar avisos de SMS a WhatsApp baja el costo. Una inmobiliaria más con el mismo volumen suma casi lo mismo, salvo los US$5 de Cloudflare, que son por cuenta. Cada conversación tiene un tope de gasto estimado (regla `limites_conversacion`, `costo_max_usd`), que cuenta solo los minutos de voz, y cada caso muestra su costo en `/traza`.

**La tabla no incluye la ficha en vivo ni el juez de troleo.** La estimación supone llamadas por teléfono, y esas dos piezas corren solo en `/llamada`, con cada frase. Si las llamadas entraran por `/llamada`, el juez costaría unos US$0,005 por frase de la persona (`docs/trazabilidad.md`, sección 4). Con 300 llamadas al mes, son US$1,5 por cada frase que diga la persona en una llamada. Un ejemplo, no una medición: con las 7 frases del guion de `/llamada?prueba`, 300 × 7 × 0,005 = US$10,5 al mes. Cada actualización de la ficha (corre también con las frases del agente), con los mismos tokens, cuesta 20 veces menos con los precios de Haiku. El costo del juez todavía no aparece en `/traza`.

## 5. Telefonía y comunicación

**El número.** Tres caminos, de más simple a más completo:

1. **Desvío desde el número actual (recomendado para el lunes).** La inmobiliaria mantiene su número. Desvía al número del agente con `**61*<número>#` (si no contesta) o `**21*<número>#` (siempre). Anula con `##61#` o `##21#`. Movistar y Claro confirman estos códigos; en una central telefónica (PBX), el desvío lo configura su proveedor. Partir con «si no contesta» deja a las personas atendiendo como siempre, y el agente toma lo que se pierde.
2. **Número chileno de Twilio importado en ElevenLabs** (integración nativa: _Phone numbers → Import → From Twilio_). Twilio exige documentos de la empresa y domicilio en Chile, así que conviene iniciarlo días antes. El mismo número sirve para la llamada saliente al técnico.
3. **Troncal SIP** con un operador (Entel, MegaCall, Central IP) o con Telnyx, apuntada a `sip.rtc.elevenlabs.io` (TLS 5061, G.711 o G.722). Sirve a quien ya tiene contrato de troncal o central IP.

**Si el agente no responde**, el desvío «si no contesta» y la _fallback URL_ del número en Twilio devuelven la llamada a una persona o a un mensaje grabado (`docs/integracion-real.md`, sección 3).

**WhatsApp y SMS.** Los avisos salen por Twilio cuando la inmobiliaria lo configura: SMS y WhatsApp con plantillas aprobadas por Meta (`docs/mensajeria.md`). Las respuestas entran al chat del caso por un webhook firmado. WhatsApp exige verificar la empresa en Meta y aprobar las plantillas, lo que toma días o semanas. Mientras tanto, los avisos van por SMS o quedan en la cola manual. ElevenLabs también ofrece WhatsApp directo para el agente (mensajes y llamadas), pero su documentación no dice si está en beta; queda como alternativa a evaluar.

**Correo.** Hoy no hay proveedor de correo conectado: las órdenes y los `.ics` se descargan desde la app o se reenvían a mano (sección 12).

## 6. Incorporación de la información

Los datos entran por `/activacion`, en CSV con coma o punto y coma (se exporta desde Excel o Google Sheets). Cada archivo se valida fila por fila y contra lo ya cargado. Si una fila falla, no se guarda nada y sigue vigente la versión anterior, y el error queda a la vista con su número de fila. Cada importación es una versión, con quién la hizo y cuándo.

| Orden | Archivo                     | Columnas                                                                                                                                                                         | Para qué                                                                                         |
| ----- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1     | `proyectos`                 | proyecto, direccion, constructora, contacto_constructora, telefono_constructora, recepcion, entrega                                                                              | Proyectos válidos, dirección para el técnico, plazos de garantía desde la recepción y la entrega |
| 2     | `equipo`                    | id, nombre, cargo, especialidades (`humedad\|filtracion\|…`), dias (`1\|2\|3\|4\|5`), rol (`tecnico` o `jefatura`), empresa (opcional: vacía = equipo propio), correo (opcional) | A quién se asigna cada caso; agenda propia automática                                            |
| 3     | `subcontratos`              | proyecto, partida, empresa, contacto, telefono, tecnico_id (opcional), hasta (opcional)                                                                                          | Quién responde por cada partida y hasta cuándo                                                   |
| 4     | `unidades`                  | proyecto, torre, unidad, entrega (opcional)                                                                                                                                      | Unidades válidas; la entrega propia de cada unidad si difiere de la del proyecto                 |
| 5     | `contactos`                 | proyecto, unidad, destino, canal, autorizado                                                                                                                                     | Contactos autorizados para avisos preventivos                                                    |
| 6     | `conexiones`                | id, proyecto, torre, recinto, instalacion, unidades, validada_por, fecha                                                                                                         | Qué departamentos comparten montante (contacto preventivo)                                       |
| 7     | `responsables` y `turnos`   | proyecto, rol, nombre, destino / rol, nombre, destino, desde, hasta                                                                                                              | Guardia y respaldo para emergencias de gas                                                       |
| 8     | `preferencias` y `mudanzas` | proyecto, unidad, canal, horario / proyecto, unidad, fecha, tipo                                                                                                                 | Canal y horario preferido; mudanzas que mueven visitas                                           |

Con los archivos 1 a 4 cargados (`subcontratos` es opcional: sin él responde la constructora) y fuera del modo demo, el agente valida proyectos y unidades, decide la garantía por partida y elige a quién llamar con esos datos. `/activacion` dice con qué catálogo trabaja. Fuera del modo demo, los edificios y departamentos también se pueden crear a mano en el mantenedor de `/gobernanza` (se guardan en D1). Si hay edificios ahí, los proyectos, las direcciones y las unidades salen de D1 y no del CSV; el equipo y la garantía siguen saliendo de lo importado, por nombre de proyecto, así que los nombres tienen que calzar (`src/dominio/edificios.ts`). Las **partidas y los plazos de garantía** (art. 18 de la LGUC) vienen del sistema. El **manual de uso y mantención** que consulta el agente es hoy una base genérica por tema (humedad, electricidad, instalaciones, terminaciones). El manual propio de cada proyecto queda pendiente (sección 12).

**Un proyecto nuevo** es una fila más en `proyectos`, sus `unidades` y sus `subcontratos`: se vuelve a importar y queda vigente al instante, sin despliegue.

## 7. Integración con lo que ya usan

- **ERP, CRM o planilla de entregas.** Basta exportarlos a CSV con las columnas de la sección 6. No hay que cambiar de sistema ni de proceso. La sincronización automática nocturna (una API, Google Sheets o un archivo en un bucket) es el paso siguiente (sección 12).
- **Calendarios.** Cada visita genera un `.ics` que actualiza el evento en vez de duplicarlo. Sirve con Gmail, Outlook o Apple sin instalar nada.
- **Constructora.** Recibe una solicitud justificada en su bandeja (`/constructora`, con su cuenta) y puede aceptar, pedir antecedentes o declinar. En la demo esa aceptación es simulada: el sistema acepta al instante y lo deja en la traza. Fuera de la demo decide una persona de la constructora. Además tiene el reporte `/api/reporte.csv` sin datos personales.
- **Correo y teléfono de los ejecutivos.** Siguen igual. El agente no reemplaza a nadie: toma lo que no se alcanza a atender y deja todo registrado.

## 8. Operación diaria

| Quién                       | Dónde                                                                | Qué hace                                                                                                                                                                                                                                                                             |
| --------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ejecutivo de postventa      | `/agenda` («Por contactar»), `/constructora`, `/incidentes`, `/chat` | Revisa los casos nuevos y responde a quien pidió una persona. Sigue las solicitudes a la constructora y aprueba o descarta contactos preventivos. Toma el chat cuando hace falta                                                                                                     |
| Jefatura de postventa       | `/conversaciones`, `/traza`, `/gobernanza`, `/api/panel`             | Lee los indicadores (con numerador y denominador, hoy solo en JSON), el historial de llamadas y las conversaciones que el guardián o los protocolos cortaron o derivaron, con los costos. Atiende las alertas de crisis. Pausa todo o un caso. Publica reglas versionadas con motivo |
| Constructora                | `/constructora`                                                      | Acepta, pide antecedentes o declina cada solicitud                                                                                                                                                                                                                                   |
| Técnico o subcontratista    | Enlace firmado a su ficha y su chat                                  | Ve la orden y manda fotos del informe; confirma la hora por teléfono con el agente                                                                                                                                                                                                   |
| Administración del edificio | `/incidentes`                                                        | Confirma conexiones y acusa alertas de gas                                                                                                                                                                                                                                           |

**Supervisar al agente.** Cada acción del agente pasa por el guardián, que aplica topes de duración, acciones, ráfagas, datos inválidos, fallas y gasto. Todo queda en `/traza` y `/conversaciones` con la regla y la versión que aplicó. Una emergencia nunca se bloquea. Cerrar la llamada no cierra el reclamo: lo pendiente queda como tarea con responsable.

**Intervenir.**

- La pausa global (jefatura) o por caso (ejecutivo) detiene toda salida y retiene los envíos programados.
- Volver a Demo (en `/gobernanza`) o a observación (con la API) bloquea todo lo que saldría.
- La única salida que no se detiene con una pausa ni en observación es la alerta interna de crisis a la jefatura (`decidirSalida`, `src/dominio/salida.ts`).
- Un ejecutivo puede responder en el chat del caso en cualquier momento.

**Quién es el dueño y quién administra.** La dueña del agente dentro de la inmobiliaria es la jefatura de postventa: responde por lo que el agente dice y decide cada cambio de etapa. En el sistema, por defecto solo ella cambia el modo, pausa todo, reanuda, publica reglas y edita permisos, protocolos y edificios (tabla `PERMISOS`, `src/dominio/gobernanza.ts`; se edita en `/gobernanza` y la jefatura nunca pierde `editar_permisos`). Las importaciones las hace ella o un ejecutivo. TI administra Access, secretos y el número, con nuestro soporte.

## 9. Una inmobiliaria nueva sin tocar el código

Cada inmobiliaria tiene **su propia instalación**: un Worker `postventa-<id>` con su Durable Object, su agente de ElevenLabs y sus secretos. Comparten el mismo código y se actualizan juntas. Así los datos no se mezclan, cada cliente puede tener la cuenta de Cloudflare a su nombre y un problema de uno no afecta a otro.

```bash
pnpm run alta -- altamira "Inmobiliaria Altamira" Javi
```

Crea `clientes/altamira/wrangler.jsonc` y `clientes/altamira/.env`, que no se suben a git, con un `TOOLS_SECRET` nuevo. Después:

```bash
grep '^TOOLS_SECRET=' clientes/altamira/.env | cut -d= -f2 | pnpm exec wrangler secret put TOOLS_SECRET --config clientes/altamira/wrangler.jsonc
```

Antes del primer despliegue hay que crear la base D1 de esa inmobiliaria, poner su `database_id` en `clientes/altamira/wrangler.jsonc` y aplicar las migraciones de `migraciones/` (los comandos están en el comentario de `wrangler.example.jsonc`). `pnpm run alta` no hace este paso: el archivo que crea trae el `database_id` de relleno del ejemplo.

```bash
pnpm exec wrangler deploy --config clientes/altamira/wrangler.jsonc
```

```bash
pnpm run agente -- --cliente altamira
```

Los ids del agente (`clientes/altamira/.agente.json`) van en `AGENT_ID` y `TECNICO_AGENT_ID` de su `wrangler.jsonc`, y se despliega otra vez. Luego se configuran Access (`docs/acceso.md`), el número (sección 5) y la carga de datos (sección 6). Ninguno de estos pasos cambia el código.

Con muchos clientes (unas 20 o más), conviene pasar a un solo Worker con un Durable Object por inmobiliaria (`idFromName(id)`), resuelto por subdominio. El dominio ya recibe todo por parámetro, así que el cambio se limita al enrutamiento (sección 12).

## 10. Mantenimiento

**Actualizaciones.** Se prueba con `pnpm run check` y en `pnpm run dev`, y se despliega cliente por cliente con `pnpm exec wrangler deploy --config clientes/<id>/wrangler.jsonc`. Si algo sale mal, `pnpm exec wrangler rollback --config …` vuelve a la versión anterior en segundos. Los cambios de prompt se publican con `pnpm run agente -- --cliente <id>`. Las reglas de negocio (topes, plazos) no requieren despliegue: la jefatura las publica en `/gobernanza` y puede restaurar la versión anterior.

**Respaldos y recuperación.**

- Cloudflare guarda la recuperación a un punto en el tiempo de los últimos **30 días** para los Durable Objects con SQLite (`getBookmarkForTime` y `onNextSessionRestoreBookmark`). El código todavía no llama a esas funciones: recuperar exige hoy un cambio de código con nuestro soporte; la ruta y la pantalla quedan pendientes.
- La jefatura descarga además un respaldo completo del Durable Object en JSON con `GET /api/respaldo` (formato `atalaya-respaldo-v1`). Se recomienda guardarlo cada semana fuera de Cloudflare. No incluye lo que vive en D1 (edificios, departamentos, permisos, protocolos e historial de llamadas): eso se respalda aparte, con las herramientas de D1 de Cloudflare.
- Los catálogos se pueden volver a importar desde sus CSV.

**Disponibilidad.** `GET /salud` responde sin datos personales: modo, catálogo, pausa global y próxima tarea. Se conecta a un monitor externo (Cloudflare Health Checks, UptimeRobot o similar) que avise si deja de responder. Si cae una pieza:

| Falla                    | Qué pasa                                                                                                                                                                        | Qué se hace                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ElevenLabs no responde   | El desvío «si no contesta» o la _fallback URL_ devuelve la llamada a una persona                                                                                                | Avisar a jefatura; revisar el estado de ElevenLabs                     |
| El Worker falla una tool | El agente no inventa folio, ofrece una persona y tras tres fallas el guardián lo deriva. Si una tool falla en varias conversaciones, entra en modo degradado y avisa a jefatura | `/conversaciones` y `/traza`; `wrangler rollback` si fue un despliegue |
| Twilio no envía          | El aviso queda en la cola manual con el motivo; nunca cuenta como enviado                                                                                                       | El ejecutivo lo gestiona a mano                                        |
| Anthropic no responde    | La foto queda «sin validar» para revisión humana, la ficha en vivo queda con lo confirmado y el troleo se revisa con reglas fijas                                               | Nada urgente                                                           |
| Datos mal importados     | El validador rechaza el archivo completo y sigue la versión anterior                                                                                                            | Corregir las filas marcadas                                            |

**Seguridad.**

- Hay cuatro protecciones de acceso:
  - Access por rol para el personal.
  - Enlaces firmados que vencen para quien no tiene cuenta.
  - Secreto compartido en las tools del agente (comparación en tiempo constante).
  - Firma HMAC en los webhooks de ElevenLabs y Twilio.
- Los secretos se guardan con `wrangler secret put`, nunca en el repositorio, y se rotan con el mismo comando.
- Fuera del modo demo, el reinicio está deshabilitado.
- El guardián neutraliza las órdenes escondidas en lo que dice la persona.

**Datos personales (Ley 19.628 y Ley 21.719).** Hoy rige la Ley 19.628. La Ley 21.719 iba a entrar en vigencia el 1 de diciembre de 2026, pero la Ley 21.855 (Diario Oficial, 23-11-2026) la postergó al **15 de octubre de 2027** (texto en LeyChile, consultado el 19-12-2026). Conviene operar desde ya como pide la 21.719. La demo usa solo datos ficticios, y ningún abogado ha revisado lo que sigue: hace falta revisión jurídica antes de un piloto. Antes de usar datos reales:

- política aprobada de acceso y conservación, con el plazo y la purga de las transcripciones que quedan en D1;
- aviso al inicio de la llamada (asistente virtual, grabación y finalidad);
- contratos de encargo (DPA) con ElevenLabs, el proveedor del modelo del agente si es otro, Twilio, Anthropic y Cloudflare;
- procedimiento de notificación de brechas.

La lista de requisitos de `/activacion` lo deja como pendiente hasta que alguien lo verifique.

**Soporte.**

- **Nivel 1:** la jefatura de la inmobiliaria (pausas, reglas, importaciones).
- **Nivel 2:** nosotros (configuración, número, Access, recuperación).
- **Nivel 3:** los proveedores.

Se recomienda un canal de soporte con respuesta en horario hábil, y un contacto de emergencia para caídas del agente.

## 11. Requisitos para partir

- Cuenta de Cloudflare con Workers Paid, a nombre de la inmobiliaria o nuestra, y su dominio si quieren un subdominio propio.
- Cuenta de ElevenLabs (plan Pro o superior según el volumen) y la voz elegida.
- El modelo del agente (`LLM`): uno de los incluidos en ElevenLabs o, con una clave de la API de Anthropic, Claude con la clave propia (sección 4).
- Para la ficha en vivo, el juez de troleo y la revisión de fotos: una clave de la API de Anthropic, guardada en el Worker como secreto `ANTHROPIC_API_KEY`. Sin ella, la ficha queda con lo confirmado, el troleo se revisa con reglas fijas y la foto queda «sin validar».
- Para avisos reales: cuenta de Twilio con número chileno o Messaging Service, y para WhatsApp, la empresa verificada en Meta con plantillas aprobadas.
- Google Workspace o Microsoft 365 para Access (sin ellos, Access envía un código por correo).
- Las planillas de la sección 6 y la lista de correos con su rol.
- Una persona de jefatura que apruebe cada cambio de modo.

## 12. Estado: qué funciona, qué es simulado, qué falta

| Pieza                                                                            | Estado                                           | Detalle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agente de voz con guardián, sin promesas, emergencias y cierre con motivo        | **Operativo**                                    | Desplegado con ElevenLabs; probado con `/llamada?prueba` y en navegador. Toda llamada de la demo entra por `/llamada`, que pasa cada frase por los protocolos de la llamada                                                                                                                                                                                                                                                                                                                         |
| Historial de llamadas en D1                                                      | **Operativo**                                    | Cada llamada con su transcripción, en `/conversaciones` y en «Anteriores» de `/agenda`. Sin purga automática                                                                                                                                                                                                                                                                                                                                                                                        |
| Aviso de grabación al inicio de la llamada                                       | **Pendiente**                                    | El primer mensaje (`scripts/crear-agente.mjs`) presenta al agente como asistente virtual, sin avisar la grabación                                                                                                                                                                                                                                                                                                                                                                                   |
| Filtro, bandeja de la constructora, incidentes, contacto preventivo, ruta de gas | **Operativo**                                    | Con datos ficticios y con el catálogo importado                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Modos, pausas, reglas versionadas, permisos y protocolos de la llamada           | **Operativo**                                    | `/gobernanza`. Observación y piloto se activan solo por la API. El cambio de modo no exige los requisitos de `/activacion`: revisarlos antes de cada paso es tarea de la jefatura                                                                                                                                                                                                                                                                                                                   |
| Catálogo propio por CSV (proyectos, equipo, subcontratos, unidades)              | **Operativo**                                    | Fuera del modo demo el agente trabaja con él. Si hay edificios en el mantenedor de `/gobernanza` (D1), los proyectos y las unidades salen de ahí (sección 6)                                                                                                                                                                                                                                                                                                                                        |
| Chat con fotos revisadas por Claude                                              | **Operativo**                                    | Solo con el secreto `ANTHROPIC_API_KEY`; sin él la foto queda «sin validar». Revisión probada en el Worker desplegado; el resultado es una sugerencia para revisión humana                                                                                                                                                                                                                                                                                                                          |
| Ficha en vivo (Claude Haiku) y juez de troleo (Claude Sonnet)                    | **Operativo**                                    | Solo en `/llamada` y con `ANTHROPIC_API_KEY`; no corren en una llamada telefónica. Las pruebas automáticas usan un Claude simulado (`test/notas-claude.test.ts`, `test/juez-llamada.test.ts`)                                                                                                                                                                                                                                                                                                       |
| Aviso de mantención y garantía por vencer                                        | **Operativo**                                    | En `/proactivo`, con reloj de prueba: calcula qué garantías vencen y qué mantenciones tocan, deja una campaña por edificio y mes y registra la aprobación de la jefatura. El aviso no se envía solo: la aprobación todavía no dispara ningún envío                                                                                                                                                                                                                                                  |
| Contacto 48 horas después de una mudanza | **Pendiente** | En `/proactivo`, con reloj de prueba, se decide si corresponde contactar y queda la tarea `llamada_mudanza`. Ningún proceso hace todavía la llamada ni manda el mensaje |
| Expediente de recupero por caso                                                  | **Operativo**                                    | `/expediente/REC-…` (imprimible, `.md` y `.json`); con Access, solo para ejecutivo y jefatura. No envía nada. La tabla de costos y los contratos de retención son los del demo (`src/datos/retenciones.ts`): todavía no se importan                                                                                                                                                                                                                                                                 |
| Lecciones de los cierres                                                         | **Operativo**                                    | Cada cierre deja una lección. Un reclamo nuevo se compara con los cierres parecidos y el antecedente va a la ficha del técnico, a la traza y a `/cierre`. No cambia la decisión de garantía ni lo que dice el agente                                                                                                                                                                                                                                                                                |
| `/salud` y respaldo JSON                                                         | **Operativo**                                    | El respaldo cubre el Durable Object, no D1. La recuperación a un punto en el tiempo todavía no tiene ruta (sección 10)                                                                                                                                                                                                                                                                                                                                                                              |
| Alta de una inmobiliaria nueva (`pnpm run alta`, `--cliente`)                    | **Operativo**                                    | Sin cambios de código. La base D1 de cada cliente se crea a mano (sección 9)                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Acceso por rol con Cloudflare Access y enlaces firmados                          | **Requiere configuración**                       | Código listo y probado en local con Access activo; la firma del JWT está probada con claves propias, no con un Access real. Falta crear la aplicación de Access, sus rutas con bypass y `ACCESO_*` / `ENLACES_SECRET` (`docs/acceso.md`). Sin ellos, el rol se elige en la página, como en la demo. El sistema no obliga a configurarlo antes de salir del demo: `/activacion` lo marca bloqueado, pero el cambio de modo no lo exige. Falta el aislamiento por proyecto dentro de una inmobiliaria |
| SMS y WhatsApp por Twilio, con entrada al chat                                   | **Requiere configuración**                       | Adaptador y webhook `/webhooks/twilio` listos, probados con un Twilio simulado (nunca contra una cuenta real). Faltan la cuenta, el remitente, las plantillas y la prueba con un destinatario interno desde `/gobernanza` (`docs/mensajeria.md`). «Enviado» significa que Twilio lo aceptó: la confirmación de entrega (`StatusCallback`) está pendiente, y responder desde `/chat` por SMS o WhatsApp todavía no sale                                                                              |
| Número de teléfono real                                                          | **Requiere configuración**                       | Desvío o número importado en ElevenLabs (sección 5)                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Llamada saliente al técnico por teléfono                                         | **Simulado**                                     | Hoy suena en la página `/tecnico`. Requiere el número de Twilio en ElevenLabs y la llamada saliente por API                                                                                                                                                                                                                                                                                                                                                                                         |
| Aceptación de la constructora en modo demo                                       | **Simulado**                                     | El sistema acepta la solicitud al instante y la traza lo dice (`aceptarEnDemo`, `src/transporte/coordinador.ts`). Fuera del demo, una persona responde en `/constructora`; hasta que acepta, solo se anota la preferencia del residente                                                                                                                                                                                                                                                             |
| Envíos en modo demo                                                              | **Simulado**                                     | Quedan en la bandeja (`/api/bandeja`), con destinatarios ficticios                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Clima                                                                            | **Simulado**                                     | Escenarios de prueba; el adaptador real está apagado                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Correo saliente (órdenes, `.ics`, reportes)                                      | **Pendiente de integración**                     | Elegir proveedor (Cloudflare Email Service u otro)                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Sincronización automática con el ERP o la planilla                               | **Pendiente de integración**                     | Hoy por CSV; el siguiente paso es un Cron Trigger diario                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Manual de uso propio de cada proyecto                                            | **Pendiente de integración**                     | Hoy, base genérica por tema                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Pantalla para recuperar a un punto en el tiempo y para los derechos del titular  | **Pendiente**                                    | No hay ruta ni pantalla. Hoy: el respaldo JSON y la traza por caso; no se puede borrar un caso                                                                                                                                                                                                                                                                                                                                                                                                      |
| Pantalla de indicadores (`/panel`)                                               | **Pendiente**                                    | Los indicadores, los patrones y las retenciones se calculan y salen en JSON por `GET /api/panel` y `GET /api/patrones`. La página muestra cuatro rótulos con «~»                                                                                                                                                                                                                                                                                                                                    |
| Un solo Worker para muchas inmobiliarias                                         | **Pendiente** (solo con más de unos 20 clientes) | Hoy, una instalación por cliente                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Lo que falta para un piloto con casos reales (exigir el acceso por rol, una cola de revisión para los casos sin visita, el ingreso manual de casos, la purga de transcripciones, el contrato y el tratamiento de datos) está en `docs/piloto-en-terreno.md`, con su esfuerzo y su orden.

## 13. Riesgos y decisiones abiertas

- **Número chileno en Twilio:** exige documentos y puede tardar. El desvío desde el número actual permite partir sin esperarlo.
- **WhatsApp:** la verificación en Meta y las plantillas tardan días o semanas. El piloto puede partir con SMS.
- **Costo del LLM por minuto:** sin una tarifa oficial confirmada. Se mide o se estima en `/traza` desde el primer día, con los precios de `PRECIOS` (hay que alinearlos con el modelo configurado, sección 4). El tope por conversación cuenta solo los minutos de voz: limita la duración, no mide el gasto del LLM.
- **Ley 21.719:** rige desde el 15-10-2027 (Ley 21.855). Revisar con asesoría legal los deberes que agrega (registro de tratamientos, notificación de brechas, transferencias internacionales) antes de operar con datos reales.
- **De quién es la cuenta de Cloudflare y de ElevenLabs:** se recomienda que sea de la inmobiliaria, con acceso de soporte para nosotros. Así los datos y los contratos con los proveedores quedan a su nombre.

## 14. Mejoras propuestas

Aparecieron al rediseñar las pantallas. Cambian el comportamiento del sistema, así que quedan aquí para decidirlas aparte.

| Qué pasa hoy                                                                                                                | Propuesta                                                             |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Con `/tecnico` abierto pero sin activar, el técnico cuenta como en línea: la llamada no suena y se pierde a los 15 segundos | Contarlo en línea solo después de «Activar teléfono»                  |
| El acuse de una alerta de gas queda en el incidente, pero no en la traza del reclamo                                        | Registrarlo también como evento de la traza, con la persona que acusó |
| El chat y la ficha de la visita muestran la categoría como se guarda, sin tildes («gasfiteria»)                             | Traducirla a su nombre visible al armar el texto                      |
