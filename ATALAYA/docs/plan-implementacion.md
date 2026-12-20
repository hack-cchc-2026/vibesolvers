# Plan de implementación (diciembre de 2026)

Plan de cortes para llevar ATALAYA de demo a una versión que se pueda activar por etapas. Cada corte termina con `pnpm run check` en verde, el recorrido verificado en el navegador (`pnpm run dev`) y un commit chico.

Este plan se escribió el sábado 19 de diciembre de 2026, durante la hackathon, y entró al repositorio junto con el corte 1 (commit `d4f3443`, 11:52), cuando el proyecto se llamaba JUPITE. Se conserva como se escribió, salvo el nombre: es una foto de ese momento, no el estado de hoy. Qué pasó con cada corte está en [Estado de los cortes](#estado-de-los-cortes), al final. El 1204, el 1104, Gasfitería Los Aromos y Rodrigo son datos ficticios del demo (`src/datos/`).

## Cómo estaba antes de empezar

- `pnpm run check`: 206 pruebas en verde (las que había justo antes del commit `d4f3443`).
- `/llamada?prueba`: el guion registra el reclamo del 1204 (humedad, partida agua y desagües → Gasfitería Los Aromos) y agenda en la llamada, llamando a Rodrigo por `/tecnico`; si no confirma, promete que lo llamen «dentro de 72 horas».
- `agendar_visita` llama directo a quien va, sea técnico propio o subcontratista: no existe la aceptación de la constructora.
- Todo lo que sale cae en la bandeja (`CanalSalida` → `BandejaDemo`, `via: "demo"`), sin modos, pausa ni permisos.
- Los focos de `patrones.ts` agrupan por pisos vecinos de la misma columna; no hay tabla de conexiones físicas.
- El prompt da instrucciones genéricas de gas y agua, y promete 72 horas en varios lugares.

## Interpretaciones (y por qué)

- **Equipo propio y recursos de la constructora.** Un técnico del catálogo **sin empresa** es del equipo propio de la inmobiliaria: su agenda sigue automática. Uno **con empresa** es un subcontratista que responde a través de la constructora (art. 18 LGUC): su visita se coordina solo después de que la constructora acepte la solicitud. El código llamaba «equipo de postventa de la constructora» a los técnicos sin empresa; se cambia el texto a «equipo de postventa».
- **El guion de `/llamada?prueba`.** El 1204 va a un subcontratista, así que ya no se puede confirmar la visita en la llamada. El guion registra el caso, la solicitud sale a la constructora, se anota la preferencia del residente («miércoles en la mañana, a las 11») y el agente dice que no hay visita confirmada. La llamada al técnico ocurre cuando la constructora acepta en `/constructora`: ahí suena `/tecnico` con la hora que eligió el residente y, si el técnico acepta, la confirmación sale por la bandeja.
- **Permisos en el demo.** No hay cuentas: el actor llega en el encabezado `x-actor` (lo elige un selector en las páginas). El servidor revisa la matriz de permisos en cada acción, también si alguien llama la API directo. Con datos reales, esto se cambia por autenticación (está en la lista de requisitos).
- **Tareas programadas.** Una cola persistente en el storage del Durable Object, con `alarm()`. En el demo, la página permite «adelantar el reloj» para ver vencer el acuse de la guardia sin esperar.

## Cortes

### 1. Controles de activación

- **Entrega:** `src/dominio/gobernanza.ts` (modo demo / observación / piloto, pausa global, por caso y por campaña, reglas versionadas con autor, vigencia y restauración, matriz de permisos por actor) y `src/dominio/salida.ts` con `SalidaControlada`: revalida modo, pausa y permiso justo antes de cada envío; en observación queda como propuesta no enviada; en piloto, sin telefonía, va a una cola manual marcada como no enviada. La pausa también detiene los pendientes.
- **Pruebas:** permisos por actor, pausa con cola activa, cambio de modo, restauración de una regla, envío bloqueado en observación.
- **En pantalla:** `/gobernanza`, con el modo, las pausas, las reglas y su historial, la matriz de permisos y la bandeja con el estado de cada salida.

### 2. Conversación sin promesas

- **Entrega:** ambos prompts y los `para_decir` sin las 72 horas, sin plazos, sin cobertura ni compensaciones; el asistente se identifica como virtual y verifica al interlocutor; el texto distingue entre _registrado_, _recibido por una persona_ y _en atención_; si falla el registro, no hay folio inventado.
- **Pruebas:** ningún `para_decir` promete plazos ni cobertura (presión para conseguir promesas), y la falla técnica no inventa folio.
- **En pantalla:** `/llamada?prueba` con los textos nuevos.

### 3. Filtro y bandeja de la constructora

- **Entrega:** `src/dominio/filtro.ts` con las tres decisiones (riesgo, presencia, antecedentes), hechos declarados, comprobados o inferidos, y la ruta. `src/dominio/constructora.ts` con la solicitud justificada (síntoma, ubicación, evolución, riesgo, pruebas, antecedentes y fuentes, cobertura preliminar, la pregunta para terreno y la regla), y las acciones aceptar, pedir antecedentes o declinar con motivo. La agenda de un recurso de la constructora exige la solicitud aceptada; la del equipo propio sigue automática.
- **Pruebas:** intento de agendar directo, intento de agendar un caso declinado, aceptación sin técnico disponible, agenda propia sin aprobación adicional, riesgo sin cobertura clara.
- **En pantalla:** `/constructora` (la bandeja) y el guion de `/llamada?prueba`.

### 4. Incidente de filtración en el 1204

- **Entrega:** `src/dominio/incidentes.ts` (incidente, reclamo y contacto preventivo separados), la tabla de conexiones físicas validada (`src/datos/edificio.ts`), la matriz por edificio, la propuesta de contacto preventivo al 1104 con su evidencia, la aprobación ligada a la versión del mensaje y a los destinatarios, el segundo reporte vinculado sin duplicar, una única solicitud a la constructora y la ruta de emergencia del gas con guardia, acuse y respaldo, fuera de la cola de aprobaciones.
- **Pruebas:** mapa ausente, torre distinta, duplicación concurrente, rechazo de contacto, destinatario incorrecto, cambio de aprobación, gas con la guardia sin responder, la alerta urgente fuera de la cola preventiva.
- **En pantalla:** `/incidentes`.

### 5. Trazas, tiempos y costos

- **Entrega:** cada intento de tool con inicio, fin, duración, resultado, versión de agente y de regla, costo medido, estimado o desconocido; los indicadores del panel con período, numerador y denominador.
- **Pruebas:** webhook repetido sin doble conteo, indicadores con denominador cero.
- **En pantalla:** `/traza` y `/panel`.

### 6. Activación del lunes

- Importación CSV con errores por fila, la lista de requisitos y la documentación de instalación, pausa y reversión.

### 7. Clima y mudanza

- Con reloj de prueba; el adaptador real de clima queda apagado.

### 8. Demo final

- `docs/guion-demo.md` y el README.

Los agregados del mentor (foto y WhatsApp) quedan después del corte 4, solo si hay tiempo.

## Estado de los cortes

Al 19 de diciembre de 2026, commit `851cfab` (20:58): 469 pruebas en 67 archivos, frente a las 206 del inicio. En el commit `e5db368` (domingo 20, 02:05) son 487 pruebas en 69 archivos. Todos los commits de la tabla son del sábado 19; `git log` tiene la hora de cada uno.

| Corte                                  | Estado                          | Evidencia                                                                                   | Qué cambió frente al plan                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Controles de activación             | Hecho                           | `d4f3443`, `test/gobernanza.test.ts`                                                        | Los modos son cuatro: se agregó producción (`416b72f`) y `/gobernanza` muestra solo Demo y Producción. La tabla de permisos se edita en `/gobernanza` y se guarda en D1 (`b47260e`). Antes de cada envío se revalidan pausa, modo, edificio y telefonía; el permiso se exige en cada acción |
| 2. Conversación sin promesas           | Hecho                           | `fea7ec3`, `test/sin-promesas.test.ts`                                                      | Las 72 horas quedan solo como plazo interno de seguimiento; no se le prometen al cliente                                                                                                                                                                                                    |
| 3. Filtro y bandeja de la constructora | Hecho                           | `85ae285`, `98c9279`, `test/filtro-constructora.test.ts`                                    | En modo demo la constructora acepta al instante, simulado, y `/llamada?prueba` termina con la visita confirmada (`81aee92`). Fuera del demo decide una persona en `/constructora`                                                                                                           |
| 4. Incidente de filtración en el 1204  | Hecho                           | `c02b65a`, `test/incidentes.test.ts`                                                        | `/incidentes` no tiene «adelantar el reloj»: el acuse de la guardia vence con la alarma y se prueba con una hora fija. El reloj de prueba está en `/proactivo`                                                                                                                              |
| 5. Trazas, tiempos y costos            | Hecho, sin la pantalla `/panel` | `6319f3b`, `test/intentos.test.ts`, `test/indicadores.test.ts`                              | Los indicadores salen en JSON por `GET /api/panel`. La pantalla `/panel` quedó vacía al rediseñarla (`416b72f`)                                                                                                                                                                             |
| 6. Activación del lunes                | Hecho                           | `4c8f18b`, `test/activacion.test.ts`, `docs/activacion.md`                                  | —                                                                                                                                                                                                                                                                                           |
| 7. Clima y mudanza                     | Hecho, con reloj de prueba      | `8eea081`, `test/proactivo.test.ts`, `/proactivo`                                           | El adaptador real de clima (`FuenteOpenMeteo`) sigue apagado: solo lo usan las pruebas                                                                                                                                                                                                      |
| 8. Demo final                          | Hecho                           | `docs/guion-demo.md` (`35fe556`) y `README.md`                                              | Los dos se siguieron ajustando (`5639944`, `851cfab`). La entrega y la demo ante el jurado son el domingo 20                                                                                                                                                                                |
| Agregados: foto y WhatsApp             | Hecho en el demo                | Chat con fotos (`23863d7`, `f8c3ceb`, `262e4af`) y Twilio (`ca362fb`, `7e5ea17`, `82012f4`) | La revisión de fotos con Claude solo corre con `ANTHROPIC_API_KEY`. El envío por Twilio está probado con un `fetch` simulado, no contra una cuenta real (`docs/mensajeria.md`)                                                                                                              |

La autenticación que la interpretación «Permisos en el demo» dejaba para después ya existe como opción: Cloudflare Access, probado con dobles (`docs/acceso.md`).

Fuera de este plan, el mismo sábado se construyeron el guardián de la conversación (`273e324`), el acceso por rol (`6df2e6c`, `e3fdc44`), los protocolos de la llamada (`81772c5`, `88a2e60`), el historial de llamadas (`021b738`), el aviso de mantención, el expediente de recupero y las lecciones de los cierres (`1bf2690`), y la ficha en vivo y el juez de troleo con Claude (`cd90bc9`).
