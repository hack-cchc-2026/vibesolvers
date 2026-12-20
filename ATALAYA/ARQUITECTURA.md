# Arquitectura de ATALAYA

Cómo está armado ATALAYA y por qué. Cada afirmación apunta al archivo que la implementa. Cuando el motivo de una decisión no está escrito en el código ni en el historial, se dice.

Para los agentes, las tools y el recorrido de un caso, ver [docs/arquitectura.md](docs/arquitectura.md). Para correr el proyecto, el [README](README.md).

## 1. Vista general

```text
 Propietario                    Equipo de postventa, constructora, técnico
 /llamada, /chat/cliente        /agenda, /gobernanza, /traza, /tecnico ...
      |        \                         |
      | voz     \ texto y fotos          | HTML y /api/* (x-actor)
      v          \                       v
 +-----------+    \       +----------------------------------------+      +------------------------+
 | ElevenLabs|     +----->| Worker (src/index.ts)                  |      | Claude (opcional)      |
 | Agents    |  /tools/*  |  portero de acceso -> rutas            |----->|  ficha en vivo (Haiku) |
 | (Javi)    |----------->|  guardián antes/después de cada tool   |      |  juez de troleo y      |
 +-----------+  webhook   |  arma HTML y JSON; sin estado propio   |      |  fotos (Sonnet)        |
                post-     +-------------------+--------------------+      +------------------------+
                llamada                       | RPC (stub, id "demo")
                                              v
                          +----------------------------------------+
                          | Durable Object AgendaDO                |
                          |  storage SQLite: reclamos, visitas,    |
                          |  llamadas, chat, traza, reglas,        |
                          |  gobernanza, bandeja, tareas           |
                          |  alarm(): tareas y salidas programadas |
                          +------+----------------------+----------+
                                 |                      |
                                 v                      v
                          D1 (DB)                Twilio (opcional,
                          edificios,             detrás de la salida
                          departamentos,         controlada)
                          permisos,
                          protocolos,
                          llamadas
```

## 2. Un Worker, sin framework ni build de frontend

- Un solo Worker de Cloudflare en TypeScript. `wrangler.jsonc` apunta `main` a `src/index.ts` y wrangler lo empaqueta con esbuild. No hay paso de build propio ni `package.json` con bundler de frontend.
- Las páginas son HTML armado en el servidor (`src/paginas/*.ts`): cada página es una función que devuelve un string.
- Los scripts del navegador (`src/paginas/*-script.ts`) van como texto dentro de una plantilla de TypeScript y se sirven en línea. Por eso no usan comillas invertidas ni `${}` propios: los únicos `${}` son los del servidor, que insertan valores con `JSON.stringify`. `test/paginas.test.ts` comprueba que el JavaScript generado sea válido.
- Three.js (`particulas-script.ts`) y el SDK de ElevenLabs para el navegador (`llamada-script.ts`, `tecnico-script.ts`) se cargan desde jsDelivr con versión fija (`VERSION_THREE`, `VERSION_SDK_ELEVENLABS`). Las fuentes Geist vienen de Google Fonts (`marca.ts`).

**Por qué.** Un solo `wrangler deploy` publica páginas, API, tools y webhooks juntos. Sin build de frontend no hay segunda cadena de herramientas que mantener. El Worker corre en la red de Cloudflare, cerca de quien llama, lo que importa para las tools que el agente espera durante una conversación de voz. Para los scripts embebidos el motivo está escrito en `CLAUDE.md` desde `b8dfe5e`: se evaluó sacarlos a archivos `.js`, pero eso cambiaba la configuración de despliegue y las pruebas de Node ya no podrían generar las páginas.

## 3. Capas

| Carpeta             | Qué contiene                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `src/dominio/`      | Lógica pura: garantía, agenda, filtro, incidentes, gobernanza, permisos, salida controlada, guardián, traza, chat |
| `src/transporte/`   | Lo que toca la plataforma: AgendaDO, rutas, D1, Twilio, Claude (ficha, juez y fotos), acceso, reintentos          |
| `src/paginas/`      | HTML de cada pantalla y sus scripts del navegador                                                                 |
| `src/datos/`        | La inmobiliaria ficticia del demo, reglas iniciales y umbrales                                                    |
| `src/conocimiento/` | Las fichas del manual del propietario y su búsqueda BM25                                                          |

- `src/dominio/` no importa `cloudflare:*`, `src/transporte/`, `src/paginas/` ni `src/datos/`. Lo impide ESLint (`no-restricted-imports` en `eslint.config.js`).
- El dominio recibe por parámetro el `Almacen` (el storage del DO, o un `Map` en las pruebas), el `Catalogo` (equipo, proyectos) y la hora. Así se prueba en Node con `node --test`, sin workerd ni red.
- El dominio no nombra a nadie: los datos del demo entran por el catálogo.

**Por qué.** Lo dice el commit `107be1b` (2026-12-19): separar dominio, transporte, páginas y datos para que el dominio «ya no nombre a nadie» y reciba equipo, proyectos y almacén por parámetro. También tipó las respuestas de las tools como `RespuestaTool`, porque «por RPC el tipo quedaba en never y no se revisaba».

## 4. Una request de punta a punta

1. El navegador o ElevenLabs llama al Worker (`src/index.ts`, `fetch`).
2. El Worker es efímero y no guarda estado entre requests. Obtiene el stub del DO con un id fijo: `env.AGENDA.idFromName("demo")`, envuelto en `stubConReintentos` (`src/transporte/reintentos.ts`), que reintenta con un stub nuevo si el DO se reinicia a mitad de una llamada.
3. Pasa por el portero de acceso (`revisarAcceso`, `src/transporte/acceso.ts`). Sin Cloudflare Access configurado, todo pasa; con Access, el actor sale del JWT y va en `x-actor`.
4. Resuelve la ruta: `rutasTraza`, `rutasOperacion`, `rutasChat`, `rutasMensajeria` y después las rutas propias de `index.ts` (páginas, `/api/*`, `/tools/*`).
5. Llama por RPC a un método del DO (`agenda.estado()`, `agenda.tool(...)`, `agenda.accion(...)`).
6. El DO es una sola instancia en un solo lugar. Su storage es SQLite local (`new_sqlite_classes` en la migración `v1`). El código lo usa con la API de clave-valor detrás de `Almacen` (`agenda-do.ts`), y `Almacen.guardar` escribe varias claves en un solo `storage.put`, de forma atómica.
7. Al despertar, el constructor del DO corre `blockConcurrencyWhile(() => this.vivo.refrescar(...))`: arma el catálogo vigente y, de paso, carga de D1 los edificios, la tabla de permisos y los protocolos de la llamada (`leerD1` en `src/transporte/d1.ts`). Ninguna llamada entra hasta que eso termine.
8. El DO responde con datos JSON. El Worker arma el HTML (`src/paginas/`) o el JSON y responde.

```text
Navegador / ElevenLabs      Worker (index.ts)            AgendaDO                 D1
        |                          |                          |                     |
        |--- POST /tools/x ------->|                          |                     |
        |                          | secreto + portero        |                     |
        |                          |--- guardianAntes() ----->|                     |
        |                          |<-- veredicto ------------|                     |
        |                          |--- tool(ruta, body) ---->|  (al despertar:     |
        |                          |                          |   blockConcurrency- |
        |                          |                          |   While -> leerD1) ->|
        |                          |                          |<---- edificios, ----|
        |                          |                          |  permisos, protoc.  |
        |                          |                          | dominio + storage   |
        |                          |                          | + traza             |
        |                          |<-- RespuestaTool --------|                     |
        |                          |--- guardianDespues() --->|                     |
        |                          |<-- respuesta final ------|                     |
        |<-- JSON (para_decir) ----|                          |                     |
```

**Alarmas.** Las tareas con plazo (vencimiento de una consulta al técnico, acuse de una alerta de gas, salidas programadas) se guardan en el storage. `programarAlarma` deja la alarma del DO en la próxima (`proximaTarea`), y `alarm()` revalida las salidas pendientes, corre las tareas de coordinación e incidentes y reprograma la siguiente. No hay cron en `wrangler.jsonc`.

**D1 se consulta desde el DO**, no desde el Worker: lectura en `leerD1` al despertar y en cada `refrescar`, escritura en `accionD1` (mantenedor de edificios, tabla de permisos y protocolos) y en `HistorialD1` (`src/transporte/historial-d1.ts`) para cada llamada.

**No hay ChatDO.** El chat vive en el mismo AgendaDO: `src/transporte/chat-do.ts` es un módulo que AgendaDO usa para no crecer (lo dice su cabecera), y `src/dominio/chat.ts` guarda un índice, una clave por conversación y una clave por foto. `wrangler.jsonc` declara un solo Durable Object.

**Espera del técnico.** Cuando el agente agenda, el Worker (no el DO) espera hasta 52 s a que el técnico conteste en `/tecnico` (`esperarTecnico` en `index.ts`), consultando el DO cada 600 ms. La tool de ElevenLabs tiene 60 s de plazo. Razón técnica evidente: la espera larga queda fuera del DO y no lo ocupa.

## 5. Almacenamiento

| Dónde             | Qué guarda                                                                                                                                                                                    | Por qué                                                                                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AgendaDO (SQLite) | Estado operativo: reclamos, visitas, consultas al técnico, llamadas en vivo, chat y fotos, traza, reglas versionadas, gobernanza, bandeja de salida, tareas                                   | Un solo dueño del estado, así nada se pisa. Lo dice el comentario de la clase desde el primer commit (`6abb97a`, `ede40e0`) y el README de ese commit menciona el «bloqueo de doble reserva» |
| D1 (`DB`)         | `edificios`, `departamentos` (`migraciones/0001_edificios.sql`) `permisos_acciones`, `permisos` (`0002_permisos.sql`) `protocolos` (`0003_protocolos.sql`) y `llamadas` (`0004_llamadas.sql`) | Datos de configuración de producción, editables y relacionales (clave foránea, `UNIQUE`). Ver abajo                                                                                          |

El historial no explica por qué D1 y no el storage del DO para la configuración. Razones técnicas evidentes en el código:

- `reiniciarDemo` borra el storage del DO pero no toca D1: la configuración de producción sobrevive al reinicio del estado operativo.
- Las tablas tienen relaciones y restricciones que SQL expresa directo (departamentos con `REFERENCES edificios ... ON DELETE CASCADE`).
- D1 se consulta y se migra con `wrangler d1` (`pnpm run db:local`, `migrations apply --remote`) sin pasar por la app.

### Por qué no hace falta un backend con estado aparte

No hay servidor Node/Express con Postgres, Redis, colas ni locks. Lo que haría ese backend lo hace el DO:

- **Coordinación sin locks distribuidos.** Toda escritura del estado operativo pasa por una sola instancia. Mientras el DO espera su propio storage, la plataforma no le entrega otros eventos (input gates), y cada operación escribe sus claves en un solo `storage.put` atómico (`08be5ed`: antes el correlativo y el reclamo iban por separado y una falla dejaba el estado a medias). Atención: los input gates no cubren las esperas de red (D1, Twilio); ahí otra llamada sí puede entrar. A Claude lo llama el Worker, no el DO.
- **Llamadas simultáneas.** Dos conversaciones que piden la misma hora llegan al mismo DO y se atienden en serie. `docs/arquitectura.md` lo resume como «Dos llamadas no toman la misma hora».
- **Colas y tareas.** `alarm()` y la lista de tareas en el storage reemplazan una cola con workers.
- **Operación.** No hay servidores que mantener. Workers y DO escalan a cero cuando no hay tráfico, y todo sale en un `wrangler deploy`.
- **Base relacional.** D1 cubre la configuración de producción (edificios, departamentos, permisos y protocolos de la llamada) y el historial de llamadas con su transcripción.

**Compromisos aceptados.**

- Un solo DO (`idFromName("demo")`) es un solo punto de escritura para toda la instalación. Todo el tráfico de una inmobiliaria se serializa ahí. `docs/arquitectura.md` (decisión 7) dice que con más clientes convendría un DO por cliente; hoy cada inmobiliaria es una instalación propia (`pnpm run alta`).
- La matriz de permisos vive en memoria del DO (`fijarPermisos` en `src/dominio/gobernanza.ts`), cargada de D1. Funciona porque todas las revisiones (`exigirPermiso`) corren dentro de esa única instancia.
- Si el DO se reinicia en medio de una llamada RPC, el Worker reintenta hasta 3 veces (`a500f0c`). Es seguro porque las tools son idempotentes (`fe2b843`).

## 6. Voz

- El agente del propietario (Javi) y el que llama al técnico son agentes conversacionales de ElevenLabs. `scripts/crear-agente.mjs` (`pnpm run agente`) crea los agentes y sus tools con los prompts de `agent/`. El LLM se elige ahí (`LLM` en `.env`): por defecto `gpt-4.1-mini`, uno de los modelos incluidos en ElevenLabs; con `LLM=claude-…` y `ANTHROPIC_API_KEY`, Claude con la clave propia. `.env.example` propone `claude-sonnet-5-5`. Como `.env` no se sube, el repositorio no registra qué modelo usa el agente desplegado. La voz sintética usa `eleven_flash_v2_5` por defecto (`TTS_MODEL`).
- Cada tool es un webhook HTTP a `/tools/*` con el encabezado `x-tools-secret`. Cada llamado lleva el `conversation_id` (variable dinámica `system__conversation_id`), que une la conversación con su reclamo en la traza.
- Al colgar, ElevenLabs manda el webhook post-llamada a `/webhooks/elevenlabs`, firmado con `ELEVENLABS_WEBHOOK_SECRET` (`src/transporte/traza-rutas.ts`, `src/dominio/postllamada.ts`): costo medido y tareas de lo pendiente.
- `/llamada` conecta el micrófono con el SDK `@elevenlabs/client` y manda cada frase a `/api/llamada`. El DO la guarda y Claude Haiku 5.5 (`src/transporte/notas-claude.ts`, prompt en `src/dominio/notas-ia.ts`) saca la ficha en segundo plano (`ctx.waitUntil`). Sin `ANTHROPIC_API_KEY`, o si Claude falla, la llamada sigue y la ficha queda con lo confirmado.
- ElevenLabs corta por duración y silencio (`LIMITE_LLAMADA_S`, `LIMITE_SILENCIO_S` en `crear-agente.mjs`).
- `/llamada?prueba` reproduce una conversación guionada sin ElevenLabs y ejecuta en el Worker las mismas tools (`src/transporte/guion-prueba.ts`, `src/datos/demo.ts`).
- La portada no incrusta el widget de ElevenLabs: «Hablar con el asistente» lleva a `/llamada` (`fc26051`). El widget habla directo con ElevenLabs y salta el harness: el Worker no recibe la transcripción, no corren los protocolos de la llamada y no queda historial. El comentario de `paginaDemo` (`src/paginas/inicio.ts`) dice que pasó con una llamada real el 2026-12-19.

**Por qué ElevenLabs.** El README del primer commit (`6abb97a`, 2026-12-18) lo explica: ElevenLabs pone el reconocimiento de voz, el LLM (a elección) y la voz sintética en tiempo real, y la lógica queda en el Worker.

### Varias llamadas a la vez

`LlamadaEnVivo` (`src/dominio/llamada.ts`) guarda N llamadas en un mapa por id. El id es el `conversation_id`; con él `AgendaDO.estado()` busca en la traza el reclamo de cada llamada (`conversacionYReclamo`). `/agenda` muestra una fila por llamada y abre cada ficha en una ventana flotante. Un evento repetido del celular (`ultimoN`) se ignora.

## 7. Gobernanza: el harness

El agente conversa y propone. Lo que se ejecuta lo decide el servidor.

- **Permisos por actor.** `PERMISOS` en `src/dominio/gobernanza.ts` define quién puede hacer cada acción y cuáles piden motivo. La tabla de `/gobernanza` se guarda en D1 (`src/dominio/permisos.ts`, `src/transporte/permisos-d1.ts`, `POST /api/permisos`). `exigirPermiso` revisa contra la matriz vigente (`permisosVigentes()`); sin nada guardado rige `PERMISOS`. Una acción que el código agrega después parte con sus permisos del código.
- **Candado.** `editarPermisos` rechaza quitarle a la jefatura `editar_permisos` y `matrizDe` se lo repone siempre, con motivo obligatorio. Cada cambio queda en el registro de gobernanza con autor, motivo y la lista de diferencias.
- **Dónde se aplica.** Cada acción de `PERMISOS` tiene su `exigirPermiso` en el servidor (`test/harness-permisos.test.ts`). Las personas: gobernanza, reglas, incidentes, constructora (`confirmar_antecedentes`), importación (`asignar_turnos` para los turnos), edificios, proactividad (`aprobar_campana` para el seguimiento tras la lluvia), cierre de visita (`cerrar_visita`), respuesta del técnico (`responder_hora`) y respaldo. El agente: `permisoDeTool` (`src/dominio/tools.ts`) revisa `registrar_caso` y `coordinar_visita` antes de cada tool; si la jefatura apaga la casilla, el agente se disculpa y ofrece que llame una persona, sin deploy.
- **Protocolos de la llamada** (`src/dominio/protocolos.ts`). Crisis (`crisis.ts`): dice dónde llamar (*4141, 131, 133), corta y avisa al gerente de postventa por la salida controlada, también fuera del piloto, con pausa o en modo observación. En demo la alerta queda en la bandeja; a un teléfono llega solo con destino configurado, Twilio y telefonía verificada. La tarea urgente para la jefatura queda siempre. Troleo, loops y silencio (`control-llamada.ts`): si la persona trolea, acosa o discrimina, intenta manipular al agente, se repite, sale de postventa o no responde en 25 s, avisa dos veces y a la tercera corta (los silencios llevan su propia cuenta). El troleo y el fuera de tema los juzga Claude Sonnet 5.5 con cada frase, leyendo la conversación (`juez-llamada.ts`, `src/transporte/juez-claude.ts`), en segundo plano; el aviso llega a `/llamada` por `GET /api/llamada/control`, que el celular consulta cada 2 s. Sin `ANTHROPIC_API_KEY`, o si Claude no responde, deciden las reglas fijas. La crisis nunca depende de Claude. `src/transporte/protocolo-llamada.ts` los aplica a cada frase y cada silencio de `/llamada`, a `/tools/alerta-crisis` y a la transcripción del webhook post-llamada. Una llamada sin señal del navegador en 3 minutos se da por terminada. La jefatura los ajusta en `/gobernanza` (`editar_protocolos`, con motivo, guardados en D1); no se pueden apagar.
- **Historial de llamadas** (`src/dominio/historial-llamadas.ts`, `src/transporte/historial-d1.ts`). Cada llamada de `/llamada` queda en D1 en cada frase y al colgar, con la crisis y el corte. Las que entran directo a ElevenLabs, sin pasar por `/llamada` (por ejemplo, por un número de teléfono), llegan por el webhook post-llamada. Si D1 falla, la llamada sigue y el error queda en la traza. `GET /api/historial` las lista; `/conversaciones` muestra cada una y la sigue en vivo, y `/agenda` muestra las anteriores.
- **Modos.** El dominio tiene cuatro (`MODOS`): demo, observación, piloto y producción. `/gobernanza` muestra dos (`MODOS_VISIBLES`: demo y producción). Observación y piloto no tienen tarjeta: se activan con `POST /api/gobernanza` (`docs/activacion.md`). Solo la jefatura cambia el modo, con motivo.
- **La constructora en la demo.** Fuera del modo demo, un subcontratista se agenda solo cuando una persona de la constructora acepta la solicitud en `/constructora`. En modo demo esa aceptación es simulada: al registrar el reclamo o buscar horas, el sistema la da por aceptada y lo deja en la traza como «(simulado)» (`aceptarEnDemo` en `src/transporte/coordinador.ts`).
- **Catálogo vivo.** `CatalogoVivo` (`src/transporte/catalogo-vivo.ts`) usa el catálogo ficticio solo en demo. Fuera del demo arma el catálogo con los edificios de D1 y lo importado en `/activacion`; sin nada cargado, queda vacío. Nunca cae en los datos ficticios. Atención: eso vale para el catálogo. `/api/panel`, los patrones, las retenciones y el expediente todavía suman el historial y los costos ficticios en cualquier modo (`HISTORIAL` y `CONFIG_RETENCIONES` en `agenda-do.ts` y `expedientes.ts`). Apagarlos fuera del demo está pendiente (`docs/piloto-en-terreno.md`, hallazgo H-03).
- **Pausas** global, por caso o por campaña (`pausaQueAplica`). Alcanzan a lo pendiente.
- **Reglas versionadas** (`src/dominio/reglas.ts`): autor, vigencia y motivo; restaurar crea una versión nueva.
- **Guardián** (`src/dominio/guardian.ts`): revisa cada tool del propietario antes y después, con los topes de la regla `limites_conversacion`, sin IA. Si el guardián mismo falla, la tool sigue y queda en el log (`revisarAntes` en `index.ts`); los cortes de ElevenLabs siguen activos. Una emergencia nunca se bloquea. La tool del agente del técnico no pasa por el guardián.
- **Revalidación de cada salida.** `SalidaControlada` (`src/dominio/salida.ts`, `decidirSalida`) revisa pausa, modo, edificio habilitado, telefonía verificada y proveedor justo antes de enviar. En demo queda en la bandeja; en observación se bloquea; en piloto y producción sale por Twilio solo con la telefonía verificada y el proveedor configurado. Lo que no sale nunca se cuenta como enviado.

## 8. Traza y costos

- `src/dominio/traza.ts`: registro que solo crece. Cada evento dice quién actuó (`cliente`, `agente_ia`, `regla`, `sistema` o una persona: técnico, subcontratista, supervisor, constructora, administración, ejecutivo), qué regla aplicó, qué evento lo disparó (`disparado_por`) y cuánto costó. No guarda nombres, teléfonos ni direcciones.
- `src/dominio/trazador.ts`: si anotar falla, el reclamo sigue; la falla queda guardada y `/traza` la muestra.
- `src/dominio/costos.ts`: precios configurables (`PRECIOS`) y totales por reclamo y por día. Cada costo es medido, estimado o desconocido.
- **La flecha del agente.** En las páginas de Operación, `agente-script.ts` pregunta a `/api/agente` cada 2,5 s qué pasos hubo desde el último visto. Los pasos salen de eventos reales de la traza (`src/dominio/pasos-agente.ts`): consulta al manual, llamada al subcontratista, foto recibida. Nunca de un guion de la página.

**Por qué una traza propia.** `docs/trazabilidad.md` (`caa3e77`) compara herramientas externas y concluye que ninguna responde «quién decidió qué, con qué regla», porque ese vocabulario es del negocio, y que no ven el LLM porque lo llama ElevenLabs, no el Worker.

## 9. Calidad

`pnpm run check` corre, en orden:

1. `prettier --check`;
2. `tsc` sobre el código y sobre las pruebas;
3. ESLint con `strictTypeChecked`, `max-lines` 750 (sin contar vacías ni comentarios), sin aserciones `!` fuera de las pruebas y `console` solo en `src/index.ts` y `scripts/`;
4. knip (código y dependencias sin uso);
5. `node --test` con type stripping sobre `test/**/*.test.ts`.

## 10. Decisiones y cuándo se tomaron

Los primeros commits de `main` (`7259904` a `472be4b`, 2026-12-19 00:46) publican de una vez el repositorio privado del equipo. Su historia original está en la rama `historia-repo-privado` (ver [docs/declaracion-estado-inicial.md](docs/declaracion-estado-inicial.md)); por eso algunas decisiones citan dos commits.

| Decisión                                     | Cuándo                                                | Motivo                                                                                                                                                                                   |
| -------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker + Durable Object                      | 2026-12-18, `6abb97a` (privado); en `main`, `ede40e0` | «Un solo Durable Object guarda reclamos, visitas y la llamada en vivo, así nada se pisa» (comentario de `AgendaDO`). El README de `6abb97a` nombra el «bloqueo de doble reserva»         |
| ElevenLabs para la voz                       | 2026-12-18, `6abb97a`; en `main`, `7d837c4`           | README de `6abb97a`: ElevenLabs pone reconocimiento de voz, LLM a elección y voz sintética en tiempo real; la lógica queda en el Worker                                                  |
| Páginas sin framework                        | 2026-12-18, `6abb97a` (`src/paginas.ts`)              | Sin registro del motivo. Razón técnica evidente: un solo despliegue sin build de frontend. Mantener los scripts embebidos sí tiene motivo escrito (`b8dfe5e`, 2026-12-19, ver sección 2) |
| Dominio puro                                 | 2026-12-19, `107be1b`                                 | El dominio no nombra a nadie y recibe catálogo y almacén por parámetro; ESLint lo impide; respuestas tipadas porque por RPC el tipo quedaba en `never`                                   |
| Traza propia                                 | 2026-12-19, `8d443c5`; comparación en `caa3e77`       | Cada acción deja actor, regla, causa y costo. Las herramientas externas no ven las decisiones del negocio ni el LLM, que llama ElevenLabs (`docs/trazabilidad.md`)                       |
| Modos, pausas, permisos y reglas             | 2026-12-19, `d4f3443`                                 | Plan de cortes (`docs/plan-implementacion.md`, corte 1): permisos revisados en el servidor y revalidación de modo y pausa justo antes de cada envío                                      |
| Modos visibles Demo y Producción             | 2026-12-19, `416b72f`                                 | En Producción, edificios y departamentos propios sin datos ficticios; el catálogo fuera del demo «nunca cae en el demo»                                                                  |
| D1 para edificios y departamentos            | 2026-12-19, `416b72f`                                 | El mensaje dice qué guarda, no por qué D1. Razón técnica evidente: configuración relacional que sobrevive al reinicio del demo (ver sección 5)                                           |
| D1 para permisos                             | 2026-12-19, `b47260e`                                 | La tabla se guarda entera en D1 y el DO la carga al despertar y después de cada cambio; `src/transporte/d1.ts` junta lo que vive en D1. Sin registro de por qué D1 y no el DO            |
| Protocolos de la llamada en D1               | 2026-12-19, `81772c5`, `88a2e60`                      | Crisis y defensa contra loops en cada frase de `/llamada`; la jefatura los edita y `leerD1` los carga junto con los permisos. Sin registro de por qué D1 y no el DO                      |
| Varias llamadas simultáneas                  | 2026-12-19, `9cc6be6`                                 | El servidor guarda N llamadas por id («antes una sola») y cada una trae su reclamo según la traza                                                                                        |
| Escrituras atómicas                          | 2026-12-19, `08be5ed`                                 | Una falla entre dos escrituras gastaba un número y dejaba el estado a medias                                                                                                             |
| Reintentos al DO                             | 2026-12-19, `a500f0c`                                 | Un deploy o reinicio del DO hacía fallar la tool con 500; reintentar es seguro porque las tools son idempotentes                                                                         |
| Guardián de la conversación                  | 2026-12-19, `273e324`                                 | Topes sin IA antes y después de cada tool                                                                                                                                                |
| Toda llamada entra por `/llamada`            | 2026-12-19, `fc26051`                                 | El widget de ElevenLabs en la portada saltaba los protocolos de la llamada y no dejaba transcripción en el Worker                                                                        |
| Historial de llamadas en D1                  | 2026-12-19, `021b738`                                 | Cada llamada queda guardada con su transcripción, aunque no llegue a reclamo, y `/conversaciones` la sigue en vivo                                                                       |
| Troleo y silencio en la defensa contra loops | 2026-12-19, `d8cd91e`, `8a377e2`                      | Insultos, manipulación y silencios cuentan como señales; dos avisos y a la tercera corta                                                                                                 |
| Ficha en vivo y juez de troleo con Claude    | 2026-12-19, `cd90bc9`                                 | Una lista de palabras no entiende el contexto de una frase. La ficha dejó Workers AI porque cortaba al gastar la cuota diaria del plan gratis (`notas-claude.ts`)                        |
| Aceptación simulada en el modo demo          | 2026-12-19, `81aee92`                                 | La llamada de la demo dura 3 minutos y termina con la visita confirmada. Fuera del demo responde la constructora (`src/transporte/coordinador.ts`)                                       |

## 11. Propio y de terceros

`package.json` no tiene dependencias de ejecución, solo `devDependencies`. Lo de terceros entra por cuatro lados:

- **Plataforma.** Cloudflare Workers, Durable Objects y D1 (`wrangler.example.jsonc`). Opcionales: Cloudflare Access (`src/transporte/acceso.ts`) y AI Gateway (`LLM_URL` en `scripts/crear-agente.mjs`).
- **Servicios por HTTP.** ElevenLabs Agents, con el LLM y la voz que se eligen en `scripts/crear-agente.mjs` (sección 6). Opcionales: la API de Anthropic, solo con `ANTHROPIC_API_KEY` (Claude Haiku 5.5 para la ficha en vivo, Claude Sonnet 5.5 para el juez de troleo y las fotos: `notas-claude.ts`, `juez-claude.ts` y `vision-claude.ts` en `src/transporte/`), y Twilio (`src/transporte/twilio.ts`, solo con `TWILIO_*`). El adaptador de Open-Meteo (`FuenteOpenMeteo` en `src/dominio/clima.ts`) está escrito y probado con respuestas simuladas, pero el Worker no lo usa: `/proactivo` trabaja con escenarios de prueba (`src/transporte/proactivo.ts`).
- **CDN en el navegador.** El SDK `@elevenlabs/client` y Three.js desde jsDelivr, y las fuentes Geist y Geist Mono desde Google Fonts (sección 2).
- **Contenido.** El texto de las 58 fichas de `src/conocimiento/` es propio. Cada ficha cita su fuente pública: el manual de uso y mantención de la vivienda de la CChC o la LGUC (`FUENTES` en `src/conocimiento/tipos.ts`).

El código se escribió con Claude Code como asistente de programación: la mayoría de los commits lo dice en la línea `Co-Authored-By`.

El inventario completo, con el porqué de cada herramienta y la alternativa descartada, está en [docs/arquitectura.md](docs/arquitectura.md), sección 9. Qué existía antes del evento y qué se construyó en él, en [docs/declaracion-estado-inicial.md](docs/declaracion-estado-inicial.md).
