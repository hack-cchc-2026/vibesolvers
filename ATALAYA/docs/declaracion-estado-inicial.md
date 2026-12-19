# Declaración de estado inicial

Qué existía antes del Hack CChC 2026 y qué construyó el equipo durante el evento, para que el avance se pueda contrastar con evidencia (historial de git, pruebas y demo en vivo).

## Fechas que enmarcan el trabajo

- **Inicio del evento:** viernes 18 de diciembre de 2026, 16:00.
- **Primer commit del equipo:** 18/12, 21:22, en un repositorio privado del equipo (su historia está en la rama `historia-repo-privado`, ver abajo).
- **Publicación en el repositorio del concurso:** 19/12, 00:46, de una sola vez. Por eso los cinco primeros commits del equipo en este repositorio (`7259904` a `472be4b`) tienen exactamente la misma hora: son el contenido del repositorio privado, ordenado por tema, no trabajo hecho en un minuto.
- **Desde entonces** se trabaja directo en el repositorio público, con commits chicos y frecuentes. Todo el proyecto vive en una carpeta propia: `JUPITE/` hasta el 19/12 y `ATALAYA/` desde que el equipo fijó el nombre definitivo (ver abajo).

El único commit anterior al evento en este repositorio (`25a946c`, 17/12 19:28) lo hizo la organización al crear el repositorio: un `README.md` de cinco líneas con el nombre del equipo y el track. No contiene código.

## Historia del repositorio privado (18 y 19 de diciembre)

La historia completa del repositorio privado está publicada en este mismo repositorio, en la rama [`historia-repo-privado`](../../../../commits/historia-repo-privado): 11 commits, del 18/12 21:22 al 19/12 00:33, con sus horas originales en git. Así cualquiera puede comprobar las horas:

```bash
git fetch origin historia-repo-privado
git log --format='%ad %s' --date=format:'%d/%m %H:%M' origin/historia-repo-privado
```

Para publicarla solo se sacó `wrangler.jsonc` (traía el id de la cuenta de Cloudflare) y se reemplazaron por marcadores los ids de los agentes de ElevenLabs y un correo; el resto quedó igual. Desde el 19/12 00:46 se trabaja directo en `main`.

## Historia en el repositorio del concurso

`git log` en este repositorio es la fuente de verdad. Lo que se ve al momento de escribir esto:

| Fecha y hora        | Commit                | Qué se hizo                                                                                                                                                                           |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19/12 00:46         | `7259904` … `472be4b` | Publicación del trabajo del repositorio privado (agenda, Worker, pantallas, agentes de voz, README)                                                                                   |
| 19/12 00:57         | `4795786`             | La demo pasa a la carpeta `JUPITE/` (el repositorio lo comparten varias demos del equipo)                                                                                             |
| 19/12 00:58         | `870df69` … `b639026` | ESLint, Prettier, knip y `pnpm run check`; separación en capas (dominio, transporte, páginas, datos); pruebas de 30 a 49; `CLAUDE.md`                                                 |
| 19/12 00:59         | `5d0b757`             | Los checks pasan sin la cuenta de despliegue                                                                                                                                          |
| 19/12 01:05 – 01:36 |                       | Documentación para el jurado (este archivo, README, lámina de valor, guion de la demo)                                                                                                |
| 19/12 01:07 – 01:21 |                       | Cierre del ciclo: `/cierre`, quien fue a la visita confirma o corrige lo que dijo el agente, con auditoría                                                                            |
| 19/12 01:10 – 01:30 |                       | Garantía legal por reglas (art. 18 LGUC): la IA extrae partida y señales, las reglas deciden plazo, vigencia, responsable y urgencia; el agente llama al subcontratista de la partida |
| 19/12 01:10 – 01:28 |                       | Robustez: validación de teléfono y unidad, tools idempotentes, escrituras atómicas, reintentos, técnico sin respuesta y escalamiento, derivación a una persona, `docs/robustez.md`    |
| 19/12 01:17 – 01:20 |                       | Panel de la constructora (`/panel`) con historial ficticio y decisiones sugeridas por reglas                                                                                          |
| 19/12 01:18 – 01:23 |                       | Manual del propietario: 58 fichas con fuente, búsqueda BM25, tool `consultar_manual` y página `/manual`                                                                               |
| 19/12 01:21 – 01:30 |                       | Traza de decisiones con actor, regla, disparador y costo (`/traza`)                                                                                                                   |
| 19/12 01:32 – 01:34 |                       | Encuesta del 1 al 7 al final de la llamada; orden de trabajo, invitación `.ics`, reporte CSV y bandeja de avisos                                                                      |

Después, el 19/12, el proyecto tomó su nombre definitivo, **ATALAYA**: la carpeta `JUPITE/` pasó a `ATALAYA/` con `git mv` (la historia de cada archivo sigue con `git log --follow`), y se eliminaron las carpetas `Tierra/` y `Kepler/`, dos exploraciones del equipo que se descartaron (ver [`hackathon.md`](hackathon.md#exploraciones-descartadas)).

Las horas son las del autor de cada commit; como se trabajó en paralelo y cada parte se integró con `git pull --rebase`, el orden de `git log` no siempre coincide con la hora. `git log` sigue siendo la fuente de verdad para lo que se agregue después.

## Lo que ya existía y se reutilizó (no es obra del equipo)

- **ElevenLabs Conversational AI:** voz, reconocimiento de voz y orquestación de la conversación telefónica. El equipo escribió los prompts (`agent/`), las tools y el script que crea los agentes (`scripts/crear-agente.mjs`).
- **Claude (Anthropic):** el modelo de lenguaje que se configura para los agentes de ElevenLabs (`LLM` en `.env`) y el que revisa las fotos del chat.
- **Cloudflare Workers, Durable Objects y Workers AI:** donde corre el backend, el estado de la agenda y el modelo que toma notas de la llamada (`@cf/mistralai/mistral-small-3.1-24b-instruct`).
- **Claude Code (Anthropic):** asistente de programación con que el equipo escribió buena parte del código y la documentación durante el evento; los commits lo indican con la línea `Co-Authored-By`.
- **Librerías open source** del `package.json` (TypeScript, Wrangler, ESLint, Prettier, knip) y el SDK de ElevenLabs para el navegador, que las páginas cargan desde un CDN.
- **Fuentes públicas:** Ley General de Urbanismo y Construcciones (art. 18, plazos de responsabilidad) y manuales de uso de la vivienda, usados como base de conocimiento.

## Lo que construyó el equipo durante el evento

Todo el código de `ATALAYA/` (antes `JUPITE/`): el Worker y sus rutas, el Durable Object con la agenda, los reclamos y las llamadas al técnico y al subcontratista, la lógica de disponibilidad y de confirmación, las reglas de garantía, las fichas del manual y su búsqueda, el cierre con auditoría, el panel, la traza, las páginas (`/llamada`, `/agenda`, `/tecnico`, `/cierre`, `/panel`, `/traza`, `/manual`), los prompts de los dos agentes de voz, las tools que llaman, el modo de prueba que simula la llamada sin ElevenLabs y las pruebas automáticas. Los datos (inmobiliaria, proyectos, equipo, subcontratistas, fechas y el historial del panel) son inventados para la demo.

## A confirmar por el equipo

- Si hubo prototipos, maquetas, prompts o código escritos antes del viernes 18/12 a las 16:00 (por ejemplo, pruebas de ElevenLabs o de Cloudflare hechas en otro contexto).
- Si las cuentas de ElevenLabs, Cloudflare y Anthropic se crearon para el evento o ya existían (no cambia el código, pero conviene declararlo).
- Si la idea o la investigación del problema (conversaciones con gente de postventa) son previas al evento.
- Si las herramientas de calidad (configuración de ESLint, Prettier y knip) se copiaron de otro proyecto del equipo: el mensaje del commit `870df69` dice que siguen la configuración de otro proyecto.
