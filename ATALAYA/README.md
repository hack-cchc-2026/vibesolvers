# ATALAYA

Postventa inmobiliaria atendida por un agente de voz. El agente conversa y propone. El servidor decide qué se ejecuta y deja traza de cada paso.

La arquitectura y sus decisiones están en [ARQUITECTURA.md](ARQUITECTURA.md). Las convenciones del repo, en [CLAUDE.md](CLAUDE.md).

## El problema

Los reclamos de postventa llegan por teléfono, correo o formulario, y se derivan a mano.

- El propietario llama y nadie sabe en qué va su caso.
- Las visitas se coordinan a mano entre inmobiliaria, constructora y subcontratistas.
- Cuando una IA atiende, nadie puede reconstruir qué decidió, por qué y cuánto costó.
- Cerca de la mitad de los primeros reclamos se resuelve explicando lo básico. Es el testimonio de un mentor de la CChC, no un estudio ([docs/lamina-valor.md](docs/lamina-valor.md)).

## Qué hace

Javi, el agente de voz (ElevenLabs), atiende al propietario y llama a las tools del Worker.

- Registra el reclamo y aplica las reglas de garantía (partida, plazo del art. 18 de la LGUC, quién responde).
- Responde dudas de uso con las 58 fichas del manual del propietario, cada una con su fuente.
- Coordina la visita: llama al técnico para confirmar la hora o manda una solicitud justificada a la constructora.

## Por qué es un harness

El agente no toca datos ni escribe a nadie directo. Cada acción pasa por el Worker, que la revisa con reglas fijas. Los archivos están en `src/dominio/`.

| Control              | Qué hace                                                  | Archivo              |
| -------------------- | --------------------------------------------------------- | -------------------- |
| Permisos por actor   | Quién puede hacer cada acción, también el agente (D1)     | `gobernanza.ts`      |
| Guardián             | Topes de duración, acciones y gasto, sin IA               | `guardian.ts`        |
| Salida controlada    | Revisa modo, pausas y edificio antes de cada envío        | `salida.ts`          |
| Protocolo de crisis  | Da los números de emergencia, corta y avisa a la jefatura | `crisis.ts`          |
| Defensa contra loops | Frase repetida o fuera de tema: avisa 3 veces y corta     | `control-llamada.ts` |
| Traza                | Cada paso con actor, regla, disparador, duración y costo  | `trazador.ts`        |

Los permisos y los dos protocolos (`protocolos.ts`) se configuran en `/gobernanza`. Se ajustan, no se apagan. Una emergencia nunca queda bloqueada por un tope.

## Pantallas

Cada pantalla es una ruta del Worker (`src/index.ts`).

| Ruta              | Para qué                                                   |
| ----------------- | ---------------------------------------------------------- |
| `/llamada`        | Teléfono del propietario; `?prueba` sigue un guion         |
| `/agenda`         | Llamadas en vivo, reclamos y semana de visitas             |
| `/tecnico`        | Teléfono del técnico: suena cuando el agente pide una hora |
| `/incidentes`     | Incidentes de edificio, contactos preventivos y gas        |
| `/constructora`   | Solicitudes: aceptar, pedir antecedentes o declinar        |
| `/chat`           | Chat de postventa con texto, fotos y ficha de la visita    |
| `/cierre`         | Quien fue a la visita confirma o corrige al agente         |
| `/proactivo`      | Avisos por clima y llamadas después de la mudanza          |
| `/manual`         | Búsqueda en las fichas del manual del propietario          |
| `/panel`          | Fallas por partida y subcontratista (historial ficticio)   |
| `/traza`          | Línea de tiempo de cada caso, exportable en JSON           |
| `/conversaciones` | Lo que el guardián reconduce, deriva o corta               |
| `/gobernanza`     | Modo, pausas, permisos, protocolos, edificios y reglas     |
| `/activacion`     | Requisitos e importación por CSV para una inmobiliaria     |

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

## Desplegar

Se despliega en tu cuenta de Cloudflare, con su propia base D1.

```bash
pnpm exec wrangler d1 create atalaya          # poner el database_id en wrangler.jsonc
pnpm exec wrangler d1 migrations apply atalaya --remote
pnpm exec wrangler secret put TOOLS_SECRET
pnpm run deploy
```

Después, `pnpm run agente` crea o actualiza los agentes de ElevenLabs. Eso, el deploy y cualquier llamada real gastan plata: hazlo solo cuando lo decidas.

## Límites conocidos

Lo que hay que saber antes de usarlo con una inmobiliaria real.

- Los datos del modo demo son inventados: inmobiliaria, proyectos, equipo e historial.
- Sin Cloudflare Access, el navegador declara el actor de cada persona (`x-actor`). Ver [docs/acceso.md](docs/acceso.md).
- No hay telefonía real: propietario y técnico llaman desde el navegador.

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
