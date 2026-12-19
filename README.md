# Vibesolvers · agente de voz de postventa inmobiliaria (demo)

Abres el simulador de llamada (`/llamada`) en tu celular, reclamas (con todos los garabatos que quieras) y un agente de voz muy humano te escucha, te da la razón, hace preguntas de diagnóstico (y si se puede, lo arregla contigo en la llamada), confirma tus datos leyéndolos de vuelta, registra el reclamo y le **agenda la visita a una persona del equipo de postventa** el día que pediste, o le pide a un técnico que te llame dentro de 72 horas. En el PC, la agenda (`/agenda`) muestra la llamada **en vivo**: la conversación transcrita, una ficha que el cursor «Agente IA» va llenando mientras hablas (cliente, proyecto, unidad, problema, lo revisado, urgencia, ánimo; «borrador» hasta que confirmas los datos) y, al final, el reclamo y la visita que crea haciendo clic y escribiendo como una persona.

```
/llamada (micrófono del navegador) ──▶ ElevenLabs Agents ──webhooks──▶ Cloudflare Worker (este repo)
                                       (voz + oído + LLM)             ├─ /tools/registrar-reclamo
                                                                      ├─ /tools/buscar-disponibilidad
                                                                      ├─ /tools/agendar-visita
                                                                      ├─ /tools/solicitar-contacto
                                                                      ├─ /tools/responder-consulta (agente del técnico)
                                                                      ├─ /tecnico (celular del técnico)
                                                                      ├─ /agenda  (calendario en vivo)
                                                                      └─ Durable Object: reclamos, visitas y contactos
```

Para la presentación, tres pantallas: `/agenda` en el PC (pantalla ancha, ficha y conversación a la derecha), `/llamada` en tu celular y `/tecnico` en otro celular, el del técnico (opcional: si no está abierto, el técnico contesta solo).

**La llamada al técnico:** antes de agendar, el agente le dice al cliente «dame unos segunditos, que llamo a Jorge» y `agendar_visita` hace sonar `/tecnico` (el cliente escucha música de espera). Al contestar, el técnico **habla** con un segundo agente de voz (`agent/prompt-tecnico.md`, misma voz): le cuenta el caso, contesta lo que pregunte con la ficha de la visita (dirección, teléfono del cliente, problema, urgencia y lo que se revisó en la llamada, la variable `detalle`), le pregunta si puede y registra la respuesta con la tool `responder_consulta`. Registra la respuesta apenas la tiene (el cliente sigue con la música de espera) y sigue conversando: contesta todas sus preguntas, le confirma los datos que repita, le cuenta a qué va y cuelga solo (`end_call`) cuando el técnico ya no tiene dudas. En pantalla ve la ficha y los subtítulos; no hay botones para responder: «Sí, puedo» / «No puedo» aparecen solo si no se pudo conectar la voz. El botón **«Llamada de prueba»** de `/tecnico` hace sonar el teléfono con una visita de ejemplo, sin cliente ni agenda, para probar que se escucha. Si confirma, se agenda; si no contesta en 15 s, corta o no puede, el agente se disculpa con el cliente y ofrece otra hora (la que el técnico rechazó queda bloqueada, y lo que dijo, como «en la tarde sí podría», le llega al agente) o la llamada en 72 h. En el PC, el cursor aprieta 📞 en la fila del técnico y la llamada se ve en vivo: sonando, la conversación transcrita y «✓ Confirmó». En el formulario de visita, el cursor elige el día y la hora en un mini calendario.

**Cómo llega la llamada al PC:** `/llamada` manda cada frase y cada cambio de estado a `POST /api/llamada`. El Worker guarda la llamada en el Durable Object y, en segundo plano, le pide a Workers AI (`@cf/mistralai/mistral-small-3.1-24b-instruct`, `src/notas-ia.ts`) la ficha del reclamo a partir de la transcripción. La agenda consulta cada segundo y el cursor escribe en la ficha lo que cambió. El modelo se eligió comparando varios de Workers AI con una conversación real: fue el más rápido (~1,5 s) sin inventar datos.

- **La voz y la conversación** las pone ElevenLabs: reconocimiento de voz y la voz sintética (Camila, chilena nativa), en tiempo real. **El que piensa es Claude** (Sonnet 5.5) con tu key de Anthropic: ElevenLabs lo llama por el endpoint de Anthropic compatible con OpenAI (`LLM` y `ANTHROPIC_API_KEY` en `.env`). Sin key, `LLM` puede ser uno de los modelos que ElevenLabs trae incluidos.
- **Lo que evita errores**: el agente lee de vuelta nombre, proyecto y depto (dígito por dígito) antes de registrar, y la hora antes de agendar. El Worker además rechaza un registro sin `datos_confirmados`, una visita sin `confirmado_por_cliente`, un proyecto que no existe (corrige errores de transcripción como «mirado ñuñoa») y una unidad sin número.
- **Día pedido y contacto**: `buscar_disponibilidad` recibe el día que pide la persona («el miércoles», «23 de diciembre») y busca ese día. Si no hay horas, dice por qué (domingo, todo tomado…) y da las más cercanas, y el agente ofrece además que un técnico llame dentro de 72 horas (`solicitar_contacto_tecnico`, aparece en «Por contactar»).
- **Diagnóstico**: preguntas por tipo de problema y arreglos simples para probar en la llamada (llave mal cerrada, automático abajo, riel sucio). Lo revisado queda en el reclamo para el técnico; si se arregló, queda «resuelto en la llamada» y sin visita.
- **La lógica** está aquí: equipo de prueba (Carolina, supervisora; Jorge, humedad y filtraciones; Felipe, eléctrico y gasfitería), bloques de visita de 2 horas, urgencias y bloqueo de doble reserva.
- **La llamada** (`/llamada`) se ve como una llamada telefónica: timbre chileno, reloj, barras de voz (verde el agente, blanco tú), subtítulos, silenciar y colgar. Se pone en pantalla completa al llamar (o con el botón ⛶). Con `/llamada?prueba` simula una conversación completa sin agente (y la manda igual al PC, con reclamo y visita), para probar todo sin gastar minutos de ElevenLabs.
- **La agenda** (`/agenda`) parte vacía. Cada reclamo, visita o contacto nuevo lo crea un cursor «Agente IA»: va a «+ Nuevo reclamo» o a la celda del técnico, hace clic, escribe los datos y aprieta Guardar. La fila de la persona se ilumina y sube su contador de visitas. Si quieres que el equipo ya tenga horas tomadas, pon `OCUPADOS_DE_ANTES` en `"true"` en `wrangler.jsonc`.
- **La personalidad** está en [`agent/prompt.md`](agent/prompt.md): frases cortas, muletillas chilenas, aguanta garabatos sin ofenderse, deja desahogarse y después lleva a lo concreto.

## 1. Probar en local (sin cuentas)

```bash
pnpm install
cp .dev.vars.example .dev.vars
pnpm run dev
```

Abre <http://localhost:8787/agenda> y simula lo que haría el agente:

```bash
H='x-tools-secret: secreto-local-de-prueba'
curl -s -X POST localhost:8787/tools/registrar-reclamo -H "$H" -d '{"nombre_cliente":"Pedro","proyecto":"Edificio Mirador Ñuñoa","unidad":"depto 1204","categoria":"humedad","descripcion":"Mancha de humedad que crece","urgencia":"media"}'
curl -s -X POST localhost:8787/tools/buscar-disponibilidad -H "$H" -d '{"reclamo_id":"1001"}'
```

Copia un `tecnico_id` y un `inicio` de las opciones y agéndalo con `/tools/agendar-visita`. En la agenda, el cursor «Agente IA» crea el reclamo y la visita.

```bash
pnpm run check   # tipos + pruebas
```

## 2. Desplegar el Worker en Cloudflare

ElevenLabs necesita una URL pública para llamar a las tools.

```bash
pnpm exec wrangler login
openssl rand -hex 24                      # copia el resultado: es tu TOOLS_SECRET
pnpm exec wrangler secret put TOOLS_SECRET
pnpm run deploy                           # muestra la URL: https://vibesolvers-postventa.<algo>.workers.dev
```

## 3. Crear el agente en ElevenLabs

1. Crea una cuenta en ElevenLabs. El plan gratis alcanza para probar, pero tiene pocos minutos de agente.
2. **API key**: Developers → API Keys, con permiso para Agents.
3. **Voz**: Voice Library → filtra *Spanish* y acento *Chilean* → escucha varias → «Add to my voices» → copia el *Voice ID*. Elige una que suene conversacional, no de locutor ni de audiolibro. La del demo es Camila (`oJIuRMopN0sojGjwD6rQ`); si eliges una voz de hombre, pon `GENERO_AGENTE=masculino`.
4. Configura y crea:

   ```bash
   cp .env.example .env      # llena ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID, TOOLS_URL y TOOLS_SECRET
   pnpm run agente -- --mostrar   # revisa lo que se va a enviar (opcional)
   pnpm run agente                # crea las tools, el agente y el secreto de Anthropic; guarda los ids en .agente.json
   ```

5. Pon el `agent_id` en `AGENT_ID` y el del agente del técnico en `TECNICO_AGENT_ID` de `wrangler.jsonc` (el script los muestra y quedan en `.agente.json`) y vuelve a desplegar con `pnpm run deploy`.
6. Abre `/llamada` en la URL del Worker y aprieta Llamar. Si no conecta, en el agente → *Advanced* → desactiva *Authentication* (las conexiones desde el navegador lo exigen) y activa los eventos (para los subtítulos). Si quieres, en *Security* → *Allowlist* agrega el dominio del Worker.

Para cambiar el tono o las reglas, edita `agent/prompt.md` y corre `pnpm run agente` otra vez: actualiza el mismo agente y sus tools (por nombre; crea las que falten). Despliega el Worker **antes** si agregaste una tool. `--forzar` crea todo de nuevo con ids nuevos.

## 4. (Opcional) Número de teléfono real

Para el demo basta `/llamada`. Si algún día quieres un número de verdad:

1. Crea una cuenta en Twilio y compra un número con **Voice**. Uno de EE.UU. es el más rápido; uno chileno (+56) pide verificar identidad y dirección y puede tardar días.
2. En ElevenLabs → Agents → **Phone Numbers** → *Import number* → *From Twilio*: pega el número, el *Account SID* y el *Auth Token* de Twilio.
3. Asígnale el agente de postventa.
4. Llama desde tu celular. Ten abierta `/agenda` en el computador y mira cómo aparece la visita.

**Ojo con el costo de llamar a un número de EE.UU. desde Chile:** tu compañía te lo cobra como llamada internacional. Para el demo puede valer la pena el número chileno, o mostrarlo con el botón web.

Para que te llamen a **tu** número: desvía tu celular al número de Twilio con `**21*+1XXXXXXXXXX#` (todas las llamadas) o `**61*+1XXXXXXXXXX#` (solo si no contestas). `##002#` quita los desvíos. Cada llamada desviada a un número extranjero también se cobra como internacional.

## Cómo hacer que suene más humano

- **Voz**: prueba varias de la biblioteca, porque la voz pesa más que cualquier otro ajuste. `stability` baja (0.3–0.45) la hace más expresiva; si se pone rara, súbela.
- **Latencia**: `TTS_MODEL=eleven_flash_v2_5`. Con Claude, `claude-sonnet-5-5` y `claude-haiku-5-5` empiezan a responder en menos de un segundo; Sonnet razona mejor la conversación. Los Claude nuevos no aceptan `temperature`, así que el script la deja en null.
- **Turnos**: en el agente → *Advanced* → *Turn taking*, ajusta qué tan rápido responde cuando te callas. Para gente que reclama largo, conviene que espere un poco más.
- **Cortar la llamada**: activa la herramienta de sistema *End call* en el agente para que pueda despedirse y colgar solo.
- **Prompt**: los ejemplos de diálogo al final de `agent/prompt.md` son lo que más mueve el tono. Agrega frases que diría tu equipo real.

## Archivos

| Archivo | Qué es |
|---|---|
| `agent/prompt.md` | Personalidad y reglas del agente |
| `scripts/crear-agente.mjs` | Crea o actualiza las tools y el agente en ElevenLabs |
| `src/agenda.ts` | Equipo, bloques, disponibilidad, agendamiento (lógica pura, probada) |
| `src/tools.ts` | Las 4 tools que llama el agente (con las confirmaciones) |
| `src/agenda-do.ts` | Durable Object donde se guardan reclamos, visitas, contactos y la llamada |
| `src/llamada.ts`, `src/notas-ia.ts` | Llamada en vivo y la ficha que saca Workers AI |
| `src/consultas.ts` | La llamada del agente al técnico: timbre, contestación simulada, plazos y respuesta |
| `src/pagina-tecnico.ts` | `/tecnico`: el celular del técnico (suena, conversación de voz, ficha de la visita, llamada de prueba) |
| `agent/prompt-tecnico.md` | El agente que llama al técnico |
| `src/paginas.ts` | Página de demo con el botón para hablar |
| `src/pagina-llamada.ts` | Simulador de llamada a pantalla completa (SDK de ElevenLabs) |
| `src/pagina-agenda.ts` | Agenda en vivo: equipo, calendario y reclamos |
| `src/agenda-script.ts` | El cursor «Agente IA» que crea los eventos en la agenda |
| `src/tiempo.ts` | Fechas en hora de Chile, dichas como se hablan |
| `test/*.test.ts` | Pruebas: flujo completo, día pedido, contactos, confirmaciones, llamada en vivo |

## Límites del demo

- Los datos son de prueba. El botón «Reiniciar demo» de `/agenda` borra todo y cualquiera con la URL puede usarlo.
- En el plan gratis de ElevenLabs, las voces de la biblioteca (como Camila) funcionan en los agentes pero no en el texto a voz suelto de la API; por eso el agente le habla al técnico con un segundo agente y no con audio generado aparte.
- `/tecnico` necesita micrófono para hablar con el agente; sin micrófono (o si ElevenLabs no conecta) muestra la pregunta escrita y se responde con los botones. La voz se inicia en el mismo toque de «Contestar», si no el navegador puede bloquear el audio; si aun así no suena, aparece «🔊 ¿No escuchas? Toca aquí».
- **Créditos**: el plan gratis de ElevenLabs trae 10.000 créditos al mes; una llamada de cliente de 5 minutos gasta varios miles. Sin créditos, los agentes rechazan la conexión («The AI agent you are trying to reach is not available») y no hay voz en ninguna pantalla hasta que se reinicie el cupo o se pase a un plan pago. Se ve en `GET /v1/user/subscription`.
- **Sin silencios**: si el LLM tarda más de 1,2 s en responder, el agente dice una muletilla corta («Mmm, ya…», «A ver…»: `soft_timeout_config`), y antes de cada herramienta siempre dice algo («te reviso las horas…»: `pre_tool_speech: "force"`). Se ajusta en `scripts/crear-agente.mjs`.
- Las tools se protegen con un secreto compartido en el header `x-tools-secret`: basta para un demo, pero no es autenticación de producción.
- El calendario es propio. Conectarlo a Google Calendar u Outlook es el siguiente paso natural: reemplazar `ocupadoDeAntes` y el guardado de visitas por la API del calendario.
