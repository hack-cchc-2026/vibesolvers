# ATALAYA · código y operación técnica

Esta carpeta contiene todo el sistema. **Qué es ATALAYA, por qué importa y cómo responde a las bases de la hackathon** está en el [README principal](../README.md). Aquí está cómo correrlo, probarlo y recorrer sus pantallas.

## Correrlo

Requiere Node 24 y pnpm. Este repo no se instala con npm: `npm install` falla a propósito.

```bash
pnpm install
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm run dev      # http://localhost:8787
```

Sin ninguna cuenta funcionan en local todas las páginas, las reglas y `/llamada?prueba`, la conversación simulada que ejecuta las mismas tools que una llamada real. La ficha en vivo usa Workers AI en remoto, así que necesita una sesión de Cloudflare (`pnpm exec wrangler login`). Sin ella, la llamada sigue y la ficha no aparece.

## Probarlo

```bash
pnpm run check    # Prettier + tsc + ESLint strictTypeChecked + knip + node --test
```

```bash
pnpm run test     # solo las pruebas
```

```bash
pnpm exec wrangler deploy --dry-run   # compila el Worker sin subir nada
```

**Recorrido sin voz (5 minutos):**
1. Abre `/agenda` y `/tecnico` en dos pestañas. En `/tecnico`, toca «Activar teléfono».
2. Abre `/llamada?prueba`. Pedro, del 1204, reclama por humedad. El reclamo se registra, las reglas deciden que la partida es agua y desagües (5 años, vigente) y que responde un subcontratista. La solicitud sale a la constructora y el agente dice que todavía no hay visita confirmada.
3. En `/constructora`, toca «Aceptar y coordinar». Suena `/tecnico` con la hora que eligió el residente; al tocar «Sí, puedo», la visita queda confirmada y el aviso queda en la bandeja.
4. En `/incidentes`, abre «Registrar un caso de prueba»: «Filtración en el 1204», «Aprobar y enviar», «Segundo reporte» y «Posible fuga de gas».
5. Revisa `/traza?reclamo=REC-1001`, `/gobernanza`, `/panel` y `/cierre`.

El guion completo de la presentación está en [`docs/guion-demo.md`](docs/guion-demo.md).

## Pantallas

El menú de la aplicación agrupa las pantallas por función. Este es el mismo orden.

### Inicio y demostración

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/` | Cualquiera | Bienvenida: qué hace ATALAYA, los paneles de cada persona, una llamada de muestra, quién decide y cómo se implementa. «Entrar a la demo» abre `/agenda`, con el menú lateral de los paneles |

### Operación

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/agenda` | Ejecutivo y jefatura | Llamada en vivo con su ficha, reclamos con su decisión de garantía, contactos pendientes y la semana de cada técnico |
| `/incidentes` | Postventa y administración | Incidentes de edificio, contactos preventivos por aprobar y alertas de gas con acuse |
| `/constructora` | Constructora | Solicitudes justificadas: aceptar, pedir antecedentes o declinar con motivo |
| `/chat`, `/chat/cliente`, `/chat/tecnico`, `/chat/constructora` | Postventa y cada actor | Chat tipo WhatsApp: texto, fotos revisadas y la ficha de la visita. Cada aviso que el demo da por enviado aparece una sola vez en el chat de quien lo recibe (cliente, técnico o subcontratista, constructora) |
| `/cierre` | Quien fue a la visita | Confirma o corrige categoría, partida y causa, con auditoría |
| `/proactivo` | Jefatura | Proactividad: llamadas a quienes compraron hace poco y avisos de clima, con reloj de prueba |

### Supervisión

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/panel` | Constructora y jefatura | Fallas por partida y subcontratista, garantía frente a mal uso, acierto del agente, retenciones, patrones e indicadores con numerador y denominador. El historial es ficticio |
| `/traza` | Auditoría | Línea de tiempo de cada caso: actor, regla, disparador, duración y costo. `/api/traza?descargar=1` la exporta |
| `/conversaciones` | Jefatura | Lo que el guardián reconduce, deriva o corta, con casos extremos para probar |

### Administración

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/gobernanza` | Jefatura | Modo, pausas, bandeja de salida, mensajería, reglas versionadas con historial, permisos y registro de cambios |
| `/activacion` | Jefatura, TI y quien evalúa el producto | La implementación en seis etapas: quién hace cada una, cómo se comprueba y qué requisitos faltan. Incluye plantillas CSV, la importación con errores por fila y las preguntas de un cliente |
| `/manual` | Cualquiera | Busca en las 58 fichas del manual y muestra lo que recibiría el agente |

### Simuladores

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/llamada` | Propietario (celular) | Llamada al agente con subtítulos y la nota del 1 al 7. `/llamada?prueba` reproduce la conversación guionada sin ElevenLabs |
| `/tecnico` | Técnico o subcontratista | Su teléfono: recibe la llamada del agente y responde por voz o con botones |

### Fuera del menú

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/orden/VIS-…` | Técnico | Orden de trabajo imprimible; `/api/orden/VIS-….ics` es la invitación de calendario |
| `/salud`, `/api/respaldo`, `/api/reporte.csv` | TI, jefatura, constructora | Estado sin datos personales, respaldo JSON (solo jefatura) y reporte para Excel sin datos personales |

## Estructura

```
src/index.ts          entrada del Worker: rutas, portero de acceso y guardián
src/dominio/          52 módulos de lógica pura (garantía, filtro, agenda, incidentes,
                      gobernanza, salida, traza, guardián…), probados en Node
src/transporte/       Durable Objects (AgendaDO, ChatDO), adaptadores y tareas programadas
src/paginas/          HTML generado en el servidor; scripts del navegador embebidos
src/datos/            la inmobiliaria ficticia, las reglas iniciales y los umbrales
src/conocimiento/     58 fichas del manual de uso y mantención, con fuente y página
agent/                prompts de los dos agentes de voz
scripts/              crear-agente.mjs (ElevenLabs) y alta-cliente.mjs (instalación nueva)
test/                 node --test con type stripping
```

Las convenciones (capas, el dominio que no nombra a nadie, scripts embebidos sin comillas invertidas, límites de ESLint) están en [`CLAUDE.md`](CLAUDE.md). La arquitectura y los agentes están en [`docs/arquitectura.md`](docs/arquitectura.md).

## Desplegar

Desplegar requiere una cuenta de Cloudflare y otra de ElevenLabs. Estos pasos gastan dinero y cambian servicios reales.

1. `pnpm run deploy` publica el Worker.
2. `pnpm exec wrangler secret put TOOLS_SECRET` guarda el secreto de las tools.
3. `pnpm run agente` crea o actualiza los dos agentes y sus tools a partir de `.env` (ver `.env.example`). Con `LLM=claude-…` y `ANTHROPIC_API_KEY`, el agente usa Claude.
4. Los ids que imprime van en `wrangler.jsonc`, y se despliega otra vez.

Para una inmobiliaria nueva, `pnpm run alta -- <id> "Nombre"` crea `clientes/<id>/`, que no se sube a git. Ver [`docs/producto.md`](docs/producto.md#9-una-inmobiliaria-nueva-sin-tocar-el-código).

El Worker de la demo conserva su nombre histórico (`vibesolvers-postventa`), porque su URL está registrada en las tools de los agentes de ElevenLabs.

## Servicios externos

- **ElevenLabs Agents:** voz, reconocimiento de voz y los dos agentes.
- **Claude (Anthropic):** el modelo del agente de voz (Claude Sonnet 5.5) y la revisión preliminar de fotos, solo si existe `ANTHROPIC_API_KEY`.
- **Cloudflare:** Workers, Durable Objects con SQLite, Workers AI (`@cf/mistralai/mistral-small-3.1-24b-instruct`) y, opcionalmente, Access.
- **Twilio** (opcional, apagado sin `TWILIO_*`): SMS y WhatsApp detrás de la salida controlada ([`docs/mensajeria.md`](docs/mensajeria.md)).

## Fuentes públicas

- *Manual de uso y mantención de la vivienda*, versión 2022, Cámara Chilena de la Construcción (Grupo de Calidad y Postventa del Comité Inmobiliario y Corporación de Desarrollo Tecnológico). Es la base de las fichas de `src/conocimiento/`, cada una con su sección y página. Las fichas son un resumen escrito por el equipo, no una copia.
- Ley General de Urbanismo y Construcciones (DFL 458 de 1975), art. 18: plazos de 10, 5 y 3 años, en `src/dominio/garantias.ts`.
- Ordenanza General de Urbanismo y Construcciones (DS 47 de 1992).

## Documentos

| Documento | Contenido |
| --- | --- |
| [`docs/arquitectura.md`](docs/arquitectura.md) | Arquitectura, agentes, tools, flujos, gobernanza, herramientas y decisiones técnicas |
| [`docs/producto.md`](docs/producto.md) | Implementación en una inmobiliaria: plazos, arquitectura, costos, telefonía, datos, operación, mantenimiento y estado |
| [`docs/activacion.md`](docs/activacion.md) | Instalación, carga de datos, prueba, activación gradual, pausa y reversión |
| [`docs/integracion-real.md`](docs/integracion-real.md) | De dónde sale cada dato en una empresa real, permisos y datos personales |
| [`docs/acceso.md`](docs/acceso.md) | Cloudflare Access y enlaces firmados |
| [`docs/mensajeria.md`](docs/mensajeria.md) | SMS y WhatsApp con Twilio (opcional) |
| [`docs/trazabilidad.md`](docs/trazabilidad.md) | Traza, costos y comparación de herramientas de observabilidad |
| [`docs/robustez.md`](docs/robustez.md) | Qué pasa cuando falla cada pieza |
| [`docs/guion-demo.md`](docs/guion-demo.md) | Guion de la presentación y plan B |
| [`docs/lamina-valor.md`](docs/lamina-valor.md) | Lámina de valor de uso ([versión para proyectar](docs/lamina-valor.html)) |
| [`docs/hackathon.md`](docs/hackathon.md) | Bases, criterios de evaluación, cinco preguntas y exploraciones descartadas |
| [`docs/declaracion-estado-inicial.md`](docs/declaracion-estado-inicial.md) | Qué existía antes del evento y qué se construyó durante |
| [`docs/plan-implementacion.md`](docs/plan-implementacion.md) | Plan de cortes de la versión activable |

## Límites conocidos

- Todos los datos son inventados: inmobiliaria, proyectos, equipo, subcontratistas, fechas, contratos, costos e historial del panel.
- La demo en línea no tiene acceso por rol. Cualquiera con el enlace puede verla, y en modo demo también reiniciarla. Las tools sí exigen un secreto.
- No hay telefonía real: el propietario y el técnico «llaman» desde el navegador.
- En `/llamada?prueba` los costos de voz de la traza quedan en cero, porque no hay minutos ni tokens reales.
