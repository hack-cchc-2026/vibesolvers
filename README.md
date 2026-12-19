# ATALAYA — La postventa inmobiliaria que se anticipa

**ATALAYA atiende al propietario por teléfono, decide con reglas a quién le corresponde cada caso y coordina a la inmobiliaria, la constructora, los subcontratistas y la administración del edificio sin prometer nada que no esté respaldado. Además se adelanta: cuando una filtración puede afectar al departamento de abajo, lo detecta y propone avisar antes de que llegue el reclamo.**

Equipo **VibeSolvers** · Hack CChC 2026 (18 al 20 de diciembre) · Track 3: *Agentes para la cadena de valor*

| | |
| --- | --- |
| **Demo en línea** | <https://vibesolvers-postventa.vml-2e0.workers.dev> (datos ficticios, modo demo: nada sale a nadie) |
| **Probar sin voz** | [`/llamada?prueba`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada?prueba) reproduce una llamada completa contra el sistema real |
| **Código** | [`ATALAYA/`](ATALAYA/): Cloudflare Worker en TypeScript, 364 pruebas en verde |
| **Documentación técnica** | [Arquitectura y agentes](ATALAYA/docs/arquitectura.md) · [Producto e implementación](ATALAYA/docs/producto.md) · [mapa completo](#documentación) |

---

## En 30 segundos

- **Para quién:** la jefatura de postventa de una inmobiliaria. Es el área que recibe los reclamos después de la entrega y los deriva a la constructora y a sus subcontratistas.
- **Qué hace solo:**
  - contesta la llamada y diagnostica;
  - explica lo básico con el manual de uso de la vivienda, con su fuente;
  - registra el caso con los datos confirmados en voz alta;
  - aplica la garantía legal por reglas (art. 18 LGUC);
  - filtra si el caso necesita terreno y arma la solicitud justificada para la constructora;
  - detecta incidentes que afectan a otras unidades;
  - activa el protocolo de gas;
  - deja trazado cada paso, con su tiempo y su costo.
- **Qué necesita aprobación:**
  - avisar a un vecino requiere que postventa apruebe el mensaje y el destinatario;
  - mandar técnicos de un subcontratista requiere que la constructora acepte la solicitud;
  - cambiar de modo, pausar todo o publicar una regla le corresponde a la jefatura.
- **Qué nunca hace:** prometer plazos, cobertura, visitas no confirmadas ni compensaciones. Tampoco decide la garantía con IA.
- **Cómo se activa:** una inmobiliaria carga cuatro planillas CSV, parte en **modo observación** (el agente atiende, nada sale) y habilita el piloto edificio por edificio.

---

## El problema

La postventa es la etapa peor evaluada de la compra de una vivienda nueva en Chile. El problema principal no es la calidad de la reparación: es la **espera** y la **coordinación**.

| Cifra | Qué mide | Fuente |
| --- | --- | --- |
| **24 %** | Satisfacción con la postventa. La pre entrega tiene 63 % | Best Place to Live, *Estudio de Satisfacción de Clientes Inmobiliarios 2025*, vía [Diario Financiero, 28-09-2025](https://www.df.cl/america/chile-y-peru-frente-a-frente-satisfaccion-inmobiliaria-bajo-la-lupa-del) |
| **4 %** | Satisfacción con la *rapidez en la entrega de soluciones*, el atributo peor evaluado. El cumplimiento de plazos llega a 14 %; la reparación en sí, a 50 % | Ídem |
| **−11 puntos** | Caída de la satisfacción con la postventa entre 2023 y 2024, «el aspecto peor evaluado» (4.841 clientes) | Best Place to Live, vía [Radio Agricultura, 20-03-2025](https://www.radioagricultura.cl/noticias/nacional/best-place-to-live-estudio-revela-aumento-en-satisfaccion-de-clientes-del-rubro-inmobiliario_20250320/) |
| **7.329** | Reclamos al SERNAC contra el mercado inmobiliario en 2022 | [SERNAC, 29-08-2023](https://www.sernac.cl/portal/604/w3-article-77004.html) |
| **30,5 %** | De esos reclamos, los que la empresa ni siquiera respondió | Ídem |
| **80,72 %** | Problemas de departamentos que aparecen en el primer año después de la entrega | [PlanOK, reporte de postventa T1 2025](https://www.planok.com/blog/reporte-postventa-q1-2025) |
| **27 días** | Promedio entre la inspección de una falla y el inicio de la orden de trabajo | Ídem |
| **23,34 %** | Requerimientos de 2025 que seguían en estado genérico «Abierto Otros», sin diagnosticar | PlanOK, vía [Construye2025, 05-01-2026](https://construye2025.cl/2026/01/05/radiografia-de-la-calidad-inmobiliaria-por-que-el-primer-ano-de-entrega-es-la-prueba-de-fuego-para-las-constructoras/) |
| **> 1,71 millones de UF** | Lo que pagó el Estado entre 2020 y 2025 para reparar 9.104 departamentos sociales nuevos con fallas | Informe MINVU, vía [ATON / Notichile, 08-06-2026](https://www.notichile.cl/chile/noticia-chile-fisco-gasto-us80-millones-reparaciones-viviendas-sociales-2020-2025-20260608162931.html) |

**La ley ya dice quién responde y por cuánto tiempo.** El art. 18 de la Ley General de Urbanismo y Construcciones fija 10 años para la estructura, 5 para instalaciones y elementos constructivos y 3 para terminaciones, más un plazo residual de 5 años. Los plazos de 10 y 5 años corren desde la recepción definitiva; el de 3, desde la inscripción en el Conservador ([LeyChile, idNorma 13560](https://www.bcn.cl/leychile/navegar?idNorma=13560)). Lo que la ley no fija es la rapidez de la respuesta. Ahí está el cuello de botella: el propietario habla con la inmobiliaria, la inmobiliaria con la constructora y la constructora con el subcontratista de cada partida.

**Lo que vimos durante el evento.** Un mentor sectorial de la CChC con experiencia en postventa nos dijo que responder de inmediato baja el problema a la mitad, y que cerca del 50 % de los primeros reclamos se resuelve explicando cosas básicas. Es un testimonio experto, no un estudio, y es lo primero que mediría un piloto.

> Todas las fuentes se revisaron el 19-12-2026. Best Place to Live es una consultora que certifica inmobiliarias, y PlanOK vende software de postventa: sus cifras vienen de sus propias muestras. Sobre la satisfacción neta 2024, la CChC informa 48 % con 7 puntos de alza, mientras Radio Agricultura informa 2 puntos para el mismo estudio. Por eso no usamos esa cifra.

---

## La solución

ATALAYA no es un chatbot que responde preguntas. Es un **sistema de agentes que hace el trabajo de postventa** de punta a punta, dentro de reglas que la inmobiliaria controla.

```mermaid
flowchart LR
  L["📞 El propietario llama<br/>(a cualquier hora)"] --> D["Agente de voz<br/>escucha, diagnostica,<br/>orienta con el manual"]
  D --> R["Reglas<br/>garantía art. 18 · filtro de terreno<br/>urgencia · responsable"]
  R -->|uso o mantención| M["Resuelto en la llamada<br/>con la ficha y su fuente"]
  R -->|equipo propio| A["Agenda automática<br/>el técnico confirma por teléfono"]
  R -->|subcontratista| K["Solicitud justificada<br/>a la constructora"]
  K -->|acepta| A
  R -->|"afecta a otras unidades"| I["Incidente de edificio<br/>contacto preventivo<br/>(lo aprueba postventa)"]
  R -->|posible fuga de gas| G["Protocolo del edificio<br/>guardia y respaldo, sin espera"]
  A --> C["Cierre: quien fue confirma<br/>o corrige al agente"]
  C --> P["Panel de la constructora<br/>fallas por partida y subcontrato"]
```

### Cómo se anticipa

| Señal | Qué hace ATALAYA | Dónde se ve |
| --- | --- | --- |
| Agua activa en el 1204 | Busca en la tabla de conexiones validada qué unidades comparten la instalación. Propone avisar solo al 1104, que está en la misma montante, y deja fuera al 1004, que pidió no ser contactado. Cuando el 1104 llama, su reclamo se vincula al incidente, no se duplica, y sale **una sola** solicitud a la constructora | `/incidentes` |
| Varios casos de agua en pisos vecinos | Detecta un foco en la misma vertical. El agente le dice al cliente que hay casos parecidos en revisión, sin datos de otros clientes, y la ficha del técnico lleva el antecedente | `/panel`, `/traza` |
| Olor a gas | Alerta a la guardia y a la administración según el protocolo aprobado, fuera de la cola de aprobaciones. Si nadie acusa recibo en 5 minutos, alerta al respaldo | `/incidentes` |
| Lluvia pronosticada | Crea una sola tarea preventiva para administración (fachadas y cubiertas con antecedentes), sin llamadas masivas. Con datos vencidos se suspende | `/proactivo` |
| Mudanza confirmada | Programa un contacto 48 horas después, en el horario autorizado. Lo omite o lo reprograma con motivo si hay un caso en curso o un incidente crítico | `/proactivo` |
| Subcontratista con fallas repetidas | Sugiere retener, cobrar o liberar la retención de su subcontrato, con el monto y la regla. Solo cuentan las fallas que el técnico confirmó | `/panel` |

### Diferenciadores

| | Call center o ejecutivos | Plataforma de tickets | Chatbot genérico | **ATALAYA** |
| --- | :-: | :-: | :-: | :-: |
| Atiende por teléfono a cualquier hora | Solo en horario | No | Solo texto | **Sí** |
| Diagnostica y resuelve lo básico con fuente | Depende de la persona | No | Sin fuente | **Sí, 58 fichas con página** |
| Decide garantía y responsable con reglas auditables | A criterio | Manual | Sin reglas | **Sí, art. 18 LGUC** |
| Coordina a la constructora y a los subcontratistas | Por teléfono y correo | Registra | No | **Solicitud justificada y aceptación** |
| Se anticipa: incidentes, vecinos, gas, clima | No | No | No | **Sí** |
| No promete lo que no está respaldado | Varía | — | Riesgo alto | **Verificado con pruebas** |
| Gobernanza: modos, pausas, permisos, reglas versionadas | — | Parcial | No | **Sí** |
| Traza de cada decisión con tiempo y costo | No | Parcial | No | **Sí** |

---

## Las cinco preguntas

**1. ¿Quién es su dueño?**
La **jefatura de postventa** de la inmobiliaria. Define los proyectos, el equipo, los subcontratos por partida y las reglas. Elige el modo de operación, puede pausar todo y responde por lo que el agente dice. La **constructora** decide en su bandeja si acepta cada solicitud de terreno.

**2. ¿Cuándo actúa?**
- En **cada llamada o chat** de un propietario.
- Cuando **otro reclamo coincide** con un incidente abierto o con un foco del edificio.
- Cuando la **constructora acepta** una solicitud: entonces llama al técnico con la hora que eligió el residente.
- Ante una **posible emergencia de gas**, al instante.
- Antes de una **lluvia** o **48 horas después de una mudanza**, con tareas programadas.

Usa el catálogo importado (proyectos, unidades, equipo y subcontratos), la tabla de conexiones del edificio, las fechas de recepción e inscripción, el manual de uso y el historial de cierres.

**3. ¿Qué hace solo y qué necesita aprobación?**

| Solo | Con aprobación humana |
| --- | --- |
| Conversar, diagnosticar y orientar con el manual | Contactar preventivamente a un vecino: postventa aprueba el destinatario y la versión exacta del mensaje |
| Registrar el caso con los datos confirmados | Coordinar la visita de un subcontratista: la constructora acepta, pide antecedentes o declina |
| Aplicar la garantía y el filtro por reglas | Cambiar de modo, pausar todo, publicar o restaurar una regla: jefatura, con motivo |
| Agendar al equipo propio (el técnico confirma la hora) | Pasar a piloto: requisitos listos y edificio habilitado |
| Alertar una emergencia de gas según el protocolo aprobado | Corregir un caso o separarlo de un incidente: ejecutivo, jefatura o técnico, con motivo |

**4. ¿Cómo se corrige?**
- **Detenerlo:** pausa global (jefatura) o por caso (ejecutivo). También retiene los envíos programados. Volver a observación bloquea toda salida.
- **Corregirlo:** quien fue a la visita confirma o corrige en `/cierre` la categoría, la partida y la causa. Lo corregido manda sobre lo que dijo el agente y queda auditado («valor del agente → valor corregido»). El panel mide el acierto del agente con esos cierres.
- **Cambiar su comportamiento:** las reglas son versionadas, con autor, motivo y vigencia, y se pueden restaurar sin desplegar. Los topes de conversación son una regla más.
- **Registro:** `/traza` muestra cada paso con su actor, la regla y su versión, qué lo disparó, la duración y el costo (medido, estimado o desconocido). Se exporta en JSON.

**5. ¿Qué necesita para funcionar?**
- **Cuentas:** Cloudflare (Workers Paid, US$5 al mes) y ElevenLabs (plan Pro o superior). Opcionales: una clave de Anthropic para revisar fotos y Twilio para SMS o WhatsApp.
- **Datos, en CSV desde Excel o el ERP:** proyectos con sus fechas de recepción, unidades, equipo y subcontratos por partida. Para anticiparse, además, conexiones del edificio, contactos autorizados y turnos de guardia.
- **Teléfono:** desviar el número actual al agente (`**61*` si no contesta) o importar un número a ElevenLabs.
- **Acceso:** Cloudflare Access con las cuentas de Google Workspace o Microsoft 365, gratis hasta 50 usuarios.
- **Personas:** una jefatura que apruebe el paso a observación y a piloto.

Detalle en [Requisitos para implementarlo](#implementación-en-una-inmobiliaria-real).

---

## Cómo funciona

**Principio: la IA conversa y extrae hechos, las reglas deciden y las personas aprueban lo que compromete a la empresa.**

```mermaid
flowchart LR
  subgraph Voz["ElevenLabs"]
    A1["Agente del propietario<br/>Claude Sonnet 5.5"]
    A2["Agente que llama al técnico"]
  end
  subgraph CF["Cloudflare · una instalación por inmobiliaria"]
    G{{"Guardián"}} --> W["Worker TypeScript"]
    W <--> DO[("Durable Object SQLite<br/>casos · agenda · incidentes<br/>reglas · traza")]
    W --> R["Reglas de dominio<br/>(51 módulos puros, probados)"]
    W --> WAI["Workers AI · ficha en vivo"]
  end
  A1 -- "8 tools con secreto" --> G
  W --> A2
  W -- foto --> V["Claude visión<br/>(preliminar)"]
  R --> S["Salida controlada<br/>modo · pausa · permiso"]
```

| Decisión | Quién la toma | Dónde |
| --- | --- | --- |
| Qué preguntar, cómo calmar, qué arreglo seguro probar | El agente de voz (prompt) | [`agent/prompt.md`](ATALAYA/agent/prompt.md) |
| Qué explicar sobre uso y mantención | Ficha del manual con su fuente | [`src/conocimiento/`](ATALAYA/src/conocimiento/) |
| Partida, señales de riesgo y mal uso reconocido | La IA las **extrae** de lo que dijo la persona | `registrar_reclamo` |
| Plazo legal, vigencia, responsable y urgencia | Reglas | [`garantias.ts`](ATALAYA/src/dominio/garantias.ts) |
| Si el caso necesita terreno | Reglas: riesgo, presencia y antecedentes | [`filtro.ts`](ATALAYA/src/dominio/filtro.ts) |
| Si va el técnico de un subcontratista | **La constructora** | [`constructora.ts`](ATALAYA/src/dominio/constructora.ts), `/constructora` |
| A quién avisar preventivamente | Reglas sobre conexiones validadas, y **postventa aprueba** | [`incidentes.ts`](ATALAYA/src/dominio/incidentes.ts) |
| Si sale un mensaje | Salida controlada: modo, pausas, permisos y edificio | [`salida.ts`](ATALAYA/src/dominio/salida.ts) |
| Si la conversación sigue, se reconduce o se deriva | Guardián con topes versionados | [`guardian.ts`](ATALAYA/src/dominio/guardian.ts) |
| La causa real y si quedó resuelto | **Quien fue a la visita**; manda sobre el agente | [`cierre.ts`](ATALAYA/src/dominio/cierre.ts) |

Los agentes, sus tools, los flujos de incidentes y gas, y las decisiones técnicas están explicados en [**Arquitectura, agentes y decisiones técnicas**](ATALAYA/docs/arquitectura.md).

### Gobernanza

- **Tres modos.**
  - **Demo:** datos ficticios.
  - **Observación:** atiende y registra, pero nada sale.
  - **Piloto:** solo en los edificios habilitados.
- **Pausas** global, por caso y por campaña, siempre con motivo.
- **Permisos revisados en el servidor:** 23 acciones por actor.
- **10 reglas versionadas** visibles en `/gobernanza`, con autor y restauración.
- **15 requisitos de activación** con su evidencia en `/activacion`.

### Trazabilidad

Cada caso deja una línea de tiempo append-only. Cada evento registra quién actuó (cliente, IA, regla, persona o sistema), con qué regla y versión, qué lo disparó, cuántos milisegundos tardó y cuánto costó. El panel muestra cada indicador con su período, numerador y denominador; sin datos, dice «sin datos». Ver [trazabilidad](ATALAYA/docs/trazabilidad.md).

### Robustez

- Las tools son idempotentes y cada escritura es atómica.
- El Durable Object serializa la agenda, así que no hay dos visitas en la misma hora.
- Si falla una pieza, el sistema se degrada de forma visible.
- No inventa folios.
- Un envío fallido nunca cuenta como enviado.
- Las órdenes escondidas en lo que dice la persona se neutralizan.
- Una emergencia nunca se bloquea.

Ver [robustez](ATALAYA/docs/robustez.md).

---

## Beneficios e impacto potencial

| Para | Beneficio | Cómo se mide en el piloto |
| --- | --- | --- |
| **Propietario** | Lo atienden al primer tono, sale con un número de caso y no recibe promesas que después se incumplen | Tiempo de primera respuesta; nota del 1 al 7 al final de la llamada |
| **Postventa** | Casos clasificados por partida desde la primera llamada; lo básico se resuelve sin visita; cada decisión queda explicada | Porcentaje resuelto en la llamada; porcentaje sin diagnóstico; acierto del agente según los cierres |
| **Constructora** | Recibe solicitudes justificadas, una por incidente, no llamadas sueltas; ve las fallas por partida y subcontratista | Aceptación al primer envío; visitas devueltas; recurrencias |
| **Subcontratista** | Orden de trabajo e invitación de calendario con la ficha y la garantía | Visitas confirmadas al primer intento |
| **Administración** | Avisos preventivos con evidencia, sin alarmar a todo el edificio | Contactos preventivos útiles |

**Hipótesis de impacto que un piloto debería confirmar.** Las cifras públicas dicen dónde están las brechas: la rapidez tiene 4 % de satisfacción, pasan 27 días entre la inspección y la orden de trabajo, el 23 % de los requerimientos queda sin diagnosticar y el 30,5 % de los reclamos al SERNAC no tuvo respuesta. ATALAYA ataca esos cuatro puntos: contesta y registra al instante, clasifica por partida en la llamada y arma la solicitud a la constructora sin traspasos. **No afirmamos porcentajes de mejora:** todavía no hay una operación real que los mida. Los indicadores para hacerlo ya están construidos.

**Costo de operación** (precios publicados, diciembre de 2026). Para una inmobiliaria mediana, con 300 llamadas de 4 minutos, 600 SMS, 400 WhatsApp, 200 fotos y 15 usuarios al mes, el costo es de **unos US$203 al mes** (rango 180 a 250). Una llamada de 4 minutos cuesta entre US$0,34 y 0,50 de voz y modelo. Cada conversación tiene un tope de gasto, y cada caso muestra su costo en `/traza`. Desglose en [producto.md §4](ATALAYA/docs/producto.md#4-infraestructura-y-costos).

---

## Implementación en una inmobiliaria real

**Se puede empezar en una semana, en modo observación.** La inmobiliaria no cambia su número, su ERP, su correo ni la forma en que la constructora recibe solicitudes.

| Cuándo | Qué |
| --- | --- |
| Días 1–2 | `pnpm run alta -- <id> "Nombre"` crea su instalación (Worker, datos aislados y agente propio). Ellos exportan cuatro planillas: proyectos, equipo, subcontratos y unidades |
| Días 3–4 | Importan los CSV en `/activacion`, con validación fila por fila. Se configuran Access con sus cuentas y el agente con su nombre y su voz |
| Día 5 | Se desvía el número actual al agente, primero «si no contesta». Pasan a **observación** |
| Semanas 1–2 | Los ejecutivos revisan cada caso real; la jefatura ajusta las reglas |
| Semanas 2–3 | Prueba de canales con un destinatario interno. **Piloto** en un edificio |

**Requisitos**
- Cuentas de Cloudflare y ElevenLabs, idealmente a nombre de la inmobiliaria.
- Las planillas y la lista de correos con su rol.
- Una persona de jefatura responsable.
- Para operar con datos reales:
  - acuerdos de tratamiento de datos con los proveedores;
  - aviso de grabación y de asistente virtual al inicio de la llamada;
  - política de conservación.

Hoy rige la Ley 19.628. La Ley 21.719 rige desde el 15-10-2027, tras la postergación de la [Ley 21.855](https://www.bcn.cl/leychile/navegar?idNorma=1230520).

**Una inmobiliaria o un proyecto nuevo no requiere cambiar código.** Un proyecto nuevo es una fila más en el CSV. Una inmobiliaria nueva es una instalación más con el mismo código.

**Propuesta comercial (a validar con los primeros clientes)**
1. Un **piloto de 4 a 6 semanas** en un edificio, en observación y luego en piloto, con los indicadores de arriba medidos antes y después.
2. Después, una **suscripción mensual por inmobiliaria** que cubre la operación, el soporte y las actualizaciones. Los costos de voz y mensajería se traspasan a costo o los paga directamente la inmobiliaria en sus propias cuentas.

Paso a paso, costos, telefonía, carga de datos, operación diaria, mantenimiento y riesgos en [**ATALAYA como producto**](ATALAYA/docs/producto.md).

---

## Qué está operativo, qué es simulado y qué falta

Con transparencia: esta es una versión de hackathon con **datos ficticios**.

| Estado | Qué |
| --- | --- |
| ✅ **Operativo** | Probado en el Worker desplegado y en local con datos ficticios: <ul><li>Agente de voz con guardián, sin promesas, con emergencias y cierre con motivo</li><li>Garantía por reglas</li><li>Filtro y bandeja de la constructora</li><li>Incidente de filtración con contacto preventivo aprobado</li><li>Ruta de gas con guardia y respaldo</li><li>Modos, pausas, permisos y reglas versionadas</li><li>Traza con tiempos y costos; indicadores con numerador y denominador</li><li>Catálogo propio por CSV</li><li>Chat tipo WhatsApp con fotos revisadas por Claude</li><li>Cierre con auditoría; panel y retenciones</li><li>`/salud` y respaldo en JSON</li><li>Alta de una inmobiliaria nueva sin tocar código</li></ul> |
| 🟡 **Simulado** | <ul><li>La llamada al técnico suena en la página `/tecnico`, no en su teléfono</li><li>Los envíos quedan en la bandeja (`enviado_demo`) y aparecen en el chat estilo WhatsApp de quien los recibe; no sale ningún SMS ni WhatsApp real</li><li>El clima y la mudanza usan un reloj de prueba</li><li>El historial del panel (junio a diciembre de 2026) es ficticio: sus cifras ilustran, no miden</li><li>`/llamada?prueba` reproduce la conversación sin gastar voz, pero ejecuta las tools reales</li></ul> |
| 🔵 **Pendiente de validación** | El código está listo y probado con dobles; falta la cuenta real o personas reales: <ul><li>Cloudflare Access con un proveedor de identidad real</li><li>Número telefónico real y llamada saliente al técnico</li><li>SMS y WhatsApp por Twilio (adaptador opcional, apagado)</li><li>Que constructoras y subcontratistas acepten el flujo</li><li>Los indicadores de impacto con casos reales</li><li>La cifra del mentor sobre el 50 %</li></ul> |
| ⚪ **Futuro** | No construido todavía: <ul><li>Correo saliente</li><li>Sincronización automática con el ERP</li><li>Manual propio por proyecto</li><li>Pantallas de recuperación y de derechos del titular</li><li>Confirmación de entrega de mensajes</li><li>Un solo Worker para muchas inmobiliarias</li><li>Inspección de entrega con evidencia (idea heredada de una exploración del equipo)</li></ul> |

El detalle pieza por pieza está en [producto.md §12](ATALAYA/docs/producto.md#12-estado-qué-funciona-qué-es-simulado-qué-falta).

---

## Pruébalo

**En línea, en 3 minutos.** La demo está abierta y en modo demo.
1. Abre [`/agenda`](https://vibesolvers-postventa.vml-2e0.workers.dev/agenda) en una pestaña y [`/llamada?prueba`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada?prueba) en otra. Escucha a Pedro, del 1204, reclamar por humedad. El agente se presenta como asistente virtual, no promete plazos y deja la solicitud a la constructora.
2. Abre [`/tecnico`](https://vibesolvers-postventa.vml-2e0.workers.dev/tecnico) en otra pestaña y toca «Activar teléfono». Luego, en [`/constructora`](https://vibesolvers-postventa.vml-2e0.workers.dev/constructora), toca «Aceptar y coordinar»: suena el teléfono del técnico con la hora que eligió el residente, y al confirmar queda la visita.
3. En [`/incidentes`](https://vibesolvers-postventa.vml-2e0.workers.dev/incidentes), toca «Filtración en el 1204», aprueba el aviso al 1104 y luego registra el segundo reporte. Prueba también «Posible fuga de gas».
4. Revisa [`/traza`](https://vibesolvers-postventa.vml-2e0.workers.dev/traza), [`/gobernanza`](https://vibesolvers-postventa.vml-2e0.workers.dev/gobernanza) y [`/panel`](https://vibesolvers-postventa.vml-2e0.workers.dev/panel).

**En local.** Requiere Node 24 y pnpm.

```bash
cd ATALAYA && pnpm install && cp wrangler.example.jsonc wrangler.jsonc && cp .dev.vars.example .dev.vars
```

```bash
pnpm run dev      # http://localhost:8787
```

```bash
pnpm run check    # formato, tipos, lint, código muerto y 364 pruebas
```

El guion de la presentación de 5 minutos está en [`docs/guion-demo.md`](ATALAYA/docs/guion-demo.md).

---

## Herramientas

| Herramienta | Uso |
| --- | --- |
| **ElevenLabs Agents** | Voz, reconocimiento de voz y turnos de los dos agentes |
| **Claude Sonnet 5.5** (Anthropic) | Modelo del agente de voz y revisión preliminar de fotos |
| **Cloudflare Workers, Durable Objects (SQLite) y Workers AI** | Backend, estado por inmobiliaria, tareas programadas y ficha en vivo |
| **Cloudflare Access** | Ingreso por rol (opcional) |
| **TypeScript, ESLint, Prettier, knip, node --test** | Calidad: tipos estrictos y 364 pruebas sin red |
| **Claude Code** | Asistente de programación durante el evento (declarado en los commits) |
| **Fuentes públicas** | *Manual de uso y mantención de la vivienda* (CChC, 2022), LGUC art. 18 y OGUC |

Por qué cada una, y qué alternativas se descartaron: [arquitectura.md §9](ATALAYA/docs/arquitectura.md#9-herramientas-y-por-qué).

---

## Criterios del jurado

| Criterio (bases v4) | Peso | Dónde está |
| --- | --- | --- |
| Avance construido durante la hackathon | 30 % | [Declaración de estado inicial](ATALAYA/docs/declaracion-estado-inicial.md), historial de git, 364 pruebas, demo en línea |
| Pertinencia frente al desafío | 25 % | [El problema](#el-problema), track 3: coordinación entre inmobiliaria, constructora y subcontratistas |
| Decisiones técnicas | 25 % | [Arquitectura y decisiones](ATALAYA/docs/arquitectura.md), [robustez](ATALAYA/docs/robustez.md), [trazabilidad](ATALAYA/docs/trazabilidad.md) |
| Valor de uso (cinco preguntas) | 20 % | [Las cinco preguntas](#las-cinco-preguntas), [producto](ATALAYA/docs/producto.md) |
| Demostración funcional (final) | 30 % | [Pruébalo](#pruébalo), [guion de la demo](ATALAYA/docs/guion-demo.md) |
| Claridad de la presentación (final) | 20 % | Este README y la [lámina de valor](ATALAYA/docs/lamina-valor.md) |

Las bases, las rúbricas completas y las reglas están resumidas en [`docs/hackathon.md`](ATALAYA/docs/hackathon.md).

---

## Documentación

| Para | Documento |
| --- | --- |
| Entender cómo está construido | [Arquitectura, agentes y decisiones técnicas](ATALAYA/docs/arquitectura.md) |
| Implementarlo en una inmobiliaria | [ATALAYA como producto](ATALAYA/docs/producto.md) · [Activación, pausa y reversión](ATALAYA/docs/activacion.md) · [Integración con sistemas reales](ATALAYA/docs/integracion-real.md) |
| Seguridad y canales | [Acceso por rol](ATALAYA/docs/acceso.md) · [Mensajería SMS y WhatsApp](ATALAYA/docs/mensajeria.md) |
| Auditar | [Trazabilidad y costos](ATALAYA/docs/trazabilidad.md) · [Robustez](ATALAYA/docs/robustez.md) |
| Presentar | [Guion de la demo](ATALAYA/docs/guion-demo.md) · [Lámina de valor](ATALAYA/docs/lamina-valor.md) |
| Evaluar el avance | [Declaración de estado inicial](ATALAYA/docs/declaracion-estado-inicial.md) · [Plan de implementación](ATALAYA/docs/plan-implementacion.md) · [Bases de la hackathon](ATALAYA/docs/hackathon.md) |
| Programar | [`ATALAYA/README.md`](ATALAYA/README.md) (correr, probar, pantallas) · [`ATALAYA/CLAUDE.md`](ATALAYA/CLAUDE.md) (estructura y convenciones) |

---

**Datos:** todos los datos de la demo son inventados: inmobiliaria, edificios, personas, subcontratistas, fechas e historial. El repositorio no contiene datos personales reales ni claves. **Nombre:** el proyecto se llamó JUPITE durante el desarrollo y su nombre definitivo es ATALAYA. Dos exploraciones descartadas del equipo, Tierra y Kepler, siguen en la historia de git ([detalle](ATALAYA/docs/hackathon.md#exploraciones-descartadas)).
