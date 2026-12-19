# CLAUDE.md · ATALAYA

Guía para Claude Code (claude.ai/code) en este repo. Qué hace el demo y cómo se despliega está en el `README.md`; aquí van la estructura, los comandos y las convenciones de código.

## REGLAS IMPORTANTES

- **VALIDAR LOS CAMBIOS. NUNCA DECIR ALGO SIN VERIFICARLO.** No afirmes que algo funciona sin comprobarlo por el mismo camino que usa la persona: las páginas en el navegador (`pnpm run dev` y `/agenda`, `/llamada?prueba`, `/tecnico`), no solo las pruebas. Si no pudiste verificar algo, dilo explícitamente.
- **Nada que gaste plata o toque producción sin que lo pidan**: `pnpm run deploy`, `pnpm run agente` (cambia los agentes reales de ElevenLabs), conversaciones o simulaciones de ElevenLabs (gastan créditos) y llamadas al Worker desplegado (`/api/reiniciar` borra el demo en vivo). Para probar, `pnpm run dev` y `/llamada?prueba`, que simula la conversación sin ElevenLabs.
- Nunca copies, imprimas ni subas `.env`, `.dev.vars` ni `.agente.json`. En local basta un `.dev.vars` con un `TOOLS_SECRET` de prueba (`.dev.vars.example`); un worktree nuevo no lo trae y hay que crearlo.
- Todo en español: código, comentarios, commits y documentación.
- **Comentarios de decisión en formato STE100.** Un comentario que explica una decisión o una restricción sigue ASD-STE100, en español: una idea por frase, 25 palabras como máximo, voz activa y un solo término por concepto (reclamo, visita, llamada, ficha, actor, permiso, modo, salida). La razón va con «Motivo:»; una advertencia empieza con «Atención:» o «Peligro:». En los scripts del navegador, el comentario va dentro del texto con `//`.

## Estructura

Un Cloudflare Worker (TypeScript, sin build propio: wrangler lo empaqueta) con un Durable Object y Workers AI.

```
src/index.ts          entrada del Worker: rutas HTTP (páginas, /api/*, /tools/*)
src/dominio/          lógica pura, probada en Node: agenda, consultas al técnico, llamada en vivo,
                      notas de la IA, tiempo (hora de Chile), tools del agente, tipos
src/transporte/       Durable Object (AgendaDO), respuestas HTTP, variables del Worker
src/paginas/          HTML de todas las pantallas; cada script del navegador en *-script.ts
  comun.ts, marca.ts  colores, tipografía y componentes de la identidad; logos y favicon en línea
  marco.ts            menú lateral, <head> común y la vista «incrustada» (sin menú, dentro de un iframe)
  inicio*.ts          / : bienvenida con el faro de partículas (particulas-script.ts, Three.js)
  operacion.ts        piezas de las páginas de operación (estado, pendientes, secciones, formularios)
  activacion*.ts      /activacion: etapas, plantillas CSV y preguntas de un cliente
src/datos/demo.ts     datos inventados: equipo, proyectos, direcciones, RECLAMO_PRUEBA y el guion
src/datos/garantias.ts  datos inventados de garantía: partidas, constructora, entregas y subcontratistas
src/datos/patrones.ts   umbrales y rubros de la memoria de patrones (focos, concentración, dotación)
agent/                prompts de los dos agentes de ElevenLabs (los sube scripts/crear-agente.mjs)
scripts/              crear-agente.mjs: crea o actualiza tools y agentes en ElevenLabs
test/                 node --test con type stripping; test/apoyo.ts tiene el almacén en memoria
```

## Comandos

```bash
pnpm install
pnpm run dev            # wrangler dev en el puerto 8787 (pasa otro con: pnpm exec wrangler dev --port N)
pnpm run db:local       # crea las tablas de D1 (edificios, departamentos y permisos) en local
pnpm run check          # quality gate: format:check + typecheck + lint + knip + test
pnpm run format         # Prettier
pnpm run test           # node --test "test/**/*.test.ts"
pnpm run types          # regenera worker-configuration.d.ts después de cambiar wrangler.jsonc
pnpm exec wrangler deploy --dry-run   # compila el Worker sin subir nada
```

- **Solo pnpm: nunca npm, npx ni yarn** (`pnpm exec`, `pnpm dlx`). `npm install` falla a propósito (`engines.npm` + `engine-strict` en `.npmrc`). Dependencias nuevas con `pnpm add -D x`, y el `pnpm-lock.yaml` se sube al día.
- `pnpm-workspace.yaml` tiene `minimumReleaseAge: 4320`: pnpm no resuelve versiones publicadas hace menos de 3 días. Un parche urgente va con una sola entrada en `minimumReleaseAgeExclude`, nunca bajando el valor.

## Convenciones

- **Capas.** `src/dominio/` no importa `cloudflare:*`, `src/transporte/`, `src/paginas/` ni `src/datos/` (ESLint lo impide). Recibe por parámetro el `Almacen` (el storage del Durable Object, o un `Map` en las pruebas), el `Catalogo` (equipo, proyectos, direcciones) y la hora (`ahora: Date`), así que todo se prueba en Node sin workerd. `src/transporte/agenda-do.ts` solo conecta el dominio con `src/datos/demo.ts`; `src/index.ts` solo enruta.
- **El dominio no nombra a nadie.** Ningún nombre de técnico, proyecto o cliente en `src/dominio/`: si algo depende de un dato del demo, va en `src/datos/demo.ts` y entra por el catálogo o por parámetro. El guion de `/llamada?prueba` tiene que calzar con `RECLAMO_PRUEBA` y `VISITA_DEL_GUION` (`test/datos.test.ts`).
- **Garantía por reglas.** `src/dominio/garantias.ts` decide partida, plazo legal (art. 18 LGUC), vigencia, quién responde (subcontratista de la partida, constructora o propietario por mal uso o fuera de plazo) y la urgencia; cada regla aplicada queda en texto en `decision.reglas`. La IA solo extrae `partida`, `riesgos` y `mal_uso` en `registrar_reclamo`; no decide. Las pruebas de mecánica de agenda usan `CATALOGO_BASE` (test/apoyo.ts), sin garantías.
- **Modos Demo y Producción.** En `/gobernanza` hay dos modos visibles. Demo usa los 3 edificios ficticios. Producción no muestra datos ficticios: los edificios y departamentos se crean en el mantenedor y se guardan en D1 (`DB`, `migraciones/`, `src/dominio/edificios.ts`, `src/transporte/edificios-d1.ts`); `CatalogoVivo` arma el catálogo desde ahí. Antes de desplegar: `pnpm exec wrangler d1 create atalaya`, poner el id en `wrangler.jsonc` y `pnpm exec wrangler d1 migrations apply atalaya --remote`.
- **Permisos editables.** La tabla «Permisos por actor» de `/gobernanza` se guarda en D1 (`migraciones/0002_permisos.sql`, `src/dominio/permisos.ts`, `src/transporte/permisos-d1.ts`, `POST /api/permisos`). `exigirPermiso` revisa contra la matriz vigente (`permisosVigentes()`), que AgendaDO carga de D1 al despertar y después de cada cambio (`leerD1` en `src/transporte/d1.ts`); sin nada guardado rige `PERMISOS` del código. Solo la jefatura la cambia, con motivo, y queda en el registro de gobernanza; la jefatura nunca pierde `editar_permisos`.
- **Memoria de patrones.** `src/dominio/patrones.ts` lee el historial y los cierres (manda lo corregido por el técnico; reutiliza `armarPanel`) y saca por proyecto rubros, focos en pisos vecinos, unidades repetidas, fallas por subcontratista y dotación; los umbrales son datos (`src/datos/patrones.ts`) y cada recomendación lleva su regla en texto. AgendaDO los arma con el historial más los reclamos en vivo y los pasa por `Catalogo.patrones`: el agente avisa de un foco sin datos de otros clientes, la ficha del técnico lleva el antecedente y cada uso queda en la traza (`regla_aplicada`). Se ven en `/panel` (sección aparte) y en `/api/patrones`.
- **Chat.** `/chat` (bandeja de postventa) y `/chat/cliente`, `/chat/tecnico`, `/chat/constructora` (vista de celular): texto, fotos y la ficha de la visita (`/orden/VIS-….md` e imprimible). Dominio en `src/dominio/chat*.ts`, `asistente-chat.ts` (por reglas, sin IA) y `vision.ts`; rutas en `src/transporte/chat-rutas.ts`. Cada foto va en su propia clave del DO (tope 100 KB en base64; el navegador la achica con canvas). La revisión con Claude solo corre si existe el secreto `ANTHROPIC_API_KEY`; sin él la foto queda «sin validar», y aun con él el resultado es inferido, para revisión humana (evento `validacion_foto` en la traza). Los avisos de la salida controlada que cuentan como enviados (en el demo, `enviado_demo`) se publican una sola vez en el chat del destinatario (`src/dominio/chat-avisos.ts`, por el `alEnviar` de `SalidaControlada`; en AgendaDO, coordinador e incidencias la salida sale de `this.bandeja()` o de `d.salida`): cliente → `cliente:REC-…`, técnico o subcontratista (y jefatura) → su conversación con la ficha de la visita, constructora → `constructora:general`. Administración, guardia, ejecutivo y vecinos no tienen chat: quedan solo en la bandeja. Lo bloqueado, pausado o en cola manual nunca se publica.
- **Guardián de la conversación.** `src/dominio/guardian.ts` revisa cada tool del cliente antes y después en `src/index.ts` (`revisarAntes`/`revisarDespues`; si el guardián falla, la tool sigue y queda en el log), con los topes de la regla versionada `limites_conversacion`: duración, acciones, ráfagas, búsquedas, intentos de agendar, datos inválidos, fallas seguidas y modo degradado, topes diarios y gasto estimado. Responde `control: { accion, motivo }` (reconducir, derivar o finalizar) y `bloqueada: true` si no ejecutó nada; neutraliza órdenes escondidas en los datos; una emergencia nunca se bloquea. `/tools/cerrar-llamada` deja el motivo del fin (el reclamo sigue abierto) y el webhook post-llamada (`src/dominio/fin-llamada.ts`) deja la tarea de lo pendiente. ElevenLabs corta además por duración y silencio (`LIMITE_LLAMADA_S`, `LIMITE_SILENCIO_S`). Se ve y se prueba en `/conversaciones`; el chat tiene sus propios topes (`src/dominio/chat-limites.ts`).
- **Catálogo por inmobiliaria.** Fuera del modo demo, con `proyectos`, `equipo` y `unidades` importados en `/activacion` (más `subcontratos`), el agente trabaja con el catálogo importado (`src/dominio/catalogo-importado.ts`, conectado en `src/transporte/catalogo-vivo.ts`); en demo sigue `CATALOGO`. En AgendaDO usa siempre `this.catalogo()`, nunca `CATALOGO` directo, y en las páginas pasa el equipo o los proyectos vigentes. Una inmobiliaria nueva es una instalación propia (`pnpm run alta -- <id> "Nombre"` crea `clientes/<id>/`, ignorado por git; `wrangler … --config clientes/<id>/wrangler.jsonc` y `pnpm run agente -- --cliente <id>`). `/salud` (sin datos) y `GET /api/respaldo` (jefatura) están en `src/transporte/mantenimiento.ts`. Todo en `docs/producto.md`.
- **Acceso por rol.** Sin `ACCESO_EQUIPO` ni `ACCESO_AUD` todo es público como en el demo. Con las dos, `src/transporte/acceso.ts` (el portero, antes de las rutas en `src/index.ts`) verifica el JWT de Cloudflare Access, saca el actor del correo con `ACCESO_ROLES` y lo pone en `x-actor` (lo del navegador se ignora); quien no tiene cuenta entra con un enlace firmado con `ENLACES_SECRET`, acotado a su orden o su chat. Lógica pura en `src/dominio/acceso.ts` y `enlaces.ts`; pruebas en `test/acceso.test.ts`; configuración en `docs/acceso.md`. `/tools/*` y el webhook quedan fuera de Access.
- **Mensajería.** SMS y WhatsApp salen por Twilio (`src/transporte/twilio.ts`, REST con `fetch`) detrás de `SalidaControlada` (`src/dominio/salida.ts`) en piloto (solo los edificios habilitados; una salida sin edificio no sale) y en producción (todos los edificios), sin pausa, con `telefonia_verificada` y con las variables `TWILIO_*`; sin ellas no hay proveedor y todo queda como antes. La elección del canal (plantillas de WhatsApp, caída a SMS) está en `src/dominio/mensajeria.ts`; los entrantes llegan a `/webhooks/twilio` (firma verificada) y van al chat del reclamo o a una tarea (`src/dominio/mensajeria-entrante.ts`). En pruebas, siempre un `fetch` simulado (`test/proveedor-salida.test.ts`): nunca se llama a Twilio de verdad. Detalle en `docs/mensajeria.md`.
- **La demo son los paneles.** No hay sala guiada: «Entrar a la demo» abre `/agenda` y el menú lateral (`marco.ts`) lleva a los paneles del equipo que contrata el servicio (operación, supervisión, administración). Los simuladores (`/llamada`, `/tecnico`) existen por URL pero no van en el menú. Las páginas de trabajo van siempre en claro; solo `/` sigue el modo oscuro del equipo (`html.tema-auto`). `test/demostracion.test.ts` revisa que cada enlace de `/` lleve a una ruta que el Worker sirve.
- **Identidad.** Los colores, la tipografía y los logos salen de `identidad/README.md`; en las páginas se usan por las variables de `comun.ts` (claro y oscuro), nunca con colores sueltos salvo sobre Noche. Rojo, ámbar y verde quedan para emergencia o error, advertencia y éxito.
- **Tools.** Cada tool devuelve un `RespuestaTool` (valores JSON) con `ok` y, casi siempre, `para_decir`: el texto que el agente dice con sus palabras. Los errores de datos se lanzan como `ErrorDeDatos` y `ejecutarTool` los convierte en `{ ok: false, error }` para que el agente los maneje. Las rutas `/tools/*` y sus parámetros los usa `scripts/crear-agente.mjs`: si cambian, cambian ahí también.
- **Scripts del navegador embebidos.** Los scripts de `/agenda`, `/llamada` y `/tecnico` (`src/paginas/*-script.ts`) van como texto dentro de una plantilla de TypeScript y se sirven en línea en el HTML. Por eso **no usan comillas invertidas ni `${}` propios**; los únicos `${}` son los del servidor, que insertan valores con `JSON.stringify` (ids de agentes, el guion, la versión del SDK). No los revisa ESLint ni tsc: `test/paginas.test.ts` comprueba que el HTML generado sea JS válido y que la agenda use los mismos estados finales que el dominio. Se evaluó sacarlos a archivos `.js` (assets o módulos de texto de wrangler): cambiaría la config de despliegue y las pruebas de Node ya no podrían generar las páginas, así que se mantienen embebidos.
- **Límites de ESLint**: `max-lines` 750 (un archivo que crece más se parte), sin aserciones `!` fuera de las pruebas, typescript-eslint `strictTypeChecked`, `noUncheckedIndexedAccess` en tsconfig. `console` solo en `src/index.ts` (logs a la observabilidad de Cloudflare) y `scripts/`.
- **Campos que llegan en JSON**: se leen con `aTexto`, `texto` y `esVerdadero` (`src/dominio/texto.ts`), no con `String(...)` suelto.
- **Fechas**: siempre en hora de Chile con `src/dominio/tiempo.ts` (el Worker corre en UTC); las pruebas fijan `AHORA` en un viernes de diciembre de 2026.
- **Prompts.** `agent/*.md` no se formatea con Prettier (se sube tal cual) y cambiarlo cambia lo que dicen los agentes en producción después de `pnpm run agente`.
- Commits chicos y descriptivos en español.
