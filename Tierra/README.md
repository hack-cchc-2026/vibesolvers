# Tierra

Sistema de agentes que acompaña la inspección de una vivienda terminada y la postventa que sigue. Una persona recorre la unidad con su celular; el agente la guía en vivo, mide, registra cada problema con su evidencia y su ubicación en la planta, arma el expediente, estima el costo de reparación y coordina a quienes tienen que reparar hasta comprobar en terreno que quedó resuelto.

Equipo **VibeSolvers** · Hack CChC 2026 · track *Agentes para la cadena de valor*.

## Estado

Construido durante el evento, desde el sábado 19/12 a las 03:38 (ver la [declaración](docs/declaracion-estado-inicial.md)). Funciona de punta a punta hasta la reinspección en terreno. Faltan el PDF, el acta final y el costo real de cada reparación.

| Etapa del flujo | Estado |
|---|---|
| Preparación: casa, base de conocimiento, base de costos y contrapartes | Lista, con datos de ejemplo |
| Plan e inspección guiada en el celular: voz, cámara, medición, foto marcada, pin en la planta, sin señal | Lista |
| Expediente al cerrar la visita: segunda pasada, fichas, costos con su fuente | Lista |
| Revisión y aprobación del responsable en el panel, con la visita en vivo, la traza y la gestión | Lista |
| Envío a cada contraparte por correo o WhatsApp, lectura de respuestas, insistencia y calendario | Lista |
| Reinspección en el celular, comparando con la foto original: cada reparación se cierra o vuelve a la empresa | Lista en pruebas automáticas; revisada solo en parte en el navegador |
| PDF del expediente, acta final y costo real de cada reparación | Por hacer |

Todo lo que depende de una cuenta se construyó contra el servicio real y se probó hasta donde se puede sin ella. Lo que falta para encenderlo está en [`FALTA.md`](FALTA.md), y la pantalla de ajustes del panel muestra qué está conectado. El detalle por módulo está en el [plan](docs/plan.md#6-estado).

## Cómo correrlo

Requiere Node.js 22.19 o superior.

```bash
npm install
cp .dev.vars.example .dev.vars   # y pon en SECRETO_FIRMA un texto al azar de 32 caracteres o más
npm run dev                      # http://localhost:8787
npm run enlace -- tu@correo.cl "Tu Nombre"   # enlace para entrar como administrador
npm run check                    # tipos, pruebas y compilación
```

Sin claves corre completo con las reglas: la visita se hace como lista, el expediente se arma solo con las reglas y los mensajes no salen. Con `ANTHROPIC_API_KEY` en `.dev.vars` trabajan los agentes. Para publicarlo en Cloudflare: `npm run deploy` y `npm run claves`, que sube como secretos las claves de `.dev.vars`.

## Documentos

- [Flujo del proceso](docs/flujo-proceso.md): vista general, cinco diagramas de detalle, decisiones tomadas, quién decide cada cosa, trazabilidad y las cinco preguntas de las bases.
- [Arquitectura](docs/arquitectura.md): componentes, visores, la inspección en vivo, agentes y arnés, trazabilidad, canales, alcance de la primera versión y la crítica independiente con lo que se hizo con cada hallazgo.
- [Plan de implementación](docs/plan.md): decisiones de construcción, módulos y estado.
- [Declaración de estado inicial](docs/declaracion-estado-inicial.md): qué existía antes del evento, qué se reutilizó y qué construyó el equipo.
- [Lo que falta de parte del equipo](FALTA.md): accesos, datos y decisiones.
- [Visor interactivo](visor/index.html): página que lee el documento del flujo y permite recorrerlo paso a paso. Para verla en local, sirve la carpeta `Tierra/` y abre `/visor/`.
- [Scraper de costos](scraper/README.md): precios de reparación del MINVU y montos de juicios publicados, depurados y con una web local para consultarlos.
