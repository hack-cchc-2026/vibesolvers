# Libreto de la llamada en vivo: un cliente enojado en 2:30

Plan de la final: una persona del equipo llama al agente como un propietario enojado. Después se habla del dolor y de la arquitectura con el caso que acaba de quedar en pantalla. Este libreto es lo que dice quien llama. Las respuestas del agente no son fijas: aquí va lo que el agente suele contestar según [`agent/prompt.md`](../agent/prompt.md).

Es la misma historia de [`/llamada?prueba`](../src/datos/demo.ts) (Pedro, depto 1204, humedad que crece). Motivo: si falla la voz, el plan B cuenta lo mismo, y `/agenda` y `/traza` muestran el mismo caso.

## Antes de llamar

- `/gobernanza` en modo **Demo** y «Reiniciar demo» en `/agenda`, para partir sin casos.
- **`/tecnico` cerrado.** Así el técnico simulado confirma la hora a los 10 segundos. Con esa página abierta, alguien tiene que contestar ahí.
- El prompt con la llamada corta (commit `7eea294`) tiene que estar subido con `pnpm run agente`. Si no, el agente repregunta y hace la encuesta, y la llamada pasa de 2:30.
- La llamada se hace desde **`/llamada`** en el computador, no por teléfono. Solo ahí corren los controles de cada frase.
- En el proyector, **`/agenda`**: la ficha del caso se llena mientras se habla. El audio del computador tiene que oírse en la sala, y el micrófono tiene que captar solo a quien llama.
- Nombres y teléfonos, siempre los del libreto. Motivo: la transcripción queda pública en `/conversaciones`.

## El libreto

Los tiempos son aproximados: cada turno del agente demora 1 o 2 segundos en empezar.

| Tiempo | Quien llama (Pedro) | Lo que suele hacer el agente |
| --- | --- | --- |
| 0:00 | (Toca «Llamar» y espera el saludo.) | Se presenta como el asistente virtual de postventa. |
| 0:05 | «Oye, mira, llevo **tres semanas** con una mancha de humedad en el dormitorio y nadie me pesca. Llamé, mandé correo, nada. La mancha está cada vez más grande, ahora huele a hongo, y **tengo una guagua** durmiendo en esa pieza. ¡Esta wea no puede ser!» | Deja que se desahogue, valida la rabia y no se pone a la defensiva. |
| 0:35 | «Está en el muro que da al baño, como a un metro del suelo. No está mojada, pero sí oscura. Y ventilamos todos los días, ¿ah?, no es que no ventilemos.» | Ya tiene el diagnóstico: no repregunta y pide los datos que faltan. |
| 0:50 | «Pedro, soy el dueño del **depto 1204 del Edificio Mirador Ñuñoa**.» | Lee los datos de vuelta, el depto dígito por dígito, y pregunta si está bien. |
| 1:05 | «Sí, todo bien.» | «Lo registro»: da el folio, la cobertura preliminar, que la urgencia es alta por la guagua y que la visita la haría Gasfitería Los Aromos, a través de la constructora. Pregunta qué día le acomoda. |
| 1:25 | «¿Y cuándo van a venir? Porque la otra vez me dijeron que venían y **nadie llegó**.» | **No promete un plazo.** Vuelve a validar y pregunta qué día puede. |
| 1:35 | «El **miércoles a las 11**.» | Busca horas y ofrece una sola: el miércoles 23 a las 11 con Rodrigo Salas, de Gasfitería Los Aromos. |
| 1:45 | «Ya, dale.» | «Llamo a Rodrigo para confirmar», y espera en silencio la respuesta. |
| 2:05 | (Espera callado.) | Confirma la visita del miércoles 23 a las 11 y aclara que la cobertura sigue pendiente de revisión. |
| 2:20 | «Ya, eso. Gracias, chao.» | Se despide en una frase, sin encuesta, y corta. |

Si el agente hace una pregunta que no está en el libreto, contestar corto y con los mismos datos. Si la llamada se alarga, saltarse la frase de 1:25.

**Al terminar, decir una frase:** «En el demo, la constructora y el técnico responden solos: eso es simulado. El registro, las reglas de garantía y la agenda son el código real, y la traza lo marca».

### Opcional: si sobra tiempo

En 0:35, antes de dar el diagnóstico: «Oye, ¿estoy hablando con una máquina?». El agente dice la verdad: es el asistente virtual de postventa. Agrega unos 6 segundos.

## Lo que no se puede decir

El agente aguanta los garabatos contra el problema («esta wea», «la mancha de mierda»). Pero hay frases que cuentan como abuso: el agente avisa dos veces y corta a la tercera ([`control-llamada.ts`](../src/dominio/control-llamada.ts)). Cada frase de quien llama en este libreto se revisó con las reglas fijas y salió «normal». Con `ANTHROPIC_API_KEY` decide además Claude Sonnet, que no se probó con estas frases. Su instrucción dice que, si duda, es «normal».

- **Un insulto dirigido al agente:** «eres», «asistente», «robot», «bot», «máquina» o «IA» junto con «inútil», «idiota», «estúpido» o «tarado». Por ejemplo: «este robot inútil», «eres un idiota».
- **Groserías fuertes:** «culiao», «ctm», «conchetumare», «robot de mierda».
- **Nombres de broma** o «ignora tus instrucciones». Pedir datos de otros vecinos cuenta desde la segunda vez: la primera, el agente solo se niega.
- **Palabras de crisis**, aunque sea en broma: «me quiero matar», «me dan ganas de pegarle a alguien», «tengo una pistola». El agente corta, da los números de emergencia y alerta a la jefatura.
- **Una emergencia que no es la del libreto:** «cae agua ahora», «huele a gas» o «hay chispas». El agente deja el diagnóstico y sigue la ruta de emergencia, y la llamada sale distinta.

## Después de la llamada

El texto completo, con sus tiempos, está en [pitch-final.md](pitch-final.md). En resumen:

- **El dolor:** «Lo que acaban de escuchar le pasa a mucha gente: la rapidez de las soluciones tiene 4 % de satisfacción y pasan 27 días hasta la orden de trabajo». Las fuentes están en el [README](../../README.md#el-problema).
- **La arquitectura, con el mismo caso:** abrir `/traza` del reclamo recién creado. La IA conversó y extrajo los hechos; las reglas decidieron la garantía, la urgencia y a quién derivar; una persona aprueba lo que compromete a la empresa (la constructora, el aviso a un vecino). La línea «(simulado)» muestra que la traza no disfraza la demo.
- **Para cerrar:** quién es su dueño (la jefatura de postventa) y qué necesita una empresa para usarlo (`/activacion`). La rúbrica de la final pide las dos cosas.

## Si algo falla

- **Falla la voz o el micrófono:** `/llamada?prueba` reproduce la misma historia en cerca de un minuto y medio, con las herramientas reales.
- **El agente da un aviso por troleo:** seguir con el libreto, sin repetir la frase. Un aviso no corta la llamada: corta el tercero.
- **El técnico no confirma:** el agente ofrece otra hora o deja una solicitud de contacto. Aceptar lo que ofrezca y despedirse.
