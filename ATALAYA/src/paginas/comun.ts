// Lo que comparten las páginas: escapar texto para HTML y los estilos base.

/** Versión del SDK de ElevenLabs (@elevenlabs/client) que cargan /llamada y /tecnico. */
export const VERSION_SDK_ELEVENLABS = "1.44.0";

export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * El sistema visual de ATALAYA (identidad/README.md) en CSS plano. Iris para la acción principal,
 * el foco y la selección; Noche para el texto y el fondo oscuro; Papel de fondo; Bruma para lo
 * seleccionado. Verde, ámbar y rojo quedan solo para estados y siempre van con texto. Las medidas
 * usan rem: en una pantalla grande o proyectada todo crece junto.
 */
export const ESTILOS = `
  :root {
    color-scheme: light dark;
    --iris: #5b49e4; --sombra-iris: #39299c; --noche: #211939; --lavanda: #aa9aff; --sol: #ffc399; --papel: #fbfaf8; --bruma: #eeebfc;
    --fondo: #fbfaf8; --tablero: #f3f1f5; --superficie: #ffffff; --superficie-2: #faf9fb;
    --linea: #e7e3eb; --linea-fuerte: #cfc9d8;
    --tinta: #211939; --tinta-2: #5b5470; --tinta-3: #756d89;
    --acento: #5b49e4; --acento-suave: #eeebfc; --enlace: #39299c;
    --accion: #5b49e4; --accion-encima: #4a39cc; --accion-tinta: #ffffff;
    --ok: #17784c; --aviso: #8a5a00; --error: #b9342a; --info: #2f5fc4;
    --marca-torre: #5b49e4; --marca-letras: #211939;
    --sombra: none;
    --radio: 12px; --radio-chico: 8px;
    --display: "Bricolage Grotesque", "Inter Tight", "Segoe UI", system-ui, Arial, sans-serif;
    --texto: "Instrument Sans", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
    --mono: "Cascadia Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
    --borde: var(--linea); --suave: var(--tablero); --verde: var(--ok); --gris: var(--tinta-3);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --fondo: #181129; --tablero: #1f1735; --superficie: #211939; --superficie-2: #271e43;
      --linea: #352b54; --linea-fuerte: #51447a;
      --tinta: #f5f2fb; --tinta-2: #bdb4d2; --tinta-3: #9a90b3;
      --acento: #aa9aff; --acento-suave: #32285a; --enlace: #c3b8ff;
      --accion: #aa9aff; --accion-encima: #bdb0ff; --accion-tinta: #211939;
      --ok: #5cca94; --aviso: #f0b94a; --error: #ff8d80; --info: #8fb2ff;
      --marca-torre: #ffffff; --marca-letras: #ffffff;
    }
  }
  * { box-sizing: border-box; }
  html { font-size: 16px; -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
  @media (min-width: 1900px) { html { font-size: 18px; } }
  body { font: .9375rem/1.55 var(--texto); margin: 0; background: var(--fondo); color: var(--tinta); -webkit-font-smoothing: antialiased; }
  h1, h2, h3 { font-family: var(--display); color: var(--tinta); text-wrap: balance; }
  h1 { font-size: 2rem; font-weight: 700; letter-spacing: -.025em; line-height: 1.12; margin: 0 0 6px; }
  h2 { font-size: 1.25rem; font-weight: 700; letter-spacing: -.015em; line-height: 1.25; margin: 2.25rem 0 .75rem; }
  h3 { font-size: 1rem; font-weight: 700; margin: 0 0 .5rem; }
  p { text-wrap: pretty; }
  .sub { color: var(--tinta-2); margin: 0 0 1.375rem; max-width: 68ch; }
  .gris, small { color: var(--tinta-2); }
  a { color: var(--enlace); text-decoration-color: color-mix(in srgb, var(--enlace) 35%, transparent); text-underline-offset: 3px; }
  a:hover { text-decoration-color: currentColor; }
  :focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; border-radius: 4px; }
  ::selection { background: var(--lavanda); color: var(--noche); }
  .tarjeta { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio);
    padding: 1.125rem 1.375rem; margin-bottom: 1rem; }
  .tarjeta > h2:first-child { margin-top: 0; }
  code { font-family: var(--mono); font-size: .86em; background: var(--tablero); padding: 1px 6px; border-radius: 5px; }
  table { border-collapse: collapse; width: 100%; font-size: .875rem; }
  th, td { padding: .5rem .875rem .5rem 0; text-align: left; vertical-align: top; border: 0; border-bottom: 1px solid var(--linea); }
  th { font-weight: 600; font-size: .8125rem; color: var(--tinta-2); background: none; }
  tr:last-child td { border-bottom: 0; }
  td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; }
  .kicker { font: 600 .75rem/1.2 var(--mono); color: var(--tinta-3); margin: 0 0 .625rem; }
  .etiqueta-seccion { font-size: .75rem; font-weight: 600; color: var(--tinta-3); }
  .firma { display: block; flex: none; }
  .firma-torre { fill: var(--marca-torre); }
  .firma-letras { fill: var(--marca-letras); }
  [hidden] { display: none !important; }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; } }
`;

/** Componentes comunes: botones, formularios, estados, indicadores y mensajes. */
export const ESTILOS_COMPONENTES = `
  .barra { display: flex; gap: .75rem; align-items: center; flex-wrap: wrap; padding: .625rem 1rem; border-radius: var(--radio-chico);
    margin: .875rem 0 1.375rem; border: 1px solid var(--linea); background: var(--superficie); font-size: .875rem; }
  .barra.observacion { border-color: color-mix(in srgb, var(--aviso) 45%, var(--linea)); background: color-mix(in srgb, var(--aviso) 7%, var(--superficie)); }
  .barra.piloto { border-color: color-mix(in srgb, var(--acento) 45%, var(--linea)); background: var(--acento-suave); }
  .chip { display: inline-flex; align-items: center; gap: .375rem; font-size: .78125rem; font-weight: 600; line-height: 1.5; padding: 1px .5625rem; border-radius: 999px;
    white-space: nowrap; color: var(--tinta-2); background: var(--tablero); --c: var(--tinta-3); }
  .chip::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--c); flex: none; }
  .chip.ok { --c: var(--ok); color: var(--ok); background: color-mix(in srgb, var(--ok) 11%, transparent); }
  .chip.alerta { --c: var(--aviso); color: var(--aviso); background: color-mix(in srgb, var(--aviso) 13%, transparent); }
  .chip.mal { --c: var(--error); color: var(--error); background: color-mix(in srgb, var(--error) 11%, transparent); }
  .chip.curso { --c: var(--acento); color: var(--enlace); background: var(--acento-suave); }
  select, input, textarea, button, .boton { font: inherit; font-size: .875rem; line-height: 1.4; padding: .5rem .75rem; border-radius: var(--radio-chico);
    border: 1px solid var(--linea-fuerte); background: var(--superficie); color: var(--tinta); }
  select, input, textarea { max-width: 100%; }
  input:hover, select:hover, textarea:hover { border-color: var(--tinta-3); }
  input:focus, select:focus, textarea:focus { outline: 2px solid var(--acento); outline-offset: -1px; border-color: var(--acento); border-radius: var(--radio-chico); }
  input::placeholder, textarea::placeholder { color: var(--tinta-3); }
  input[type="checkbox"], input[type="radio"] { accent-color: var(--acento); width: 1rem; height: 1rem; padding: 0; vertical-align: -2px; }
  button, .boton { cursor: pointer; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; gap: .5rem; text-decoration: none;
    transition: background-color .15s, border-color .15s, color .15s, transform .1s; }
  button:hover, .boton:hover { border-color: var(--acento); color: var(--enlace); }
  button:active, .boton:active { transform: translateY(1px); }
  button:disabled { opacity: .5; cursor: default; transform: none; }
  button:focus-visible, .boton:focus-visible { border-radius: var(--radio-chico); }
  .primario { background: var(--accion); color: var(--accion-tinta); border-color: var(--accion); }
  .primario:hover { background: var(--accion-encima); border-color: var(--accion-encima); color: var(--accion-tinta); }
  .peligro { background: transparent; color: var(--error); border-color: color-mix(in srgb, var(--error) 55%, transparent); }
  .peligro:hover { background: color-mix(in srgb, var(--error) 10%, transparent); border-color: var(--error); color: var(--error); }
  button[aria-busy="true"] { opacity: .75; }
  button[aria-busy="true"]::after { content: ""; width: .8em; height: .8em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: girar .7s linear infinite; }
  @keyframes girar { to { transform: rotate(1turn); } }
  .error { color: var(--error); font-weight: 600; font-size: .84375rem; }
  .error:empty { display: none; }
  form.linea { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; margin-top: .625rem; }
  details summary { cursor: pointer; font-weight: 600; }
  details summary:hover { color: var(--enlace); }
  details[open] > summary { margin-bottom: .5rem; }
  .grilla { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 1rem; }
  dl.campos { display: grid; grid-template-columns: minmax(120px, 190px) 1fr; gap: .375rem 1rem; margin: .75rem 0; font-size: .875rem; }
  dl.campos dt { color: var(--tinta-2); }
  dl.campos dd { margin: 0; min-width: 0; }
  .tabla { overflow-x: auto; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); overflow: hidden; margin-bottom: .5rem; }
  .kpi { padding: 1rem 1.125rem; box-shadow: 0 0 0 .5px var(--linea); }
  .kpi .rotulo { font-size: .8125rem; color: var(--tinta-2); }
  .kpi .valor { font: 700 1.875rem/1.15 var(--display); letter-spacing: -.02em; font-variant-numeric: tabular-nums; margin: .25rem 0 2px; }
  .kpi .valor small { font-size: .9375rem; font-weight: 400; color: var(--tinta-3); letter-spacing: 0; }
  .kpi .detalle { font-size: .78125rem; color: var(--tinta-2); }
  .sin-datos { border: 1px dashed var(--linea-fuerte); border-radius: var(--radio); padding: 2rem 1.5rem; text-align: center; color: var(--tinta-2); }
  .sin-datos b { display: block; font: 700 1.0625rem/1.3 var(--display); color: var(--tinta); margin-bottom: .25rem; }
  .sin-datos p { margin: 0 auto .75rem; max-width: 52ch; }
  .nota { border-left: 3px solid var(--lavanda); padding: .125rem 0 .125rem .875rem; color: var(--tinta-2); font-size: .875rem; max-width: 72ch; }
  .aviso-flotante { position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 40; max-width: 420px; padding: .75rem 1rem; border-radius: var(--radio-chico);
    background: var(--noche); color: #fff; font-size: .875rem; font-weight: 600; border: 1px solid var(--sombra-iris); animation: entrar .25s ease-out; }
  .aviso-flotante.falla { background: var(--error); border-color: var(--error); }
  @media (prefers-color-scheme: dark) { .aviso-flotante { background: var(--lavanda); color: var(--noche); border-color: var(--lavanda); } .aviso-flotante.falla { color: var(--noche); } }
  @keyframes entrar { from { opacity: 0; transform: translateY(8px); } }
  @media (max-width: 700px) { dl.campos { grid-template-columns: 1fr; gap: 0; } dl.campos dd { margin-bottom: .5rem; } }
`;
