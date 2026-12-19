# Guion de la demo (3 a 4 minutos)

Una llamada real de punta a punta, con la evidencia a la vista: lo que la IA conversa y lo que deciden las reglas.

## Antes de empezar (5 minutos antes)

- **PC conectado al proyector:** `/agenda` a pantalla completa. Tocar «↺ Reiniciar demo» para partir con la agenda vacía.
- **Celular 1 (cliente):** `/llamada`, con volumen alto y la pantalla siempre encendida.
- **Celular 2 (técnico):** `/tecnico`, tocar «Activar teléfono» (sin ese toque el navegador no deja sonar el timbre). Probar una vez con «📞 Llamada de prueba» y colgar.
- **Pestañas de respaldo en el PC:** `/llamada?prueba`, `docs/lamina-valor.html` `/cierre`, `/panel` y una terminal en `JUPITE/` con `pnpm run check` ya corrido (para mostrar las pruebas en verde sin esperar).
- Quién hace qué: una persona habla con el jurado, otra hace de propietario y una tercera tiene el teléfono del técnico. *A confirmar por el equipo: quién toma cada rol.*

## Guion

| Tiempo | Qué se dice | Pantalla | Qué mostrar como evidencia |
| --- | --- | --- | --- |
| 0:00 – 0:25 | «La postventa es la etapa peor evaluada de la compra de una vivienda. Un mentor sectorial de la CChC nos dijo que contestar al tiro baja el problema a la mitad, y que cerca de la mitad de los primeros reclamos se resuelven explicando lo básico. Esto es para la jefatura de postventa de una inmobiliaria.» | Lámina de valor | Que las cifras son testimonio experto, no un estudio (está escrito en la lámina). |
| 0:25 – 0:35 | «Pedro tiene una mancha de humedad. Llama.» | `/agenda` en el proyector | El agente está «Esperando llamadas». |
| 0:35 – 1:35 | El propietario llama desde el celular 1: «Llevo tres semanas con una mancha de humedad en el dormitorio y nadie me pesca». Responde las preguntas del agente (muro que da al baño, no está mojada), da nombre y unidad (Pedro, depto 1204 del Edificio Mirador Ñuñoa) y confirma cuando el agente lee los datos de vuelta. | `/agenda`: llamada en vivo, transcripción y ficha | La ficha se llena sola mientras habla (Workers AI). El agente **lee los datos de vuelta antes de registrar**: la tool se niega a registrar sin esa confirmación, o si la unidad no existe en el proyecto. Aparece el reclamo con número, categoría, urgencia y diagnóstico. |
| 1:35 – 2:15 | El agente dice que está en garantía y que la ve la empresa que instaló la gasfitería. El propietario pide «el miércoles, en la mañana» y elige una hora. El agente dice que va a llamar a quien va. Suena el celular 2: la persona del subcontratista contesta y dice «sí, puedo». | `/agenda` (reclamo con su decisión de garantía) y el celular 2 en alto | **La garantía la decidieron las reglas, no la IA:** partida «red de agua potable y desagües», 5 años desde la recepción definitiva, vigente, responde el subcontratista, urgencia alta por riesgo para la salud (una guagua y hongos). Las horas salen de la agenda de quien responde. La visita aparece en la semana con el detalle del reclamo. |
| 2:15 – 2:45 | «Esto quedó registrado paso a paso.» Y luego: «Pasó la visita. Encontraron que era condensación, no una falla de construcción, y lo corrigen.» | `/traza?reclamo=REC-1001` y después `/cierre` → «Usar ejemplo» → «Guardar cierre» | En la traza, cada paso con su actor (IA, regla, técnico) y la regla aplicada. En el cierre, la tabla de auditoría: quién, cuándo y «causa: falla de construcción → mal uso». Lo corregido manda sobre lo que dijo el agente. |
| 2:45 – 3:15 | «La constructora ve qué partidas y subcontratistas fallan, y qué es mal uso. Las decisiones sugeridas salen de reglas fijas, no de la IA.» | `/panel` | El cierre recién hecho aparece en «Cierres de la demo en vivo». Una decisión sugerida con su regla escrita (por ejemplo «≥ 3 fallas de construcción»). Decir que el resto es un **historial ficticio** para ilustrar. Si hay tiempo, la terminal con `pnpm run check` en verde. |
| 3:15 – 3:45 | «El dueño es la jefatura de postventa. Para llevarlo a una empresa necesita su CRM de postventa, un número telefónico, los datos de entregas y subcontratistas, y un piloto de unas semanas en un proyecto que mida tiempo de respuesta y reclamos resueltos en la llamada.» | `README.md`, sección «Las 5 preguntas» | Las 5 preguntas respondidas por escrito en el repositorio. |

Si sobra tiempo, mostrar el caso de lo básico: el propietario dice que «los vidrios amanecen mojados»; el agente consulta el manual (`consultar_manual`), explica que es condensación y cómo ventilar, y el reclamo queda «resuelto en la llamada», sin visita. En `/manual?q=vidrios mojados en la mañana` se ve la ficha exacta que recibió el agente, con su fuente (manual de la CChC, ficha C-5, p. 32-33).

## Plan B: si falla la voz

Las mismas pantallas funcionan sin ElevenLabs y sin micrófono:

1. **Falla la llamada del cliente** (sin internet, sin créditos, el micrófono no responde): en el PC abrir `/llamada?prueba` y tocar «Llamar». Reproduce una conversación guionada con el mismo caso (Pedro, humedad, depto 1204, miércoles a las 11) y hace en el Worker lo mismo que harían las tools: registra el reclamo y llama al técnico. Decirlo en voz alta: «esta es la conversación simulada; el registro, la agenda y la llamada al técnico son reales».
2. **Falla la voz del técnico:** cuando suene `/tecnico`, tocar «Contestar» y luego **«Sí, puedo»** (o «No puedo»). La respuesta llega igual al agente y la visita se agenda.
3. **El técnico no contesta a tiempo:** el timbre tiene plazo. Si vence, queda «Llamada perdida» y el agente propone a otro técnico libre a esa misma hora o dejar registrada una solicitud para que un técnico contacte al cliente (sin plazo prometido); tras dos intentos sin confirmar, el caso se escala a la jefatura. Es un comportamiento previsto: se puede mostrar como tal.
4. **Para probar solo el teléfono del técnico:** en `/tecnico`, «📞 Llamada de prueba» hace sonar una visita de ejemplo sin cliente en línea.
5. **Si todo falla:** mostrar las pruebas (`pnpm run check`) y recorrer el código de las reglas. *A confirmar por el equipo: grabar un video de respaldo de una llamada completa.*

Después de cada ensayo, «↺ Reiniciar demo» en `/agenda` deja todo vacío otra vez.
