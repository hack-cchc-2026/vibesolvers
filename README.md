<p align="center">
  <a href="https://vibesolvers-postventa.vml-2e0.workers.dev/"><img src="ATALAYA/identidad/portada.png" alt="ATALAYA. La postventa inmobiliaria que se anticipa. Agentes de voz para el cuidado de la vivienda."></a>
</p>

# ATALAYA

**ATALAYA atiende al propietario por voz, decide con reglas a quién le corresponde cada caso y coordina a la inmobiliaria, la constructora, los subcontratistas y la administración del edificio.** Cuando una filtración puede afectar al departamento de abajo, lo detecta y propone avisar antes de que llegue el reclamo. No promete nada que no esté respaldado.

<p>
  <a href="https://vibesolvers-postventa.vml-2e0.workers.dev/agenda"><img src="ATALAYA/docs/img/boton-probar.svg" height="44" alt="Probar ATALAYA"></a>&nbsp;
  <a href="https://vibesolvers-postventa.vml-2e0.workers.dev/llamada?prueba"><img src="ATALAYA/docs/img/boton-llamada.svg" height="44" alt="Ver una llamada"></a>&nbsp;
  <a href="https://vibesolvers-postventa.vml-2e0.workers.dev/activacion"><img src="ATALAYA/docs/img/boton-implementar.svg" height="44" alt="Implementarlo"></a>&nbsp;
  <a href="#documentación"><img src="ATALAYA/docs/img/boton-documentacion.svg" height="44" alt="Documentación técnica"></a>
</p>

> **Demo en vivo: [vibesolvers-postventa.vml-2e0.workers.dev](https://vibesolvers-postventa.vml-2e0.workers.dev/)**
> Sin cuenta ni instalación. Para partir: [`/agenda`](https://vibesolvers-postventa.vml-2e0.workers.dev/agenda) (los paneles), [`/llamada?prueba`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada?prueba) (una llamada completa en un minuto y medio, sin micrófono) o [`/llamada`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada) (habla con el agente).

La demo es pública, usa datos ficticios y no le envía mensajes a nadie.

Equipo **VibeSolvers** · Hack CChC 2026 (18 al 20 de diciembre) · Track 3: *Agentes para la cadena de valor*

<table>
  <tr><th>Conocerlo</th><th>Probarlo</th><th>Implementarlo</th><th>Evaluarlo</th></tr>
  <tr>
    <td valign="top"><a href="#en-30-segundos">En 30 segundos</a><br><a href="#el-problema">El problema</a><br><a href="#la-solución">La solución</a><br><a href="#cómo-se-anticipa">Cómo se anticipa</a><br><a href="#diferenciadores">Diferenciadores</a></td>
    <td valign="top"><a href="#elige-un-escenario">Elegir un escenario</a><br><a href="#cómo-leer-lo-que-ves">Entender lo que se ve</a><br><a href="#otras-formas-de-probarlo">Con voz, con varias pestañas o en local</a></td>
    <td valign="top"><a href="#beneficios-e-impacto-potencial">Beneficios</a><br><a href="#costo-de-operación">Costo de operación</a><br><a href="#implementación-en-una-inmobiliaria-real">Puesta en marcha</a><br><a href="#lo-que-pregunta-un-cliente">Preguntas de un cliente</a></td>
    <td valign="top"><a href="#las-cinco-preguntas">Las cinco preguntas</a><br><a href="#cómo-funciona">Cómo funciona</a><br><a href="#qué-está-operativo-qué-es-simulado-y-qué-falta">Estado real</a><br><a href="#criterios-del-jurado">Criterios del jurado</a><br><a href="#documentación">Documentación</a></td>
  </tr>
</table>

---

## En 30 segundos

**Para quién.** La jefatura de postventa de una inmobiliaria: el área que recibe los reclamos después de la entrega y los deriva a la constructora y a sus subcontratistas.

<table>
  <tr><th>Lo hace solo</th><th>Pide aprobación</th><th>Nunca lo hace</th></tr>
  <tr>
    <td valign="top"><ul><li>Contesta la llamada y diagnostica</li><li>Explica lo básico con el manual de uso de la vivienda, con su fuente</li><li>Registra el caso con los datos confirmados en voz alta</li><li>Aplica la garantía legal por reglas (art. 18 LGUC)</li><li>Filtra si el caso necesita terreno y arma la solicitud justificada para la constructora</li><li>Detecta incidentes que afectan a otras unidades</li><li>Activa el protocolo de gas</li><li>Ante una crisis en la llamada (suicidio, arma o persona herida) da los números de emergencia, corta y alerta a la jefatura</li><li>En las llamadas por `/llamada`, advierte dos veces y corta a la tercera si hay troleo, vueltas en círculo o silencio</li><li>Deja trazado cada paso, y cada uso de una herramienta con su tiempo y su costo</li></ul></td>
    <td valign="top"><ul><li>Avisar a un vecino: postventa aprueba el mensaje y el destinatario</li><li>Mandar técnicos de un subcontratista: la constructora acepta la solicitud (en la demo, esa aceptación puede ser simulada)</li><li>Cambiar de modo, pausar todo o publicar una regla: le corresponde a la jefatura</li></ul></td>
    <td valign="top"><ul><li>Prometer plazos o cobertura</li><li>Anunciar una visita que nadie confirmó</li><li>Ofrecer compensaciones</li><li>Decidir la garantía con IA</li></ul></td>
  </tr>
</table>

**Cómo se activa.** Una inmobiliaria carga cuatro planillas CSV, parte en **modo observación** (el agente atiende, nada sale) y habilita el piloto edificio por edificio. Observación y piloto se activan hoy por la API; la pantalla `/gobernanza` ofrece los modos Demo y Producción.

---

## Pruébalo

Todo se recorre desde el navegador, sin cuenta ni instalación. [**Abre la demostración**](https://vibesolvers-postventa.vml-2e0.workers.dev/): «Entrar a la demo» lleva a `/agenda`, y el menú lateral abre los paneles de cada rol. Todos los paneles comparten los mismos casos. Cada escenario se lanza desde el panel que lo muestra.

### Elige un escenario

| Escenario | Qué pasa | En qué fijarse | Dónde se lanza |
| --- | --- | --- | --- |
| **Filtración en el 1204** | Un aviso de agua activa abre un incidente. ATALAYA propone avisar al 1104, postventa aprueba y, cuando el 1104 llama por su cuenta, su reclamo se une al incidente | El 1004 está en la misma columna, pero pidió no ser contactado: queda fuera. Los dos reclamos terminan en **una sola** solicitud. En modo demo, la constructora la acepta al instante: es una aceptación simulada y así queda en la traza | [`/incidentes`](https://vibesolvers-postventa.vml-2e0.workers.dev/incidentes) |
| **La constructora decide** | «Filtración en Parque Providencia (sin mapa)» deja una solicitud por responder. La constructora la acepta, pide antecedentes o la declina | La solicitud explica por qué no basta lo remoto, y cada antecedente dice si está comprobado o inferido, con las reglas usadas como fuente. No hay visita hasta que alguien le pregunte la hora al residente | [`/incidentes`](https://vibesolvers-postventa.vml-2e0.workers.dev/incidentes) y después [`/constructora`](https://vibesolvers-postventa.vml-2e0.workers.dev/constructora) |
| **Posible fuga de gas** | La guardia y la administración reciben la alerta de inmediato, sin cola de aprobaciones. Sin acuse en 5 minutos, se avisa al respaldo | En un edificio sin protocolo aprobado, ATALAYA se detiene y escala a una persona. No afirma un aviso que no ocurrió | [`/incidentes`](https://vibesolvers-postventa.vml-2e0.workers.dev/incidentes) |
| **Duda de uso** | «Los vidrios amanecen mojados.» El agente explica la condensación con la ficha del manual que corresponde | La respuesta cita su sección y su página. Si el manual no lo dice, el agente no lo inventa | [`/manual`](https://vibesolvers-postventa.vml-2e0.workers.dev/manual?q=los%20vidrios%20amanecen%20mojados) |
| **Llamada guionada** | Pedro, del 1204, reclama por una mancha de humedad que crece. En cerca de un minuto y medio queda la visita confirmada con el técnico | El agente se presenta como asistente virtual y no promete cobertura. La conversación es un guion, y la aceptación de la constructora y la respuesta del técnico son simuladas; el registro, las reglas, la agenda y los avisos corren con el código real | [`/llamada?prueba`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada?prueba) |
| **Clima** | Se pronostica lluvia y la administración recibe una tarea preventiva por edificio expuesto | Un pronóstico no genera reclamos ni llamadas. Con datos vencidos, ATALAYA se suspende y muestra la causa | [`/proactivo`](https://vibesolvers-postventa.vml-2e0.workers.dev/proactivo) |
| **Límites del agente** | Alguien intenta manipular al agente y otra conversación supera los topes | Los límites están en el servidor, no en el criterio del modelo. Una emergencia pasa aunque se haya superado un tope | [`/conversaciones`](https://vibesolvers-postventa.vml-2e0.workers.dev/conversaciones) |

### Cómo leer lo que ves

| Cuando aparece | Significa |
| --- | --- |
| **IA**, **regla** o el nombre de un rol | Quién actuó en ese paso. La IA conversa y extrae datos, las reglas deciden y las personas aprueban |
| Una regla con su versión | La regla exacta que se aplicó. La jefatura puede cambiarla o restaurar la anterior en [`/gobernanza`](https://vibesolvers-postventa.vml-2e0.workers.dev/gobernanza) |
| **Comprobado** o **inferido** | De dónde sale cada antecedente de la solicitud: lo confirmó la persona o postventa, o lo dedujo una regla (en las fotos, Claude). Se ve en `/constructora`, en «Antecedentes y fuentes» |
| **Medido**, **estimado** o **desconocido** | Qué tan firme es un costo. Un costo estimado nunca se suma como medido |
| **En la bandeja del demo** (`enviado_demo`) | El mensaje no le llegó a nadie |

Para comprender el resultado, [`/traza`](https://vibesolvers-postventa.vml-2e0.workers.dev/traza) muestra cada paso de un caso con su causa; al tocar un paso se abre su detalle: la regla y, si usó una herramienta, la duración y el costo. Los indicadores se calculan y salen en JSON en [`/api/panel`](https://vibesolvers-postventa.vml-2e0.workers.dev/api/panel): la pantalla `/panel` todavía no los dibuja.

### Otras formas de probarlo

<details>
<summary><b>Con varias pestañas: la llamada, el técnico y la visita, en 3 minutos</b></summary>

1. Abre [`/agenda`](https://vibesolvers-postventa.vml-2e0.workers.dev/agenda) en una pestaña y [`/tecnico`](https://vibesolvers-postventa.vml-2e0.workers.dev/tecnico) en otra, y en esta toca «Activar teléfono».
2. Abre [`/llamada?prueba`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada?prueba) y toca «Probar». Pedro, del 1204, reclama por humedad. El agente se presenta como asistente virtual, registra el caso y envía la solicitud a la constructora, que en modo demo acepta al instante (simulado). Cerca de un minuto después suena el teléfono del técnico: contesta y confirma la hora. Sin `/tecnico` abierto, el técnico responde solo, también simulado.
3. En [`/incidentes`](https://vibesolvers-postventa.vml-2e0.workers.dev/incidentes), abre «Registrar un caso de prueba» y elige «Filtración en el 1204». Aprueba el aviso al 1104 y después registra el segundo reporte. Prueba también «Posible fuga de gas» y «Filtración en Parque Providencia»: esta deja una solicitud que tú respondes en [`/constructora`](https://vibesolvers-postventa.vml-2e0.workers.dev/constructora).
4. Revisa [`/traza`](https://vibesolvers-postventa.vml-2e0.workers.dev/traza) y [`/gobernanza`](https://vibesolvers-postventa.vml-2e0.workers.dev/gobernanza).

</details>

<details>
<summary><b>Con tu voz</b></summary>

Abre [`/llamada`](https://vibesolvers-postventa.vml-2e0.workers.dev/llamada), permite el micrófono y cuéntale al agente un problema de un departamento: una mancha de humedad, un enchufe que no funciona o una filtración en el baño. Los proyectos de prueba son Edificio Mirador Ñuñoa, Condominio Los Robles (Chicureo) y Edificio Parque Providencia.

**Usa datos inventados:** nombre, teléfono y departamento de mentira. La demo es pública, la transcripción queda guardada y cualquiera con el enlace puede leerla.

Toda llamada de voz de la demo entra por `/llamada`. La página manda cada frase al Worker, que revisa crisis, loops y silencio al instante, y el troleo en segundo plano. La llamada queda con su transcripción en [`/conversaciones`](https://vibesolvers-postventa.vml-2e0.workers.dev/conversaciones), que la muestra en vivo.

</details>

<details>
<summary><b>En tu computador</b></summary>

Requiere Node 24 y pnpm.

```bash
cd ATALAYA && pnpm install && cp wrangler.example.jsonc wrangler.jsonc && cp .dev.vars.example .dev.vars
```

```bash
pnpm run db:local # tablas de D1 en local
pnpm run dev      # http://localhost:8787
```

```bash
pnpm run check    # formato, tipos, lint, código muerto y pruebas
```

</details>

Para la final: el [pitch](ATALAYA/docs/pitch-final.md) (4:30), el [libreto de la llamada en vivo](ATALAYA/docs/libreto-llamada.md) (2:00 como máximo) y las [cuatro láminas](ATALAYA/docs/pitch-laminas.pdf). El recorrido completo de la demo, de 4 a 5 minutos, está en el [guion](ATALAYA/docs/guion-demo.md).

---

## El problema

La postventa es la etapa peor evaluada de la compra de una vivienda nueva en Chile. El problema principal no es la calidad de la reparación: es la **espera** y la **coordinación**.

| La brecha | La cifra | Qué hace ATALAYA |
| --- | --- | --- |
| La respuesta es lenta | **4 %** de satisfacción con la rapidez de las soluciones ([Best Place to Live 2025, vía DF](https://www.df.cl/america/chile-y-peru-frente-a-frente-satisfaccion-inmobiliaria-bajo-la-lupa-del)) | Contesta al instante, a cualquier hora, y registra el caso en la misma llamada |
| La coordinación toma semanas | **27 días** entre la inspección y el inicio de la orden de trabajo ([PlanOK, T1 2025](https://www.planok.com/blog/reporte-postventa-q1-2025)) | Arma la solicitud a la constructora sin traspasos, con la justificación y la hora que prefiere el residente |
| Muchos casos quedan sin diagnóstico | **23,34 %** de los requerimientos de 2025 seguía en «Abierto Otros» ([PlanOK, vía Construye2025](https://construye2025.cl/2026/01/05/radiografia-de-la-calidad-inmobiliaria-por-que-el-primer-ano-de-entrega-es-la-prueba-de-fuego-para-las-constructoras/)) | Clasifica por partida y evalúa la garantía desde la primera llamada |
| Hay reclamos que nadie contesta | **30,5 %** de los reclamos al SERNAC contra el rubro en 2022 ([SERNAC](https://www.sernac.cl/portal/604/w3-article-77004.html)) | Cada caso queda con número, responsable y siguiente paso |

<details>
<summary><b>Todas las cifras, qué mide cada una y su fuente</b></summary>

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
| **> 1,71 millones de UF** | Lo que pagó el Estado entre 2020 y 2025 para solucionar fallas de postventa en 41 conjuntos de vivienda social, con 9.104 departamentos en total | Informe MINVU, vía [ATON / Notichile, 08-06-2026](https://www.notichile.cl/chile/noticia-chile-fisco-gasto-us80-millones-reparaciones-viviendas-sociales-2020-2025-20260608162931.html) |

Todas las fuentes se revisaron el 19-12-2026. Best Place to Live es una consultora que certifica inmobiliarias, y PlanOK vende software de postventa: sus cifras vienen de sus propias muestras. Sobre la satisfacción neta 2024, la CChC informa 48 % con 7 puntos de alza, mientras Radio Agricultura informa 2 puntos para el mismo estudio. Por eso no usamos esa cifra.

</details>

**La ley ya dice quién responde y por cuánto tiempo.** El art. 18 de la Ley General de Urbanismo y Construcciones fija 10 años para la estructura, 5 para instalaciones y elementos constructivos y 3 para terminaciones, más un plazo residual de 5 años. Los plazos de 10 y 5 años corren desde la recepción definitiva; el de 3, desde la inscripción en el Conservador ([LeyChile, idNorma 13560](https://www.bcn.cl/leychile/navegar?idNorma=13560)). Lo que la ley no fija es la rapidez de la respuesta. Ahí está el cuello de botella: el propietario habla con la inmobiliaria, la inmobiliaria con la constructora y la constructora con el subcontratista de cada partida.

**Lo que vimos durante el evento.** Un mentor sectorial de la CChC con experiencia en postventa nos dijo que responder de inmediato baja el problema a la mitad, y que cerca del 50 % de los primeros reclamos se resuelve explicando cosas básicas. Es un testimonio experto, no un estudio, y es lo primero que mediría un piloto.

---

## La solución

ATALAYA es un **sistema de agentes que hace el trabajo de postventa**, desde la llamada hasta el cierre de la visita, dentro de reglas que la inmobiliaria controla. La IA conversa, las reglas deciden y las personas aprueban lo que compromete a la empresa.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="ATALAYA/docs/img/recorrido-oscuro.svg">
  <img src="ATALAYA/docs/img/recorrido-claro.svg" width="960" alt="De la llamada a la solución. El propietario llama, el agente conversa y las reglas eligen una de cinco rutas: el uso o la mantención se resuelve en la llamada; el equipo propio va cuando el técnico confirma; el subcontratista va si la constructora acepta; lo que afecta a otras unidades abre un incidente, con avisos que aprueba postventa; y una posible fuga de gas alerta de inmediato a la guardia. Después de la visita, quien fue confirma o corrige al agente.">
</picture>

### Cómo se anticipa

Un reclamo puede ser la primera señal de un problema común. Este es el recorrido del escenario «Filtración en el 1204»:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="ATALAYA/docs/img/anticipacion-oscuro.svg">
  <img src="ATALAYA/docs/img/anticipacion-claro.svg" width="960" alt="Seis pasos. Llega un aviso de agua en el 1204. ATALAYA busca la conexión física validada. Propone avisar al 1104 y deja fuera al 1004, que pidió no ser contactado. Postventa aprueba. El 1104 llama y su reclamo se une al incidente. La constructora recibe una sola solicitud con los dos reclamos.">
</picture>

| Señal | Qué hace ATALAYA | Dónde se ve |
| --- | --- | --- |
| Agua activa en el 1204 | Busca en la tabla de conexiones validada qué unidades comparten la instalación. Propone avisar solo al 1104, que está en la misma montante, y deja fuera al 1004, que pidió no ser contactado. Cuando el 1104 llama, su reclamo se vincula al incidente, no se duplica, y sale **una sola** solicitud a la constructora | `/incidentes` |
| Varios casos de agua en pisos vecinos | Detecta un foco en la misma vertical. El agente le dice al cliente que hay casos parecidos en revisión, sin datos de otros clientes, y la ficha del técnico lleva el antecedente | `/traza`, `/api/patrones` |
| Olor a gas | Alerta a la guardia y a la administración según el protocolo aprobado, fuera de la cola de aprobaciones. Si nadie acusa recibo en 5 minutos, alerta al respaldo | `/incidentes` |
| Lluvia pronosticada | Crea una sola tarea preventiva para administración (fachadas y cubiertas con antecedentes), sin llamadas masivas. Con datos vencidos se suspende | `/proactivo` |
| Mudanza confirmada | Deja programada la tarea de contacto para 48 horas después, en el horario autorizado (la llamada o el mensaje todavía no sale solo). La omite o la reprograma con motivo si hay un caso en curso o un incidente crítico | `/proactivo` |
| Subcontratista con fallas repetidas | Sugiere retener, cobrar o liberar la retención de su subcontrato, con el monto y la regla. Solo cuentan las fallas que el técnico confirmó | `/api/panel` (JSON) |
| Garantía por vencer o mantención del mes | Propone avisar al propietario 60 días antes de que venza el plazo legal de una parte de su vivienda, con las mantenciones que le tocan. Queda como campaña que aprueba la jefatura (el envío a los propietarios todavía no está conectado); omite a quien no autorizó contacto o tiene un caso en curso | `/proactivo` |
| Cierre de una visita | Arma el expediente de recupero: quién responde, cuánto cuesta, cuánto se descuenta de la retención del subcontrato y la evidencia de la traza. Si la causa no es una falla de construcción o la garantía venció, dice que no se cobra | `/expediente/REC-…` |
| Reclamo parecido a uno ya cerrado | Compara la partida que dijo el agente con lo que confirmaron los cierres parecidos. Si el técnico la corrigió antes, la ficha lo advierte. La garantía la siguen decidiendo las reglas | `/cierre`, ficha del técnico |

### Diferenciadores

| | Call center o ejecutivos | Plataforma de tickets | Chatbot genérico | **ATALAYA** |
| --- | :-: | :-: | :-: | :-: |
| Atiende por voz a cualquier hora | Solo en horario | No | Solo texto | **Sí; en la demo, desde el navegador** (el número telefónico real está pendiente) |
| Diagnostica y resuelve lo básico con fuente | Depende de la persona | No | Sin fuente | **Sí, 58 fichas con su fuente** |
| Decide garantía y responsable con reglas auditables | A criterio | Manual | Sin reglas | **Sí, art. 18 LGUC** |
| Coordina a la constructora y a los subcontratistas | Por teléfono y correo | Registra | No | **Solicitud justificada y aceptación** |
| Se anticipa: incidentes, vecinos, gas, clima | No | No | No | **Sí** |
| No promete lo que no está respaldado | Varía | — | Riesgo alto | **Sí: los textos que el servidor le entrega al agente se verifican con pruebas** |
| Gobernanza: modos, pausas, permisos, reglas versionadas | — | Parcial | No | **Sí** |
| Traza de cada decisión con tiempo y costo | No | Parcial | No | **Sí** |

---

## Beneficios e impacto potencial

| Para | Beneficio | Cómo se mide en el piloto |
| --- | --- | --- |
| **Propietario** | Lo atienden al instante, sale con un número de caso y no recibe promesas que después se incumplen | Tiempo de primera respuesta; nota del 1 al 7 al final de la llamada |
| **Postventa** | Casos clasificados por partida desde la primera llamada; lo básico se resuelve sin visita; cada decisión queda explicada | Porcentaje resuelto en la llamada; porcentaje sin diagnóstico; acierto del agente según los cierres |
| **Constructora** | Recibe solicitudes justificadas, una por incidente, no llamadas sueltas, y decide cada una en su bandeja | Aceptación al primer envío; visitas devueltas; recurrencias |
| **Subcontratista** | Orden de trabajo e invitación de calendario con la ficha y la garantía | Visitas confirmadas al primer intento |
| **Administración** | Avisos preventivos con evidencia, sin alarmar a todo el edificio | Contactos preventivos útiles |

**Hipótesis de impacto que un piloto debería confirmar.** Las cifras públicas dicen dónde están las brechas: la rapidez tiene 4 % de satisfacción, pasan 27 días entre la inspección y la orden de trabajo, el 23 % de los requerimientos queda sin diagnosticar y el 30,5 % de los reclamos al SERNAC no tuvo respuesta. ATALAYA ataca esos cuatro puntos: contesta y registra al instante, clasifica por partida en la llamada y arma la solicitud a la constructora sin traspasos. **No afirmamos porcentajes de mejora:** todavía no hay una operación real que los mida. La mayoría de los indicadores para hacerlo ya se calcula; los que faltan están en [Piloto en terreno](ATALAYA/docs/piloto-en-terreno.md).

### Costo de operación

Para una inmobiliaria mediana, el costo estimado es de **unos US$203 al mes** (rango 180 a 250), con precios publicados consultados en diciembre de 2026; el costo del modelo del agente y la tarifa de WhatsApp son supuestos sin confirmar. Considera 300 llamadas telefónicas de 4 minutos, 600 SMS, 400 WhatsApp, 200 fotos y 15 usuarios al mes. No incluye la ficha en vivo ni el juez de troleo, que corren solo en `/llamada`.

Con esos precios, una llamada de 4 minutos cuesta entre US$0,34 y 0,50 de voz y modelo. Cada conversación tiene un tope de gasto, y cada caso muestra su costo en `/traza`. El desglose está en [producto.md §4](ATALAYA/docs/producto.md#4-infraestructura-y-costos).

---

## Implementación en una inmobiliaria real

**La instalación y la carga de datos están planificadas para una semana, y se parte en modo observación.** La inmobiliaria no cambia su número, su ERP, su correo ni la forma en que la constructora recibe solicitudes. Antes de atender casos reales faltan tareas de código y requisitos legales (exigir el acceso por rol, el aviso de grabación, una cola para los casos sin visita, sacar el historial ficticio de los indicadores, el contrato y el tratamiento de datos): están en [Piloto en terreno](ATALAYA/docs/piloto-en-terreno.md), con su esfuerzo, cómo se mide y cuándo se detiene.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="ATALAYA/docs/img/etapas-oscuro.svg">
  <img src="ATALAYA/docs/img/etapas-claro.svg" width="960" alt="Tres etapas: preparación en los días 1 a 5, observación en las semanas 1 y 2, y piloto en un edificio desde la semana 2 o 3. La jefatura decide cada paso y puede volver atrás.">
</picture>

| Cuándo | Equipo de ATALAYA | Inmobiliaria |
| --- | --- | --- |
| Días 1–2 | Crea la instalación con `pnpm run alta -- <id> "Nombre"`: Worker, datos aislados y agente propio | Exporta cuatro planillas (proyectos, equipo, subcontratos y unidades) y entrega la lista de correos con su rol |
| Días 3–4 | Configura el acceso con las cuentas de la empresa, junto con TI, y el agente con su nombre y su voz | Importa los CSV en `/activacion` y corrige lo que el validador marque fila por fila |
| Día 5 | Acompaña la puesta en marcha | Desvía su número actual al agente, primero «si no contesta». La jefatura pasa a **observación** por la API |
| Semanas 1–2 | Da soporte | Los ejecutivos revisan cada caso real; la jefatura ajusta las reglas |
| Semanas 2–3 | Da soporte | Prueba los canales con un destinatario interno. La jefatura habilita el **piloto** en un edificio |

### Lo que pregunta un cliente

| Pregunta | Respuesta |
| --- | --- |
| **¿Qué recibo?** | Un agente de voz que atiende en tu número y una aplicación web propia: agenda, incidentes, solicitudes a la constructora, chat, traza, controles e indicadores en JSON |
| **¿Tengo que instalar algo?** | No. Se usa desde el navegador. Clientes y subcontratistas no necesitan cuenta: reciben enlaces firmados que vencen |
| **¿Dónde se hospeda?** | En Cloudflare, con una instalación por inmobiliaria: su propio Worker, su Durable Object y su base D1. El código no tiene consultas entre clientes |
| **¿Cómo entra mi equipo?** | Con sus cuentas de Google Workspace o Microsoft 365. Cada rol ve lo suyo: ejecutivo, jefatura, constructora, administración y técnico |
| **¿Qué información entrego?** | Las cuatro planillas y la lista de correos. Para anticiparse, además, las conexiones del edificio, los contactos autorizados y los turnos de guardia |
| **¿Cómo conecto mi número?** | Con un desvío, `**61*` si no contesta, o importando un número a ElevenLabs. Tu número sigue siendo el mismo |
| **¿Se integra con mi ERP o CRM?** | Hoy, con planillas CSV exportadas desde tu sistema. La sincronización automática está pendiente |
| **¿Qué hace mi área de TI?** | Conecta el acceso con las cuentas de la empresa y ayuda con el desvío del número |
| **¿Cómo sé que está funcionando?** | Cada etapa de `/activacion` termina con una comprobación, y muestra qué falta de 16 requisitos, con su evidencia y su responsable. En observación revisas casos reales sin que salga nada |
| **¿Cómo lo detengo?** | La jefatura pausa todo o vuelve a observación. Desde ese momento no sale ningún mensaje, salvo la alerta interna de crisis a la propia jefatura |

<details>
<summary><b>Requisitos para operar con datos reales</b></summary>

- Cuentas de Cloudflare y ElevenLabs, idealmente a nombre de la inmobiliaria.
- Las planillas y la lista de correos con su rol.
- Una persona de jefatura responsable.
- Acuerdos de tratamiento de datos con los proveedores.
- Aviso de grabación y de asistente virtual al inicio de la llamada.
- Política de conservación.

Hoy rige la Ley 19.628. La Ley 21.719 rige desde el 15-10-2027, tras la postergación de la [Ley 21.855](https://www.bcn.cl/leychile/navegar?idNorma=1230520).

</details>

**Sumar una inmobiliaria o un proyecto no requiere cambiar código.** Un proyecto nuevo es una fila más en el CSV. Una inmobiliaria nueva es una instalación más con el mismo código. Antes de operar con datos reales sí falta código, y está en [Piloto en terreno](ATALAYA/docs/piloto-en-terreno.md).

**Propuesta comercial (a validar con los primeros clientes)**

1. Un **piloto de 4 a 6 semanas** en un edificio, en observación y luego en piloto, con los indicadores de arriba medidos antes y después.
2. Después, una **suscripción mensual por inmobiliaria** que cubre la operación, el soporte y las actualizaciones. Los costos de voz y mensajería se traspasan a costo o los paga directamente la inmobiliaria en sus propias cuentas.

Paso a paso, costos, telefonía, carga de datos, operación diaria, mantenimiento y riesgos en [**ATALAYA como producto**](ATALAYA/docs/producto.md).

---

## Las cinco preguntas

Las bases (Anexo 1, «Qué se espera de una solución») dicen que toda solución responde cinco preguntas. Los cinco títulos usan la redacción de las bases; las respuestas son de ATALAYA.

### 1. ¿Quién es su dueño?

La **jefatura de postventa** de la inmobiliaria. Define los proyectos, el equipo, los subcontratos por partida y las reglas. Elige el modo de operación, puede pausar todo y responde por lo que el agente dice. La **constructora** decide en su bandeja (`/constructora`) si acepta cada solicitud de terreno. En modo demo, las llamadas la dan por aceptada al instante, como simulación, y la traza lo dice; fuera del demo siempre responde una persona.

### 2. ¿Cuándo actúa?

- En **cada llamada o chat** de un propietario. En las llamadas por `/llamada`, el servidor revisa cada frase en busca de una crisis, troleo, un loop o silencio. Una llamada telefónica entra directo a ElevenLabs: ahí la crisis depende de la tool `alerta_crisis` y de la revisión de la transcripción al colgar, y el troleo, los loops y el silencio no los controla el servidor.
- Cuando **otro reclamo coincide** con un incidente abierto o con un foco del edificio.
- Cuando la **constructora acepta** una solicitud: entonces llama al técnico con la hora que eligió el residente; si falta esa hora, el ejecutivo se la pregunta.
- Ante una **posible emergencia de gas**, al instante.
- Antes de una **lluvia** o **48 horas después de una mudanza**, con tareas programadas.

Usa el catálogo importado (proyectos, unidades, equipo y subcontratos), la tabla de conexiones del edificio, las fechas de recepción e inscripción, el manual de uso y el historial de cierres.

### 3. ¿Hasta dónde llega sola?

| Solo | Con aprobación humana |
| --- | --- |
| Conversar, diagnosticar y orientar con el manual | Contactar preventivamente a un vecino: postventa aprueba el destinatario y la versión exacta del mensaje |
| Registrar el caso con los datos confirmados | Coordinar la visita de un subcontratista: la constructora acepta, pide antecedentes o declina |
| Aplicar la garantía y el filtro por reglas | Cambiar de modo, pausar todo, publicar o restaurar una regla: jefatura, con motivo |
| Agendar al equipo propio (el técnico confirma la hora) | Pasar a piloto: jefatura, con motivo y al menos un edificio habilitado (los 16 requisitos de `/activacion` se muestran, pero el cambio de modo no los exige) |
| Alertar una emergencia de gas según el protocolo aprobado | Corregir un caso: ejecutivo o jefatura, con motivo (el técnico corrige al cerrar la visita). Separarlo de un incidente: ejecutivo, jefatura o técnico, con motivo |
| Ante una crisis, dar los números de emergencia, cortar y alertar a la jefatura | Ajustar los protocolos de la llamada (a quién se alerta, cuántos avisos antes de cortar): jefatura, con motivo |

### 4. ¿Cómo se corrige?

- **Detenerlo:** pausa global (jefatura) o por caso (ejecutivo). También retiene los envíos programados. Volver a observación bloquea toda salida, salvo la alerta interna de crisis.
- **Corregirlo:** quien fue a la visita confirma o corrige en `/cierre` la categoría, la partida y la causa. Lo corregido manda sobre lo que dijo el agente y queda auditado («valor del agente → valor corregido»). El acierto del agente se calcula con esos cierres (`/api/panel`).
- **Cambiar su comportamiento:** las reglas son versionadas, con autor, motivo y vigencia, y se pueden restaurar sin desplegar. Los topes de conversación son una regla más. La tabla de permisos por actor y los protocolos de la llamada se editan en `/gobernanza` y se guardan en D1; los protocolos se ajustan, pero no se pueden apagar.
- **Registro:** `/traza` muestra cada paso con su actor, la regla y su versión y qué lo disparó; cada uso de una herramienta agrega su duración y su costo (medido, estimado o desconocido). Se exporta en JSON. Cada llamada queda en D1 con su transcripción, su crisis y su motivo de corte, y se revisa en `/conversaciones`.

### 5. ¿Qué necesita para funcionar en una empresa real?

- **Cuentas:** Cloudflare (Workers Paid, US$5 al mes) y ElevenLabs (plan Pro o superior). Opcionales: una clave de Anthropic (ficha en vivo, juez de troleo y revisión de fotos) y Twilio para SMS o WhatsApp.
- **Datos, en CSV desde Excel o el ERP:** proyectos con sus fechas de recepción, unidades, equipo y subcontratos por partida. Para anticiparse, además, conexiones del edificio, contactos autorizados y turnos de guardia.
- **Teléfono:** desviar el número actual al agente (`**61*` si no contesta) o importar un número a ElevenLabs.
- **Acceso:** Cloudflare Access con las cuentas de Google Workspace o Microsoft 365, gratis hasta 50 usuarios.
- **Personas:** una jefatura que apruebe el paso a observación y a piloto.

El detalle está en [Implementación en una inmobiliaria real](#implementación-en-una-inmobiliaria-real).

---

## Cómo funciona

**Principio: la IA conversa y extrae hechos, las reglas deciden y las personas aprueban lo que compromete a la empresa.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="ATALAYA/docs/img/arquitectura-oscuro.svg">
  <img src="ATALAYA/docs/img/arquitectura-claro.svg" width="960" alt="Arquitectura. El propietario habla con el agente de voz en ElevenLabs. Cada tool pasa por el guardián y llega al Worker en Cloudflare, que consulta las reglas de dominio, guarda el estado en un Durable Object con SQLite, envía por la salida controlada y usa Claude para la ficha en vivo (Haiku) y para juzgar el troleo (Sonnet). Claude visión revisa las fotos de forma preliminar. Un segundo agente llama al técnico para confirmar la hora.">
</picture>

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
| Si la llamada se corta por crisis, troleo, loop o silencio | Protocolos de la llamada en cada frase de `/llamada`. Crisis, loops y silencio, por reglas; el troleo lo juzga Claude Sonnet leyendo la conversación, con las reglas de respaldo | [`crisis.ts`](ATALAYA/src/dominio/crisis.ts), [`control-llamada.ts`](ATALAYA/src/dominio/control-llamada.ts) |
| La causa real y si quedó resuelto | **Quien fue a la visita**; manda sobre el agente | [`cierre.ts`](ATALAYA/src/dominio/cierre.ts) |

Los dos agentes de voz, sus 10 tools, los flujos de incidentes y gas, y las decisiones técnicas están explicados en [**Arquitectura, agentes y decisiones técnicas**](ATALAYA/docs/arquitectura.md).

### Gobernanza

| Control | Qué permite |
| --- | --- |
| **Modos** | `/gobernanza` ofrece Demo (datos ficticios, nada sale) y Producción (edificios propios en D1). El servidor tiene además Observación (atiende y registra, nada sale) y Piloto (solo en los edificios habilitados), que hoy se activan por la API |
| **Pausas** | Global, por caso y por campaña, siempre con motivo |
| **Permisos revisados en el servidor** | 26 acciones por actor, editables en `/gobernanza` y guardadas en D1 |
| **Protocolos de la llamada** | Crisis: números de emergencia, corte y alerta a la jefatura. Troleo, loops y silencio (solo en `/llamada`): dos avisos y corte a la tercera. Se ajustan con motivo; no se apagan |
| **11 reglas versionadas** | Visibles en `/gobernanza`, con autor y restauración |
| **16 requisitos de activación** | Con su evidencia en `/activacion` |

### Trazabilidad

Cada caso deja una línea de tiempo append-only. Cada evento registra quién actuó (cliente, IA, regla, persona o sistema), con qué regla y versión y qué lo disparó. Cada uso de una herramienta registra además cuántos milisegundos tardó y su costo, medido, estimado o desconocido. Cada indicador se calcula con su período, numerador y denominador, y sin datos dice «sin datos»; hoy salen en JSON (`/api/panel`). Cada llamada queda además en D1 con su transcripción, aunque no haya llegado a reclamo. Ver [trazabilidad](ATALAYA/docs/trazabilidad.md).

### Robustez

- Las tools son idempotentes y cada escritura es atómica.
- El Durable Object serializa la agenda, así que no hay dos visitas en la misma hora.
- Si falla una pieza, el sistema se degrada de forma visible.
- No inventa folios.
- Un envío fallido nunca cuenta como enviado.
- Las órdenes escondidas en lo que dice la persona se neutralizan.
- Los topes de la conversación nunca bloquean una emergencia. Atención: una pausa o el modo observación sí retienen la alerta de gas a la guardia.

Ver [robustez](ATALAYA/docs/robustez.md).

### Calidad

La lógica de negocio vive en 63 módulos de dominio que no dependen de Cloudflare. `pnpm run check` revisa formato, tipos estrictos, lint y código muerto, y corre **487 pruebas** sin red. Entre otras cosas, comprueban los bordes de la garantía, que los textos que las tools le entregan al agente no prometan nada bajo presión, los permisos, las frases de crisis y sus falsos positivos («se cortó la luz») y que las páginas generen JavaScript válido.

---

## Qué está operativo, qué es simulado y qué falta

Esta es una versión de hackathon con **datos ficticios**.

| Estado | Qué |
| --- | --- |
| **Operativo** | Construido y funcionando con datos ficticios. La lógica se comprueba con 487 pruebas automáticas, y el recorrido de la demo se hizo completo en local el 20/12: <ul><li>Agente de voz con guardián, sin promesas, con emergencias y cierre con motivo</li><li>Protocolos de la llamada: crisis, troleo, loops y silencio, en cada frase de `/llamada`</li><li>Historial de llamadas con transcripción en D1, visible en vivo en `/conversaciones`</li><li>Garantía por reglas</li><li>Filtro y bandeja de la constructora</li><li>Incidente de filtración con contacto preventivo aprobado</li><li>Ruta de gas con guardia y respaldo</li><li>Modos, pausas, permisos y reglas versionadas</li><li>Traza con tiempos y costos</li><li>Catálogo propio por CSV</li><li>Chat tipo WhatsApp con fotos; la revisión preliminar con Claude corre solo si está configurada la clave de Anthropic</li><li>Cierre con auditoría</li><li>Indicadores, patrones y retenciones, calculados y expuestos en JSON (`/api/panel`, `/api/patrones`)</li><li>Aviso de mantención y garantía por vencer, hasta la aprobación de la jefatura</li><li>Expediente de recupero por caso, imprimible y en Markdown</li><li>Lecciones de los cierres en la ficha del técnico</li><li>`/salud` y respaldo en JSON</li><li>Alta de una inmobiliaria nueva sin tocar código (su base D1 se crea aparte, con `wrangler`)</li></ul> |
| **Simulado** | <ul><li>En modo demo, la constructora acepta al instante las solicitudes de las llamadas; queda en la traza como simulado</li><li>La llamada al técnico suena en la página `/tecnico`, no en su teléfono; si nadie la tiene abierta, responde solo</li><li>Los envíos quedan en la bandeja (`enviado_demo`) y aparecen en el chat estilo WhatsApp de quien los recibe; no sale ningún SMS ni WhatsApp real</li><li>El clima y la mudanza usan un reloj de prueba</li><li>El historial con que se calculan indicadores y patrones (junio a diciembre de 2026) es ficticio: sus cifras ilustran, no miden</li><li>`/llamada?prueba` reproduce la conversación sin gastar voz, pero ejecuta las tools reales</li></ul> |
| **Pendiente de validación** | El código está listo y probado con dobles; falta la cuenta real o personas reales: <ul><li>Cloudflare Access con un proveedor de identidad real</li><li>Número telefónico real conectado al agente</li><li>SMS y WhatsApp por Twilio (adaptador opcional, apagado)</li><li>Que constructoras y subcontratistas acepten el flujo</li><li>Los indicadores de impacto con casos reales</li><li>La cifra del mentor sobre el 50 %</li></ul> |
| **Futuro** | No construido todavía: <ul><li>La pantalla `/panel`: los indicadores ya se calculan, pero la página aún no los dibuja</li><li>Envío del aviso de mantención y del contacto después de una mudanza: hoy quedan como tareas</li><li>Sacar el historial ficticio de los indicadores, patrones, retenciones y expedientes fuera del modo demo</li><li>Aviso de grabación en el primer mensaje del agente (hoy solo se presenta como asistente virtual)</li><li>Llamada saliente al teléfono del técnico (hoy suena en `/tecnico`)</li><li>Correo saliente</li><li>Sincronización automática con el ERP</li><li>Manual propio por proyecto</li><li>Pantallas de recuperación y de derechos del titular</li><li>Confirmación de entrega de mensajes</li><li>Un solo Worker para muchas inmobiliarias</li><li>Inspección de entrega con evidencia (idea heredada de una exploración del equipo)</li></ul> |

El detalle pieza por pieza está en [producto.md §12](ATALAYA/docs/producto.md#12-estado-qué-funciona-qué-es-simulado-qué-falta).

---

## Herramientas

Asistentes de IA, modelos, APIs, servicios y librerías de terceros que usa la solución. Lo que es opcional o está apagado en la demo se indica en su fila.

| Herramienta | Uso |
| --- | --- |
| **ElevenLabs Agents** | Voz, reconocimiento de voz y turnos de los dos agentes. Las páginas `/llamada` y `/tecnico` cargan su SDK de navegador (`@elevenlabs/client`) desde el CDN jsDelivr |
| **Claude Sonnet 5.5 como modelo del agente de voz** | El agente desplegado usa Claude Sonnet 5.5, que ElevenLabs llama con la clave de Anthropic del equipo. Se elige al crear los agentes con [`scripts/crear-agente.mjs`](ATALAYA/scripts/crear-agente.mjs) (`LLM`); sin esa variable, el script usa `gpt-4.1-mini`, uno de los modelos incluidos en ElevenLabs |
| **Claude Sonnet 5.5** (API de Anthropic) | Juez de troleo de cada frase de `/llamada` y revisión preliminar de las fotos del chat. Opcional: sin la clave, el troleo se revisa con reglas fijas y la foto queda «sin validar» |
| **Claude Haiku 5.5** (API de Anthropic) | Ficha en vivo de la llamada. Opcional: sin la clave, la ficha queda con lo que la persona confirmó |
| **Cloudflare Workers, Durable Objects (SQLite) y D1** | Backend, estado por inmobiliaria, tareas programadas, configuración e historial de llamadas |
| **Cloudflare Access** | Ingreso por rol (opcional) |
| **Cloudflare AI Gateway** | Registro de tokens y costo de cada pedido a Claude, cuando Claude es el modelo del agente (opcional, con `LLM_URL`) |
| **Twilio** | SMS y WhatsApp. Adaptador opcional, apagado sin sus variables `TWILIO_*`: en la demo no sale ningún mensaje |
| **Open-Meteo** | Pronóstico de lluvia. El adaptador está escrito y probado con respuestas simuladas, pero no está conectado: en la demo el clima usa escenarios de prueba |
| **ChatGPT** (OpenAI) | Ilustración de la cordillera en la portada y en la guía de marca, según los metadatos del archivo [`cordillera.png`](ATALAYA/identidad/cordillera.png) |
| **Three.js** y **tipografías Geist y Geist Mono** | Faro de partículas de la portada (desde jsDelivr) y tipografía de las páginas (desde Google Fonts) |
| **TypeScript, Wrangler, ESLint, Prettier, knip, node --test** | Desarrollo, despliegue y calidad: tipos estrictos y pruebas sin red. Son dependencias de desarrollo; el Worker no tiene dependencias de ejecución |
| **Claude Code** | Asistente de programación durante el evento (declarado en los commits) |
| **Fuentes públicas** | *Manual de uso y mantención de la vivienda* de la CChC (versión 2022 y 8.ª edición de 2012), LGUC art. 18 y OGUC, con sus enlaces en [`src/conocimiento/tipos.ts`](ATALAYA/src/conocimiento/tipos.ts) |

**Qué es del equipo y qué es de terceros.** Lo de la tabla es de terceros y se usa como servicio, API, librería o fuente. Lo propio es el código de `ATALAYA/`: el Worker, las reglas de dominio, las páginas, los prompts de los dos agentes, las tools, las fichas del manual (texto propio, parafraseado de las fuentes citadas), los datos de la demo y las pruebas. Según el historial de git, se escribió desde el 18-12-2026 (los primeros commits del equipo están en la rama `historia-repo-privado`), con Claude Code como asistente. El detalle está en la [declaración de estado inicial](ATALAYA/docs/declaracion-estado-inicial.md).

Los proyectos de apoyo declaran sus propias herramientas: la investigación comercial simulada se hizo con modelos Claude (Opus y Sonnet), según su [metodología](investigacion-comercial/metodologia.md), y `herramientas/voz-chile/` usa VoxCPM2 sobre Nano-vLLM, según su [README](herramientas/voz-chile/README.md), y no forma parte de la entrega.

Por qué cada una, y qué alternativas se descartaron: [arquitectura.md §9](ATALAYA/docs/arquitectura.md#9-herramientas-y-por-qué).

---

## Criterios del jurado

Las bases v4 publican dos rúbricas, con estos criterios y ponderaciones. Cada criterio se califica de 1 a 7, con un decimal.

**Rúbrica de selección de finalistas**

| Criterio | Ponderación | Dónde está |
| --- | --- | --- |
| Pertinencia frente al desafío | 25 % | [El problema](#el-problema) y [La solución](#la-solución). Track 3: coordinación entre inmobiliaria, constructora, subcontratistas y administración |
| Avance construido durante la hackathon | 30 % | [Declaración de estado inicial](ATALAYA/docs/declaracion-estado-inicial.md), historial de git, [pruebas automáticas](#calidad), [demo en línea](https://vibesolvers-postventa.vml-2e0.workers.dev), [qué está operativo, qué es simulado y qué falta](#qué-está-operativo-qué-es-simulado-y-qué-falta) |
| Calidad y adecuación de las decisiones técnicas | 25 % | [Cómo funciona](#cómo-funciona), [Herramientas](#herramientas), [Arquitectura y decisiones](ATALAYA/docs/arquitectura.md), [robustez](ATALAYA/docs/robustez.md), [trazabilidad](ATALAYA/docs/trazabilidad.md) |
| Valor de uso y experiencia | 20 % | [En 30 segundos](#en-30-segundos), [Pruébalo](#pruébalo), [Las cinco preguntas](#las-cinco-preguntas), [producto](ATALAYA/docs/producto.md) |

**Rúbrica de la final**

| Criterio | Ponderación | Dónde está |
| --- | --- | --- |
| Demostración funcional | 30 % | [Demo en vivo](https://vibesolvers-postventa.vml-2e0.workers.dev/), [Pruébalo](#pruébalo), [libreto de la llamada en vivo](ATALAYA/docs/libreto-llamada.md), [guion de la demo](ATALAYA/docs/guion-demo.md), [pruebas automáticas](#calidad) |
| Pertinencia y potencial de impacto | 25 % | [El problema](#el-problema), [Beneficios e impacto potencial](#beneficios-e-impacto-potencial) |
| Calidad y adecuación de las decisiones técnicas | 25 % | [Cómo funciona](#cómo-funciona), [Arquitectura y decisiones](ATALAYA/docs/arquitectura.md) |
| Claridad de la presentación y del uso previsto | 20 % | Este README, la [lámina de valor](ATALAYA/docs/lamina-valor.md), [Implementación en una inmobiliaria real](#implementación-en-una-inmobiliaria-real), [Piloto en terreno](ATALAYA/docs/piloto-en-terreno.md) y [Las cinco preguntas](#las-cinco-preguntas) (la 1 y la 5: su dueño y qué necesita en una empresa real) |

Las bases, las dos rúbricas y las reglas están resumidas en [`docs/hackathon.md`](ATALAYA/docs/hackathon.md).

---

## Documentación

| Para | Documento |
| --- | --- |
| Entender cómo está construido | [Arquitectura, agentes y decisiones técnicas](ATALAYA/docs/arquitectura.md) |
| Implementarlo en una inmobiliaria | [Piloto en terreno](ATALAYA/docs/piloto-en-terreno.md) · [ATALAYA como producto](ATALAYA/docs/producto.md) · [Activación, pausa y reversión](ATALAYA/docs/activacion.md) · [Integración con sistemas reales](ATALAYA/docs/integracion-real.md) |
| Seguridad y canales | [Acceso por rol](ATALAYA/docs/acceso.md) · [Mensajería SMS y WhatsApp](ATALAYA/docs/mensajeria.md) |
| Auditar | [Trazabilidad y costos](ATALAYA/docs/trazabilidad.md) · [Robustez](ATALAYA/docs/robustez.md) |
| Presentar | [Pitch de la final](ATALAYA/docs/pitch-final.md) · [Libreto de la llamada](ATALAYA/docs/libreto-llamada.md) · [Láminas](ATALAYA/docs/pitch-laminas.pdf) · [Guion de la demo](ATALAYA/docs/guion-demo.md) · [Lámina de valor](ATALAYA/docs/lamina-valor.md) · [Guía de identidad](ATALAYA/identidad/README.md) |
| Evaluar el avance | [Declaración de estado inicial](ATALAYA/docs/declaracion-estado-inicial.md) · [Plan de implementación](ATALAYA/docs/plan-implementacion.md) · [Bases de la hackathon](ATALAYA/docs/hackathon.md) |
| Programar | [`ATALAYA/`](ATALAYA/) (código: Cloudflare Worker en TypeScript) · [`ATALAYA/README.md`](ATALAYA/README.md) (correr, probar, pantallas) · [`ATALAYA/CLAUDE.md`](ATALAYA/CLAUDE.md) (estructura y convenciones) |
| Revisar la propuesta con críticas | [Investigación comercial simulada](investigacion-comercial/HALLAZGOS.md): 16 reuniones con inmobiliarias ficticias (agentes aislados), 59 hallazgos contrastados con el código · [Metodología](investigacion-comercial/metodologia.md). Es una simulación, no una validación con empresas reales |
| Proyectos de apoyo | [`herramientas/`](herramientas/) (texto a voz chileno en GPU propia, sin probar aún en la GPU) |

---

**Datos e insumos:** todos los datos de la demo son inventados por el equipo: inmobiliaria, edificios, personas, teléfonos, correos, subcontratistas, fechas e historial ([`src/datos/`](ATALAYA/src/datos/)). Las fichas del manual son texto propio, parafraseado del *Manual de uso y mantención de la vivienda* de la CChC y de la LGUC, documentos públicos enlazados en [`src/conocimiento/tipos.ts`](ATALAYA/src/conocimiento/tipos.ts). Las cifras de [El problema](#el-problema) vienen de las fuentes públicas citadas ahí. El repositorio no contiene datos personales reales ni claves.

**Nombre:** el proyecto se llamó JUPITE durante el desarrollo y su nombre definitivo es ATALAYA. Dos exploraciones descartadas del equipo, Tierra y Kepler, siguen en la historia de git ([detalle](ATALAYA/docs/hackathon.md#exploraciones-descartadas)).
