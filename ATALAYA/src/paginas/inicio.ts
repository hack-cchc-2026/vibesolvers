// Página de inicio (/): el botón para hablar con el agente desde el navegador.
// La agenda en vivo está en agenda.ts.

import { PROYECTOS_EN_TEXTO } from "../datos/demo.ts";
import { ESTILOS, escapar } from "./comun.ts";

export function paginaDemo(inmobiliaria: string, agentId: string): string {
  const widget = agentId
    ? `<elevenlabs-convai agent-id="${escapar(agentId)}"></elevenlabs-convai>
       <script src="https://unpkg.com/@elevenlabs/convai-widget-embed" async type="text/javascript"></script>`
    : `<p class="tarjeta">Falta <code>AGENT_ID</code> en <code>wrangler.jsonc</code>: corre <code>pnpm run agente</code> y vuelve a desplegar.</p>`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Postventa ${escapar(inmobiliaria)} · ATALAYA</title>
<style>${ESTILOS}</style>
</head>
<body>
  <p class="kicker">ATALAYA · La postventa inmobiliaria que se anticipa</p>
  <h1>Postventa ${escapar(inmobiliaria)}</h1>
  <p class="sub">Demo de agente de voz: reclama por un problema de tu departamento y el agente agenda la visita técnica.</p>
  <div class="tarjeta">
    <strong>Cómo probarlo</strong>
    <ol>
      <li>Abre el <a href="/llamada">simulador de llamada</a> (pantalla completa) o aprieta el botón de abajo a la derecha.</li>
      <li>Reclama: una mancha de humedad, un enchufe que no funciona, una filtración en el baño…</li>
      <li>Abre la <a href="/agenda" target="_blank">agenda del equipo</a> y mira cómo aparece la visita.</li>
      <li>Después de la visita, quien fue la cierra o corrige al agente en <a href="/cierre">cierre de visitas</a>.</li>
      <li>La constructora ve fallas repetidas por partida y subcontratista en el <a href="/panel">panel</a>.</li>
      <li>Lo que el agente explica sobre uso, mantención y garantía sale del <a href="/manual">manual del propietario</a> (CChC y LGUC), con su fuente.</li>
    </ol>
    <p>Proyectos de prueba: ${PROYECTOS_EN_TEXTO}.</p>
  </div>
  ${widget}
</body>
</html>`;
}
