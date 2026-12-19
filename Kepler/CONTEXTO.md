# Contexto para continuar · Holgura

Traspaso de la sesión del 19 de diciembre de 2026 (madrugada). Lee esto antes de tocar el código.

## Qué es

**Holgura**: agente para el Hack 2026 CChC (Track 2, con alcance en Track 3). Cuando un proveedor avisa por correo que un material crítico se atrasa, calcula qué actividades y subcontratistas se afectan, pregunta alternativas al proveedor, consulta disponibilidad a los subcontratistas (WhatsApp → correo → llamada), simula escenarios y deja una propuesta. El administrador de obra aprueba antes de que se comunique o cambie el programa.

Las reglas del concurso están en [COMPETENCIA.md](COMPETENCIA.md). La entrega y las demos son el domingo 20 de diciembre.

## Lo que pidió el usuario

1. Proyecto presentable para la hackathon.
2. Que se pueda implementar "mañana mismo": integrarse a lo que las empresas ya usan o ser muy simple.
3. Trazabilidad: cómo decide, contra qué se compara, cuánto cuesta y cuánto tarda.
4. Robustez: pensar los peores casos y qué se hace en cada falla.
5. Pensar en grande cada nodo, por ejemplo por qué canal se contacta a cada actor.
6. Usar herramientas conocidas para cada proceso, no inventar soluciones propias.
7. Ganar: revisar la rúbrica y superar a los otros equipos.

## Estado actual

Funciona de punta a punta en **modo guion con canales simulados**. `npm test` pasa 27 pruebas y `npm run evaluar` pasa 200 escenarios aleatorios con fallas. Este proyecto vive en la carpeta `Kepler/` del repositorio del equipo.

**Sin probar, por falta de credenciales:**

- El modo LLM (Claude `claude-opus-5-5`, bucle manual de tool use en `src/agente.js`). No hay `ANTHROPIC_API_KEY` ni CLI `ant` en la máquina.
- Los adaptadores reales de Twilio (WhatsApp y voz) y SMTP en `src/canales.js`.
- Los webhooks de entrada de Twilio (`/api/entrada/whatsapp`, `/api/entrada/voz`).

La última pregunta al usuario quedó sin responder: si tiene credenciales de Claude o Twilio para probar el modo real antes de la demo.

## Cómo correrlo

```bash
npm install
npm start        # http://localhost:3000
npm test
npm run evaluar  # node src/evaluacion.js [cantidad] [semilla]
```

En la app de escritorio, el servidor de vista previa se llama `holgura` (`.claude/launch.json`). El estado se guarda en `data/runtime/estado.json` (ignorado por git): al reiniciar el servidor reaparecen los casos anteriores. El botón **Reiniciar** vuelve a los datos de demostración.

Variables útiles (ver `.env.example`): `HOLGURA_MODO` (`llm` o `guion`), `HOLGURA_CANALES=real`, `HOLGURA_PERSISTENCIA=0`, y para acelerar pruebas `HOLGURA_PASO_MS`, `HOLGURA_ESPERA_MS`, `HOLGURA_RESPUESTA_MS`.

## Arquitectura

| Archivo | Qué hace |
|---|---|
| `src/motor.js` | Programación determinista (`programar`), `verificarPlan` independiente, `holguras`, `cambios` |
| `src/herramientas.js` | Herramientas del agente (`IMPLEMENTACION`, `DEFINICIONES`) y acciones del administrador: `aprobar`, `reenviar`, `rechazar`, `elegirAlternativa` |
| `src/agente.js` | `recibirCorreo` (entrada), guion, bucle LLM, traza por paso, tope de tiempo, `reanalizar`, `pedirAjuste` |
| `src/canales.js` | `contactar` con reintentos y escalamiento; adaptadores reales; contrapartes simuladas (`mundo`) |
| `src/integracion.js` | XML de MS Project, CSV, `cargarObra`, `leerCorreoProveedor`, `leerBloqueos` |
| `src/control.js` | Métricas por caso y agregadas; tarifas de referencia |
| `src/evaluacion.js` | Banco de escenarios (proceso aparte) |
| `src/estado.js` | Estado, persistencia, bitácora, lista de fallas provocables |
| `src/datos.js` | Obra de demostración y correos de ejemplo |
| `src/server.js` | API, webhooks, exportaciones |
| `public/` | Interfaz: vistas **Obra** y **Control** |

### Decisiones que no hay que deshacer

- **El modelo no calcula fechas.** Lo hace el motor; las fechas de cada mensaje las inserta el sistema.
- **El agente no tiene herramienta para comunicar ni cambiar el programa.** Solo `aprobar()`, llamada desde la acción del administrador. Hay una prueba que fija la lista de herramientas.
- **El guion usa las mismas herramientas que el LLM** y lo reemplaza si el modelo falla.
- **Lo que no se entiende sube a una persona**: correo ilegible → `revision_humana`; respuesta ambigua → riesgo en la propuesta.
- **Propuesta con huella de datos**: si cambia el programa o una fecha de entrega, queda `obsoleta` y no se puede aprobar.
- Se eligió la API de mensajes con bucle propio en vez de Managed Agents, porque la aprobación humana y la bitácora viven en ese bucle. Se le informó al usuario.

### Estados de un caso

`analizando`, `pendiente_aprobacion`, `comunicando`, `aprobado`, `rechazado`, `sin_accion`, `revision_humana`, `obsoleta`, `interrumpido`, `detenido`, `error`.

### Escenario de la demo (números verificados por pruebas)

Obra ficticia "Edificio Los Aromos", fecha de obra fija 2027-01-04. Hito contractual 2027-02-12, multa UF 20 por día hábil con UF a $40.000.

- **Ventanas (OC-1042)** pasan del 7 al 21 de enero. Cascada preliminar: hito +5 días hábiles sobre el contractual. Con la agenda real: 23 días, multa $18,4 M. "Entrega parcial": 19 días. "Parcial + despacho exprés" ($1,2 M): hito el 9 de febrero, en plazo. El agente recomienda esta.
- **Cocinas (OC-1050)** pasan del 22 al 27 de enero: no mueve nada, el agente cierra sin acción.
- Agendas ocultas de subcontratistas: Cristales del Sur 25–29 ene; Tabiques Maipo 8–19 feb; Montajes Lircay 10–12 feb.
- Fallas provocables (vista Control): WhatsApp caído, Tabiques Maipo que solo contesta la llamada, Tabiques Maipo que no contesta nada, sistema de compras caído, modelo caído.

## Investigación de plataformas (resumen)

Hecha por un subagente con búsqueda web; no se reverificó cada fuente.

- **Programa:** MS Project tiene esquema XML público (MSPDI); Primavera exporta XER/XML; Procore y Outbuild importan esos formatos. No hay una encuesta chilena de MS Project frente a Excel.
- **Compras:** iConstruye ofrece exportar transacciones y WhatsApp con proveedores; solo se confirmó API en su módulo de Subcontratos. Lo viable el día 1 es exportar las órdenes de compra a Excel/CSV.
- **WhatsApp Business:** exige opt-in y plantillas aprobadas fuera de la ventana de 24 horas.
- **Twilio Voice:** voces en español es-MX/es-US, sin voz chilena; se recomienda respuesta por dígitos. Tarifa a móviles chilenos: US$ 0,0746 por minuto.
- **Cifras del problema:** no se encontró el porcentaje de atrasos causados por materiales en Chile. Las dos cifras usables están en [DEMO.md](DEMO.md), con su fuente.

## Estrategia para ganar

Rúbrica de la final: demostración funcional 30%, pertinencia e impacto 25%, decisiones técnicas 25%, claridad 20%. Preselección: avance 30%, pertinencia 25%, técnica 25%, valor de uso (cinco preguntas) 20%.

- El diferenciador es que Holgura sale de la constructora: consulta a proveedor y subcontratistas antes de proponer. Otros equipos replanifican solo con datos internos.
- Frente a equipos con canales reales o producto publicado, faltan tres cosas: probar WhatsApp o llamada reales con una cuenta de prueba, publicar una versión en internet y ensayar el pitch.

## Pendientes

1. Probar el modo LLM con una clave y correr el banco con `HOLGURA_MODO=llm`.
2. Probar Twilio (WhatsApp y voz) y SMTP con cuentas reales; validar la firma de los webhooks.
3. Convertir la respuesta en texto libre de un proveedor real en alternativas con fecha y costo (hoy queda como advertencia).
4. Autenticación del administrador.
5. Publicar una demo en internet (el servidor guarda estado: sirve Render, Railway o Fly; no Vercel sin cambios).
6. Verificar las fuentes de las cifras de DEMO.md antes de citarlas.

## Notas de trabajo

- Idioma: español de Chile en interfaz, código (nombres) y documentación.
- Git: commits en español directo a `main`; nunca incluir `.env`, claves ni datos personales reales.
- Datos: solo sintéticos; las bases prohíben datos personales reales sin autorización.
- En Windows, al editar con herramientas tras modificar un archivo por terminal, hay que releerlo primero.
