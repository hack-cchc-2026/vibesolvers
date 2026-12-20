# Declaración de estado inicial

Qué existía antes del Hack CChC 2026 y qué construyó el equipo durante el evento, para que el avance se pueda contrastar con evidencia (historial de git, pruebas y demo en vivo).

**La declaración formal es la que el equipo entrega a la Organización y al jurado según las bases, y no se publica.** Este archivo es público y la respalda con evidencia.

## Fechas que enmarcan el trabajo

- **Inicio del evento:** viernes 18 de diciembre de 2026, 16:00.
- **Primer commit del equipo:** 18/12, 21:22 (`6abb97a`), en un repositorio privado del equipo (su historia está en la rama `historia-repo-privado`, ver abajo).
- **Publicación en el repositorio del concurso:** 19/12, 00:46, de una sola vez. Por eso los cinco primeros commits del equipo en este repositorio (`7259904` a `472be4b`) tienen exactamente la misma hora: son el contenido del repositorio privado, ordenado por tema, no trabajo hecho en un minuto. Se comprueba con `git diff --stat origin/historia-repo-privado 472be4b`: solo cambian `.gitignore`, `README.md` y `wrangler.example.jsonc`.
- **Desde entonces** se trabaja en el repositorio público, en `main` o en ramas que se fusionan a `main`. Todo el proyecto vive en una carpeta propia: `JUPITE/` hasta el 19/12 y `ATALAYA/` desde que el equipo fijó el nombre definitivo (ver abajo).

El único commit anterior al evento en este repositorio (`25a946c`, 17/12 19:28) lo hizo la organización al crear el repositorio: un `README.md` de cinco líneas con el nombre del equipo y el track. No contiene código.

## Historia del repositorio privado (18 y 19 de diciembre)

La historia completa del repositorio privado está publicada en este mismo repositorio, en la rama [`historia-repo-privado`](../../../../commits/historia-repo-privado): 11 commits, del 18/12 21:22 al 19/12 00:33, con sus horas originales en git. Así cualquiera puede comprobar las horas:

```bash
git fetch origin historia-repo-privado
git log --format='%ad %s' --date=format:'%d/%m %H:%M' origin/historia-repo-privado
```

Para publicarla solo se sacó `wrangler.jsonc` (traía el id de la cuenta de Cloudflare) y se reemplazaron por marcadores los ids de los agentes de ElevenLabs y un correo; el resto quedó igual. Desde el 19/12 00:46 se trabaja en este repositorio.

## Historia en el repositorio del concurso

`git log` en este repositorio es la fuente de verdad. La tabla llega hasta `e5db368` (20/12 02:05); `main` tiene ahí 249 commits: 248 del equipo y el inicial de la organización. Para ver las horas:

```bash
git log main --reverse --format='%h %ad %s' --date=format:'%d/%m %H:%M'
```

| Fecha y hora        | Commits               | Qué se hizo                                                                                                                                                                                                           |
| ------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19/12 00:46         | `7259904` … `472be4b` | Publicación del trabajo del repositorio privado (agenda, Worker, pantallas, agentes de voz, README)                                                                                                                   |
| 19/12 00:57         | `4795786`             | La demo pasa a la carpeta `JUPITE/` (el repositorio lo comparten varias demos del equipo)                                                                                                                             |
| 19/12 00:58 – 00:59 | `901dd34` … `5af3a2e` | ESLint, Prettier, knip y `pnpm run check`; separación en capas (dominio, transporte, páginas, datos); pruebas de 30 a 49; `CLAUDE.md`                                                                                 |
| 19/12 01:05 – 01:36 | `697ac05` … `b28ddd6` | Documentación para el jurado (este archivo, README, lámina de valor, guion de la demo)                                                                                                                                |
| 19/12 01:07 – 01:21 | `7e37837` … `409eebb` | Cierre del ciclo: `/cierre`, quien fue a la visita confirma o corrige lo que dijo el agente, con auditoría                                                                                                            |
| 19/12 01:10 – 01:30 | `df24e7c` … `074f4dd` | Garantía legal por reglas (art. 18 LGUC): la IA extrae partida y señales; las reglas deciden plazo, vigencia, responsable y urgencia; el agente llama al subcontratista de la partida                                 |
| 19/12 01:10 – 01:28 | `6243145` … `b1eff2a` | Robustez: validación de teléfono y unidad, tools idempotentes, escrituras atómicas, reintentos, técnico sin respuesta y escalamiento, derivación a una persona, `docs/robustez.md`                                    |
| 19/12 01:17 – 01:20 | `0ece469` … `31a0f2f` | Panel de la constructora (`/panel`) con historial ficticio y decisiones sugeridas por reglas (la pantalla se vació a las 17:49, ver más abajo)                                                                        |
| 19/12 01:18 – 01:23 | `4fbe136` … `b37439b` | Manual del propietario: 58 fichas con fuente, búsqueda BM25, tool `consultar_manual` y página `/manual`                                                                                                               |
| 19/12 01:21 – 01:30 | `8d443c5` … `074f4dd` | Traza de decisiones con actor, regla, disparador y costo (`/traza`)                                                                                                                                                   |
| 19/12 01:32 – 01:34 | `68db6ee` … `27e7b38` | Encuesta del 1 al 7 al final de la llamada; orden de trabajo, invitación `.ics`, reporte CSV y bandeja de avisos                                                                                                      |
| 19/12 01:30 – 02:12 | `0308a9a` … `f098345` | AI Gateway opcional, `docs/integracion-real.md`, memoria de patrones por proyecto (`a8c2465`), retenciones por subcontrato (`585cfa2`) y ajustes del agente de voz                                                    |
| 19/12 01:52 – 09:49 | `2834331` … `b4b149c` | Kepler y Tierra, dos exploraciones de otras ideas, que se descartaron (ver [Otros trabajos](#otros-trabajos-del-equipo-en-este-repositorio))                                                                          |
| 19/12 10:36 – 12:05 | `4b9c39c` … `85ae285` | Reglas de garantía fieles al art. 18; gobernanza (modos, pausas, permisos y reglas versionadas); el agente no promete plazos; filtro y bandeja de la constructora                                                     |
| 19/12 12:07 – 12:38 | `337c75d` … `c8dbcd5` | Incidente de filtración y ruta de emergencia, activación por CSV, tiempos y costos en la traza, clima y mudanza, chat con fotos                                                                                       |
| 19/12 12:21         | `aba40fc`             | `herramientas/voz-chile/`, proyecto de apoyo fuera de la solución; se fusionó a `main` a las 16:50 (`31d2f0b`)                                                                                                        |
| 19/12 12:52 – 13:07 | `ac58bca` … `540cdf3` | Guardián de la conversación: topes sin IA, cierre de la llamada con motivo y lo que quedó pendiente                                                                                                                   |
| 19/12 13:45 – 14:34 | `98c9279` … `0bb32e3` | Catálogo por inmobiliaria y alta de un cliente, `/salud` y respaldo, acceso por rol con enlaces firmados, adaptador de Twilio                                                                                         |
| 19/12 14:54 – 14:58 | `cbebad7` … `7755805` | Avisos del demo en el chat; `JUPITE/` pasa a `ATALAYA/` (`6ed346e`); se eliminan Tierra y Kepler (`b8b1d98`)                                                                                                          |
| 19/12 15:39 – 16:46 | `585de03` … `d6beb1d` | Identidad visual y rediseño de las páginas                                                                                                                                                                            |
| 19/12 17:04         | `af7e198`             | `investigacion-comercial/`: reuniones simuladas con inmobiliarias ficticias, fuera de la solución                                                                                                                     |
| 19/12 17:36 – 18:49 | `5cb6afb` … `9ede8a2` | Nuevo sistema visual; modos Demo y Producción con edificios en D1 (`416b72f`, que también deja vacía la pantalla `/panel`); permisos editables y exigidos en el servidor; varias llamadas a la vez; `ARQUITECTURA.md` |
| 19/12 19:12 – 20:19 | `ffb2e02` … `8a377e2` | Protocolos de la llamada: crisis, troleo, repetición y silencio; historial de llamadas en D1 (`021b738`)                                                                                                              |
| 19/12 20:40 – 20:58 | `5639944` … `851cfab` | Plan de piloto en terreno; aviso de mantención y garantía por vencer, expediente de recupero y lecciones de los cierres (`1bf2690`)                                                                                   |
| 19/12 21:47 – 23:02 | `4a7addd` … `9f1875f` | Claude juzga el troleo y arma la ficha en vivo, que deja Workers AI (`cd90bc9`); en modo demo la constructora acepta al instante, simulado (`81aee92`); ajuste del silencio                                           |
| 20/12 02:02 – 02:05 | `7850858` … `e5db368` | Documentación contrastada con las bases v4 y con el código                                                                                                                                                            |

El 19/12 a las 14:55 el proyecto tomó su nombre definitivo, **ATALAYA**: la carpeta `JUPITE/` pasó a `ATALAYA/` con `git mv` (la historia de cada archivo sigue con `git log --follow`), y se eliminaron las carpetas `Tierra/` y `Kepler/`.

Las horas son las del autor de cada commit. Como se trabajó en paralelo, hay bloques que se traslapan y el orden de `git log` no siempre coincide con la hora.

Los 88 commits del 19/12 entre las 00:58 y las 05:33 cambiaron de hash una vez, porque se editó el mensaje de uno de ellos (`901dd34`). El contenido y las horas son los mismos: se comparó, commit por commit, con una copia local de la versión anterior.

## Lo que ya existía y se reutilizó (no es obra del equipo)

- **ElevenLabs (agentes de voz):** voz, reconocimiento de voz y turnos de la conversación, y su SDK de navegador (`@elevenlabs/client`), que `/llamada` y `/tecnico` cargan desde el CDN jsDelivr. El equipo escribió los prompts (`agent/`), las tools y el script que crea los agentes (`scripts/crear-agente.mjs`).
- **Modelo de lenguaje del agente de voz:** lo llama ElevenLabs y se elige con la variable `LLM`. Por defecto es `gpt-4.1-mini`, uno de los modelos incluidos en ElevenLabs. Con `LLM=claude-…` y una clave de Anthropic, es Claude; `.env.example` propone `claude-sonnet-5-5`.
- **Claude (API de Anthropic), opcional:** Sonnet 5.5 juzga el troleo en cada frase de `/llamada` y hace la revisión preliminar de las fotos del chat; Haiku 5.5 arma la ficha en vivo. Sin la clave, el troleo se revisa con reglas fijas, la foto queda «sin validar» y la ficha queda con lo que la persona confirmó.
- **Cloudflare:** Workers, Durable Objects (SQLite) y D1, donde corren el backend, la agenda, los edificios, los permisos y el historial de llamadas. Son opcionales Cloudflare Access (ingreso por rol) y AI Gateway (registro de costos del modelo). Workers AI, con un modelo de Mistral, armó la ficha en vivo hasta el 19/12 22:12 (`cd90bc9`); ya no se usa.
- **Twilio, opcional:** SMS y WhatsApp. Sin las variables `TWILIO_*` está apagado.
- **Open-Meteo:** pronóstico de lluvia. El adaptador está escrito y probado con respuestas simuladas, pero no está conectado: el clima usa lecturas de prueba.
- **ChatGPT (OpenAI):** generó la ilustración de la cordillera que usan la portada y la guía de marca. Lo dicen los metadatos C2PA de [`identidad/cordillera.png`](../identidad/cordillera.png).
- **Three.js** (desde jsDelivr), para el faro de la portada, y las tipografías **Geist y Geist Mono** (desde Google Fonts).
- **Herramientas de desarrollo** del `package.json`, de código abierto (licencias MIT, Apache 2.0 e ISC): TypeScript, Wrangler, ESLint, typescript-eslint, Prettier, knip y sus complementos. El Worker no tiene dependencias de ejecución.
- **Claude Code (Anthropic):** asistente de programación con que el equipo escribió buena parte del código y la documentación durante el evento; los commits lo indican con la línea `Co-Authored-By`.
- **Fuentes públicas de las 58 fichas del manual:** el _Manual de uso y mantención de la vivienda_ de la CChC (versión 2022 y 8.ª edición, de 2012), la Ley General de Urbanismo y Construcciones (LGUC) y su Ordenanza (OGUC). El texto de las fichas es propio, parafraseado, y cada una cita su documento; los enlaces están en [`src/conocimiento/tipos.ts`](../src/conocimiento/tipos.ts). Las reglas de garantía usan el art. 18 de la LGUC.

## Lo que construyó el equipo durante el evento

Todo el código de `ATALAYA/` (antes `JUPITE/`): el Worker y sus rutas (`src/index.ts`), el Durable Object con el estado de la operación, las tablas de D1 (`migraciones/`), las páginas, los prompts de los dos agentes de voz (`agent/`), las tools que llaman, los scripts, el modo de prueba que simula la llamada sin ElevenLabs (`/llamada?prueba`) y las pruebas.

Estas son las piezas principales. Salvo que se indique otra ruta, el código está en `src/dominio/` y las pruebas en `test/<nombre>.test.ts`:

| Pieza                                                                                                              | Código                                                          | Pruebas                                                                  |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Agenda, confirmación con el técnico o el subcontratista y escalamiento                                             | `agenda`, `consultas`, `intentos`                               | `agenda`, `consultas`, `robustez-tecnico`                                |
| Garantía legal por reglas y cierre de la visita con auditoría                                                      | `garantias`, `cierre`                                           | `garantias`, `flujo-garantia`, `cierre`                                  |
| Manual del propietario: 58 fichas y búsqueda                                                                       | `src/conocimiento/`                                             | `manual`                                                                 |
| Gobernanza: modos, pausas, reglas versionadas y permisos por actor exigidos en el servidor                         | `gobernanza`, `reglas`, `permisos`, `salida`                    | `gobernanza`, `permisos`, `harness-permisos`                             |
| Filtro y bandeja de la constructora. En modo demo, cuando el agente registra el reclamo, la aceptación es simulada | `filtro`, `constructora`                                        | `filtro-constructora`                                                    |
| Incidentes: filtración entre unidades y ruta de emergencia                                                         | `incidentes`                                                    | `incidentes`                                                             |
| Protocolos de la llamada (crisis, troleo, repetición y silencio) y guardián con topes                              | `crisis`, `control-llamada`, `protocolos`, `guardian`           | `crisis-adversarial`, `control-llamada`, `protocolo-llamada`, `guardian` |
| Juez de troleo y ficha en vivo con Claude                                                                          | `juez-llamada`, `notas-ia`                                      | `juez-llamada`, `notas-claude`                                           |
| Chat con fotos y revisión preliminar de cada foto                                                                  | `chat`, `asistente-chat`, `vision`                              | `chat`, `chat-limites`, `vision`                                         |
| Avisos proactivos: clima, mudanza, mantención y garantía por vencer                                                | `clima`, `mudanza`, `mantencion`                                | `proactivo`, `mantencion`                                                |
| Activación por CSV, catálogo por inmobiliaria y alta de un cliente nuevo                                           | `importacion`, `catalogo-importado`, `scripts/alta-cliente.mjs` | `activacion`, `catalogo-importado`                                       |
| Expediente de recupero y lecciones de los cierres                                                                  | `expediente`, `aprendizaje`                                     | `expediente`, `aprendizaje`                                              |
| Patrones por proyecto y retenciones por subcontrato                                                                | `patrones`, `retenciones`                                       | `patrones`, `flujo-patrones`, `retenciones`                              |
| Traza de decisiones e historial de llamadas                                                                        | `traza`, `trazador`, `historial-llamadas`                       | `traza`, `trazador`, `historial-llamadas`                                |
| Acceso por rol y enlaces firmados (opcional)                                                                       | `acceso`, `enlaces`                                             | `acceso`                                                                 |
| Avisos por SMS y WhatsApp (opcional; las pruebas simulan a Twilio)                                                 | `mensajeria`, `mensajeria-entrante`, `src/transporte/twilio.ts` | `proveedor-salida`                                                       |

- **Pruebas automáticas:** 487 en 69 archivos, todas pasan (`pnpm run test` en `e5db368`).
- **`/panel` no está terminado:** la pantalla está vacía desde `416b72f`. Los indicadores, patrones y retenciones se calculan y salen en JSON por `GET /api/panel`.
- **Datos:** la inmobiliaria, los proyectos, el equipo, los subcontratistas, las fechas y el historial son inventados para la demo.

## Otros trabajos del equipo en este repositorio

No forman parte de la solución que se evalúa: el código de `ATALAYA/` no usa ninguno. Todos entraron al repositorio durante el evento.

| Carpeta                                                                    | Qué es                                                                                                                                       | Cuándo, según git                                                                    | Hoy                                                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `Kepler/` (Holgura)                                                        | Exploración: un agente que reprograma la obra cuando se atrasa un material                                                                   | 19/12, 01:52 a 03:32 (`2834331`, `d75a77b`)                                          | Eliminada de `main` el 19/12 14:55 (`b8b1d98`)                                        |
| `Tierra/`                                                                  | Exploración: agentes que acompañan la inspección de una vivienda terminada y coordinan la reparación                                         | 19/12, desde las 03:38 (`04f4e95`); último commit, 11:18, en la rama `origin/Tierra` | Eliminada de `main` el 19/12 14:55 (`b8b1d98`)                                        |
| [`herramientas/voz-chile/`](../../herramientas/voz-chile/README.md)        | Texto a voz con acento chileno en una GPU propia: VoxCPM2 sobre Nano-vLLM y voces de OpenSLR SLR71                                           | 19/12 12:21 (`aba40fc`), en un solo commit                                           | En `main`, como proyecto de apoyo                                                     |
| [`investigacion-comercial/`](../../investigacion-comercial/metodologia.md) | Simulación de reuniones con 16 inmobiliarias ficticias, escrita por modelos Claude (Opus y Sonnet). No es una validación con empresas reales | 19/12 17:04 (`af7e198`), en un solo commit                                           | En `main`; sus hallazgos se revisan en [`piloto-en-terreno.md`](piloto-en-terreno.md) |

Cómo ver las dos exploraciones y qué ideas se aprovecharon de ellas está en [`hackathon.md`](hackathon.md#exploraciones-descartadas).

## A confirmar por el equipo

- Si hubo prototipos, maquetas, prompts o código escritos antes del viernes 18/12 a las 16:00 (por ejemplo, pruebas de ElevenLabs o de Cloudflare hechas en otro contexto). La historia de git parte el 18/12 a las 21:22, y ese primer commit (`6abb97a`) ya trae una demo básica: no muestra qué se hizo entre las 16:00 y esa hora.
- Si las cuentas de ElevenLabs, Cloudflare y Anthropic se crearon para el evento o ya existían (no cambia el código, pero conviene declararlo).
- Si la idea o la investigación del problema (conversaciones con gente de postventa) son previas al evento. Incluye el estudio de postventa del equipo, que `.gitignore` deja fuera del repositorio.
- Si las herramientas de calidad (configuración de ESLint, Prettier y knip) se copiaron de otro proyecto del equipo: el mensaje original del commit `901dd34` decía que siguen la configuración de otro proyecto, y el actual dice «la config del equipo». El commit `337c75d` dice que el diseño de `/panel` y de las páginas de operación se inspiró en ese mismo proyecto, sin copiar código.
- Si la declaración entregada a la Organización calza con este archivo: lo previo, lo que se reutiliza y los servicios externos.
- Qué modelo de lenguaje usa el agente de voz desplegado: el repositorio no lo registra.
- Si lo que entró en un solo commit se hizo entero durante el evento: `herramientas/voz-chile/` (`aba40fc`), la primera versión de Kepler (`2834331`) y el scraper de costos de Tierra (`bfc1add`).
- Con qué herramienta se hicieron los logotipos de `identidad/` (`585de03`). La ilustración de la cordillera sí está declarada arriba.
