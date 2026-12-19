// Página de demo: el botón para hablar con el agente desde el navegador.
// La agenda en vivo está en pagina-agenda.ts.

export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export const ESTILOS = `
  :root { color-scheme: light dark; --borde: #8884; --suave: #8881; --verde: #1f9d55; --gris: #8886; }
  * { box-sizing: border-box; }
  body { font: 15px/1.5 system-ui, sans-serif; margin: 0; padding: 24px; max-width: 1200px; margin-inline: auto; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .sub { opacity: .7; margin: 0 0 20px; }
  a { color: inherit; }
  .tarjeta { border: 1px solid var(--borde); border-radius: 10px; padding: 16px 18px; margin-bottom: 16px; }
  code { background: var(--suave); padding: 1px 5px; border-radius: 4px; }
`;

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
<title>Postventa ${escapar(inmobiliaria)} · demo</title>
<style>${ESTILOS}</style>
</head>
<body>
  <h1>Postventa ${escapar(inmobiliaria)}</h1>
  <p class="sub">Demo de agente de voz: reclama por un problema de tu departamento y el agente agenda la visita técnica.</p>
  <div class="tarjeta">
    <strong>Cómo probarlo</strong>
    <ol>
      <li>Abre el <a href="/llamada">simulador de llamada</a> (pantalla completa) o aprieta el botón de abajo a la derecha.</li>
      <li>Reclama: una mancha de humedad, un enchufe que no funciona, una filtración en el baño…</li>
      <li>Abre la <a href="/agenda" target="_blank">agenda del equipo</a> y mira cómo aparece la visita.</li>
    </ol>
    <p>Proyectos de prueba: Edificio Mirador Ñuñoa, Condominio Los Robles (Chicureo) y Edificio Parque Providencia.</p>
  </div>
  ${widget}
</body>
</html>`;
}
