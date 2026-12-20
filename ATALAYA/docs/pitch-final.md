# Pitch de la final: qué decir en 5 minutos

Lo que se dice, bloque por bloque. La llamada sigue el [libreto de la llamada](libreto-llamada.md). Cada cifra y cada afirmación tiene su respaldo en el repositorio, enlazado al final.

Los tiempos son una referencia. Las bases no fijan la duración del pitch. La organización recomendó unos 5 minutos de presentación y unos 3 de preguntas. Los textos se midieron a unas 150 palabras por minuto: el inicio tiene unas 80 palabras y el bloque final, unas 290. Hay que ensayarlos con cronómetro.

**La frase para que el jurado recuerde:** «Una postventa que contesta al tiro y no promete lo que no puede cumplir». _El equipo elige si usa esta frase o la de la portada, «La postventa que se anticipa». Conviene repetir siempre la misma._

## 0:00 – 0:30 · Quiénes somos y el dolor

**En pantalla:** una lámina con las dos cifras y sus fuentes.

> «Somos VibeSolvers, track 3, cadena de valor.
>
> A un propietario le aparece una humedad en su depto nuevo y llama a la inmobiliaria. La inmobiliaria pasa el caso a la constructora, y la constructora al subcontratista. En ese pasamanos se pierde todo: la rapidez de las soluciones tiene un **4 % de satisfacción**, y pasan **27 días** entre la inspección y la orden de trabajo.
>
> ATALAYA es un agente de voz que contesta esa llamada y coordina a todos. Mírenlo.»

## 0:30 – 3:00 · La demostración: la llamada

**En pantalla:** `/agenda` en el proyector. La ficha del caso se llena mientras se habla.

> «[Nombre] va a llamar como Pedro, un propietario enojado. Ojo con la pantalla.»

Después, la llamada del [libreto](libreto-llamada.md), sin interrumpir. Mientras el agente espera a Rodrigo, quien presenta puede señalar la ficha en pantalla, sin hablar encima.

## 3:00 – 5:00 · Cómo funciona y qué falta para usarlo

### 3:00 – 3:15 · Qué fue real y qué simulado

> «En el demo, la constructora y el técnico responden solos. Eso es simulado, y la traza lo marca. El registro, la garantía y la agenda son el código real.»

### 3:15 – 4:00 · La arquitectura, con el caso que acaban de ver

**En pantalla:** `/traza?reclamo=REC-1001`, en una pestaña abierta antes y recargada después de la llamada.

> «Esta es la traza de la llamada de Pedro. La ordena un principio: **la IA conversa, las reglas deciden y las personas aprueban**.
>
> La IA conversó con Pedro y extrajo los hechos: humedad en el muro del baño, una guagua en la casa.
>
> Con esos hechos decidieron las reglas, no el modelo: la garantía, según el artículo 18 de la Ley General de Urbanismo y Construcciones, la urgencia y a qué subcontratista le toca. Cada paso queda con quién decidió y con qué regla, y cada herramienta, con su tiempo y su costo.
>
> Y lo que compromete a la empresa lo aprueba una persona: la constructora acepta antes de que vaya su técnico, y postventa aprueba el aviso al vecino de abajo antes de que salga.»

### 4:00 – 4:20 · Hasta dónde llega solo y cómo se corrige

> «El agente no promete plazos ni cobertura: ya lo vieron con el "¿cuándo vienen?". _(Si en la llamada se saltaron esa frase, decir solo «El agente no promete plazos ni cobertura».)_
>
> Y se corrige sin programar: la jefatura lo pausa con un botón, las reglas tienen versiones y se restauran, y lo que corrige el técnico después de la visita manda sobre lo que dijo el agente.»

### 4:20 – 4:45 · Quién es su dueño y qué necesita una empresa

> «Su dueña es la jefatura de postventa de la inmobiliaria. Para partir necesita cuatro planillas que ya tiene en Excel: proyectos, unidades, equipo y subcontratos. También necesita desviar su número actual al agente cuando nadie contesta. Cuesta unos 200 dólares al mes para una inmobiliaria mediana.»

### 4:45 – 5:00 · Cómo se valida en terreno, y la frase final

> «Hoy funciona con datos ficticios. Lo siguiente es un piloto en un edificio, en modo observación, medido contra la línea base de la propia inmobiliaria.
>
> Una postventa que contesta al tiro y no promete lo que no puede cumplir. Gracias.»

## Si preguntan

- **¿Mejora en cuánto?** «No lo afirmamos: no hay una operación real que lo mida. Los indicadores ya se calculan y el piloto los mide.»
- **¿Qué pasa si la IA se equivoca?** «La IA no decide la garantía ni la urgencia: lo hacen reglas escritas. Y el cierre del técnico corrige lo que dijo el agente.»
- **¿Y si alguien lo trolea o está en crisis?** «Si lo insultan, avisa dos veces y corta a la tercera. Si alguien dice que se quiere hacer daño, da los números de emergencia y alerta a la jefatura. Esas reglas corren en el servidor, no dependen de la IA.»
- **¿Por qué voz y no un formulario?** «Porque el propietario ya llama por teléfono. Se desvía el número que la inmobiliaria ya tiene.»
- **¿Qué falta antes de usarlo con clientes reales?** «Exigir el acceso por rol, el aviso de grabación, una cola para los casos sin visita y sacar el historial ficticio. Está en el plan del piloto.»

## Respaldo de cada afirmación

| Afirmación | Dónde está |
| --- | --- |
| 4 % de satisfacción con la rapidez y 27 días hasta la orden de trabajo | [README, «El problema»](../../README.md#el-problema): Best Place to Live 2025, vía DF, y PlanOK T1 2025 |
| La IA conversa, las reglas deciden y las personas aprueban | [Arquitectura](arquitectura.md) y `src/dominio/garantias.ts` |
| La constructora acepta y postventa aprueba el aviso al vecino | `/constructora`, `/incidentes` y el [guion de la demo](guion-demo.md) |
| Avisa y corta ante insultos; protocolo de crisis | `src/dominio/control-llamada.ts` y `src/dominio/crisis.ts` |
| Pausa, reglas versionadas y corrección del técnico | `/gobernanza`, `/cierre` y [las cinco preguntas](../../README.md#las-cinco-preguntas) |
| Cuatro planillas, desvío del número y unos US$203 al mes | [Implementación](../../README.md#implementación-en-una-inmobiliaria-real) y [costo de operación](../../README.md#costo-de-operación) |
| Piloto en observación con línea base propia | [Piloto en terreno](piloto-en-terreno.md) |
