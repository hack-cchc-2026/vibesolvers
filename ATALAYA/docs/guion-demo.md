# Guion de la demo de ATALAYA (4 a 5 minutos)

Dos resultados que se pueden contrastar: una duda de uso que se resuelve con fuente, y una filtración activa que recorre el camino completo sin una sola promesa ni una llamada indebida. Todo con datos ficticios y en modo demo: nada sale de la bandeja.

## Cómo se recorre

La demo se muestra en los paneles reales, con el menú lateral: el mismo que usa el equipo que contrata el servicio. En el inicio, «Entrar a la demo» abre `/agenda`. El guion de abajo dice qué panel abrir en cada momento.

## Antes de empezar (5 minutos antes)

- **PC conectado al proyector:** `/gobernanza` en modo **demo**. Hacer `POST /api/reiniciar` (o «↺ Reiniciar demo» en `/agenda`) para partir vacío. Fuera del modo demo el reinicio responde 403.
- **Pestañas:** `/incidentes`, `/constructora`, `/traza`, `/panel`, `/gobernanza`, `/activacion` y `/proactivo`.
- **Respaldo:** `/llamada?prueba` (la conversación guionada, sin ElevenLabs) y una terminal con `pnpm run check` en verde.
- Quién hace qué: una persona habla con el jurado y otra opera las pantallas. _A confirmar por el equipo._

## Guion

| Tiempo      | Qué se dice                                                                                                    | Pantalla                                 | Evidencia                                                                                                                                                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00 – 0:30 | «Una duda de uso: los vidrios amanecen mojados.»                                                               | `/manual?q=vidrios mojados en la mañana` | El agente responde con la ficha exacta del manual y su fuente. El caso queda resuelto en la llamada, con la confirmación del residente y sin visita.                                                                                                                                                                           |
| 0:30 – 1:00 | «Ahora una filtración activa en el 1204.» En «Registrar un caso de prueba», tocar **«Filtración en el 1204»**. | `/incidentes`                            | Se abre INC-1 con la evidencia: montante de la columna 04, torre A, validada por administración con el plano IS-03. Se propone un contacto preventivo solo al 1104. El 1004 está en la misma columna, pero pidió no ser contactado: no aparece.                                                                                |
| 1:00 – 1:30 | «Nada sale sin que postventa lo apruebe.» Tocar **«Aprobar y enviar»**.                                        | `/incidentes`                            | El mensaje no identifica al vecino. La aprobación queda ligada a la versión del mensaje y al destinatario: si alguien lo edita, la aprobación deja de valer. Mostrar la bandeja: sale marcado «en la bandeja del demo».                                                                                                        |
| 1:30 – 2:00 | «El 1104 llama por su cuenta.» Tocar **«Segundo reporte»**.                                                    | `/incidentes`                            | Queda vinculado a INC-1 sin abrir otro incidente, y sigue habiendo **una sola** solicitud a la constructora (SOL-1, con los dos reclamos). El técnico puede separarlo si descarta la relación.                                                                                                                                 |
| 2:00 – 2:40 | «La constructora decide.» Abrir SOL-1 y tocar **«Aceptar y coordinar»**, actuando como constructora.           | `/constructora`                          | La solicitud justifica por qué no basta lo remoto, con las unidades afectadas, la cobertura preliminar y la regla que la autorizó. Al aceptar, se le pide al técnico la hora que eligió el residente (miércoles a las 11). En unos segundos: «Reserva guardada: VIS-501». Recién ahí sale la confirmación al residente.        |
| 2:40 – 3:10 | «¿Qué impidió una llamada indebida?»                                                                           | `/traza`                                 | El filtro de tres decisiones (riesgo, presencia, antecedentes), con cada hecho marcado como declarado, comprobado o inferido. Antes de que la constructora aceptara, buscar horas solo anotó la preferencia: la agenda se negó a reservar. Cada intento muestra su duración en ms y su costo (medido, estimado o desconocido). |
| 3:10 – 3:40 | «Una posible fuga de gas no espera aprobación.» Tocar **«Posible fuga de gas en Mirador»**.                    | `/incidentes`                            | Las alertas a la guardia y a la administración salen urgentes, fuera de la cola de aprobaciones. Si nadie acusa recibo en 5 minutos, la alarma alerta al respaldo. En Parque Providencia, sin protocolo, se bloquea y se escala a una persona, sin afirmar ningún aviso.                                                       |
| 3:40 – 4:10 | «La jefatura manda.»                                                                                           | `/gobernanza` y `/panel`                 | Pausa global con motivo: todo lo pendiente queda retenido. Reglas versionadas con restauración. Permisos revisados en el servidor: un ejecutivo no puede pausar global. En `/panel`, los indicadores con período, numerador y denominador.                                                                                     |
| 4:10 – 4:40 | «¿Qué necesita una empresa para activarlo el lunes?»                                                           | `/activacion`                            | Seis etapas, quién hace cada una y qué falta de los requisitos. Las plantillas CSV y la importación con errores por fila. Las preguntas de un cliente, abajo.                                                                                                                                                                  |

**Para cerrar, decir:**

- **Quién responde:** la jefatura de postventa.
- **Cuándo actúa solo:** registrar, filtrar, proponer y alertar una emergencia según el protocolo aprobado.
- **Qué necesita aprobación:** contactar a un vecino. Y la constructora decide antes de que vayan sus técnicos.
- **Cómo se corrige:** con la pausa, las reglas versionadas, la separación de casos y el cierre del técnico, que manda sobre lo que dijo el agente.
- **Qué necesita una empresa:** lo que dice `/activacion`.

## Si sobra tiempo

- **Proactividad** (`/proactivo`): con el reloj de prueba, una lluvia pronosticada genera una sola tarea para administración, sin reclamos ni llamadas masivas. Con datos vencidos se suspende y muestra la causa. La llamada después de la mudanza se omite o reprograma con motivo (aplazada, rechazo, caso en curso, incidente crítico).
- **Chat tipo WhatsApp** (`/chat`): el residente escribe y manda una foto de la gotera desde `/chat/cliente?reclamo=REC-1001`. Queda «sin validar» mientras no esté configurado el proveedor de visión; con `ANTHROPIC_API_KEY`, Claude la revisa y el resultado es preliminar, para revisión humana. El técnico recibe la ficha de su visita en su chat (`/chat/tecnico?id=rodrigo`), en versión imprimible y en `.md`, y manda las fotos del informe por el mismo canal.
- **Casos extremos** (`/conversaciones`): «Intento de manipulación» (la orden escondida se neutraliza y al segundo intento se cierra) y «Emergencia pasado el tope» (un olor a gas pasa aunque se haya pasado el tope de avisos, con la excepción anotada). Decir: «los límites están en el servidor, no dependen de lo que decida la IA, y cerrar la llamada no cierra el reclamo».
- **Historial de llamadas** (`/conversaciones`): cada llamada queda en D1 con su transcripción, aunque no haya llegado a reclamo. La que sigue en curso se lee en vivo.
- **Protocolos de la llamada** (`/gobernanza`): a quién avisa el protocolo de crisis, si corta la llamada y cuántos avisos da la defensa contra troleo, loops y silencio antes de cortar. Decir: «se ajustan con motivo, no se apagan, y se guardan en D1».
- **La llamada guionada** (`/llamada?prueba`): Pedro, 1204, humedad que crece. El agente se presenta como asistente virtual, no promete plazos ni cobertura, envía la solicitud a la constructora y deja anotada la disponibilidad: «Por ahora no hay una visita confirmada».

## Plan B

1. **Falla la voz:** `/llamada?prueba` reproduce la conversación y hace en el Worker lo mismo que las tools reales. Decir: «la conversación es simulada; el registro, el filtro y la solicitud son reales».
2. **El técnico no contesta:** la consulta tiene plazo. Al vencer queda un seguimiento para el ejecutivo, sin prometer nada al residente.
3. **Si todo falla:** `pnpm run check` y el recorrido por las reglas en el código.

Después de cada ensayo, el reinicio deja todo vacío (solo en modo demo).
