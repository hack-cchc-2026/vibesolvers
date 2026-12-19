# JUPITE · agente de voz de postventa inmobiliaria

El propietario llama por un problema de su vivienda y un agente de voz lo atiende al primer tono: escucha, diagnostica, resuelve lo básico con el manual de uso de la vivienda y, si hace falta, registra el reclamo, aplica la garantía legal por reglas y **llama él mismo a quien tiene que ir** (el técnico de postventa o el subcontratista responsable de esa partida) para confirmar la visita. Conecta al propietario, la inmobiliaria, la constructora y los subcontratistas en una sola conversación.

Equipo **VibeSolvers** · Hack CChC 2026 (18 al 20 de diciembre) · track *Agentes para la cadena de valor*.

## Para quién y qué cambia

Para la **jefatura de postventa de una inmobiliaria**: el área que recibe los reclamos de los propietarios después de la entrega y los deriva a la constructora y a sus subcontratistas.

| Hoy | Con el agente |
| --- | --- |
| El propietario llama en horario de oficina, espera o deja un correo. | Contesta 24/7 al primer tono, por teléfono. |
| Un ejecutivo transcribe el reclamo y alguien lo revisa después. | El reclamo queda registrado durante la llamada, con datos confirmados en voz alta y diagnóstico. |
| Muchos reclamos son de uso o mantención (condensación, una llave mal cerrada, un automático abajo). | Explica lo básico con fichas del manual de uso de la vivienda y lo registra como resuelto en la llamada. |
| Alguien revisa a mano si la garantía está vigente y qué subcontratista responde. | Reglas escritas aplican los plazos del art. 18 de la LGUC por partida y dicen quién responde. |
| Coordinar la visita toma varios llamados entre cliente, postventa y subcontratista. | Ofrece horas reales, llama a quien va, y el cliente cuelga con la visita confirmada. |
| La constructora se entera tarde de qué partidas fallan. | Un panel muestra fallas repetidas por partida y subcontratista, garantía vs. mal uso, y cuánto retener o cobrar a cada subcontrato. |

Lo que motivó el foco está en la [lámina de valor](docs/lamina-valor.md): según un mentor sectorial de la CChC, la postventa es la etapa peor evaluada de la compra, responder al tiro baja el problema a la mitad y cerca de la mitad de los primeros reclamos se resuelven explicando lo básico (testimonio experto, no un estudio).

## Las 5 preguntas

**¿Quién es su dueño?**
La jefatura de postventa de la inmobiliaria: define los proyectos, el equipo técnico, los subcontratistas por partida, los horarios y las reglas; responde por lo que el agente dice y recibe los casos escalados. La constructora es la otra receptora: en `/panel` ve fallas repetidas por partida y subcontratista, cuánto cubre la garantía y cuánto es mal uso, con decisiones sugeridas (retener, cobrar o liberar la retención de cada subcontrato con su monto, pedir revisión de una partida, reforzar el manual).

**¿Cuándo actúa?**
- En **cada llamada entrante** de un propietario, a cualquier hora.
- Durante esa llamada, cuando el cliente acepta una hora, **llama a quien va**: el subcontratista responsable si la falla está en garantía de su partida, o el técnico de postventa. Si no contesta o no puede, propone a otro libre a esa misma hora; tras dos intentos sin confirmar, **escala** el caso a la jefatura.
- Si ninguna hora le sirve al cliente, si pide una persona o si algo falla, deja registrada una **solicitud de devolución de llamada**. Al cliente le dice que quedó registrada, sin prometer plazo; internamente queda con un vencimiento de seguimiento (72 h) que se ve en `/agenda`.
- Al final, pide una **nota del 1 al 7**. Después de la visita, quien fue **cierra** el reclamo en `/cierre`.

**¿Hasta dónde llega sola?**
Conversa, diagnostica, explica lo básico con el manual, prueba arreglos simples y seguros (nunca abrir el tablero, tocar cables ni el gas), confirma los datos en voz alta, registra el reclamo, ofrece horas reales y agenda la visita confirmada. **No decide** la urgencia, si lo cubre la garantía ni quién responde: la IA solo extrae lo que la persona dijo (la partida, señales de riesgo y, si ella lo reconoció, de mal uso) y las reglas de `src/dominio/garantias.ts` deciden. Se presenta como asistente virtual y verifica con quién habla antes de dar datos de un caso. **Nunca promete** visitas no confirmadas, plazos de respuesta o de solución, reparaciones, cobertura, pagos ni compensaciones, y no atribuye culpas: solo dice lo que respalda una tool que respondió bien, y distingue lo registrado de lo recibido por una persona y de lo que está en atención. La garantía la comunica como evaluación preliminar («cobertura preliminar», «pendiente de revisión»); si las reglas dicen que podría no estar cubierto (vencido, uso o mantención), no agenda, lo explica como consejo práctico y deja el reclamo registrado para revisión. Ante un riesgo (gas, agua, electricidad) no improvisa instrucciones de seguridad: solo transmite el protocolo aprobado del edificio o una ficha del manual con fuente.

**¿Cómo se corrige?**
- Después de la visita, quien fue (técnico o subcontratista) abre `/cierre` y confirma o corrige lo que dijo el agente: categoría, partida y causa real (falla de construcción, mal uso o falta de mantención), si quedó resuelto y un comentario. Cada cierre queda en una tabla de auditoría (quién, cuándo, «valor del agente → valor corregido»), lo corregido manda sobre lo que dijo la IA y, si no quedó resuelto, el reclamo se reabre.
- La jefatura ve las correcciones: el panel cuenta el **acierto del agente** según los cierres, y `/traza` muestra cada decisión de un reclamo con su actor (cliente, IA, regla, sistema, técnico), la regla aplicada, qué la disparó y cuánto costó.
- Las reglas (plazos de garantía, quién responde, urgencia, bloques de visita, decisiones del panel) son **código legible con pruebas**, no instrucciones al modelo. Cada regla aplicada queda en texto en el reclamo. Los prompts de los agentes están en [`agent/`](agent/).

**¿Qué necesita para funcionar en una empresa real?**
- Integración con el sistema de postventa o CRM/ERP de la inmobiliaria (reclamos, unidades, propietarios), en vez del Durable Object del demo.
- Un número telefónico o troncal SIP conectado al agente (ElevenLabs lo soporta); en el demo se llama desde el navegador.
- Datos reales por proyecto: fecha de recepción definitiva de cada proyecto y de inscripción en el Conservador de cada unidad (desde ahí corren los plazos del art. 18), partidas y el subcontratista de cada una con su contacto, y el equipo técnico con sus agendas.
- El manual de uso y mantención de cada proyecto, para que las fichas reflejen lo que la inmobiliaria ya entrega.
- Un piloto acotado (un proyecto, algunas semanas) que mida tiempo de primera respuesta, porcentaje resuelto en la llamada, acierto del agente según los cierres y la nota del 1 al 7, con la jefatura revisando conversaciones y reglas.

Qué hace una inmobiliaria para implementarlo el lunes (instalación por cliente con `pnpm run alta`, catálogo por CSV, acceso por rol, número y costos) está en [`docs/producto.md`](docs/producto.md). El detalle pieza por pieza (de dónde sale cada dato, en qué formato, qué ya está detrás de una interfaz con adaptador de demo, permisos por actor y datos personales según la Ley 19.628) está en [`docs/integracion-real.md`](docs/integracion-real.md).

## Cómo funciona

**Principio: la IA conversa y extrae datos; urgencia, garantía y asignación salen de reglas.**

```mermaid
flowchart LR
  P["Propietario<br/>(teléfono)"] -- voz --> A["Agente de voz<br/>ElevenLabs + Claude"]
  A -- "tools (webhooks)" --> W["Cloudflare Worker"]
  W --> R["Reglas en código<br/>garantía · urgencia · agenda"]
  W --> M["Fichas del manual<br/>(búsqueda BM25)"]
  W --> D[("Durable Object<br/>AgendaDO")]
  W -- transcripción --> IA["Workers AI<br/>ficha en vivo"]
  W -- "llama para confirmar" --> T["Agente → subcontratista<br/>o técnico (/tecnico)"]
  D --> G["/agenda · /traza<br/>jefatura de postventa"]
  D --> C["/panel<br/>constructora"]
  T -. "después de la visita" .-> X["/cierre<br/>confirma o corrige"]
  X --> D
```

1. El propietario llama. El agente (ElevenLabs, con Claude como modelo) conversa en español chileno, deja que se desahogue y hace dos o tres preguntas de diagnóstico.
2. Si suena a uso o mantención, usa `consultar_manual`: una búsqueda BM25 sobre 58 fichas escritas a partir del manual de uso y mantención de la vivienda de la CChC. Cada ficha trae qué preguntar, qué hacer ahora, cuándo agendar y la fuente con página.
3. Antes de registrar, lee los datos de vuelta. `registrar_reclamo` se niega si no vienen confirmados, si el proyecto o la unidad no existen o si el teléfono no es un número chileno válido: el agente vuelve a preguntar, dígito por dígito.
4. Al registrar, las **reglas de garantía** toman la partida y las señales que extrajo la IA y, con las fechas del proyecto y de la unidad, deciden el plazo (3, 5 o 10 años), si está vigente, quién responde (el subcontratista de la partida, la constructora o, si es uso o está vencida, el propietario) y la urgencia. El agente recibe un `para_decir` con lo que tiene que comunicar. Si el reclamo cae en un foco del edificio (por ejemplo, varios casos de agua en pisos vecinos de la misma vertical), el agente le dice al cliente que hay casos parecidos en revisión, sin datos de otros clientes, y la ficha de quien va lleva el antecedente y qué revisar.
5. Si corresponde visita, `buscar_disponibilidad` calcula las horas libres de quien responde (bloques de 2 horas, sábado solo en la mañana, urgencias desde hoy). Cuando el cliente elige, `agendar_visita` hace sonar el teléfono de esa persona (`/tecnico`), donde un segundo agente de voz le propone la hora.
6. Mientras tanto, la transcripción llega a la agenda en vivo, Workers AI arma la ficha y cada paso queda en la traza.

Qué decide cada parte:

| Decisión | Quién la toma | Dónde |
| --- | --- | --- |
| Qué preguntar, cómo calmar, qué arreglo simple probar | El agente (prompt) | [`agent/prompt.md`](agent/prompt.md) |
| Qué explicar sobre uso y mantención | Fichas del manual, que el agente busca | `src/conocimiento/` |
| Partida, señales de riesgo y de mal uso reconocido | La IA las extrae de lo que dijo la persona | `registrar_reclamo` |
| Plazo legal, vigencia, quién responde y urgencia | Reglas | `src/dominio/garantias.ts`, datos en `src/datos/garantias.ts` |
| Si se puede registrar (datos confirmados, proyecto, unidad, teléfono) | Reglas | `src/dominio/tools.ts`, `src/dominio/validacion.ts` |
| Quién va y en qué horas | Reglas (responsable, especialidad, días, bloques, visitas tomadas) | `src/dominio/agenda.ts` |
| Si la visita se confirma | Quien va, por teléfono | `src/dominio/consultas.ts`, `/tecnico` |
| Categoría, partida y causa reales, y si quedó resuelto | Quien fue a la visita; manda sobre lo que dijo el agente | `src/dominio/cierre.ts`, `/cierre` |
| Decisiones sugeridas a la constructora | Reglas fijas sobre los cierres | `src/dominio/panel.ts` |
| Cuánto retener, cobrar o liberar por subcontrato | Reglas; solo cuenta lo que el técnico confirmó como falla en `/cierre` | `src/dominio/retenciones.ts`, contratos y costos ficticios en `src/datos/retenciones.ts` |
| Focos (casos parecidos en pisos vecinos) y concentraciones por proyecto | Reglas con umbrales como datos, sobre el historial y los cierres | `src/dominio/patrones.ts`, `src/datos/patrones.ts` |
| Ficha en vivo para la jefatura | Workers AI, a partir de la transcripción | `src/dominio/notas-ia.ts` |

## Decisiones técnicas

- **Voz y no chatbot web.** Los propietarios reclaman por teléfono, muchas veces molestos y desde la misma vivienda con el problema a la vista; no abren un computador. La voz también permite el diagnóstico guiado («revisa el tablero, ¿hay un automático abajo?»).
- **ElevenLabs Conversational AI con Claude.** ElevenLabs resuelve la parte difícil de una llamada (reconocimiento de voz, turnos, voz natural, música de espera mientras corre una tool) y Claude sigue bien un prompt largo con reglas de tono y de uso de herramientas.
- **La garantía y la asignación en reglas, no en el modelo.** Son decisiones con consecuencias legales y de costo para la constructora: tienen que ser explicables, repetibles y revisables. Por eso la IA solo extrae datos y las reglas dejan en texto cada paso aplicado («5 años desde la recepción definitiva … vigente hasta …, art. 18 LGUC»).
- **El manual como fichas con fuente, no como texto libre para el modelo.** El agente explica lo que dice la ficha y la ficha dice de qué página del manual sale; `/manual` muestra qué recibiría el agente para cada frase. La búsqueda es BM25 en el mismo Worker: sin otro servicio ni embeddings, rápida y con resultados explicables.
- **Cada tool valida y devuelve un `para_decir`.** El modelo no puede inventar horarios, responsables ni números de reclamo, y las reglas se prueban sin gastar una llamada.
- **Cloudflare Worker + Durable Object.** Un solo objeto con la agenda serializa las escrituras (dos llamadas no toman la misma hora), guarda el estado sin base de datos aparte y responde a los webhooks de ElevenLabs con baja latencia.
- **Robusto ante reintentos y caídas.** Las tools son idempotentes (un reintento de ElevenLabs no duplica reclamos ni visitas), cada operación guarda en una sola escritura atómica, el Worker reintenta si el Durable Object se reinicia a mitad y la ficha sigue si Workers AI cae o tarda. El análisis completo está en [`docs/robustez.md`](docs/robustez.md).
- **Trazable y con costo.** Cada evento de un reclamo queda en un registro append-only con actor, regla, qué lo disparó y su costo estimado (minutos de voz, tokens del LLM, Workers AI), exportable en JSON.
- **Cada actor recibe un documento que ya sabe usar.** El subcontratista, una orden de trabajo imprimible y una invitación `.ics` para su calendario; la constructora, un CSV para Excel sin nombres ni teléfonos; los avisos (SMS al cliente, correo al técnico, aviso a la jefatura) pasan por una interfaz chica cuyo adaptador de demo los deja en una bandeja sin enviar nada, y cada uno aparece además en el chat estilo WhatsApp de quien lo recibe (`/chat`): el cliente en el de su reclamo, el técnico o subcontratista en el suyo con la ficha de la visita, la constructora en el suyo.
- **Dominio puro, probado en Node.** `src/dominio/` no depende de Cloudflare: recibe el almacén, el catálogo y la hora por parámetro. Las pruebas corren con `node --test` en segundos.
- **Datos de prueba separados.** Inmobiliaria, proyectos, equipo, partidas, fechas y subcontratistas son inventados y viven en `src/datos/`; la lógica no nombra a nadie, así que cambiar de inmobiliaria es cambiar esos archivos.

## Pantallas de la demo

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/llamada` | El propietario (en el celular) | Teléfono para llamar al agente, con subtítulos y la nota del 1 al 7 al colgar. `/llamada?prueba` reproduce una conversación guionada sin ElevenLabs. |
| `/agenda` | La jefatura de postventa (en el PC) | Llamada en vivo con transcripción y ficha, reclamos con su decisión de garantía, contactos pendientes y escalados, y la semana de cada técnico. |
| `/tecnico` | El técnico o el subcontratista (en el celular) | Su teléfono: recibe la llamada del agente y responde por voz o con «Sí, puedo» / «No puedo». |
| `/cierre` | Quien fue a la visita | Confirma o corrige categoría, partida y causa, cierra o reabre el reclamo, y muestra la auditoría de cada cierre. «Usar ejemplo» llena un caso ficticio. |
| `/panel` | La constructora | Reclamos por partida, subcontratista y proyecto; garantía vs. mal uso; acierto del agente; retenciones y decisiones por subcontrato (retener, cobrar o liberar, con el monto y el porqué); patrones por proyecto (focos en pisos vecinos, concentraciones y dotación por especialidad). Usa un **historial ficticio** (junio a diciembre de 2026) más los reclamos de la demo en vivo: sus cifras ilustran el panel, no son mediciones. |
| `/traza` | La jefatura, auditoría | Línea de tiempo de cada reclamo: quién decidió qué, con qué regla, qué lo disparó y cuánto costó. `/api/traza?descargar=1` la exporta. |
| `/api/reporte.csv` | La constructora | Reclamos por partida y responsable, listo para Excel. |
| `/orden/VIS-…` | El subcontratista o técnico | Orden de trabajo imprimible con la ficha, la dirección, la garantía y el contacto; `/api/orden/VIS-….ics` la entrega como invitación de calendario. |
| `/manual` | Cualquiera | Busca en las fichas del manual como lo diría un cliente y muestra lo que recibiría el agente, con la fuente. |
| `/` | Cualquiera | Instrucciones y el widget de ElevenLabs. |

## Cómo correrlo

Requisitos: Node 24 y pnpm (este repo no se instala con npm).

```bash
pnpm install
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm run dev      # http://localhost:8787
```

En local funcionan todas las páginas y `/llamada?prueba` (la conversación simulada) sin cuenta de ElevenLabs. La ficha en vivo usa Workers AI en remoto y necesita sesión de Cloudflare (`pnpm exec wrangler login`).

Para la versión con voz real hace falta una cuenta de Cloudflare y una de ElevenLabs: `pnpm run deploy` publica el Worker, `pnpm exec wrangler secret put TOOLS_SECRET` guarda el secreto de las tools, y `pnpm run agente` crea los dos agentes y sus tools en ElevenLabs a partir de `.env` (ver `.env.example`; con `ANTHROPIC_API_KEY` usa Claude). Los ids que imprime van en `wrangler.jsonc`, y se despliega de nuevo.

## Cómo probarlo

```bash
pnpm run check    # formato, tipos, lint, código muerto y pruebas
pnpm run test     # solo las pruebas
```

Hoy son 212 pruebas: reglas de garantía (plazos, vigencia, responsable, urgencia, mal uso), que el agente no prometa plazos, cobertura ni compensaciones, patrones por proyecto, retenciones, búsqueda en el manual, agenda y disponibilidad, confirmación con el técnico y escalamiento, cierre y auditoría, panel, traza y costos, encuesta, validación de teléfono y unidad, robustez ante reintentos y caídas, y que las páginas generen JavaScript válido.

Recorrido de la demo, sin voz: abre `/agenda` en el PC y `/tecnico` en otra pestaña o en el celular (toca «Activar teléfono»), y luego `/llamada?prueba`. La conversación aparece en la agenda, se registra el reclamo, las reglas deciden que la mancha de humedad es de la red de agua y desagües (5 años, vigente) y que responde el subcontratista de gasfitería, suena el teléfono y, al tocar «Contestar» y «Sí, puedo», la visita queda agendada. Después, `/traza?reclamo=REC-1001` muestra cada paso y `/cierre` permite corregirlo. El guion de la presentación está en [`docs/guion-demo.md`](docs/guion-demo.md).

## Servicios externos

- **ElevenLabs Conversational AI**: voz, reconocimiento de voz y los dos agentes (cliente, y técnico o subcontratista).
- **Claude, de Anthropic**: el modelo con que conversan los agentes.
- **Cloudflare Workers, Durable Objects y Workers AI**: backend, estado y ficha en vivo (`@cf/mistralai/mistral-small-3.1-24b-instruct`).

## Fuentes públicas

- *Manual de uso y mantención de la vivienda*, versión 2022, Cámara Chilena de la Construcción (Grupo de Calidad y Postventa del Comité Inmobiliario y Corporación de Desarrollo Tecnológico): base de las fichas de `src/conocimiento/`, cada una con su sección y página. También la 8.ª edición (2012).
- Ley General de Urbanismo y Construcciones (DFL 458 de 1975), art. 18: plazos de responsabilidad de 10, 5 y 3 años, en `src/dominio/garantias.ts`.
- Ordenanza General de Urbanismo y Construcciones (DS 47 de 1992).

Los enlaces están en `src/conocimiento/tipos.ts`. Las fichas son un resumen escrito por el equipo, no una copia del manual.

## Documentos

- [Declaración de estado inicial](docs/declaracion-estado-inicial.md): qué existía antes del evento y qué se construyó durante. La historia del repositorio privado del 18/12, con sus horas originales, está en la rama [`historia-repo-privado`](../../../commits/historia-repo-privado).
- [Lámina de valor de uso](docs/lamina-valor.md) ([versión para proyectar](docs/lamina-valor.html)).
- [Guion de la demo](docs/guion-demo.md).
- [Robustez](docs/robustez.md): qué pasa cuando falla cada pieza.
- [**JUPITE como producto**](docs/producto.md): qué hace una inmobiliaria para usarlo el lunes. Arquitectura, costos, acceso, telefonía y WhatsApp, carga de datos, operación diaria, mantenimiento y qué está operativo, simulado, por configurar o pendiente.
- [Integración en una empresa real](docs/integracion-real.md): datos, calendario, telefonía, documentos por actor, permisos y datos personales.
- [Trazabilidad y costos](docs/trazabilidad.md): quién decidió qué en cada reclamo, con qué regla y cuánto costó (`/traza`), y cómo activar AI Gateway y el webhook post-llamada.
- [`CLAUDE.md`](CLAUDE.md): estructura del código y convenciones.

## Límites conocidos

- Los datos (inmobiliaria, proyectos, equipo, subcontratistas, fechas de recepción, contratos, costos y el historial del panel) son inventados.
- El demo tiene una sola agenda compartida y sin autenticación en las páginas: cualquiera con el enlace puede verla o reiniciarla. Las tools sí exigen un secreto.
- No hay telefonía real: el propietario, el técnico y el subcontratista «llaman» desde el navegador.
- En `/llamada?prueba` los costos de la traza quedan en cero, porque no hay minutos de voz ni tokens reales.
