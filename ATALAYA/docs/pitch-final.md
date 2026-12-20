# Pitch de la final: qué decir en 4 minutos y 45 segundos

Lo que se dice, bloque por bloque. La llamada sigue el [libreto de la llamada](libreto-llamada.md). Cada cifra y cada afirmación tiene su respaldo en el repositorio, enlazado al final.

Los tiempos son una referencia. Las bases no fijan la duración del pitch. La organización recomendó unos 5 minutos de presentación y unos 3 de preguntas; el pitch ocupa 4:45 de esos 5 minutos, con la llamada de 2:00 como máximo. Los textos se midieron a unas 150 palabras por minuto: el inicio tiene unas 80 palabras y el bloque final, unas 360: a 150 palabras por minuto dura unos 2:24 y tiene 2:15, así que va justo. Hay que ensayarlos con cronómetro; si no alcanza, se acorta la parte técnica.

**La frase para que el jurado recuerde:** «Una postventa que contesta al tiro y no promete lo que no puede cumplir». _El equipo elige si usa esta frase o la de la portada, «La postventa que se anticipa». Conviene repetir siempre la misma._

## 0:00 – 0:30 · El problema, y después quiénes somos

**En pantalla:** la lámina 1 de [pitch-laminas.pdf](pitch-laminas.pdf). Primero el problema, después la presentación: el jurado tiene que entender el dolor antes de saber quién habla.

> «A Pedro le aparece una humedad en su depto nuevo. Llama a la inmobiliaria, que pasa el caso a la constructora, y la constructora al subcontratista. En ese pasamanos se pierde todo: la rapidez de las soluciones tiene un **4 % de satisfacción**, y pasan **27 días** entre la inspección y la orden de trabajo.
>
> Somos VibeSolvers, del track 3, cadena de valor. Hicimos ATALAYA: un agente de voz que contesta esa llamada y coordina a todos. Mírenlo.»

## 0:30 – 2:30 · La demostración: la llamada

**En pantalla:** `/agenda` en el proyector. La ficha del caso se llena mientras se habla.

> «[Nombre] va a llamar como Pedro, un propietario enojado. Ojo con la pantalla.»

Después, la llamada del [libreto](libreto-llamada.md), sin interrumpir. Mientras el agente espera a Rodrigo, quien presenta puede señalar la ficha en pantalla, sin hablar encima.

## 2:30 – 4:45 · Cómo funciona y qué falta para usarlo

### 2:30 – 2:40 · Qué fue real y qué simulado

**En pantalla:** sigue `/agenda`, con el caso recién creado.

> «En el demo, la constructora y el técnico responden solos: eso es simulado, y la traza lo marca. Lo demás es el código real.»

### 2:40 – 3:30 · La parte técnica, siguiendo la llamada

**En pantalla:** la lámina 2, «Cómo funciona»: las piezas en tres columnas, en el orden en que se nombran. Al decir «cada paso queda en esta traza», se cambia a `/traza?reclamo=REC-1001`, en una pestaña abierta antes y recargada después de la llamada. Es el flujo de una tarea, no un diagrama de cajas.

> «Así funciona por dentro: **la IA conversa, las reglas deciden y las personas aprueban**.
>
> La voz y los turnos los pone **ElevenLabs**, que resuelve la latencia y trabaja con el número que la empresa ya tiene.
>
> Cuando el agente necesita hacer algo, llama a una herramienta de nuestro backend en **Cloudflare Workers**. La IA solo extrae los hechos. Reglas en **TypeScript** deciden la garantía según el artículo 18 de la Ley General de Urbanismo y Construcciones, la urgencia y a qué subcontratista le toca. Por eso nunca promete cobertura.
>
> La agenda vive en un **Durable Object**, que procesa una escritura a la vez: no hay dos visitas a la misma hora.
>
> **Claude** detecta el troleo en cada frase, con reglas fijas de respaldo. Hay **487 pruebas** sin red, y cada paso queda en esta traza.»

### 3:30 – 3:50 · Hasta dónde llega sola y lo que aprueba una persona

**En pantalla:** la lámina 3, «¿Hasta dónde llega sola?», con la tabla de permisos de `/gobernanza` y la columna del agente marcada.

> «¿Hasta dónde llega sola? El agente trabaja dentro de un harness: el servidor revisa cada acción contra esta tabla. De todas las acciones, solo tiene tres: registrar el caso, coordinar la visita y anotar la respuesta de un contacto.
>
> Lo que compromete a la empresa lo aprueba una persona: la constructora, antes de mandar a su técnico; postventa, el aviso al vecino de abajo.»

### 3:50 – 4:05 · Cómo se corrige: un ciclo que mejora

**En pantalla:** la lámina 4, «¿Cómo se corrige?», con el loop de tres pasos.

> «¿Cómo se corrige? Es un ciclo. Al cerrar la visita, el técnico confirma o corrige al agente, y lo corregido manda. Cada cierre queda como memoria: una lección para el próximo caso parecido y los patrones del edificio. Y la jefatura mejora las reglas del harness, con versiones y sin programar.»

### 4:05 – 4:30 · Quién es su dueño y qué necesita una empresa

**En pantalla:** la lámina 5, con dos cards: «Quién es su dueño y qué necesita» y «Cómo se valida en terreno».

> «Su dueña es la jefatura de postventa de la inmobiliaria. Para partir necesita cuatro planillas que ya tiene en Excel: proyectos, unidades, equipo y subcontratos. También necesita desviar su número actual al agente cuando nadie contesta. Cuesta unos 200 dólares al mes para una inmobiliaria mediana.»

### 4:30 – 4:45 · Cómo se valida en terreno, y la frase final

**En pantalla:** la misma lámina 5, con la frase final abajo.

> «Hoy funciona con datos ficticios. Lo siguiente es un piloto en un edificio, en modo observación, medido contra la línea base de la propia inmobiliaria.
>
> Una postventa que contesta al tiro y no promete lo que no puede cumplir. Gracias.»

## Qué criterio de la final cubre cada bloque

Rúbrica de la final en las bases v4: notas de 1 a 7. Si hay empate, decide la demostración funcional, después la pertinencia y al final una votación del jurado.

| Criterio | Peso | Dónde se cubre |
| --- | --- | --- |
| Demostración funcional | 30 % | La llamada (0:30 – 2:30) y la traza del mismo caso (2:40 – 3:30) |
| Pertinencia y potencial de impacto | 25 % | El dolor con sus cifras (0:00 – 0:30) y el piloto medido contra la línea base (4:30 – 4:45) |
| Calidad y adecuación de las decisiones técnicas | 25 % | La parte técnica (2:40 – 3:30), el harness y cómo se corrige (3:30 – 4:05) y las preguntas de abajo: cada pieza con su porqué |
| Claridad de la presentación y del uso previsto | 20 % | Quién es su dueño y qué necesita una empresa (4:05 – 4:30) y cómo se valida en terreno (4:30 – 4:45) |

## Si preguntan

- **¿Mejora en cuánto?** «No lo afirmamos: no hay una operación real que lo mida. Los indicadores ya se calculan y el piloto los mide.»
- **¿Qué pasa si la IA se equivoca?** «La IA no decide la garantía ni la urgencia: lo hacen reglas escritas. Y el cierre del técnico corrige lo que dijo el agente.»
- **¿Y si alguien lo trolea o está en crisis?** «Si lo insultan, avisa dos veces y corta a la tercera. Si alguien dice que se quiere hacer daño, da los números de emergencia y alerta a la jefatura. Esas reglas corren en el servidor, no dependen de la IA.»
- **¿Por qué Cloudflare?** «Un solo despliegue, sin servidores que operar. El Durable Object nos da el estado de cada inmobiliaria, las tareas programadas y el orden de la agenda sin otra base de datos ni una cola.»
- **¿Qué modelo usa el agente de voz?** «Claude Sonnet 5.5. ElevenLabs pone la voz y los turnos, y llama a Claude con nuestra clave.» _Verificado el 20/12 en la configuración del agente publicado._
- **¿Por qué no un modelo que decida todo?** «Porque la garantía tiene plazos legales y consecuencias de costo. Una regla escrita se puede revisar y da siempre el mismo resultado; un modelo, no.»
- **¿Por qué voz y no un formulario?** «Porque el propietario ya llama por teléfono. Se desvía el número que la inmobiliaria ya tiene.»
- **¿Qué falta antes de usarlo con clientes reales?** «Exigir el acceso por rol, el aviso de grabación, una cola para los casos sin visita y sacar el historial ficticio. Está en el plan del piloto.»

## Respaldo de cada afirmación

| Afirmación | Dónde está |
| --- | --- |
| 4 % de satisfacción con la rapidez y 27 días hasta la orden de trabajo | [README, «El problema»](../../README.md#el-problema): Best Place to Live 2025, vía DF, y PlanOK T1 2025 |
| La IA conversa, las reglas deciden y las personas aprueban | [Arquitectura](arquitectura.md) y `src/dominio/garantias.ts` |
| ElevenLabs, Cloudflare Workers, Durable Object y Claude, con su porqué | [Arquitectura, §9 «Herramientas y por qué»](arquitectura.md#9-herramientas-y-por-qué) |
| Claude detecta el troleo, con reglas fijas de respaldo | `src/dominio/juez-llamada.ts` y `src/dominio/control-llamada.ts` |
| 487 pruebas sin red | `pnpm run test`, corrido el 20/12 |
| La constructora acepta y postventa aprueba el aviso al vecino | `/constructora`, `/incidentes` y el [guion de la demo](guion-demo.md) |
| Avisa y corta ante insultos; protocolo de crisis | `src/dominio/control-llamada.ts` y `src/dominio/crisis.ts` |
| Pausa, reglas versionadas y corrección del técnico | `/gobernanza`, `/cierre` y [las cinco preguntas](../../README.md#las-cinco-preguntas) |
| Cuatro planillas, desvío del número y unos US$203 al mes | [Implementación](../../README.md#implementación-en-una-inmobiliaria-real) y [costo de operación](../../README.md#costo-de-operación) |
| Piloto en observación con línea base propia | [Piloto en terreno](piloto-en-terreno.md) |
