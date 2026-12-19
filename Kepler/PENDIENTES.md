# Holgura · Qué falta entregar para operar

Todo lo que se podía construir sin cuentas externas está hecho y probado con contrapartes simuladas. Lo que sigue depende de la empresa. Está ordenado por lo que desbloquea.

## 1. Para dejarlo siempre encendido (gratis)

| Necesito | Para qué | Qué haces tú |
|---|---|---|
| Cuenta de Cloudflare | Alojar el servicio en el plan gratuito | Crearla en dash.cloudflare.com (no pide tarjeta) y correr `npx wrangler login` y `npm run deploy` dentro de `Kepler/`. Pasos en DESPLIEGUE.md. |
| Correos de quienes pueden aprobar | Inicio de sesión | Activar Cloudflare Access (gratis hasta 50 usuarios) con esos correos, o definir `HOLGURA_ADMIN_CLAVE` y `HOLGURA_ADMINISTRADORES`. |
| Un secreto para los webhooks | Que nadie más pueda inyectar avisos | `npx wrangler secret put HOLGURA_WEBHOOK_SECRETO` |

Estado: probado en el computador con `wrangler dev` (caso completo, aprobación y estado que sobrevive a un reinicio). No está desplegado.

## 2. Para que los agentes usen el modelo

| Necesito | Para qué |
|---|---|
| `ANTHROPIC_API_KEY` con límite de gasto | Activa los tres agentes (coordinador, normalizador, intérprete). Sin ella todo funciona con reglas, pero la oferta de un proveedor real en texto libre no se convierte en alternativas. |

Estado: los agentes están probados con un modelo simulado en las pruebas. Nunca corrieron contra el modelo real: la primera ejecución real hay que mirarla en la vista Control (costo y pasos por caso).

## 3. Para recibir los avisos solos

| Necesito | Para qué |
|---|---|
| Saber si la empresa usa Microsoft 365 o Google Workspace | Elegir cómo se lee la casilla de compras |
| Un dominio administrado en Cloudflare, **o** permiso para una regla de reenvío de la casilla | Con dominio en Cloudflare, Email Routing entrega cada correo al servicio sin nada más. Si no, una regla que reenvíe los correos de proveedores a un servicio de recepción (Postmark, SendGrid o Mailgun), que ya están soportados. |
| Los remitentes autorizados de cada proveedor | Columna `remitentes` de la planilla de contactos (correos o `@dominio`). Sin ella los avisos entran igual, marcados como «remitente no verificado». |

Estado: el servicio ya acepta correo crudo, Postmark, SendGrid, Mailgun, Microsoft Graph y Gmail. Falta conectar la casilla real. La lectura directa por Microsoft Graph o Gmail (sin reenvío) necesita además una suscripción que se renueva sola: no está construida.

## 4. Para consultar a personas reales

| Canal | Necesito | Notas |
|---|---|---|
| WhatsApp | Cuenta de Twilio de pago, negocio verificado en Meta, número dedicado y una plantilla aprobada (`TWILIO_WHATSAPP_PLANTILLA`) | Para probar basta el sandbox de Twilio con los teléfonos del equipo. Hace falta el consentimiento de cada contacto. |
| Correo saliente | `RESEND_API_KEY` y una dirección de envío (`HOLGURA_CORREO_FROM`), o los datos SMTP de la empresa | SMTP solo funciona con Node; en Cloudflare se usa Resend. |
| Llamadas con voz | `ELEVENLABS_API_KEY`, crear el agente con `node scripts/crear-agente-voz.mjs` y poner `ELEVENLABS_AGENT_ID` | Con eso funciona el teléfono de prueba en el navegador (`/telefono.html`, `HOLGURA_VOZ=web`). |
| Llamadas a teléfonos reales | Además: número de Twilio importado en ElevenLabs (`ELEVENLABS_PHONE_NUMBER_ID`) y `ELEVENLABS_WEBHOOK_SECRET` | En Chile las llamadas automatizadas deben salir de numeración 600, que exige documentos de la empresa. |
| Aviso al administrador | `HOLGURA_ADMIN_CORREO` o `HOLGURA_ADMIN_TELEFONO` | Propuesta lista, alguien no responde, objeción a las fechas. |

Estado: todos los adaptadores están escritos; ninguno se ejecutó con una cuenta real. El proyecto JUPITE no hace llamadas telefónicas reales (son llamadas web en el navegador), así que la llamada saliente se escribió según la documentación de ElevenLabs y está sin probar. Detalle en VOZ.md.

## 5. Datos y reglas de la obra

| Necesito | Para qué |
|---|---|
| Programa en XML de MS Project, órdenes de compra en CSV (con la columna `actividades`) y contactos en CSV | Cargar la obra real con **Cargar mi obra** |
| Dónde quedarán esos archivos (carpeta compartida) y quién los exporta | Para mantenerlos al día sin trabajo manual: la sincronización automática con una carpeta no está construida |
| Multa del contrato y cómo se cuenta (días hábiles o corridos), feriados | Hoy: 20 UF por día hábil, UF fija, sin feriados |
| Horario para contactar a terceros y plazos por canal | Propuesto: 08:30 a 18:00; WhatsApp 2 h, correo 4 h, llamada 15 min |
| Si un remitente no verificado debe bloquear el aviso | Hoy solo lo marca como riesgo (`HOLGURA_REMITENTE=estricto` lo bloquea) |

## 6. Decisiones que tomé y conviene que confirmes

- **Un atraso que mueve actividades siempre se consulta**, aunque no toque el hito. No implementé el cierre «menor» en silencio: a los subcontratistas movidos igual hay que avisarles.
- **Las fechas las sigue calculando el motor determinista.** Los agentes leen, preguntan y recomiendan; nunca escriben una fecha en el programa.
- **Modelo por defecto `claude-opus-5-5` para los tres agentes.** Los dos que solo leen texto podrían usar un modelo más barato con `HOLGURA_MODELO_LECTURA`; no lo cambié porque no pude medir la calidad.
- **El teléfono de prueba no suena por defecto.** Se activa con `HOLGURA_VOZ=web`, para no cambiar la demo actual.

## 7. Lo que no está hecho

- Leer el contenido de adjuntos (PDF, imágenes) de un aviso.
- Sincronizar el programa y las órdenes desde una carpeta compartida, y escribir el programa de vuelta.
- Varias obras en una misma instalación.
- Palancas internas en la simulación (segunda cuadrilla, horas extra).
- Una pantalla para registrar llegadas reales (existe la API).
- Alerta externa si el servicio se cae.
