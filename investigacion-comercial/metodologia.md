# Metodología de la investigación comercial simulada

Este documento explica cómo se hicieron las reuniones comerciales simuladas entre ATALAYA y inmobiliarias chilenas ficticias: qué agentes participaron, cómo se garantizó que fueran independientes, qué se guardó y qué límites tiene el ejercicio. Los hallazgos están en [`HALLAZGOS.md`](HALLAZGOS.md).

> **Simulación, no validación.** Las inmobiliarias, las personas y las conversaciones son ficticias: las escribieron modelos de lenguaje con perfiles inventados. Sirven para encontrar huecos, objeciones probables y preguntas que el equipo no se había hecho, no para afirmar que el mercado quiere ATALAYA, cuánto pagaría ni cuánto mejora la postventa. Nada de esto reemplaza reuniones con empresas reales.

## Preguntas que busca responder

- ¿Qué objeciones aparecen cuando la propuesta se enfrenta a operaciones de postventa muy distintas?
- ¿Qué falta en el producto, qué está pero se explica mal y qué sobra?
- ¿Qué impide implementarlo de verdad (datos, integraciones, personas, seguridad, cultura)?
- ¿Dónde está mal definido el problema, el usuario o el dueño de la decisión?

## Participantes

| Agente | Modelo | Qué sabe | Qué no sabe |
|---|---|---|---|
| Generador de perfiles | Opus | Que son inmobiliarias chilenas ficticias y las dimensiones de diversidad pedidas | Nada de ATALAYA: los perfiles no se escribieron a la medida del producto |
| Comprador (uno por inmobiliaria, 16) | Sonnet | Su perfil (incluida su información privada), unas reglas de conducta neutras y la conversación de su reunión | ATALAYA (salvo lo que el oferente le escribe), las otras inmobiliarias, las otras reuniones, el repositorio |
| Oferente de ATALAYA | Opus | Un dossier del producto contrastado con el código (`oferente/dossier.md`), sus reglas (`herramientas/reglas-oferente.md`) y la conversación de esta reunión | El perfil del comprador, su información privada, las otras reuniones y lo que opinaron otras empresas |
| Autor del dossier | Opus (agente con acceso al repositorio) | Todo el repositorio de ATALAYA salvo los estudios privados del equipo | Las inmobiliarias (se escribió antes de que existieran) |
| Consolidación | Opus (agentes con acceso al repositorio) | Las conversaciones, las reflexiones y el código | — |

## Cómo se garantiza el aislamiento

El aislamiento es **por construcción**, no por instrucción: a ningún agente se le pide que ignore algo, simplemente no lo recibe.

1. **Cada mensaje es un proceso nuevo.** `herramientas/aislado.mjs` lanza `claude -p` con:
   - `--tools ""`: sin herramientas (no puede leer archivos, ejecutar comandos ni navegar);
   - `--strict-mcp-config` sin configuración MCP: sin conectores;
   - `--setting-sources ""`: sin configuración de usuario ni de proyecto (sin `CLAUDE.md`, memoria ni hooks);
   - `--no-session-persistence`: no queda sesión que otro proceso pueda retomar;
   - `--system-prompt` propio, que reemplaza el de Claude Code;
   - y corre desde una carpeta vacía fuera del repositorio (`<tmp>/atalaya-sala-aislada`), que se comprueba vacía antes de cada llamada.
2. **Sin memoria entre llamadas.** El proceso no conserva nada: en cada turno recibe solo su contexto propio y la transcripción de *su* reunión, que arma `herramientas/simular.mjs`. Lo único que viaja entre los dos lados es el texto de los mensajes del chat.
3. **Dos modelos, dos procesos.** Los mensajes del comprador los escribe Sonnet con el perfil; los del oferente, Opus con el dossier. Ningún proceso escribe los dos lados.
4. **Controles en el código** (`simular.mjs`), antes de cada llamada, sobre el texto que efectivamente se envía:
   - una marca canaria que solo existe en el contexto del oferente: si aparece en lo que recibe un comprador, se detiene la reunión;
   - el encabezado del dossier no puede llegar a un comprador;
   - el comienzo de la sección «Información privada» del perfil y el encabezado del perfil no pueden llegar al oferente;
   - el nombre de otra inmobiliaria del elenco no puede aparecer en lo que recibe ninguno de los dos.
5. **Las reflexiones privadas** las escribe el mismo comprador, en un proceso aislado nuevo, con su perfil y la conversación; el oferente nunca las ve.

La evidencia de que el aislamiento funciona está en [`verificacion-aislamiento.md`](verificacion-aislamiento.md): sondas reales a un proceso comprador y a uno oferente, con el mismo contexto de las reuniones, preguntándoles qué herramientas tienen, si pueden leer archivos y qué saben de lo que no deberían saber.

### Límites técnicos del aislamiento (declarados)

- **El contexto de entorno de Claude Code.** Aun sin herramientas ni configuración, el proceso recibe un bloque mínimo del entorno (fecha, sistema operativo, aviso de la cuenta). No contiene nada de ATALAYA ni de otras reuniones. `--bare` lo eliminaría, pero exige una API key y la corrida usa la sesión de Claude Code.
- **El mismo proveedor de modelos.** Comprador y oferente son modelos de la misma familia. Pueden compartir sesgos (por ejemplo, ser más razonables o articulados que una persona real), lo que tiende a suavizar la fricción de una reunión real.
- **El oferente conoce el nombre de la empresa** (es parte de la invitación a la reunión) y nada más.
- **El dossier es todo lo que sabe el oferente.** No puede revisar el código en vivo: si el dossier omite o simplifica algo, el oferente lo ignora. Por eso la consolidación contrasta cada objeción con el código, no con el dossier, y marca dónde el oferente se equivocó o se quedó corto.
- **Tendencia a la cautela amable.** Ninguno de los 16 compradores descartó del todo: casi todos quedaron en «pedir más información», y varios dijeron que la honestidad del oferente era lo que los mantenía en la conversación. Es plausible, pero también es un sesgo conocido de los modelos. Por eso las decisiones de compra no se usan como señal de interés del mercado: los hallazgos se basan en las objeciones, las condiciones y las situaciones de falla que plantearon.
- **Los perfiles los escribió un modelo.** Son plausibles, pero no son empresas reales: los números, los conflictos y las agendas ocultas son inventados.

## Desarrollo de las reuniones

- El oferente abre la reunión; luego se alternan los turnos. No hay cuestionario fijo: cada lado responde a lo que lee.
- El comprador termina cuando quiere (marca `[FIN_REUNION]`); si no, la reunión se corta a los 14 turnos del oferente, con un aviso al oferente dos turnos antes para cerrar con próximos pasos.
- El precio no es el foco: el oferente solo puede citar los costos de operación del dossier.
- **Reunión piloto.** Antes de la corrida se hizo una reunión piloto con Grupo Integra Ciudad, que se conserva en `piloto/` (conversación y reflexión). Se hizo con un borrador del dossier, por lo que no entra en los hallazgos. Sirvió para comprobar el formato y detectó una falla: el oferente dijo «lo revisé» sobre un punto que no podía revisar, porque no tiene herramientas. Por eso se agregó a sus reglas que no puede decir que revisa algo durante la reunión y que debe dejarlo como pendiente. Las 16 reuniones de la investigación, incluida una nueva con Integra Ciudad, corrieron todas con el dossier final y con esa regla.
- Cada mensaje se guarda apenas existe (`conversaciones/<id>.json` y `.md`), con el modelo exacto que lo escribió; la corrida se puede interrumpir y reanudar.

## Corrida

- 16 reuniones el 19-12-2026, de a 6 en paralelo, con el mismo dossier final (verificado por suma md5 antes y después de la corrida) y las mismas reglas.
- Todas las cerró la inmobiliaria con `[FIN_REUNION]` antes del tope de turnos; duraron entre 8 y 22 mensajes.
- Cada archivo `.json` registra el modelo exacto de cada lado (`claude-sonnet-5-5` para los compradores y `claude-opus-5-5` para el oferente).

## Consolidación

1. **Extracción por reunión.** Un agente Opus con acceso al repositorio lee una conversación y su reflexión, y saca hallazgos candidatos con citas textuales. También marca dónde el oferente afirmó algo inexacto o se quedó corto frente al código.
2. **Consolidación.** Un agente Opus agrupa y deduplica, verifica cada hallazgo contra el código y la documentación, clasifica su origen y escribe `HALLAZGOS.md` con el formato pedido.
3. **Crítica de completitud.** Un agente revisa qué quedó fuera: hallazgos raros pero importantes, citas que no respaldan lo que se afirma, prioridades infladas.

Se evita el sesgo de complacencia en tres lugares: los compradores tienen instrucción de insistir ante respuestas vagas y de reaccionar a lo que escuchan, no de ser amables; la consolidación debe separar lo que de verdad falta de lo que solo pidió un comprador; y no toda solicitud se recomienda implementar.

## Archivos

```
investigacion-comercial/
  HALLAZGOS.md                 entregable principal
  metodologia.md               este documento
  verificacion-aislamiento.md  sondas reales antes de la investigación
  perfiles/                    elenco.json y un perfil por inmobiliaria (ficticios)
  oferente/                    dossier.md (lo único que sabe el oferente) y system-prompt.md
  conversaciones/              cada reunión completa (.md legible y .json con modelos y tiempos)
  evaluaciones/                reflexión privada de cada comprador
  piloto/                      reunión piloto (no entra en los hallazgos)
  herramientas/                scripts y reglas que produjeron todo lo anterior
```

Para reproducir (usa la sesión de Claude Code y su cuota, no ElevenLabs ni el Worker):

```bash
node investigacion-comercial/herramientas/generar-perfiles.mjs 16
node investigacion-comercial/herramientas/verificar-aislamiento.mjs
node investigacion-comercial/herramientas/simular.mjs --paralelo 4
```
