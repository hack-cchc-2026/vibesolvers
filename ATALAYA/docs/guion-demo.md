# Guion de la demo de ATALAYA

**Sobre los tiempos:** las bases no fijan cuánto dura la demo ni el pitch; dicen que los formatos y horarios de entrega del material de presentación se informarán (Anexo 2, punto 7). La organización recomendó, fuera de las bases, unos 5 minutos de presentación y unos 3 de preguntas en la final. Los tiempos de este guion (4 a 5 minutos) son una referencia para ensayar, no una regla: se ajustan a lo que informe la organización.

Dos resultados que se pueden contrastar: una duda de uso que se resuelve con fuente, y una filtración activa que recorre el camino completo sin una sola promesa ni una llamada indebida. Todo con datos ficticios y en modo demo: nada sale de la bandeja.

Este recorrido se probó completo en local el 20/12, con el código de `main` en `e5db368b`. Falta ensayarlo en el Worker desplegado: _a confirmar por el equipo._

**Plan del equipo para la final:** una llamada en vivo de un cliente enojado, de unos 2:30, y después el dolor y la arquitectura con ese mismo caso. Lo que dice quien llama está en el [libreto de la llamada](libreto-llamada.md), y el texto del pitch completo, en [pitch-final.md](pitch-final.md). El recorrido de abajo queda para las preguntas o como respaldo.

## Cómo se abre (20 a 30 segundos, con la [lámina de valor](lamina-valor.md))

- **El problema:** la espera y la coordinación de la postventa. La rapidez de las soluciones tiene 4 % de satisfacción (Best Place to Live 2025, vía Diario Financiero) y pasan 27 días entre la inspección y el inicio de la orden de trabajo (PlanOK, T1 2025). Las fuentes están en el [README](../../README.md#el-problema).
- **Por qué es del Track 3, «Agentes para la cadena de valor»:** el caso pasa del propietario a la inmobiliaria, de ahí a la constructora y a sus subcontratistas, y a la administración del edificio. ATALAYA conecta esas partes.
- **Para quién:** la jefatura de postventa de una inmobiliaria, que es su dueña.
- No afirmamos porcentajes de mejora: todavía no hay una operación real que los mida.

## Cómo se recorre

La demo se muestra en los paneles reales, con el menú lateral: el mismo que usa el equipo que contrata el servicio. En el inicio, «Entrar a la demo» abre `/agenda`. El guion de abajo dice qué panel abrir en cada momento.

## Antes de empezar (5 minutos antes)

- **PC conectado al proyector:** `/gobernanza` en modo **demo**. Para partir vacío, tocar «Reiniciar demo» en `/agenda` y aceptar la confirmación (hace `POST /api/reiniciar`). Fuera del modo demo el reinicio responde 403.
- **Pestañas:** `/incidentes`, `/constructora`, `/traza`, `/gobernanza`, `/activacion` y `/proactivo`.
- **No abrir `/panel`:** la pantalla todavía está vacía (muestra «~»). Los indicadores se calculan y salen en JSON en `/api/panel`.
- **No dejar `/tecnico` abierto:** sin esa página, el técnico contesta solo (simulado) a los 10 segundos. Con ella abierta, alguien tiene que contestar ahí.
- **Respaldo:** `/llamada?prueba` (la conversación guionada, sin ElevenLabs) y una terminal con `pnpm run test` en verde (487 pruebas). En Windows, `pnpm run check` puede fallar en el paso de formato solo por los saltos de línea (CRLF) que pone git; si pasa, clonar con `git clone -c core.autocrlf=false`.
- Quién hace qué: una persona habla con el jurado y otra opera las pantallas. _A confirmar por el equipo._

## Guion

| Tiempo      | Qué se dice                                                                                                                                                                        | Pantalla                                 | Evidencia                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00 – 0:30 | «Una duda de uso: los vidrios amanecen mojados.»                                                                                                                                   | `/manual?q=vidrios mojados en la mañana` | La página muestra lo que recibe el agente cuando alguien dice eso: la ficha de condensación del manual, con su fuente (sección y página). Es una duda de uso: se explica en la llamada, sin visita.                                                                                                                                                                                                    |
| 0:30 – 1:00 | «Ahora una filtración activa en el 1204.» En «Registrar un caso de prueba», tocar **«Filtración en el 1204 (Mirador, torre A)»**.                                                  | `/incidentes`                            | Se abre INC-1 con la evidencia: montante de la columna 04, torre A, validada por administración con el plano IS-03. Se propone un contacto preventivo solo al 1104. El 1004 está en la misma columna, pero pidió no ser contactado: no aparece.                                                                                                                                                        |
| 1:00 – 1:30 | «Nada sale sin que postventa lo apruebe.» Tocar **«Aprobar y enviar»**.                                                                                                            | `/incidentes`                            | El mensaje no identifica al vecino. La aprobación queda ligada a la versión del mensaje y al destinatario: si alguien lo edita, la aprobación deja de valer. Mostrar la «Bandeja de salida» de `/gobernanza`: sale marcado «en la bandeja del demo».                                                                                                                                                   |
| 1:30 – 2:00 | «El 1104 llama por su cuenta.» Abrir otra vez «Registrar un caso de prueba» (queda plegado cuando ya hay un incidente) y tocar **«Segundo reporte: el 1104 llama por su cuenta»**. | `/incidentes`                            | Queda vinculado a INC-1 sin abrir otro incidente, y sigue habiendo **una sola** solicitud a la constructora (SOL-1, con los dos reclamos). El técnico puede separarlo si descarta la relación.                                                                                                                                                                                                         |
| 2:00 – 2:40 | «La constructora decide.» En `/incidentes`, en «Registrar un caso de prueba», tocar **«Filtración en Parque Providencia (sin mapa)»**. En `/constructora`, en «Por responder», abrir «Antecedentes y fuentes» y tocar **«Aceptar y coordinar»**. | `/incidentes` y `/constructora` | La solicitud justifica por qué no basta lo remoto, con la unidad, la cobertura preliminar, la regla que la autorizó y cada antecedente marcado como comprobado o inferido, con las reglas usadas como fuente. La constructora también puede pedir antecedentes o declinar. Al aceptar, el «Historial» dice que falta preguntarle al residente qué día le acomoda: no se inventa una visita. Abajo, en «Respondidas», SOL-1 (la del 1204) ya aparece aceptada: **decir que en modo demo esa aceptación es simulada** y que fuera del demo responde una persona. |
| 2:40 – 3:10 | «¿Quién decidió cada cosa?» Abrir REC-1001. | `/traza` | El filtro de tres decisiones (riesgo, presencia, antecedentes), la garantía con su regla y la solicitud. La línea «Modo demo: la constructora aceptó la solicitud SOL-1 al instante (simulado)» muestra que la traza no disfraza lo simulado. Al tocar un paso de la IA se ve la herramienta, su duración en ms y su costo (medido, estimado o desconocido). Fuera del demo, sin la aceptación, buscar horas solo anota la preferencia: la agenda no ofrece ni reserva. |
| 3:10 – 3:40 | «Una posible fuga de gas no espera aprobación.» En «Registrar un caso de prueba», tocar **«Posible fuga de gas en Mirador (con protocolo)»**.                                      | `/incidentes`                            | Las alertas a la guardia y a la administración salen urgentes, fuera de la cola de aprobaciones. Si nadie acusa recibo en 5 minutos, la alarma alerta al respaldo. Con **«Posible fuga de gas en Parque Providencia (sin protocolo)»** se bloquea y se escala a una persona, sin afirmar ningún aviso.                                                                                                 |
| 3:40 – 4:10 | «La jefatura manda.» | `/gobernanza` | Pausa global con motivo: todo lo pendiente queda retenido. Al terminar, reanudar: la pausa también retiene la alerta de gas a la guardia. Reglas versionadas con restauración. Permisos revisados en el servidor: un ejecutivo no puede pausar global. |
| 4:10 – 4:40 | «¿Qué necesita una empresa para activarlo el lunes?»                                                                                                                               | `/activacion`                            | Seis etapas, quién hace cada una y qué falta de los requisitos. Las plantillas CSV y la importación con errores por fila. Abajo, «Preguntas antes de partir».                                                                                                                                                                                                                                          |

**Para cerrar, decir:**

- **Quién es su dueño:** la jefatura de postventa de la inmobiliaria.
- **Cuándo actúa:** en cada llamada o chat de un propietario, cuando otro reclamo coincide con un incidente abierto, cuando la constructora acepta una solicitud y ante una posible fuga de gas.
- **Hasta dónde llega sola:** registra, filtra, propone y alerta una emergencia según el protocolo aprobado. Contactar a un vecino necesita la aprobación de postventa, y la constructora decide antes de que vayan sus técnicos (en la demo, las llamadas simulan esa aceptación).
- **Cómo se corrige:** con la pausa, las reglas versionadas, la separación de casos y el cierre del técnico, que manda sobre lo que dijo el agente.
- **Qué necesita para funcionar en una empresa real:** lo que dice `/activacion`.
- **Qué haría falta para validarla en terreno:** un piloto en modo observación en un edificio, con línea base propia de la inmobiliaria, y antes las tareas de código y los requisitos legales que faltan. Está en [Piloto en terreno](piloto-en-terreno.md).

**Si preguntan por las decisiones técnicas** (detalle en [arquitectura.md](arquitectura.md)):

- La IA conversa y extrae hechos, las reglas deciden y las personas aprueban lo que compromete a la empresa. Por eso la garantía y los límites no dependen del criterio del modelo.
- La lógica de negocio no depende de Cloudflare: se prueba sin red con `pnpm run check`.
- El Durable Object serializa la agenda: no hay dos visitas en la misma hora.

## Si sobra tiempo

- **Proactividad** (`/proactivo`): con el reloj de prueba, una lluvia pronosticada genera una sola tarea para administración, sin reclamos ni llamadas masivas. Con datos vencidos se suspende y muestra la causa. El contacto después de la mudanza queda como tarea, y se omite o reprograma con motivo (aplazada, rechazo, caso en curso, incidente crítico). Ni ese contacto ni el aviso de mantención salen solos todavía: no decir que se envían.
- **Chat tipo WhatsApp** (`/chat`): el residente escribe y manda una foto de la gotera desde `/chat/cliente?reclamo=REC-1001`. Queda «sin validar» mientras no esté configurado el proveedor de visión; con `ANTHROPIC_API_KEY`, Claude la revisa y el resultado es preliminar, para revisión humana. Después de la llamada guionada, el técnico tiene la ficha de su visita en su chat (`/chat/tecnico?id=rodrigo`), en versión imprimible y en `.md`, y manda las fotos del informe por el mismo canal.
- **Casos extremos** (`/conversaciones`): «Intento de manipulación» (la orden escondida se neutraliza y al segundo intento se cierra) y «Emergencia pasado el tope» (un olor a gas pasa aunque se haya pasado el tope de avisos, con la excepción anotada). Decir: «los límites están en el servidor, no dependen de lo que decida la IA, y cerrar la llamada no cierra el reclamo».
- **Historial de llamadas** (`/conversaciones`): cada llamada queda en D1 con su transcripción, aunque no haya llegado a reclamo. La que sigue en curso se lee en vivo.
- **Protocolos de la llamada** (`/gobernanza`): a quién avisa el protocolo de crisis, si corta la llamada y cuántos avisos da la defensa contra troleo, loops y silencio antes de cortar. Decir: «se ajustan con motivo, no se apagan, y se guardan en D1».
- **La visita confirmada, de punta a punta** (`/llamada?prueba`, cerca de un minuto y medio; tocar «Probar»): Pedro, 1204, humedad que crece. El agente se presenta como asistente virtual y no promete cobertura. La constructora acepta al instante (simulado), el agente llama al técnico y, cuando confirma, queda la visita con su orden y los avisos en la bandeja. Con `/tecnico` abierto y el teléfono activado, suena ahí y alguien contesta; sin esa página, el técnico simulado responde a los 10 segundos. Es el mejor respaldo si se quiere mostrar el ciclo completo.

## Plan B

1. **Falla la voz:** `/llamada?prueba` reproduce la conversación y hace en el Worker lo mismo que las tools reales. Decir: «la conversación, la aceptación de la constructora y la respuesta del técnico son simuladas; el registro, las reglas y la agenda corren con el código real».
2. **El técnico no contesta:** no queda visita y nadie le promete una hora al residente. Para no caer en ese caso, cerrar `/tecnico`: sin esa página responde el técnico simulado.
3. **Falla la red o el Worker desplegado:** `pnpm run dev` en local (`http://localhost:8787`), con los mismos paneles y los datos ficticios. Necesita `wrangler.jsonc` y `.dev.vars` (los pasos están en «En tu computador» del [README](../../README.md#otras-formas-de-probarlo)). Dejarlo corriendo y probado antes de empezar. _A confirmar por el equipo en el ensayo._
4. **Si todo falla:** `pnpm run test` y el recorrido por las reglas en el código.

Después de cada ensayo, el reinicio deja todo vacío (solo en modo demo).
