# Declaración de estado inicial · Tierra

Qué existía antes del Hack CChC 2026 y qué se construyó durante el evento, para que el avance se pueda contrastar con evidencia: el historial de git, las pruebas y la demo.

## Fechas que enmarcan el trabajo

- **Inicio del evento:** viernes 18 de diciembre de 2026, 16:00.
- **Primer commit de Tierra:** sábado 19/12, 03:38 (`04f4e95`, «crea la carpeta del proyecto»). Antes de ese commit, la carpeta `Tierra/` no existía en ningún repositorio del equipo.
- **Dónde se trabaja:** en la rama `Tierra` del repositorio del concurso, con commits chicos, y se fusiona a `main`. Todo el proyecto vive en la carpeta `Tierra/` y no comparte código con las otras demos del repositorio.

Para comprobar las horas:

```bash
git log --reverse --format='%h %ad %an %s' --date=format:'%d/%m %H:%M' origin/Tierra -- Tierra
```

## Cómo avanzó

`git log` es la fuente de verdad. Lo que se ve al momento de escribir esto:

| Fecha y hora | Qué se hizo |
|---|---|
| 19/12 03:38 – 05:33 | Flujo del proceso (versiones 3 y 4), visor interactivo del flujo, arquitectura versión 2 corregida tras una crítica independiente, decisiones delegadas por el equipo |
| 19/12 05:26 | Scraper de costos: precios de reparación del MINVU y montos de juicios publicados, con datos depurados y una web local |
| 19/12 05:37 – 06:19 | Plan de implementación y esqueleto; reglas del dominio con sus pruebas; casa ficticia, base de conocimiento y base de costos; almacén con historial de eventos; acceso por enlace y roles; arnés de agentes con citas comprobadas, traza y costo |
| 19/12 06:41 – 07:33 | Visita en vivo con el agente Guía, por voz, texto o pantalla; medición con los sensores del celular; cola sin conexión; pantallas de la visita (cámara, medición, foto marcada, lista, planta y cierre) |
| 19/12 07:54 – 08:29 | Expediente al cerrar la visita (segunda pasada, fichas, costos y resumen); servidor y pantallas del panel (bandeja, visita en vivo, expediente con planta y pines, traza, gestión y ajustes) |
| 19/12 09:01 – 09:39 | Canales y agente Coordinador: reparto a cada contraparte, insistencia, lectura de respuestas, calendario de reparaciones y decisiones del responsable; pantallas de mensajes y la página que abre cada empresa con su enlace |

El estado de cada módulo está en el [plan de implementación](plan.md#6-estado). Las horas son las del autor de cada commit: como se trabajó en paralelo, el orden de `git log` no siempre coincide con la hora.

## Lo que ya existía y se reutilizó (no es obra del equipo)

- **Claude (Anthropic):** el modelo de los agentes. El agente Guía usa `claude-haiku-5-5` y los demás `claude-opus-5-5`. El equipo escribió las instrucciones, las herramientas y el arnés que valida cada llamada.
- **ElevenLabs:** convierte la voz en texto y el texto en voz durante la inspección. La conversación la arma el Worker del equipo, que el servicio de voz usa como modelo propio. Sin cuenta, la aplicación usa la voz del navegador.
- **Cloudflare:** Workers, Durable Objects, R2, envío de correo y el servicio de navegador para imprimir el PDF.
- **Twilio** para WhatsApp y **Resend** como proveedor de correo de respaldo.
- **Claude Code (Anthropic):** el asistente de programación con que se escribió el código y la documentación durante el evento. Los commits lo indican con la línea `Co-Authored-By`.
- **Librerías de código abierto** del `package.json` (React, Vite, Vitest, TypeScript, Wrangler, Zod, SWR, wouter, pdf-lib, postal-mime, uqr, lucide-react, los SDK de Anthropic y ElevenLabs) y del `requirements.txt` del scraper (requests, Beautiful Soup, lxml, xlrd, PyMuPDF, pytest). Las tipografías Archivo, IBM Plex y Figtree tienen licencia OFL.
- **Fuentes públicas:** tablas de precios unitarios DS 27 del MINVU, noticias y fallos publicados por el Poder Judicial y el SERNAC, y el valor de la UF desde mindicador.cl. El detalle y las condiciones de uso de cada una están en el [README del scraper](../scraper/README.md).

## Lo que construyó el equipo durante el evento

Todo lo que está en `Tierra/`: el flujo del proceso, la arquitectura y el plan; el Worker y sus rutas; los Durable Objects del proyecto y del directorio, con el historial de eventos; el acceso por enlace firmado y los roles; el arnés de agentes y los agentes Guía, Revisor, Redactor y Coordinador; las reglas del dominio; la aplicación del celular, con medición y modo sin conexión; el expediente con planta y pines; el panel, la traza y la gestión; los canales de correo y WhatsApp; el scraper de costos, y las pruebas automáticas.

Los datos de la demo son inventados: el Condominio Los Boldos, la Constructora Espino Blanco, sus casas, su planta y sus tres subcontratistas. La base de conocimiento es un ejemplo con tolerancias marcadas como ilustrativas. Los precios de reparación salen de las tablas públicas del MINVU. No se usan datos personales ni información de empresas reales.

## A confirmar por el equipo

- Si el scraper de costos, que entró en un solo commit (`bfc1add`, 19/12 05:26), se escribió entero durante el evento o partió de algo anterior.
- Si las cuentas de Anthropic, ElevenLabs, Cloudflare y Twilio se crearon para el evento o ya existían. No cambia el código, pero conviene declararlo.
- Si la idea o la investigación del problema (por ejemplo, conversaciones con personas de postventa o de inspección) son anteriores al evento.
