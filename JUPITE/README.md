# JUPITE · agente de voz de postventa inmobiliaria

El propietario llama por un problema de su vivienda y un agente de voz lo atiende al primer tono: escucha, diagnostica con preguntas de maestro, resuelve lo básico en la llamada y, si hace falta, registra el reclamo, agenda la visita y **llama él mismo al técnico** para confirmar la hora. Conecta al propietario, la inmobiliaria, la constructora y los subcontratistas en una sola conversación.

Equipo **VibeSolvers** · Hack CChC 2026 (18 al 20 de diciembre) · track *Agentes para la cadena de valor*.

## Para quién y qué cambia

Para la **jefatura de postventa de una inmobiliaria**: el área que recibe los reclamos de los propietarios después de la entrega y los deriva a la constructora y a sus subcontratistas.

| Hoy | Con el agente |
| --- | --- |
| El propietario llama en horario de oficina, espera o deja un correo. | Contesta 24/7 al primer tono, por teléfono. |
| Un ejecutivo transcribe el reclamo y alguien lo revisa después. | El reclamo queda registrado durante la llamada, con datos confirmados en voz alta, diagnóstico y urgencia. |
| Muchos reclamos son de uso (ventilar, una llave mal cerrada, un automático abajo). | Prueba el arreglo simple con la persona y lo registra como resuelto en la llamada. |
| Coordinar la visita toma varios llamados entre cliente, postventa y técnico. | Ofrece horas reales de la agenda, llama al técnico, y el cliente cuelga con la visita confirmada. |

Lo que motivó el foco está en la [lámina de valor](docs/lamina-valor.md): según un mentor sectorial de la CChC, la postventa es la etapa peor evaluada de la compra, responder al tiro baja el problema a la mitad y cerca de la mitad de los primeros reclamos se resuelven explicando lo básico (testimonio experto, no un estudio).

## Las 5 preguntas

**¿Quién es su dueño?**
La jefatura de postventa de la inmobiliaria: define los proyectos, el equipo técnico, los horarios y las reglas, responde por lo que el agente dice y recibe los casos escalados. La constructora es la otra receptora: en `/panel` ve fallas repetidas por partida y subcontratista, cuánto cubre la garantía y cuánto es mal uso, con decisiones sugeridas (revisar antes de liquidar una retención, pedir revisión de una partida, reforzar el manual).

**¿Cuándo actúa?**
En cada llamada entrante de un propietario, a cualquier hora. Durante esa llamada, cuando el cliente acepta una hora, el agente llama al técnico por teléfono para confirmarla. Si el técnico no contesta o no puede, propone a otro del equipo libre a esa misma hora; después de dos intentos sin confirmar, escala el caso a la jefatura. Si ninguna hora le sirve al cliente, o si algo falla, deja registrado que una persona lo llame dentro de 72 horas. Después de la visita, quien fue cierra el reclamo en `/cierre`. *(En desarrollo: la llamada al subcontratista responsable.)*

**¿Hasta dónde llega sola?**
Conversa, diagnostica, prueba arreglos simples y seguros (nunca abrir el tablero, tocar cables ni el gas), confirma los datos en voz alta, registra el reclamo, ofrece horas reales y agenda la visita confirmada con el técnico. **No decide** la disponibilidad ni quién va: eso sale de la agenda y de las especialidades del equipo, en código. **Nunca promete** compensaciones, reembolsos ni plazos de reparación: eso lo define el técnico en la visita. Si el cliente pide hablar con una persona, o una herramienta falla dos veces, deriva: queda registrada una devolución de llamada de una persona de postventa en 72 horas.

**¿Cómo se corrige?**
Después de la visita, quien fue (técnico o subcontratista) abre `/cierre` y confirma o corrige lo que dijo el agente: categoría y causa real (falla de construcción, mal uso o falta de mantención), si quedó resuelto y un comentario. Cada cierre queda en una tabla de auditoría (quién, cuándo, «valor del agente → valor corregido»), lo corregido manda sobre lo que dijo la IA y, si no quedó resuelto, el reclamo se reabre. Todo queda a la vista en la agenda en vivo (`/agenda`): transcripción, ficha, visitas, llamadas al técnico y cierres. El técnico puede decir que no a la hora propuesta, y esa hora no se vuelve a ofrecer. Las reglas (bloques de visita, quién atiende qué categoría, qué urgencia se agenda para hoy) son código legible con pruebas automáticas, no instrucciones al modelo. Los prompts de los agentes están en [`agent/`](agent/) y cambiarlos es editar un archivo de texto.

**¿Qué necesita para funcionar en una empresa real?**
- Integración con el sistema de postventa o CRM/ERP de la inmobiliaria (reclamos, unidades, propietarios), en vez del Durable Object del demo.
- Un número telefónico o troncal SIP conectado al agente (ElevenLabs lo soporta); en el demo se llama desde el navegador.
- Datos reales: entregas por unidad (fecha de recepción), equipo técnico y subcontratistas por partida, con sus agendas.
- El manual de uso y mantención de cada proyecto, para resolver lo básico con lo que la inmobiliaria ya entrega.
- Un piloto acotado (un proyecto, algunas semanas) que mida tiempo de primera respuesta, porcentaje resuelto en la llamada y satisfacción, con la jefatura revisando las conversaciones.

## Cómo funciona

**Principio: la IA conversa y extrae datos; la agenda, la asignación y las validaciones salen de reglas en código.**

```mermaid
flowchart LR
  P["Propietario<br/>(teléfono)"] -- voz --> A["Agente de voz<br/>ElevenLabs + Claude"]
  A -- "tools (webhooks)" --> W["Cloudflare Worker<br/>reglas en src/dominio/"]
  W --> D[("Durable Object<br/>AgendaDO")]
  W -- "transcripción" --> IA["Workers AI<br/>ficha del reclamo"]
  W -- "llama para confirmar" --> T["Agente → técnico<br/>(/tecnico)"]
  D --> G["/agenda<br/>jefatura de postventa"]
```

1. El propietario llama. El agente (ElevenLabs, con Claude como modelo) conversa en español chileno, deja que se desahogue y hace dos o tres preguntas de diagnóstico según el tipo de problema.
2. Antes de registrar, lee los datos de vuelta. La tool `registrar_reclamo` se niega a registrar si no vienen confirmados, si el proyecto no existe, si la unidad no existe en ese proyecto o si el teléfono no es un número chileno válido: el agente tiene que volver a preguntar, dígito por dígito. Toda falla de una tool (incluso un error inesperado del Worker) vuelve al agente con un `para_decir`, para que nunca invente un número de reclamo ni deje al cliente en silencio.
3. `buscar_disponibilidad` calcula las horas libres del técnico con la especialidad del problema (bloques de 2 horas, sábado solo en la mañana, urgencias desde hoy y el resto desde mañana). El agente no inventa horas: solo puede ofrecer las que devuelve.
4. Cuando el cliente elige, `agendar_visita` hace sonar el teléfono del técnico (`/tecnico`), donde un segundo agente de voz le propone la hora. Si dice que sí, la visita queda agendada; si no, esa hora se bloquea y el agente ofrece otra o el contacto en 72 horas.
5. Mientras tanto, cada frase llega a la agenda en vivo y un modelo de Workers AI arma la ficha (cliente, unidad, problema, lo revisado, urgencia, ánimo).

Qué decide cada parte, hoy:

| Decisión | Quién la toma | Dónde |
| --- | --- | --- |
| Qué preguntar, cómo calmar, qué arreglo simple probar | El agente (prompt) | [`agent/prompt.md`](agent/prompt.md) |
| Categoría y urgencia del reclamo | El agente propone con criterios escritos; el Worker valida contra la lista cerrada | `agent/prompt.md`, `src/dominio/agenda.ts` |
| Si se puede registrar (datos confirmados, proyecto y unidad válidos) | Reglas | `src/dominio/tools.ts`, `src/dominio/agenda.ts` |
| Qué técnico atiende y en qué horas | Reglas (especialidad, días, bloques, visitas ya tomadas) | `src/dominio/agenda.ts` |
| Si la visita se confirma | El técnico, por teléfono | `src/dominio/consultas.ts`, `/tecnico` |
| Categoría y causa reales, y si quedó resuelto | Quien fue a la visita; manda sobre lo que dijo el agente | `src/dominio/cierre.ts`, `/cierre` |
| Ficha del reclamo para la jefatura | Workers AI, a partir de la transcripción | `src/dominio/notas-ia.ts` |

## Decisiones técnicas

- **Voz y no chatbot web.** Los propietarios reclaman por teléfono, muchas veces molestos y desde la misma vivienda con el problema a la vista; no abren un computador. La voz también permite el diagnóstico guiado («revisa el tablero, ¿hay un automático abajo?»).
- **ElevenLabs Conversational AI con Claude.** ElevenLabs resuelve la parte difícil de una llamada (reconocimiento de voz, turnos, voz natural, música de espera mientras corre una tool) y Claude sigue bien un prompt largo con reglas de tono y de uso de herramientas.
- **Las decisiones operativas en el Worker, no en el prompt.** Cada tool valida y devuelve un `para_decir` con lo que el agente debe comunicar. Así el modelo no puede inventar horarios, técnicos ni números de reclamo, y las reglas se prueban sin gastar una llamada.
- **Cloudflare Worker + Durable Object.** Un solo objeto con la agenda serializa las escrituras (dos llamadas no toman la misma hora), guarda el estado sin base de datos aparte y responde a los webhooks de ElevenLabs con baja latencia.
- **Dominio puro, probado en Node.** `src/dominio/` no depende de Cloudflare: recibe el almacén, el catálogo y la hora por parámetro. Las pruebas corren con `node --test` en menos de un segundo.
- **Workers AI para la ficha.** Se eligió el modelo comparando varios con una conversación real: el más rápido que llenó todos los campos sin inventar. Corre en segundo plano y no retrasa la llamada.
- **Robusto ante reintentos y caídas.** ElevenLabs reintenta un webhook si tarda: las tools son idempotentes (no duplican reclamos ni visitas), cada operación guarda en una sola escritura atómica y el Worker reintenta si el Durable Object se reinicia a mitad.
- **Datos de prueba separados.** Equipo, proyectos y direcciones son inventados y viven en `src/datos/demo.ts`; la lógica no nombra a nadie, así que cambiar de inmobiliaria es cambiar ese archivo.

## Pantallas de la demo

| Ruta | Quién la usa | Qué muestra |
| --- | --- | --- |
| `/llamada` | El propietario (en el celular) | Teléfono para llamar al agente, con subtítulos. `/llamada?prueba` reproduce una conversación guionada sin ElevenLabs. |
| `/agenda` | La jefatura de postventa (en el PC) | Llamada en vivo con transcripción y ficha, reclamos, contactos pendientes y la semana de cada técnico. |
| `/tecnico` | El técnico (en el celular) | Su teléfono: recibe la llamada del agente y responde por voz o con «Sí, puedo» / «No puedo». |
| `/cierre` | El técnico o subcontratista, después de la visita | Confirma o corrige categoría y causa, cierra o reabre el reclamo, y muestra la auditoría de cada cierre. «Usar ejemplo» llena un caso ficticio. |
| `/panel` | La constructora | Reclamos por partida, subcontratista y proyecto; garantía vs. mal uso; acierto del agente según los cierres; decisiones sugeridas por reglas fijas (`src/dominio/panel.ts`). Usa un **historial ficticio** (junio a diciembre de 2026) más los reclamos de la demo en vivo: sus cifras ilustran el panel, no son mediciones. |
| `/` | Cualquiera | Instrucciones y el widget de ElevenLabs. |

## Cómo correrlo

Requisitos: Node 24 y pnpm (este repo no se instala con npm).

```bash
pnpm install
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm run dev      # http://localhost:8787
```

En local funcionan `/agenda`, `/tecnico` y `/llamada?prueba` (la conversación simulada) sin ninguna cuenta. La ficha por IA usa Workers AI en remoto y necesita sesión de Cloudflare (`pnpm exec wrangler login`).

Para la versión con voz real hace falta una cuenta de Cloudflare y una de ElevenLabs: `pnpm run deploy` publica el Worker, `pnpm exec wrangler secret put TOOLS_SECRET` guarda el secreto de las tools, y `pnpm run agente` crea los dos agentes y sus tools en ElevenLabs a partir de `.env` (ver `.env.example`; con `ANTHROPIC_API_KEY` usa Claude). Los ids que imprime van en `wrangler.jsonc`, y se despliega de nuevo.

## Cómo probarlo

```bash
pnpm run check    # formato, tipos, lint, código muerto y pruebas
pnpm run test     # solo las pruebas
```

Hoy son 118 pruebas: agenda y disponibilidad, confirmación con el técnico y escalamiento, reglas de garantía, búsqueda en el manual, panel, cierre y auditoría, robustez ante reintentos, validación de teléfono y unidad, llamada en vivo, catálogo, textos y que las páginas generen JavaScript válido.

Recorrido de la demo, sin voz: abre `/agenda` en el PC y `/tecnico` en otra pestaña o en el celular (toca «Activar teléfono»), y luego `/llamada?prueba`. La conversación aparece en la agenda, se registra el reclamo, suena el teléfono del técnico y, al tocar «Sí, puedo», la visita queda en la semana del técnico. El guion completo de la presentación está en [`docs/guion-demo.md`](docs/guion-demo.md).

## Servicios externos

- **ElevenLabs Conversational AI**: voz, reconocimiento de voz y los dos agentes (cliente y técnico).
- **Claude, de Anthropic**: el modelo con que conversan los agentes.
- **Cloudflare Workers, Durable Objects y Workers AI**: backend, estado y ficha del reclamo (`@cf/mistralai/mistral-small-3.1-24b-instruct`).

## Documentos

- [Declaración de estado inicial](docs/declaracion-estado-inicial.md): qué existía antes del evento y qué se construyó durante.
- [Lámina de valor de uso](docs/lamina-valor.md) ([versión para proyectar](docs/lamina-valor.html)).
- [Guion de la demo](docs/guion-demo.md).
- [`CLAUDE.md`](CLAUDE.md): estructura del código y convenciones.

## En desarrollo durante el evento

Estas piezas se están construyendo ahora; esta sección se actualiza cuando llegan al repositorio:

- Garantía legal por reglas: los plazos de 3, 5 y 10 años (LGUC, art. 18) por partida ya están escritos y probados en `src/dominio/garantias.ts`, con datos ficticios de partidas, entregas y subcontratistas en `src/datos/garantias.ts`; falta aplicarlos durante la llamada y llamar al subcontratista responsable.
- Manual del propietario: las fichas y la búsqueda ya están en `src/conocimiento/`; falta la tool con que el agente las consulta en la llamada.

## Límites conocidos

- Los datos (inmobiliaria, proyectos, equipo, clientes) son inventados.
- El demo tiene una sola agenda compartida y sin autenticación en las páginas: cualquiera con el enlace puede verla o reiniciarla. Las tools sí exigen un secreto.
- No hay telefonía real: el propietario y el técnico «llaman» desde el navegador.
