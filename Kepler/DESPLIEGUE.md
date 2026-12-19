# Despliegue de Holgura en Cloudflare (plan gratuito)

Holgura queda siempre encendida como **un Worker y un Durable Object** (`ObraDO`, backend SQLite):

- El Worker sirve `public/` (Static Assets) y manda todo `/api/*` al Durable Object.
- `ObraDO` aloja la aplicación completa: estado y bitácora en su SQLite (`worker/almacen-do.js`), la API (`src/api.js`) y las tareas programadas (`src/reloj.js`), que lo despiertan con una **alarma** aunque nadie tenga la página abierta.
- `email()` recibe los correos de la casilla de compras por **Email Routing**; `scheduled()` corre cada 15 minutos como respaldo de la alarma.
- La página se actualiza por WebSocket (con hibernación: no cobra duración mientras nadie habla) y, si no hay, por sondeo cada 4 s solo con la pestaña visible.

El modo local no cambia: `npm start` (Node, estado en `data/runtime/`).

## 1. Probar en el computador (sin cuenta)

```bash
npm install
cp .dev.vars.example .dev.vars   # opcional: claves y secretos de prueba
npm run dev:cf                   # wrangler dev en http://localhost:8787
```

El estado queda en `.wrangler/state` y sobrevive a reiniciar `wrangler dev`. Probar el cron: `curl "http://localhost:8787/cdn-cgi/local/scheduled"`. Probar un correo entrante (debe traer `Message-ID`): `curl -X POST "http://localhost:8787/cdn-cgi/handler/email?from=a@b.cl&to=compras@obra.cl" --data-binary @correo.eml`.

## 2. Publicar (tres comandos)

1. Crear una cuenta gratuita en <https://dash.cloudflare.com/sign-up> (no pide tarjeta).
2. `npx wrangler login` (abre el navegador para autorizar).
3. `npm run deploy` → queda en `https://holgura.<tu-subdominio>.workers.dev`.

Luego, en `wrangler.jsonc` → `vars`, pon `HOLGURA_URL_PUBLICA` con esa URL y vuelve a publicar.

## 3. Secretos

```bash
npx wrangler secret put HOLGURA_WEBHOOK_SECRETO   # obligatorio en producción (openssl rand -hex 24)
npx wrangler secret put ANTHROPIC_API_KEY         # sin esto, el agente corre en modo guion
npx wrangler secret put TWILIO_AUTH_TOKEN         # valida la firma de los webhooks de Twilio
npx wrangler secret put TWILIO_ACCOUNT_SID        # y TWILIO_WHATSAPP_FROM, TWILIO_VOICE_FROM si HOLGURA_CANALES=real
```

Solo si **no** usas Cloudflare Access (sección 4): `HOLGURA_ADMIN_CLAVE`, `HOLGURA_SESION_SECRETO` (texto aleatorio de 32+ caracteres) y, en `vars`, `HOLGURA_ADMINISTRADORES` (correos separados por coma). Para apagar las acciones de demostración (provocar fallas, reiniciar): `HOLGURA_DEMO` = `"0"`.

| Variable | Qué hace |
|---|---|
| `HOLGURA_ACCESS_EQUIPO`, `HOLGURA_ACCESS_AUD` | Verifica el JWT de Cloudflare Access (`Cf-Access-Jwt-Assertion`, RS256, `iss`, `aud`, `exp`). |
| `HOLGURA_ADMIN_CLAVE`, `HOLGURA_ADMINISTRADORES`, `HOLGURA_SESION_SECRETO` | Inicio de sesión propio con cookie firmada (12 h). Sin secreto propio se deriva de la clave. |
| `HOLGURA_WEBHOOK_SECRETO` | Exigido en `/api/entrada/*` (cabecera `x-holgura-secreto`, `?secreto=` o contraseña de Basic Auth). |
| `TWILIO_AUTH_TOKEN` + `HOLGURA_URL_PUBLICA` | Firma `X-Twilio-Signature` de `/api/entrada/whatsapp` y `/api/entrada/voz`. |
| `HOLGURA_DEMO` | `"0"` deshabilita `/api/fallas` y `/api/reiniciar` (403). |

Sin ninguna, la página queda en modo **abierto** y lo advierte en una franja amarilla.

## 4. Proteger la página con Cloudflare Access (gratis)

Zero Trust tiene plan gratuito (hasta 50 usuarios; ver <https://www.cloudflare.com/plans/zero-trust-services/>).

1. Dashboard → **Workers & Pages** → `holgura` → **Settings → Domains & Routes** → en `workers.dev`, activar **Cloudflare Access**. (Con dominio propio: **Zero Trust → Access controls → Applications → Self-hosted**, hostname del Worker.)
2. Política **Allow** con los correos de los administradores (inicio de sesión con código por correo, sin configurar nada más).
3. **Public path overrides** (rutas que quedan públicas, sin Access): `/api/entrada/*` (webhooks de Twilio, ElevenLabs, proveedores de correo) y `/api/salud` (monitor externo). Esas rutas las protege la firma o `HOLGURA_WEBHOOK_SECRETO`.
4. Copiar el **AUD** de la aplicación y el nombre del equipo (`<equipo>.cloudflareaccess.com`) a `HOLGURA_ACCESS_AUD` y `HOLGURA_ACCESS_EQUIPO` en `vars`; publicar.

Holgura verifica el JWT por su cuenta (no basta con que Access esté delante) y anota en la bitácora el correo de quien aprueba, rechaza, pausa o carga datos. El botón **Salir** lleva a `/cdn-cgi/access/logout`.

## 5. Correo entrante con Email Routing

Requiere un **dominio propio con DNS en Cloudflare** (el plan gratuito de DNS basta). Dashboard → dominio → **Email → Email Routing** → activar (agrega los MX) → **Routing rules** → `compras@tu-dominio` → acción **Send to a Worker** → `holgura`. Desde la casilla real de compras, reenvía a esa dirección los correos de proveedores. Cada correo llega crudo (MIME) a `recibirEntrada({ formato: 'mime' })`. Límite de entrada: 25 MiB por mensaje (Holgura rechaza sobre 5 MB).

Sin dominio: usa un proveedor de correo entrante por webhook (Postmark, SendGrid, Mailgun) apuntando a `https://…/api/entrada/postmark?secreto=…` (o `sendgrid`, `mailgun`).

## 6. Webhooks de Twilio y ElevenLabs

- WhatsApp entrante: `https://…/api/entrada/whatsapp` · resultado de llamada: `https://…/api/entrada/voz`. La firma se calcula con `HOLGURA_URL_PUBLICA` + ruta + query: debe coincidir exactamente con la URL configurada en Twilio.
- ElevenLabs post-llamada: `https://…/api/entrada/elevenlabs` (la firma la verifica `src/entrada.js`).

## 7. Límites del plan gratuito que aplican

| Recurso | Límite gratuito | Qué significa para Holgura |
|---|---|---|
| Solicitudes al Worker | 100.000 / día ([límites](https://developers.cloudflare.com/workers/platform/limits/)) | Una pestaña abierta todo el día con sondeo ≈ 21.600; con WebSocket, casi nada. |
| CPU por solicitud (Worker y cron) | 10 ms ([límites](https://developers.cloudflare.com/workers/platform/limits/)) | El Worker solo reenvía; el trabajo pesado corre en el Durable Object. |
| CPU por solicitud en Durable Object | 30 s por solicitud o mensaje ([límites DO](https://developers.cloudflare.com/durable-objects/platform/limits/)) | Suficiente para el motor de programación. |
| Durable Objects | 100.000 solicitudes/día, 13.000 GB-s/día ([precios DO](https://developers.cloudflare.com/durable-objects/platform/pricing/)) | Las alarmas y los mensajes WebSocket entrantes (20:1) cuentan como solicitudes. Un objeto despierto 24 h ≈ 10.800 GB-s. |
| SQLite en Durable Objects | 5 M filas leídas/día, 100.000 filas escritas/día, 5 GB en total; 1 GB por objeto; fila ≤ 8 MB ([límites DO](https://developers.cloudflare.com/durable-objects/platform/limits/)) | El estado se guarda en trozos de 512 KB y solo los que cambian; cada `setAlarm` es una fila escrita. |
| Cron Triggers | 5 por cuenta ([límites](https://developers.cloudflare.com/workers/platform/limits/)) | Holgura usa 1 (`*/15 * * * *`). |
| Subsolicitudes | 50 por invocación | Cada mensaje de Twilio o llamada al modelo es una subsolicitud. |
| Static Assets | 20.000 archivos, 25 MiB por archivo | Sobra. |

Si se pasa un límite diario, las operaciones fallan hasta las 00:00 UTC. El plan pagado (US$ 5/mes) los sube.

## 8. Qué no funciona igual que en Node

| En Node | En Cloudflare | Alternativa |
|---|---|---|
| Envío de correo por SMTP (`nodemailer`) | No disponible: `worker/sin-smtp.js` avisa con un error claro | Enviar por un proveedor HTTP (Resend, Postmark, SendGrid). |
| Banco de escenarios (`POST /api/evaluacion`, `child_process`) | Responde 501 | `npm run evaluar` en un computador. |
| Actualización por SSE (`/api/eventos`) | WebSocket con hibernación; si falla, sondeo | Automático en `public/app.js`. |
| Estado en `data/runtime/*.json` | SQLite del Durable Object | `GET /api/exportar/bitacora.json` y `trazas.json` para respaldos. |
| Proceso siempre en memoria | El objeto se descarga tras un rato sin uso y vuelve con la alarma, el cron o una solicitud | Las tareas viven en `estado.tareas`; un análisis cortado a medias queda «Interrumpido» con «Volver a analizar». |

Supervisión: apunta un monitor gratuito (p. ej. UptimeRobot) a `https://…/api/salud`. Registros en vivo: `npx wrangler tail`.
