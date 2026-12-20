# Activación: instalar, cargar, probar, activar, pausar y revertir

Cómo pasar de la demo a un primer edificio real sin que salga nada antes de tiempo. La lista de requisitos con su estado, evidencia, responsable y bloqueo vive en `/activacion`. Esta guía dice cómo cumplirlos.

La demo usa solo datos ficticios. Antes de cargar datos personales reales hacen falta los requisitos del grupo «Antes de usar datos reales» de `/activacion` y una revisión jurídica (hoy rige la Ley 19.628; `docs/producto.md`, sección 10). Lo que falta en el código para un piloto con casos reales está en `docs/piloto-en-terreno.md`.

## Qué funciona hoy y dónde

| Pieza                                                    | Local (`pnpm run dev`)                                                                                   | Simulado                                                                                             | Probado con proveedor                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Modos, pausas, permisos, protocolos y reglas versionadas | Sí (`/gobernanza`)                                                                                       | —                                                                                                    | No aplica                                                |
| Filtro de tres decisiones y bandeja de la constructora   | Sí (`/constructora`)                                                                                     | En modo demo la aceptación es simulada e inmediata; fuera del demo responde una persona en la página | No                                                       |
| Incidentes, contacto preventivo y ruta de gas            | Sí (`/incidentes`)                                                                                       | Los envíos quedan en la bandeja del demo                                                             | No                                                       |
| Importación por CSV con errores por fila                 | Sí (`/activacion`)                                                                                       | —                                                                                                    | No aplica                                                |
| Llamada de voz del agente                                | El guion de `/llamada?prueba`                                                                            | Sin ElevenLabs                                                                                       | Solo en el despliegue con ElevenLabs                     |
| Ficha en vivo y juez de troleo de `/llamada`             | Con `ANTHROPIC_API_KEY`; sin ella, lo confirmado y reglas fijas                                          | Las pruebas usan un Claude simulado                                                                  | A confirmar por el equipo: el repositorio no lo registra |
| SMS y WhatsApp                                           | En piloto (edificios habilitados) o producción, con Twilio y telefonía verificada (`docs/mensajeria.md`) | Bandeja del demo (`/api/bandeja`); sin Twilio, cola manual                                           | Con `fetch` simulado; **no** contra la cuenta real       |
| Correo                                                   | No sale                                                                                                  | Bandeja del demo; en piloto, cola manual                                                             | **No**: sin proveedor de correo                          |

Ningún canal se declara listo sin una prueba de extremo a extremo con un destinatario interno autorizado.

## 1. Instalación desde cero

```bash
pnpm install
cp .dev.vars.example .dev.vars          # TOOLS_SECRET de prueba; nunca se sube
cp wrangler.example.jsonc wrangler.jsonc
pnpm run db:local                       # tablas de D1 en local
pnpm run check                          # formato, tipos, lint, knip y pruebas
pnpm run dev                            # http://localhost:8787
```

Revisa que `/`, `/gobernanza`, `/activacion` y `/llamada?prueba` carguen. El modo inicial es **demo**: datos ficticios, y nada sale de la bandeja.

`/gobernanza` ofrece dos modos: **Demo** y **Producción**. Observación y piloto existen en el dominio pero no tienen tarjeta. Se activan con la API, como jefatura y con motivo:

```bash
curl -X POST http://localhost:8787/api/gobernanza \
  -H 'content-type: application/json' -H 'x-actor: jefatura' \
  -d '{"accion":"cambiar_modo","modo":"observacion","motivo":"Partimos en observación"}'
```

Con Cloudflare Access, el actor sale de la cuenta y `x-actor` se ignora (`docs/acceso.md`).

## 2. Configuración

- `wrangler.jsonc`: `NOMBRE_INMOBILIARIA`, `NOMBRE_AGENTE` y `PRECIOS` (opcional, para la traza de costos).
- Secretos: `pnpm exec wrangler secret put TOOLS_SECRET` y `ELEVENLABS_WEBHOOK_SECRET`. Opcionales: `ENLACES_SECRET` (enlaces firmados, `docs/acceso.md`), `ANTHROPIC_API_KEY` (ficha en vivo, juez de troleo y revisión de fotos) y `TWILIO_AUTH_TOKEN` (`docs/mensajeria.md`). Nunca en el repositorio ni en el chat.
- D1, antes del primer despliegue: `pnpm exec wrangler d1 create atalaya`, pon el `database_id` que entrega en `wrangler.jsonc` y aplica las migraciones con `pnpm exec wrangler d1 migrations apply atalaya --remote` (comentario de `wrangler.example.jsonc`). Pide permiso antes: toca producción.
- En `/gobernanza` (como jefatura), revisa las reglas vigentes. Cada cambio pide motivo y crea una versión nueva; la anterior se puede restaurar.

## 3. Carga de datos

En `/activacion`, importa en este orden: `proyectos`, `equipo`, `subcontratos`, `unidades` (con su torre), `contactos` (autorizados o no), `preferencias`, `mudanzas`, `conexiones` (validadas por administración, con fuente y fecha), `responsables` y `turnos`.

- Cada archivo se valida fila por fila. Si una fila falla, no se guarda nada y sigue vigente la última versión válida. Los errores quedan a la vista con su número de fila.
- Una conexión que mezcla torres se rechaza (cruza contra `unidades`).
- Los datos importados se usan fuera del modo demo. En demo siguen los edificios ficticios de `src/datos/`.
- Fuera del modo demo, si hay edificios creados en el mantenedor de `/gobernanza` (D1), los proyectos y las unidades del agente salen de ahí. El equipo y la garantía siguen saliendo del CSV, por nombre de proyecto: los nombres tienen que calzar (`src/dominio/edificios.ts`).
- El protocolo de emergencia de gas todavía no se importa. Sin protocolo, la ruta de gas escala a una persona y no avisa al edificio por su cuenta.

## 4. Prueba

1. Cambia a **observación** con la API (sección 1). El reinicio de la demo queda deshabilitado: `POST /api/reiniciar` responde 403.
2. Registra casos (o deja que el agente los registre). En `/incidentes`, `/constructora` y la bandeja se ven las propuestas, marcadas `bloqueado_observacion`: nada sale.
3. Revisa con postventa que las propuestas tengan sentido: destinatarios, mensajes y que no se mezclen torres.
4. Prueba cada canal con un destinatario interno autorizado antes de marcar la telefonía como verificada: en `/gobernanza`, tarjeta «Mensajería» («Enviar prueba» y después «Marcar verificada»). Ver `docs/mensajeria.md`.

## 5. Activación gradual

1. **Piloto** con un solo edificio habilitado: el mismo `POST` con `"modo":"piloto"` y `"edificios":["…"]`. Los demás quedan `fuera_de_piloto`.
2. Sin telefonía verificada, todo va a la **cola de gestión manual**, etiquetado como no enviado. Un ejecutivo lo gestiona a mano.
3. Amplía edificio por edificio y, al final, pasa a **Producción** en `/gobernanza` (todos los edificios), mirando en `GET /api/panel` (JSON: la pantalla `/panel` todavía no lo dibuja) y en `/traza` las devoluciones de la constructora, los contactos útiles y las urgencias.

Atención: el cambio de modo pide permiso, motivo y, en piloto, al menos un edificio, pero no revisa los requisitos de `/activacion`. Revisarlos antes de cada paso es tarea de la jefatura.

## 6. Pausa

- **Global** (solo jefatura) o **por caso o incidente** (ejecutivo o jefatura), siempre con motivo, desde `/gobernanza`.
- La salida revalida la pausa justo antes de cada envío. Los envíos programados quedan **retenidos** (no se pierden ni salen) hasta reanudar.
- Las alertas de gas también se detienen con una pausa global. Entonces el agente no dice que se avisó a nadie y el caso queda para una persona.
- La alerta interna de crisis a la jefatura es la única salida que no se detiene con una pausa ni en observación (`decidirSalida`, `src/dominio/salida.ts`).

## 7. Reversión

- **Reglas**: en `/gobernanza`, restaura la versión anterior. Queda una versión nueva que dice a cuál restaura.
- **Modo**: vuelve a Demo en `/gobernanza`, o a observación con la API. Desde ese momento nada sale, salvo la alerta interna de crisis en observación.
- **Datos**: importa de nuevo el CSV anterior (queda como una versión nueva).
- **Código**: `pnpm exec wrangler rollback` vuelve a la versión anterior del Worker. Pide permiso antes: toca producción.

## 8. Recuperación de pendientes

- Después de una pausa, **reanudar** procesa los envíos retenidos que ya vencieron: se revalidan uno por uno y salen o quedan con su motivo.
- Las tareas persistentes (esperar al técnico, sin respuesta de la constructora, acuse de una alerta de gas) se guardan en el Durable Object y las corre su alarma. Sobreviven a un reinicio del Worker.
- Los seguimientos humanos (antecedentes pedidos, contactos sin respuesta, mapa faltante) se ven en `/constructora` y `/incidentes` con su responsable y vencimiento.
