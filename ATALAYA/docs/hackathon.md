# Hack CChC 2026: bases, criterios y cómo responde ATALAYA

Resumen de la hackathon de la Cámara Chilena de la Construcción (CChC), organizada por su programa Construir Innovando con apoyo de CommunityOS. Lo hizo el equipo el 18 de diciembre de 2026 a partir de la página oficial y de las **Bases Generales, versión 4 (17 de diciembre de 2026)**, y se revisó contra el texto de las bases el 19 de diciembre. Si algo de aquí no calza con las bases, valen las bases.

- Página oficial: <https://innovacion.cchc.cl/hack2026cchc>
- Bases Generales v4 (PDF): [descargar](https://cdn.prod.website-files.com/66e838bf0c96df9e55a46891/6b2448a067a3d05424be0bc5_v4%20Bases%20Generales%20Hack%20CChC%202026.pdf)
- Consultas: innovacion@cchc.cl

## Fechas y lugar

Sede de la CChC, Apoquindo 6750, piso -1, Las Condes, Santiago. Presencial, desde el viernes 18 a las 16:00 hasta el domingo 20 a las 14:00.

| Cuándo          | Qué                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Viernes 18 dic. | Check-in, inauguración y comienzo del trabajo (desde las 16:00 según las bases)                                                 |
| Sábado 19 dic.  | Desarrollo, mentorías y control de avance al cierre                                                                             |
| Domingo 20 dic. | Entrega, demos por track, anuncio de 10 finalistas, final y premiación                                                          |
| 13 ene. 2027    | Los 10 mejores equipos presentan en Tenemos que Innovar 2027 (presencial, en Santiago, con al menos dos integrantes por equipo) |

## Entrega y actividades obligatorias

- **Entrega (domingo 20).** Cada equipo entrega su prototipo y su material de presentación. El Anexo 2 dice: «El código se trabaja en el repositorio asignado a cada equipo. La plataforma, los formatos y los horarios de entrega del material de presentación están por confirmar y se informarán oportunamente». El cuerpo de las bases deja al Anexo 2 la duración de la demo y del pitch de la final, y el Anexo 2 de la versión 4 no la fija.
- **Fuera de plazo.** Las entregas posteriores al horario de cierre no se evalúan, salvo que la falla sea atribuible a la Organización o al recinto.
- **Actividades obligatorias.** Inducción en línea del 15 de diciembre, check-in e inauguración del viernes 18, control de avance del sábado 19, entrega y demo del domingo 20 y, para los equipos finalistas, la final. Quedar entre los diez equipos mejor evaluados compromete además a presentar en Tenemos que Innovar 2027.

## Qué se espera de la solución

Las bases lo dicen así (Anexo 1): «Un agente que hace parte de un trabajo real de la industria, no un chatbot que responde preguntas. Toda solución responde cinco preguntas: quién es su dueño, cuándo actúa, hasta dónde llega sola, cómo se corrige y qué necesita para funcionar en una empresa real».

### Las cinco preguntas que debe responder toda solución

Las bases solo las enuncian. La explicación que sigue a cada una es la lectura del equipo, no texto de las bases.

1. **Quién es su dueño.** Qué persona o rol de la empresa responde por lo que hace el agente.
2. **Cuándo actúa.** Qué lo activa y qué información usa.
3. **Hasta dónde llega sola.** Qué hace sin intervención y qué necesita aprobación humana antes de ejecutarse.
4. **Cómo se corrige.** Cómo una persona lo revisa, interviene o detiene, y cómo queda el registro.
5. **Qué necesita para funcionar en una empresa real.** Las conexiones, los datos y la infraestructura mínima.

ATALAYA las responde, una por una, en el [README principal](../../README.md#las-cinco-preguntas).

### Insumos y origen de los datos

Las bases listan como insumos los documentos públicos reales (bases de licitaciones, normativa, especificaciones técnicas tipo), el material anonimizado que aportan las empresas y los datos propios del equipo con su origen declarado. ATALAYA usa documentos públicos (el _Manual de uso y mantención de la vivienda_ de la CChC, la LGUC y la OGUC, con la fuente en cada ficha del manual) y datos propios, inventados para la demo y declarados como ficticios.

### Tracks

Las líneas temáticas son orientativas y no excluyentes: una solución puede cruzar más de una si resuelve el problema declarado en al menos una.

| Track                                      | Ámbito                                                                                                                          | Quién lo vive                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1. Agentes para el desarrollo del proyecto | El diseño y la definición del proyecto, que siguen vigentes durante toda la construcción                                        | Mandantes, inmobiliarias, oficinas de arquitectura y cálculo, especialistas y estudios de propuesta             |
| 2. Agentes para la obra                    | Los procesos de ejecución en terreno: planificación, control de avance, coordinación de cuadrillas, seguridad, calidad y bodega | Jefes y jefas de obra, oficina técnica, capataces, prevención y subcontratistas                                 |
| **3. Agentes para la cadena de valor**     | **La relación entre los actores de un proyecto, en una industria muy atomizada**                                                | **Inmobiliarias, mandantes, constructoras, concesionarias, subcontratistas, proveedores y actores financieros** |

ATALAYA compite en el **track 3**. La postventa es la etapa en que la inmobiliaria, la constructora, los subcontratistas de cada partida, la administración del edificio y el propietario tienen que coordinarse.

## Criterios de evaluación (bases v4)

Las dos rúbricas están publicadas en las bases y se mantienen sin cambios durante todo el concurso. Cada criterio se califica de 1 a 7, con un decimal, y la nota de cada equipo es el promedio de las notas de sus evaluadores, ponderado por los pesos de la rúbrica. En las tablas, el criterio, el peso y «Qué se evalúa» son texto de las bases; la última columna es del equipo.

**Preselección** (rúbrica de selección de finalistas). Presentan todos los equipos, cada entrega la evalúan al menos tres integrantes del jurado y los diez mejores puntajes pasan a la final.

| Criterio                                        | Peso | Qué se evalúa (texto de las bases)                                                                                                                                                                                                                                                                                                                                                                    | Dónde lo muestra ATALAYA                                                                                                                                                                                  |
| ----------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pertinencia frente al desafío                   | 25 % | Qué tan directamente la propuesta aborda el problema declarado en la línea temática, a quién afecta y qué cambiaría en la operación actual si se usara.                                                                                                                                                                                                                                               | [El problema](../../README.md#el-problema) con fuentes públicas; track 3                                                                                                                                  |
| Avance construido durante la hackathon          | 30 % | Qué construyó el equipo durante las tres jornadas, contrastado con su declaración del estado inicial, y la evidencia de que lo construido funciona: demostración en vivo, datos reales o simulados, pruebas.                                                                                                                                                                                          | [Declaración de estado inicial](declaracion-estado-inicial.md) e historial de git; 487 pruebas automáticas (`pnpm run test`); demo desplegada ([Pruébalo](../../README.md#pruébalo)), con datos ficticios |
| Calidad y adecuación de las decisiones técnicas | 25 % | Si las decisiones técnicas son coherentes con el problema y con el tiempo disponible, y si el equipo puede explicarlas y defenderlas. Se evalúa la pertinencia de lo elegido, no la cantidad de tecnologías utilizadas.                                                                                                                                                                               | [Arquitectura y decisiones](arquitectura.md); [robustez](robustez.md); [trazabilidad](trazabilidad.md)                                                                                                    |
| Valor de uso y experiencia                      | 20 % | Claridad y utilidad de la solución para quien la usaría en obra o en oficina técnica: si se entiende qué hace, cómo y para quién, y la usabilidad efectiva del prototipo. No se evalúa su estética. Se considera si la solución responde las cinco preguntas del Anexo 1: quién es su dueño, cuándo actúa, hasta dónde llega sola, cómo se corrige y qué necesita para funcionar en una empresa real. | [Las cinco preguntas](../../README.md#las-cinco-preguntas); [producto](producto.md); [guion de la demo](guion-demo.md)                                                                                    |

**Final.** Los diez finalistas presentan ante el jurado de la final, que define el primer, el segundo y el tercer lugar.

| Criterio                                        | Peso | Qué se evalúa (texto de las bases)                                                                                                                                                                                                                           | Dónde lo muestra ATALAYA                                                                                         |
| ----------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Demostración funcional                          | 30 % | Qué tan convincentemente el equipo muestra la solución funcionando frente al problema, con evidencia verificable.                                                                                                                                            | [Guion de la demo](guion-demo.md): `/llamada?prueba`, `/incidentes`, `/constructora`, `/traza`, `/gobernanza`    |
| Pertinencia y potencial de impacto              | 25 % | Ajuste al problema declarado y magnitud del cambio que la solución podría producir en la operación de una empresa del sector.                                                                                                                                | [El problema](../../README.md#el-problema) e [impacto potencial](../../README.md#beneficios-e-impacto-potencial) |
| Calidad y adecuación de las decisiones técnicas | 25 % | Coherencia y justificación de las decisiones técnicas tomadas, y capacidad del equipo de explicarlas.                                                                                                                                                        | [Arquitectura y decisiones](arquitectura.md)                                                                     |
| Claridad de la presentación y del uso previsto  | 20 % | Claridad del pitch, comprensión del usuario al que se dirige y descripción realista de lo que haría falta para validar la solución en terreno. Incluye qué necesitaría la solución para funcionar en una empresa real y quién sería su dueño dentro de ella. | [README](../../README.md), [lámina de valor](lamina-valor.md) y [piloto en terreno](piloto-en-terreno.md)        |

**Desempate:** primero la nota de «Avance construido durante la hackathon» (preselección) o de «Demostración funcional» (final); luego la nota de pertinencia; y, si el empate persiste, una votación del jurado.

**Retroalimentación:** todos los equipos evaluados reciben una retroalimentación breve y escrita sobre su propuesta dentro de los diez días hábiles siguientes a la premiación.

> El equipo había anotado cuatro dimensiones informales: originalidad e impacto, profundidad técnica, valor de uso y viabilidad. No son los criterios de las bases v4, que publican las rúbricas ponderadas de arriba. Este documento usa las rúbricas.

## Reglas que afectan al proyecto

- **El repositorio del concurso es público de forma permanente** y su contenido se considera divulgado. Por eso no lleva claves, ids de cuenta ni datos personales reales. El estudio de postventa del equipo y las transcripciones de mentoría quedan fuera de git (`ATALAYA/.gitignore`). La investigación comercial sí está publicada, en [`investigacion-comercial/`](../../investigacion-comercial/HALLAZGOS.md): es una simulación con 16 inmobiliarias ficticias, no una validación con empresas reales.
- **El desarrollo previo se declara.** Las bases piden una declaración del estado inicial: qué existe ya, en qué estado se encuentra y qué componentes piensa reutilizar el equipo. Se entrega antes de la inducción del 15 de diciembre a la Organización y al jurado, no se publica y se pudo actualizar en el check-in del viernes 18; el Anexo 2 dice que el trabajo previo se declara «en el formulario de check-in del viernes». Trabajar sobre un desarrollo previo no declarado deja al equipo fuera de competencia. La [declaración de estado inicial](declaracion-estado-inicial.md) de este repositorio es pública y trae la evidencia de git; la que piden las bases es la que recibe la Organización.
- **La solución se construye durante el evento**, en el repositorio que entrega la Organización: la adaptación, la integración y la demostración frente al problema del track. El jurado evalúa ese avance, no el tamaño de lo preexistente, y lo verifica con tres insumos: la declaración del estado inicial, el control de avance del sábado y la información disponible en los repositorios.
- **Se permiten asistentes de IA, plantillas, API y servicios externos**, «declarando los que sean relevantes para la solución», y reutilizar librerías, modelos, servicios de terceros y código abierto si están declarados y se respetan sus licencias. El equipo debe poder explicar sus decisiones técnicas y responde por el resultado. ATALAYA declara lo que usa en la [declaración de estado inicial](declaracion-estado-inicial.md) y en la [tabla de herramientas del README](../../README.md#herramientas). El inventario completo, según el código, es este:
  - **ElevenLabs Agents:** voz, reconocimiento de voz y turnos de los dos agentes, y su SDK de navegador (`@elevenlabs/client`), que las páginas cargan desde el CDN jsDelivr.
  - **Modelo del agente de voz:** se elige con la variable `LLM`. Sin ella, `scripts/crear-agente.mjs` usa `gpt-4.1-mini`; con `LLM=claude-…` y una clave de Anthropic, Claude (`.env.example` propone `claude-sonnet-5-5`). Cuál está desplegado: _a confirmar por el equipo._
  - **Claude (API de Anthropic):** Sonnet 5.5 juzga el troleo en cada frase de `/llamada` y revisa las fotos de forma preliminar; Haiku 5.5 arma la ficha en vivo. Solo si existe la clave `ANTHROPIC_API_KEY`.
  - **Cloudflare:** Workers, Durable Objects (SQLite) y D1. Opcionales: Access y AI Gateway.
  - **Twilio:** SMS y WhatsApp. Adaptador opcional, apagado si no están las variables `TWILIO_*`.
  - **Open-Meteo:** pronóstico de lluvia. El adaptador está escrito y probado con respuestas simuladas; la demo usa una fuente de prueba.
  - **Three.js** (desde jsDelivr) y las tipografías **Geist y Geist Mono** (desde Google Fonts), en las páginas.
  - **Herramientas de desarrollo:** TypeScript, Wrangler, ESLint, typescript-eslint, Prettier y knip. El Worker no tiene dependencias de ejecución.
  - **ChatGPT (OpenAI):** ilustración de la cordillera de la portada, según los metadatos de [`identidad/cordillera.png`](../identidad/cordillera.png).
  - **Claude Code:** asistente de programación; los commits lo indican con `Co-Authored-By`.
  - **Fuentes públicas:** el _Manual de uso y mantención de la vivienda_ de la CChC (versión 2022 y 8.ª edición, de 2012), la LGUC y la OGUC, y las cifras de [El problema](../../README.md#el-problema), cada una con su fuente.
  - **Fuera de la solución:** [`herramientas/voz-chile/`](../../herramientas/voz-chile/README.md) usa VoxCPM2 (Apache 2.0) sobre Nano-vLLM (MIT), voces de OpenSLR SLR71 (CC BY-SA 4.0) y las librerías de Python de su `requirements.txt`; la [investigación comercial simulada](../../investigacion-comercial/metodologia.md) se escribió con modelos Claude (Opus y Sonnet).
- **No se pueden incorporar datos personales reales** sin autorización expresa de su titular y de la Organización. Todos los datos de la demo son inventados: inmobiliaria, edificios, equipo, subcontratistas, fechas e historial. Las inmobiliarias y las personas de la investigación comercial simulada también son ficticias.
- **Confidencialidad.** La información no pública de las empresas socias es confidencial, y no se divulgan ideas, propuestas ni modelos de negocio de otros participantes, mentores u Organizadores.
- La propiedad intelectual sigue siendo del equipo. Usar logotipos o marcas de la CChC o de CommunityOS requiere autorización previa y por escrito. Las bases prefieren el software open source y exigen respetar las licencias y condiciones de uso de los componentes de terceros.

## Premios

1. **Primer lugar:** viaje al Web Summit Río 2027 (Río de Janeiro, 14 al 17 de junio de 2027) para todos los integrantes del equipo. Cubre entradas, pasajes aéreos ida y vuelta en clase económica, alojamiento y traslados desde y hacia el aeropuerto; no cubre alimentación, seguros, visados, tasas ni gastos personales. Es indivisible y no se canjea por dinero.
2. **Segundo lugar:** $3.000.000 líquidos para el equipo.
3. **Tercer lugar:** $2.000.000 líquidos para el equipo.

Los tres equipos premiados entran a la Comunidad Construir Innovando.

## Exploraciones descartadas

Durante el evento, el equipo exploró en paralelo otras dos ideas en el mismo repositorio. Las dos se descartaron para concentrar el trabajo en ATALAYA y se eliminaron de `main` el 19/12, en el commit `b8b1d98`. Siguen en la historia de git: el commit `0bb32e3` de `main` las tiene completas, tal como estaban cuando se eliminaron, y `Tierra` además tiene su propia rama, `origin/Tierra`, con commits que no llegaron a `main`.

| Carpeta             | Idea                                                                                                                                                                                           | Qué se aprovechó en ATALAYA                                                                                                                                                                                                                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Kepler/` (Holgura) | Un agente que reprograma la obra cuando un proveedor avisa que se atrasa un material crítico: consulta a los subcontratistas y deja una propuesta para que el administrador de obra la apruebe | El resumen de las bases de este documento. También el principio de que el modelo no calcula ni decide lo que tiene consecuencias de costo: lo hace un motor determinista, y la persona aprueba antes de comunicar                                                                                                                                         |
| `Tierra/`           | Agentes que acompañan la inspección de una vivienda terminada desde el celular (voz, cámara y medición) y coordinan la reparación con cada contraparte                                         | La idea de registrar cada falla con evidencia y con la partida responsable. La revisión de fotos con Claude, con un resultado inferido para revisión humana. La búsqueda de fuentes públicas de postventa (en Tierra: MINVU, SERNAC y Poder Judicial); de ellas, [El problema](../../README.md#el-problema) de ATALAYA cita cifras del SERNAC y del MINVU |

La última columna es el recuento que hizo el equipo al descartarlas. El origen del resumen de las bases se puede comprobar en git: `git show 0bb32e3:Kepler/COMPETENCIA.md`.

Para ver cualquiera de las dos:

```bash
git show 0bb32e3:Kepler/README.md
git show 0bb32e3:Tierra/README.md
```

```bash
git log --oneline origin/Tierra -- Tierra
```

Hoy `main` tiene, además de `ATALAYA/`, dos carpetas que no son exploraciones descartadas: [`herramientas/`](../../herramientas/README.md), con un proyecto de apoyo de texto a voz, independiente de la demo, e [`investigacion-comercial/`](../../investigacion-comercial/HALLAZGOS.md), con la investigación comercial simulada.
