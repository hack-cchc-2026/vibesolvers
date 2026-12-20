# ATALAYA

Postventa inmobiliaria atendida por un agente de voz. El agente conversa y propone. El servidor decide qué se ejecuta y deja traza de cada paso.

**Demo en vivo:** [vibesolvers-postventa.vml-2e0.workers.dev](https://vibesolvers-postventa.vml-2e0.workers.dev/) (Worker `vibesolvers-postventa` en Cloudflare, datos ficticios).

La arquitectura y sus decisiones están en [ARQUITECTURA.md](ARQUITECTURA.md). Las convenciones del repo, en [CLAUDE.md](CLAUDE.md).

El problema, las cifras y el estado real del producto están en el [README raíz](../README.md).

## Qué hace

Javi, el agente de voz (ElevenLabs), atiende al propietario y llama a las tools del Worker.

- Registra el reclamo y aplica las reglas de garantía (partida, plazo del art. 18 de la LGUC, quién responde).
- Responde dudas de uso con las 58 fichas del manual del propietario, cada una con su fuente.
- Coordina la visita: llama al técnico para confirmar la hora o manda una solicitud justificada a la constructora.
- Deja una solicitud de contacto o deriva a una persona cuando no hay hora o la piden.

Un segundo agente de voz llama al técnico para confirmar la hora. Las 10 tools de los dos agentes están en [docs/arquitectura.md](docs/arquitectura.md#tools-del-agente-de-voz).

## Por qué es un harness

El agente no toca datos ni escribe a nadie directo. Cada acción pasa por el Worker, que la revisa con reglas fijas. Los archivos están en `src/dominio/`.

| Control                 | Qué hace                                                                    | Archivo              |
| ----------------------- | --------------------------------------------------------------------------- | -------------------- |
| Permisos por actor      | Quién puede hacer cada acción, también el agente (D1)                       | `gobernanza.ts`      |
| Guardián                | Topes de duración, acciones y gasto, sin IA                                 | `guardian.ts`        |
| Salida controlada       | Revisa modo, pausas y edificio antes de cada envío                          | `salida.ts`          |
| Protocolo de crisis     | Da los números de emergencia, corta y avisa a la jefatura                   | `crisis.ts`          |
| Troleo, loops, silencio | Claude Sonnet juzga cada frase (burla, contenido sexual, acoso, discriminación, manipulación, fuera de tema); sin clave o sin respuesta, reglas fijas. Frase repetida o 25 s sin hablar, siempre por reglas. 2 avisos y corta | `control-llamada.ts`, `juez-llamada.ts` |
| Traza                   | Cada paso con actor, regla, disparador, duración y costo                    | `trazador.ts`        |

Los permisos y los dos protocolos (`protocolos.ts`) se configuran en `/gobernanza` y se guardan en D1. Se ajustan, no se apagan. Una emergencia nunca queda bloqueada por un tope. Los protocolos revisan cada frase de `/llamada`; el agente también activa la crisis con la tool `alerta_crisis`, que pasa antes que el guardián.

## Pantallas

Cada pantalla es una ruta del Worker (`src/index.ts`).

| Ruta              | Para qué                                                          |
| ----------------- | ----------------------------------------------------------------- |
| `/`               | Inicio: entrada a la demo y a los paneles de cada rol             |
| `/llamada`        | Teléfono del propietario; `?prueba` sigue un guion                |
| `/agenda`         | Llamadas en vivo y anteriores, reclamos y semana de visitas       |
| `/tecnico`        | Teléfono del técnico: suena cuando el agente pide una hora        |
| `/incidentes`     | Incidentes de edificio, contactos preventivos y gas               |
| `/constructora`   | Solicitudes: aceptar, pedir antecedentes o declinar               |
| `/chat`           | Chat de postventa con texto, fotos y ficha de la visita           |
| `/chat/cliente`   | Vista de celular; igual `/chat/tecnico` y `/chat/constructora`    |
| `/orden/VIS-…`    | Ficha de la visita para imprimir; también `.md`, `.json` e `.ics` |
| `/cierre`         | Quien fue a la visita confirma o corrige al agente                |
| `/expediente/…`   | Expediente de recupero de un reclamo (`REC-…`); `.md` y `.json`   |
| `/proactivo`      | Clima, mudanza y avisos de mantención, con reloj de prueba        |
| `/manual`         | Búsqueda en las fichas del manual del propietario                 |
| `/panel`          | Vacía por ahora (cuatro «~»); el cálculo sale en `/api/panel`     |
| `/traza`          | Línea de tiempo de cada caso, exportable en JSON                  |
| `/conversaciones` | Historial de llamadas con transcripción y decisiones del guardián |
| `/gobernanza`     | Modo, pausas, permisos, protocolos, edificios y reglas            |
| `/activacion`     | Requisitos e importación por CSV para una inmobiliaria            |

`/salud` no es una pantalla: responde en JSON, sin datos de nadie, para un monitor externo.

## Correrlo

Requiere Node 24 y pnpm (npm falla a propósito).

```bash
pnpm install
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm run db:local
pnpm run dev
```

Abre `http://localhost:8787/llamada?prueba` junto a `/agenda` y `/tecnico`. La prueba no gasta créditos de ElevenLabs.

Antes de cada commit, `pnpm run check` corre Prettier, tsc, ESLint, knip y los tests.

## Configurar

El Worker se configura con `vars` en `wrangler.jsonc` (comentadas en `wrangler.example.jsonc`) y con secretos. Sin las opcionales, todo funciona como el demo.

| Variable o secreto                            | Para qué                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `NOMBRE_INMOBILIARIA`, `NOMBRE_AGENTE`        | Nombres que muestran las páginas                                                |
| `AGENT_ID`, `TECNICO_AGENT_ID`                | Ids de los agentes de ElevenLabs (los deja `pnpm run agente` en `.agente.json`) |
| `TOOLS_SECRET` (secreto)                      | Clave de las tools `/tools/*`; la misma va en el `.env` del script de agentes   |
| `ELEVENLABS_WEBHOOK_SECRET` (secreto)         | Firma del webhook post-llamada ([docs/trazabilidad.md](docs/trazabilidad.md))   |
| `PRECIOS`                                     | Precios de la traza de costos, en JSON                                          |
| `ACCESO_EQUIPO`, `ACCESO_AUD`, `ACCESO_ROLES` | Cloudflare Access por rol ([docs/acceso.md](docs/acceso.md))                    |
| `ENLACES_SECRET` (secreto)                    | Firma de los enlaces para quien no tiene cuenta                                 |
| `ANTHROPIC_API_KEY` (secreto)                 | Claude: ficha en vivo, juez de troleo y revisión de fotos (todo opcional)       |
| `TWILIO_*` y `TWILIO_AUTH_TOKEN` (secreto)    | SMS y WhatsApp ([docs/mensajeria.md](docs/mensajeria.md))                       |
| `OCUPADOS_DE_ANTES`                           | `"true"` para que la agenda del demo parta con horas tomadas                    |

El script `scripts/crear-agente.mjs` lee `.env` (ver `.env.example`): la clave y la voz de ElevenLabs, `TOOLS_URL`, el LLM (`LLM`, por defecto `gpt-4.1-mini`; con `ANTHROPIC_API_KEY` y `LLM=claude-…`, Claude) y los cortes por duración y silencio (`LIMITE_LLAMADA_S`, `LIMITE_SILENCIO_S`). `.env.example` propone `LLM=claude-sonnet-5-5`. Como `.env` no se sube, el repositorio no registra qué modelo usa el agente desplegado.

## Desplegar

Se despliega en tu cuenta de Cloudflare, con su propia base D1.

```bash
pnpm exec wrangler d1 create atalaya          # poner el database_id en wrangler.jsonc
pnpm exec wrangler d1 migrations apply atalaya --remote
pnpm exec wrangler secret put TOOLS_SECRET
pnpm run deploy
```

Después, `pnpm run agente` crea o actualiza los agentes de ElevenLabs. Sus ids van en `AGENT_ID` y `TECNICO_AGENT_ID`, y se despliega otra vez. Eso, el deploy y cualquier llamada real gastan plata: hazlo solo cuando lo decidas.

Una inmobiliaria nueva es una instalación propia con el mismo código: `pnpm run alta -- <id> "Nombre"` ([docs/producto.md](docs/producto.md), sección 9).

## Límites conocidos

Lo que hay que saber antes de usarlo con una inmobiliaria real.

- Los datos del modo demo son inventados: inmobiliaria, proyectos, equipo e historial.
- Sin Cloudflare Access, el navegador declara el actor de cada persona (`x-actor`). Ver [docs/acceso.md](docs/acceso.md).
- No hay telefonía real: propietario y técnico llaman desde el navegador.
- `/gobernanza` ofrece los modos Demo y Producción. Observación y piloto existen en el servidor y se activan por la API ([docs/activacion.md](docs/activacion.md)).
- El primer mensaje del agente lo presenta como asistente virtual, pero no avisa que la llamada se graba.
- El historial de llamadas guarda la transcripción completa en D1, sin purga automática.
- En modo demo ningún aviso sale a un teléfono: queda en la bandeja (`enviado_demo`), también la alerta de crisis. Twilio está probado con un `fetch` simulado, no con una cuenta real ([docs/mensajeria.md](docs/mensajeria.md)). El correo no tiene proveedor.
- En modo demo la constructora acepta sola: la aceptación es simulada y queda así en la traza (`aceptarEnDemo` en `src/transporte/coordinador.ts`). Fuera del demo decide una persona en `/constructora`.
- El aviso de mantención y el contacto después de una mudanza quedan como tareas en `/proactivo`: todavía no envían ni llaman.
- Una pausa o el modo observación retienen también la alerta de gas a la guardia. Solo la alerta interna de crisis sale siempre.
- La página `/panel` todavía no dibuja nada: indicadores, patrones y retenciones se calculan y salen en JSON por `/api/panel` y `/api/patrones`.
- Fuera del modo demo, `/api/panel`, los patrones, las retenciones y el expediente todavía suman el historial y los costos ficticios (`src/datos/historial.ts`, `src/datos/retenciones.ts`).
- El clima de `/proactivo` sale de escenarios de prueba. El adaptador de Open-Meteo está escrito y probado, pero el Worker no lo usa.
- Las 58 fichas son una base genérica, parafraseada de manuales públicos. No son el manual de cada proyecto.
- Los datos de una inmobiliaria se cargan a mano: por CSV en `/activacion` o en el mantenedor de edificios de `/gobernanza`. No hay sincronización con su ERP.
- Sin `ANTHROPIC_API_KEY`, la ficha en vivo queda con lo confirmado, el troleo lo deciden las reglas fijas y las fotos quedan «sin validar». Con ella, la revisión de una foto es una sugerencia para que la mire una persona.

El estado pieza por pieza está en [docs/producto.md](docs/producto.md), sección 12. Lo que haría falta para validarlo en terreno, en [docs/piloto-en-terreno.md](docs/piloto-en-terreno.md).

## Documentación

El detalle de cada tema está en `docs/`.

| Documento                                       | Contenido                                    |
| ----------------------------------------------- | -------------------------------------------- |
| [ARQUITECTURA.md](ARQUITECTURA.md)              | Capas, almacenamiento, voz y decisiones      |
| [arquitectura.md](docs/arquitectura.md)         | Agentes, tools y recorrido de un caso        |
| [producto.md](docs/producto.md)                 | Implementación y costos                      |
| [integracion-real.md](docs/integracion-real.md) | De dónde salen los datos de una empresa real |
| [activacion.md](docs/activacion.md)             | Carga de datos y activación por etapas       |
| [trazabilidad.md](docs/trazabilidad.md)         | Traza y costos                               |
| [robustez.md](docs/robustez.md)                 | Qué pasa cuando falla cada pieza             |
| [acceso.md](docs/acceso.md)                     | Cloudflare Access y enlaces firmados         |
| [mensajeria.md](docs/mensajeria.md)             | SMS y WhatsApp con Twilio                    |
| [guion-demo.md](docs/guion-demo.md)             | Guion de la presentación                     |

Qué existía antes del evento y qué se construyó en él está en [docs/declaracion-estado-inicial.md](docs/declaracion-estado-inicial.md). Qué viene de terceros, en [ARQUITECTURA.md](ARQUITECTURA.md), sección 11.
