# Hack CChC 2026: bases, criterios y cómo responde ATALAYA

Resumen de la hackathon de la Cámara Chilena de la Construcción (CChC), organizada por su programa Construir Innovando con apoyo de CommunityOS. Lo hizo el equipo el 18 de diciembre de 2026 a partir de la página oficial y de las **Bases Generales, versión 4 (17 de diciembre de 2026)**. Si algo de aquí no calza con las bases, valen las bases.

- Página oficial: <https://innovacion.cchc.cl/hack2026cchc>
- Bases Generales v4 (PDF): [descargar](https://cdn.prod.website-files.com/66e838bf0c96df9e55a46891/6b2448a067a3d05424be0bc5_v4%20Bases%20Generales%20Hack%20CChC%202026.pdf)
- Consultas: innovacion@cchc.cl

## Fechas y lugar

Sede de la CChC, Apoquindo 6750, Las Condes, Santiago. Presencial.

| Cuándo          | Qué                                                                             |
| --------------- | ------------------------------------------------------------------------------- |
| Viernes 18 dic. | Check-in, inauguración y comienzo del trabajo (desde las 16:00 según las bases) |
| Sábado 19 dic.  | Desarrollo, mentorías y control de avance al cierre                             |
| Domingo 20 dic. | Entrega, demos por track, anuncio de 10 finalistas, final y premiación          |
| 13 ene. 2027    | Los 10 mejores equipos presentan en Tenemos que Innovar 2027                    |

## Qué se espera de la solución

Un agente que haga parte de un trabajo real de la industria. Las bases piden expresamente que **no sea un chatbot que responde preguntas**.

### Las cinco preguntas que debe responder toda solución

1. **Quién es su dueño:** qué persona o rol de la empresa responde por lo que hace el agente.
2. **Cuándo actúa:** qué lo activa y qué información usa.
3. **Qué hace solo** y qué necesita aprobación humana antes de ejecutarse.
4. **Cómo se corrige:** cómo una persona lo revisa, interviene o detiene, y cómo queda el registro.
5. **Qué necesita para funcionar:** las conexiones, los datos y la infraestructura mínima en una empresa real.

ATALAYA las responde en el [README principal](../../README.md#las-cinco-preguntas), con un enlace al código que respalda cada respuesta.

### Tracks

| Track                      | Ámbito                                                         | Quién lo vive                                                                                  |
| -------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1. Desarrollo del proyecto | Diseño y definición del proyecto                               | Mandantes, inmobiliarias, arquitectura, cálculo, especialistas                                 |
| 2. Obra                    | Planificación, avance, cuadrillas, seguridad, calidad y bodega | Jefaturas de obra, oficina técnica, capataces, prevención, subcontratistas                     |
| **3. Cadena de valor**     | **Relación entre los actores de un proyecto**                  | **Inmobiliarias, mandantes, constructoras, subcontratistas, proveedores, actores financieros** |

ATALAYA compite en el **track 3**. La postventa es la etapa en que la inmobiliaria, la constructora, los subcontratistas de cada partida, la administración del edificio y el propietario tienen que coordinarse.

## Criterios de evaluación (bases v4)

Notas de 1 a 7, con un decimal.

**Preselección.** Pasan 10 equipos, y cada entrega la evalúan al menos tres jurados.

| Criterio                                                 | Peso | Dónde lo muestra ATALAYA                                                                                               |
| -------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------- |
| Avance construido durante la hackathon                   | 30 % | [Declaración de estado inicial](declaracion-estado-inicial.md) e historial de git; 469 pruebas; demo desplegada        |
| Pertinencia frente al desafío                            | 25 % | [El problema](../../README.md#el-problema) con fuentes públicas; track 3                                               |
| Calidad y adecuación de las decisiones técnicas          | 25 % | [Arquitectura y decisiones](arquitectura.md); [robustez](robustez.md); [trazabilidad](trazabilidad.md)                 |
| Valor de uso y experiencia (incluye las cinco preguntas) | 20 % | [Las cinco preguntas](../../README.md#las-cinco-preguntas); [producto](producto.md); [guion de la demo](guion-demo.md) |

**Final.** De aquí salen los tres premiados.

| Criterio                                        | Peso | Dónde lo muestra ATALAYA                                                                                         |
| ----------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
| Demostración funcional                          | 30 % | [Guion de la demo](guion-demo.md): `/llamada?prueba`, `/incidentes`, `/constructora`, `/traza`, `/gobernanza`    |
| Pertinencia y potencial de impacto              | 25 % | [El problema](../../README.md#el-problema) e [impacto potencial](../../README.md#beneficios-e-impacto-potencial) |
| Calidad y adecuación de las decisiones técnicas | 25 % | [Arquitectura y decisiones](arquitectura.md)                                                                     |
| Claridad de la presentación y del uso previsto  | 20 % | [README](../../README.md), [lámina de valor](lamina-valor.md)                                                    |

**Desempate:** primero el avance construido (preselección) o la demostración funcional (final); luego la pertinencia; luego una votación del jurado.

> El equipo había anotado cuatro dimensiones informales: originalidad e impacto, profundidad técnica, valor de uso y viabilidad. Esos nombres no aparecen en las bases v4, que publican las rúbricas ponderadas de arriba. Este documento usa las rúbricas.

## Reglas que afectan al proyecto

- **El repositorio del concurso es público de forma permanente** y su contenido se considera divulgado. Por eso no lleva claves, ids de cuenta ni datos personales. La investigación interna del equipo y las transcripciones de mentoría quedan fuera de git.
- **El desarrollo previo se declara.** Ver la [declaración de estado inicial](declaracion-estado-inicial.md).
- **Se permiten asistentes de IA, plantillas, API y servicios externos**, siempre que se declaren. ATALAYA declara ElevenLabs, Claude (Anthropic), Cloudflare, Claude Code y las librerías que usa.
- **No se pueden usar datos personales reales** sin autorización. Todos los datos de la demo son inventados: inmobiliaria, edificios, equipo, subcontratistas, fechas e historial.
- La propiedad intelectual sigue siendo del equipo. Usar los logos de la CChC o de CommunityOS requiere autorización.

## Premios

1. Viaje del equipo al Web Summit Río 2027.
2. $3.000.000 líquidos.
3. $2.000.000 líquidos.

Los tres equipos premiados entran a la Comunidad Construir Innovando.

## Exploraciones descartadas

Durante el evento, el equipo exploró en paralelo otras dos ideas en el mismo repositorio. Las dos se descartaron para concentrar el trabajo en ATALAYA y se eliminaron de `main`. Siguen en la historia de git: el último commit de `main` que las contiene es `0bb32e3`, y `Tierra` además tiene su propia rama, `origin/Tierra`.

| Carpeta             | Idea                                                                                                                                                                                           | Qué se aprovechó en ATALAYA                                                                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Kepler/` (Holgura) | Un agente que reprograma la obra cuando un proveedor avisa que se atrasa un material crítico: consulta a los subcontratistas y deja una propuesta para que el administrador de obra la apruebe | El resumen de las bases de este documento. También el principio de que el modelo no calcula ni decide lo que tiene consecuencias de costo: lo hace un motor determinista, y la persona aprueba antes de comunicar                                                    |
| `Tierra/`           | Agentes que acompañan la inspección de una vivienda terminada desde el celular (voz, cámara y medición) y coordinan la reparación con cada contraparte                                         | La idea de registrar cada falla con evidencia y con la partida responsable. La revisión de fotos con Claude, con un resultado inferido para revisión humana. La búsqueda de cifras públicas de postventa (SERNAC, MINVU, fallos judiciales) que respalda el problema |

Para ver cualquiera de las dos:

```bash
git show 0bb32e3:Kepler/README.md
```

```bash
git log --oneline origin/Tierra -- Tierra
```
