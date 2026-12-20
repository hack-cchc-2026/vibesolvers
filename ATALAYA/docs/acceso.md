# Acceso por rol con Cloudflare Access

Cómo pasar de un demo público a una inmobiliaria real con acceso por rol, sin cambiar código por cliente. Todo se configura con variables del Worker y con Cloudflare Zero Trust, un servicio comercial de Cloudflare cuyo uso queda sujeto a sus términos (su plan gratuito admite hasta 50 usuarios, según [su página de planes](https://www.cloudflare.com/plans/zero-trust-services/) consultada el 19-12-2026). Lo que no esté configurado sigue funcionando como el demo de siempre.

## Qué hace

| Situación                                                   | Qué pasa                                                                                                                                                        |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sin `ACCESO_EQUIPO` ni `ACCESO_AUD`                         | **Demo**: todo público, el actor se elige con el selector «Actuar como» (encabezado `x-actor`). Igual que antes.                                                |
| Con las dos variables                                       | Cada pedido exige el JWT de Access, salvo `/tools/*`, los webhooks, `/salud` y los enlaces firmados (sección 2).                                                |
| Con una sola de las dos                                     | Falla cerrado: 500 con la página «Acceso mal configurado».                                                                                                      |
| JWT válido, correo con rol                                  | Pasa. El actor de cada acción es el del rol: el servidor **ignora** el `x-actor` del navegador. Las páginas de operación muestran «Entraste como correo · rol». |
| JWT válido, correo sin rol                                  | 403 con una página que dice qué correo entró y a quién pedirle el rol.                                                                                          |
| Rol que no ve esa página                                    | 403 («Esta página no es para tu rol»).                                                                                                                          |
| Sin JWT, o JWT vencido, de otra aplicación o con firma mala | 401 (página o JSON en `/api/*`).                                                                                                                                |
| Enlace firmado válido                                       | Pasa, acotado a su orden o a su conversación del chat.                                                                                                          |

Cómo se verifica el JWT (`src/dominio/acceso.ts`, `src/transporte/acceso.ts`): RS256 con WebCrypto, con las claves de `https://<ACCESO_EQUIPO>/cdn-cgi/access/certs` guardadas en memoria una hora y vueltas a bajar si llega un `kid` desconocido (rotación de claves de Access, a lo más una vez cada 30 s). Se revisan `aud` (el AUD de la aplicación), `iss` (`https://<ACCESO_EQUIPO>`), `exp` y `nbf` con un minuto de holgura, y que traiga correo. El token se lee del encabezado `Cf-Access-Jwt-Assertion` o, en las rutas con bypass, de la cookie `CF_Authorization` que Access deja en el navegador.

Las acciones siguen pasando por la tabla de permisos vigente: la que la jefatura edita en `/gobernanza` y se guarda en D1 (`src/dominio/permisos.ts`) o, si nunca se guardó, `PERMISOS` del código (`src/dominio/gobernanza.ts`). Access decide **quién es**; el servidor decide **qué puede hacer**.

**Estado.** Todo esto está probado con dobles en las pruebas automáticas (`test/acceso.test.ts`), no contra una aplicación real de Cloudflare Access ni un proveedor de identidad real: ver «Qué está probado y qué falta validar». Los correos, dominios e identificadores de los ejemplos (`altamira.example`, `rodrigo`, `VIS-501`, `REC-1001`) son ficticios.

## 1. Crear la aplicación de Access

1. En el panel de Cloudflare: **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. **Nombre**: «ATALAYA postventa». **Dominio**: el del Worker (el dominio propio, p. ej. `postventa.altamira.example`; si usas `*.workers.dev`, actívalo desde **Workers → el Worker → Settings → Domains & Routes → Cloudflare Access**). Ruta vacía: toda la aplicación.
3. **Política** (acción _Allow_), según cómo entra la empresa:
   - **Correos o dominio**: _Include → Emails_ (`jefa@altamira.example`, …) o _Emails ending in_ (`@altamira.example`, `@constructora-x.example`).
   - **Proveedor de identidad**: en **Settings → Authentication** agrega Google (Google Workspace) o Microsoft Entra ID (Microsoft 365) y elígelo en la aplicación. Así entra con la cuenta que ya usa.
   - **Código por correo** (_One-time PIN_): para quien no tiene Google ni Microsoft (administración del edificio, constructora). Llega un código de 6 dígitos al correo.

   Access deja pasar a quien cumpla la política; el rol en ATALAYA sale de `ACCESO_ROLES`. Las dos listas deben calzar: alguien que pasa Access pero no está en `ACCESO_ROLES` ve el 403 «Tu correo no tiene rol».

4. **Duración de la sesión**: 24 horas para el equipo es razonable.
5. Copia el **Application Audience (AUD) Tag** de la aplicación (pestaña _Overview_) → `ACCESO_AUD`.
6. Copia el **dominio del equipo** (**Settings → Custom Pages → Team domain**, p. ej. `miempresa.cloudflareaccess.com`) → `ACCESO_EQUIPO`.

## 2. Rutas fuera de Access (bypass)

Estas rutas no pueden pedir una cuenta: ElevenLabs no tiene sesión en Access, y el subcontratista o el cliente no tienen cuenta. Para cada una agrega **otra aplicación Self-hosted** en el mismo dominio con esa ruta y una política de acción **Bypass**, _Include → Everyone_ (la ruta más específica gana):

| Ruta                              | Por qué                                                               | Qué la protege en el Worker                                                                   |
| --------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `/tools/*`                        | Las tools del agente de ElevenLabs                                    | `TOOLS_SECRET` (encabezado `x-tools-secret`)                                                  |
| `/webhooks/elevenlabs`            | El webhook post-llamada                                               | Firma HMAC con `ELEVENLABS_WEBHOOK_SECRET`                                                    |
| `/webhooks/twilio`                | SMS y WhatsApp entrantes (`docs/mensajeria.md`)                       | Firma `X-Twilio-Signature` con `TWILIO_AUTH_TOKEN`                                            |
| `/salud`                          | El monitor externo de disponibilidad (`docs/producto.md`, sección 10) | Nada que proteger: solo dice modo, catálogo, pausa global y próxima tarea, sin datos de nadie |
| `/orden/*` y `/api/orden/*`       | La orden del subcontratista                                           | Enlace firmado de esa orden                                                                   |
| `/chat/tecnico` y `/chat/cliente` | El chat del técnico externo y del cliente                             | Enlace firmado de esa conversación                                                            |
| `/api/chat/*`                     | La API que usan esas vistas                                           | Enlace firmado, solo para su conversación                                                     |

En las rutas de la orden y del chat el Worker sigue exigiendo identidad: el equipo entra con la cookie `CF_Authorization` de su sesión de Access (el Worker la verifica igual que el encabezado) y el resto con un enlace firmado. Después de configurar, comprueba en el navegador que `/chat` (bandeja) siga cargando las conversaciones: si la cookie no llegara en `/api/chat/*`, saca esa ruta del bypass (los enlaces del chat dejarían de servir, pero el equipo sigue entrando).

## 3. Llenar `ACCESO_ROLES`

Es un JSON en `vars` de `wrangler.jsonc` (ver `wrangler.example.jsonc`): correo exacto o `@dominio` → actor.

```jsonc
"ACCESO_ROLES": "{\"jefa@altamira.example\":\"jefatura\",\"@altamira.example\":\"ejecutivo\",\"@constructora-x.example\":\"constructora\",\"admin@edificio-norte.example\":\"administracion\",\"rodrigo@altamira.example\":\"tecnico\"}"
```

- **El correo exacto gana al dominio**: con el ejemplo, `jefa@altamira.example` es jefatura y cualquier otro `@altamira.example` es ejecutivo.
- Un dominio no incluye sus subdominios (`@altamira.example` no cubre `@ventas.altamira.example`).
- Actores válidos: `ejecutivo`, `jefatura`, `administracion`, `constructora`, `tecnico` (y `agente`, que no entra a páginas: el agente usa `/tools/*`).
- Una entrada mal escrita no da rol (falla cerrado) y deja el requisito de `/activacion` sin cumplir con el detalle del error.
- Cambiar roles = editar `wrangler.jsonc` y desplegar. Cambiar quién pasa Access = la política en Zero Trust (no requiere desplegar).

Qué ve cada rol (`RUTAS_POR_ROL` en `src/dominio/acceso.ts`; las acciones siguen en la tabla de permisos vigente):

| Rol                     | Páginas                                                                      |
| ----------------------- | ---------------------------------------------------------------------------- |
| `jefatura`, `ejecutivo` | Todas                                                                        |
| `administracion`        | `/`, `/manual`, `/incidentes`                                                |
| `constructora`          | `/`, `/manual`, `/constructora`, `/chat/constructora` (solo su conversación) |
| `tecnico`               | `/`, `/manual`, `/tecnico`, `/cierre`, `/orden/…`, `/incidentes`             |
| `agente`                | Ninguna                                                                      |

## 4. Enlaces firmados y `ENLACES_SECRET`

Para quien no tiene cuenta. Un enlace firmado es la ruta con `?vence=<unix>&firma=<HMAC-SHA256>`, firmado con `ENLACES_SECRET` sobre el recurso (la ruta y su id) y el vencimiento (30 días). Vale solo para lo suyo:

| Enlace                                   | Qué abre                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/orden/VIS-501?vence=…&firma=…`         | Esa orden en todos sus formatos (`.md`, `.ics`, `.json`). Otra orden: 401.                                                                         |
| `/chat/tecnico?id=rodrigo&vence=…`       | Su chat: leer, escribir y mandar fotos como él, ver sus fotos y abrir las fichas de **sus** visitas. Nunca escribe como postventa ni manda fichas. |
| `/chat/cliente?reclamo=REC-1001&vence=…` | El chat de ese reclamo. Sin botón de llamar (no tiene cuenta para `/llamada`): llama al número de postventa.                                       |

Al abrir el enlace, el Worker deja una cookie (`atalaya_orden`, `atalaya_tecnico` o `atalaya_cliente`, HttpOnly, hasta el vencimiento) para que la API de esa vista funcione sin repetir la firma.

Dónde salen firmados (si hay `ENLACES_SECRET`): el correo con la orden al subcontratista (bandeja de salida) y el enlace «Ver su celular» de cada conversación en `/chat`, que postventa puede copiar y mandar por WhatsApp o SMS.

**Configurar**: `openssl rand -base64 32` y `pnpm exec wrangler secret put ENLACES_SECRET`. En local va en `.dev.vars` (`.dev.vars.example` trae uno de prueba).

**Rotar**: pon un valor nuevo con el mismo comando. Todos los enlaces enviados dejan de valer al instante (401 «El enlace no es válido»): reenvía los vigentes copiándolos de `/chat` o volviendo a mandar la orden. Rótalo si un enlace se filtró o al menos una vez al año. Sin `ENLACES_SECRET`, los enlaces salen sin firma y, con Access activo, esas personas no entran.

## 5. Desde dónde entra cada actor

| Actor                            | Dispositivo              | Cómo entra                                                                                 |
| -------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------ |
| Ejecutivo de postventa           | Computador de la oficina | Access con Google/Microsoft 365 de la empresa: `/agenda`, `/chat`, `/traza`, `/gobernanza` |
| Jefatura de postventa            | Computador o celular     | Access con la cuenta de la empresa; todo, incluidas `/gobernanza` y `/activacion`          |
| Administración del edificio      | Computador o celular     | Access con código por correo; `/incidentes`                                                |
| Constructora                     | Computador               | Access con su dominio (código por correo o su IdP); `/constructora` y su chat              |
| Técnico interno                  | Celular                  | Access con la cuenta de la empresa; `/tecnico`, `/cierre`, las órdenes (`/orden/…`)        |
| Subcontratista o técnico externo | Celular                  | Enlace firmado en el correo (la orden) o por WhatsApp (su chat); sin cuenta                |
| Cliente                          | Celular                  | Enlace firmado de su reclamo por SMS o WhatsApp; la voz sigue por el número de postventa   |
| Agente de ElevenLabs             | Servidor                 | `/tools/*` con `TOOLS_SECRET`; el webhook con su firma                                     |

## 6. Requisito en `/activacion`

«Acceso por rol configurado» (`src/dominio/requisitos.ts`): cumplido con Access y `ACCESO_ROLES` con al menos una regla y sin errores; pendiente en modo demo sin Access; **bloqueado** fuera del modo demo sin Access (cualquiera con la URL vería los datos y elegiría su actor). Con Access, «Paneles, APIs, exportaciones y trazas protegidos» también queda cumplido. El aislamiento por proyecto sigue pendiente. Atención: «bloqueado» es el estado que muestra `/activacion`; el cambio de modo no lo comprueba (`cambiarModo` en `src/dominio/gobernanza.ts` solo exige el permiso y el motivo).

## 7. Probar en local

- Demo: `pnpm run dev` sin las variables (como siempre).
- Con Access: `pnpm exec wrangler dev --var ACCESO_EQUIPO:prueba.cloudflareaccess.com --var ACCESO_AUD:aud-local`. Sin un JWT real todo lo protegido responde 401; los enlaces firmados funcionan. Un enlace de prueba:

  ```bash
  node -e 'import("./src/dominio/enlaces.ts").then(async (m) => console.log(await m.firmarRuta("/chat/cliente?reclamo=REC-1001", "enlaces-local-de-prueba", new Date())))'
  ```

- El JWT (válido, vencido, otra aplicación, firma mala, rotación de claves) se prueba en `test/acceso.test.ts` con un par RSA propio.

## Qué está probado y qué falta validar

**Probado con dobles**, sin red y sin una cuenta de Cloudflare (`test/acceso.test.ts`):

- El JWT válido, vencido, de otra aplicación, de otro equipo y con firma mala, firmado con un par RSA que genera la prueba, no con las claves de Cloudflare.
- La bajada y la rotación de las claves, con un `fetch` falso de `/cdn-cgi/access/certs`.
- El rol por correo, las páginas por rol, el `x-actor` del navegador ignorado, los enlaces firmados con su cookie y el demo intacto sin configuración.

**Falta validar con un Cloudflare Access real.** No se ha probado contra una aplicación de Access ni contra un proveedor de identidad real:

- Crear la aplicación y las rutas con bypass de las secciones 1 y 2. Los nombres de los menús son los del panel de Cloudflare cuando se escribió esta guía y pueden cambiar.
- Entrar con cada proveedor de identidad (Google Workspace, Microsoft Entra ID y código por correo) y comprobar que su JWT trae `aud`, `iss` y `email` como los espera el Worker.
- Que la cookie `CF_Authorization` llegue en las rutas con bypass (sección 2).

## Qué falta

- Aislamiento por proyecto (un ejecutivo ve todos los proyectos) y por técnico (un técnico con cuenta abre cualquier orden: su rol incluye `/orden/…`).
- Service tokens de Access para integraciones máquina a máquina (hoy un token sin correo no tiene rol).
- Rotación de `ENLACES_SECRET` con dos secretos a la vez (hoy rotar invalida todo de inmediato).
- El `.ics` adjunto no lleva enlace; el SMS al cliente tampoco lleva el enlace a su chat.
