# ATALAYA

Postventa inmobiliaria atendida por un agente de voz con IA, con un servidor que decide qué puede hacer ese agente y deja registro de cada paso.

El propietario llama, o escribe, y habla con **Javi**, el asistente virtual (un agente conversacional de ElevenLabs). Javi registra el reclamo, consulta el manual del propietario, pide la visita del técnico o del subcontratista, recibe fotos y avisa con anticipación. El equipo de postventa ve todo en paneles: la agenda, los incidentes, la traza y la gobernanza.

La arquitectura y el porqué de cada decisión están en [ARQUITECTURA.md](ARQUITECTURA.md). El resto de la documentación, en [docs/](docs/).

## El problema

- La postventa se satura: los reclamos llegan por teléfono, correo y mensajes, y una parte se pierde.
- El propietario llama y nadie contesta, o contesta alguien que no sabe en qué va su caso.
- Las visitas se coordinan a mano entre inmobiliaria, constructora y subcontratistas, y se cruzan.
- Muchas consultas son dudas de uso que el manual ya responde, pero nadie lo tiene a mano.
- Cuando una IA atiende, nadie puede reconstruir después qué decidió, por qué y cuánto costó.

## Qué hace

- **Atiende la llamada** desde el navegador o el celular, con subtítulos y la ficha del reclamo que se llena en vivo.
- **Registra el reclamo** y aplica reglas de garantía (partida, plazo legal del art. 18 LGUC, vigencia, quién responde). La IA solo extrae hechos; las reglas deciden.
- **Consulta el manual** del propietario y resuelve dudas de uso con la ficha y su fuente.
- **Coordina la visita**: llama al técnico propio para confirmar la hora, o manda una solicitud justificada a la constructora cuando responde un subcontratista.
- **Revisa fotos** en el chat (con Claude, si está configurado); el resultado es preliminar y lo revisa una persona.
- **Se anticipa**: detecta incidentes de edificio (filtraciones entre pisos, gas), propone contactos preventivos y avisa por clima o después de una mudanza.

## Por qué es un harness

ATALAYA no es el agente: es el arnés que lo rodea. El agente conversa y propone; **el servidor decide** qué se ejecuta, con qué permiso, y deja traza. Ninguna acción del agente toca datos ni sale hacia una persona sin pasar por el Worker.

- **Tools por HTTP.** Cada acción del agente es un llamado a `/tools/*` con un secreto. El agente no tiene acceso directo a la base ni a los canales de salida.
- **Permisos por actor.** La tabla «Permisos por actor» de `/gobernanza` dice quién puede hacer cada acción y cuáles exigen motivo. Se edita en pantalla y se guarda en D1. El servidor la revisa en cada acción (`exigirPermiso`), también si alguien llama la API directo. Sin nada guardado rigen los permisos del código. Solo la jefatura la cambia, con motivo, y nunca pierde el permiso de editarla.
- **Modos de operación.** Demo (edificios ficticios, nada sale) y Producción (edificios y departamentos propios, guardados en D1). En Producción nunca aparecen datos ficticios. El dominio también tiene observación y piloto para una puesta en marcha por etapas.
- **Pausas.** Global, por caso o por campaña, con motivo. Lo pendiente queda retenido.
- **Reglas versionadas.** Cada regla de operación tiene versión, autor, vigencia y motivo. Restaurar una versión crea otra nueva: nada se borra.
- **Guardián de la conversación.** Revisa cada tool antes y después, sin depender del modelo: duración, cantidad de acciones, ráfagas, intentos de agendar, datos inválidos, gasto estimado. Puede reconducir, derivar a una persona o cerrar la llamada. Neutraliza órdenes escondidas en los datos. Una emergencia nunca se bloquea.
- **Revalidación antes de cada salida.** Todo mensaje pasa por la salida controlada, que revisa modo, pausas, edificio y telefonía justo antes de enviar. Lo que no sale queda en la bandeja con su motivo y nunca se cuenta como enviado.
- **Traza.** Cada paso queda con quién lo decidió (IA, regla, persona o sistema), qué regla aplicó, qué lo disparó, cuánto tardó y cuánto costó (medido, estimado o desconocido).

## Pantallas

El menú lateral (`src/paginas/marco.ts`) agrupa las pantallas del equipo que contrata el servicio. «Entrar a la demo» en `/` abre `/agenda`.

### Operación

| Ruta            | Para qué                                                                                                                                | Quién           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `/agenda`       | Llamadas en vivo (varias a la vez, cada una con su ficha en una ventana), reclamos con su decisión de garantía y la semana de cada técnico | Ejecutivo, jefatura |
| `/incidentes`   | Incidentes de edificio, contactos preventivos por aprobar y alertas de gas con acuse                                                    | Postventa, administración |
| `/constructora` | Solicitudes justificadas: aceptar y coordinar, pedir antecedentes o declinar con motivo                                                 | Constructora    |
| `/chat`         | Bandeja de chat de postventa: texto, fotos revisadas y la ficha de la visita                                                             | Postventa       |
| `/cierre`       | Quien fue a la visita confirma o corrige categoría, partida y causa; lo corregido manda sobre lo que dijo el agente                     | Técnico, ejecutivo |
| `/proactivo`    | Proactividad: avisos por clima y llamadas después de la mudanza, con reloj de prueba                                                    | Jefatura        |
| `/manual`       | Busca en las fichas del manual del propietario y muestra lo que recibiría el agente                                                     | Cualquiera      |

En las páginas de Operación una flecha muestra lo que hizo el agente. Solo se mueve con eventos reales de la traza.

### Supervisión

| Ruta              | Para qué                                                                                                      | Quién                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------- | --------------------- |
| `/panel`          | Fallas por partida y subcontratista, garantía frente a mal uso, acierto del agente, retenciones y patrones. El historial es ficticio | Constructora, jefatura |
| `/traza`          | Línea de tiempo de cada caso: actor, regla, disparador, duración y costo. Se exporta en JSON                   | Auditoría, jefatura   |
| `/conversaciones` | Lo que el guardián reconduce, deriva o corta, con casos extremos para probar                                  | Jefatura              |

### Administración

| Ruta          | Para qué                                                                                                    | Quién                 |
| ------------- | ----------------------------------------------------------------------------------------------------------- | --------------------- |
| `/gobernanza` | Modo, pausas, bandeja de salida, mensajería, reglas versionadas, permisos por actor, edificios de producción y registro de cambios | Jefatura              |
| `/activacion` | Implementación por etapas: requisitos, plantillas CSV, importación con errores por fila y preguntas de un cliente | Jefatura, TI          |

### Fuera del menú

| Ruta           | Para qué                                                                                                    | Quién        |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ------------ |
| `/llamada`     | El teléfono del propietario como app de mensajería: el hilo con postventa y el botón de llamar al agente por voz. `/llamada?prueba` simula la conversación sin ElevenLabs | Propietario  |
| `/chat/cliente`| El chat del propietario en el celular: escribir, mandar fotos, recibir la ficha y llamar                    | Propietario  |
| `/tecnico`     | El teléfono del técnico: suena cuando el agente necesita confirmar una hora y responde por voz o con botones | Técnico, subcontratista |
| `/orden/VIS-…` | Orden de trabajo imprimible; `/api/orden/VIS-….ics` es la invitación de calendario                          | Técnico      |

También existen `/chat/tecnico` y `/chat/constructora` (vista de celular de cada actor) y `/salud` (estado sin datos personales).

## Correrlo

Requiere Node 24 y pnpm. Solo pnpm: `npm install` falla a propósito.

```bash
pnpm install
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars   # secretos de prueba para local
pnpm run db:local                # tablas de D1 en local (edificios, departamentos, permisos)
pnpm run dev                     # http://localhost:8787
```

`db:local` y el Worker necesitan el binding `DB` de D1 en `wrangler.jsonc`. Si tu copia no lo trae, agrega:

```jsonc
"d1_databases": [
  { "binding": "DB", "database_name": "atalaya", "database_id": "00000000-0000-0000-0000-000000000000", "migrations_dir": "migraciones" }
],
```

Para probar sin gastar créditos abre `/llamada?prueba`: reproduce una conversación guionada y ejecuta en el Worker las mismas tools que una llamada real. Ábrela junto a `/agenda` y `/tecnico` para ver el recorrido. La ficha en vivo usa Workers AI en remoto y necesita sesión de Cloudflare (`pnpm exec wrangler login`); sin ella la llamada sigue y la ficha no aparece.

Antes de cada commit:

```bash
pnpm run check   # Prettier, tsc, ESLint, knip y node --test
```

`pnpm exec wrangler deploy --dry-run` compila el Worker sin subir nada.

### Lo que gasta plata o toca producción

No corras esto sin decidirlo:

- `pnpm run deploy` publica el Worker.
- `pnpm run agente` crea o cambia los agentes reales de ElevenLabs y sus tools.
- Cualquier conversación o simulación en ElevenLabs gasta créditos. `/llamada` sin `?prueba` usa el agente real.
- `POST /api/reiniciar` en el Worker desplegado borra los datos del demo en vivo (solo responde en modo demo).
- Con las variables `TWILIO_*` configuradas, en piloto o producción y con la telefonía verificada, los SMS y WhatsApp salen de verdad.

### Antes de desplegar

1. `pnpm exec wrangler d1 create atalaya` y poner el `database_id` en `wrangler.jsonc`.
2. `pnpm exec wrangler d1 migrations apply atalaya --remote`.
3. `pnpm exec wrangler secret put TOOLS_SECRET` (y `ELEVENLABS_WEBHOOK_SECRET` para el webhook post-llamada).
4. `pnpm run deploy`, luego `pnpm run agente` con `.env` (ver `.env.example`) y los ids que imprime en `wrangler.jsonc`; se despliega otra vez.

El Worker conserva su nombre histórico, `vibesolvers-postventa`, porque su URL está registrada en las tools de los agentes. El detalle de convenciones y comandos está en [CLAUDE.md](CLAUDE.md).

## Límites conocidos

- Todos los datos del modo demo son inventados: inmobiliaria, proyectos, equipo, subcontratistas, contratos e historial del panel.
- Sin Cloudflare Access configurado todo es público y el actor se elige en la página (encabezado `x-actor`). Las tools sí exigen el secreto. Ver [docs/acceso.md](docs/acceso.md).
- Las tools del agente pasan por el secreto, el guardián, las reglas del dominio y la salida controlada, pero hoy no revisan la tabla de permisos: las acciones `registrar_caso` y `coordinar_visita` están en la tabla y ninguna ruta las exige todavía.
- No hay telefonía real: propietario y técnico «llaman» desde el navegador.
- En `/llamada?prueba` los costos de voz de la traza quedan en cero.

## Documentación

| Documento                                                   | Contenido                                                        |
| ----------------------------------------------------------- | ---------------------------------------------------------------- |
| [ARQUITECTURA.md](ARQUITECTURA.md)                          | Arquitectura, capas, almacenamiento, voz, gobernanza y decisiones |
| [docs/arquitectura.md](docs/arquitectura.md)                | Agentes, tools, recorrido de un caso y herramientas elegidas     |
| [docs/producto.md](docs/producto.md)                        | Implementación en una inmobiliaria real                          |
| [docs/activacion.md](docs/activacion.md)                    | Instalación, carga de datos, activación gradual y reversión      |
| [docs/trazabilidad.md](docs/trazabilidad.md)                | Traza y costos                                                   |
| [docs/robustez.md](docs/robustez.md)                        | Qué pasa cuando falla cada pieza                                 |
| [docs/acceso.md](docs/acceso.md)                            | Cloudflare Access y enlaces firmados                             |
| [docs/mensajeria.md](docs/mensajeria.md)                    | SMS y WhatsApp con Twilio (opcional)                             |
| [docs/integracion-real.md](docs/integracion-real.md)        | De dónde sale cada dato en una empresa real                      |
| [docs/guion-demo.md](docs/guion-demo.md)                    | Guion de la presentación y plan B                                |
| [docs/plan-implementacion.md](docs/plan-implementacion.md)  | Plan de cortes de la versión activable                           |
| [docs/hackathon.md](docs/hackathon.md)                      | Bases y criterios de la hackathon                                |
