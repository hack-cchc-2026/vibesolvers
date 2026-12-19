// Lo que comparten las páginas: escapar texto para HTML y los estilos base.

/** Versión del SDK de ElevenLabs (@elevenlabs/client) que cargan /llamada y /tecnico. */
export const VERSION_SDK_ELEVENLABS = "1.44.0";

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
