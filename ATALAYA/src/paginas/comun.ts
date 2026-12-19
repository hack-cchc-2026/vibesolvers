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
    color-scheme: light;
    --iris: #5b49e4; --sombra-iris: #39299c; --noche: #211939; --lavanda: #aa9aff; --sol: #ffc399; --papel: #ffffff; --bruma: #eeebfc;
    --fondo: #ffffff; --tablero: #f4f3f8; --superficie: #ffffff; --superficie-2: #f4f3f8;
    --linea: #e6e4ee; --linea-fuerte: #d3cfe0;
    --tinta: #211939; --tinta-2: #5e5874; --tinta-3: #6c6682;
    --acento: #5b49e4; --acento-suave: #eeebfc; --enlace: #39299c;
    --accion: #5b49e4; --accion-encima: #4a39cc; --accion-tinta: #ffffff;
    --ok: #17663f; --aviso: #8a5a00; --error: #b42318; --info: #2f5fc4;
    --marca-torre: #5b49e4; --marca-letras: #211939;
    --sombra: none;
    --radio: 0; --radio-chico: 0;
    --display: "Geist", "Inter Tight", "Segoe UI", system-ui, Arial, sans-serif;
    --texto: "Geist", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
    --mono: "Geist Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
    --puntos: radial-gradient(var(--linea-fuerte) 1px, transparent 1.2px);
    --borde: var(--linea); --suave: var(--tablero); --verde: var(--ok); --gris: var(--tinta-3);
  }
  /* Las pantallas de trabajo van siempre en claro; solo la bienvenida (html.tema-auto) sigue el
     modo oscuro del equipo, y la sala de demostración le quita la clase al abrirse. */
  :root.tema-auto { color-scheme: light dark; }
  @media (prefers-color-scheme: dark) {
    :root.tema-auto {
      --fondo: #150f26; --tablero: #1f1835; --superficie: #1a1430; --superficie-2: #1f1835;
      --linea: #30284c; --linea-fuerte: #463c6b;
      --tinta: #f5f2fb; --tinta-2: #bdb4d2; --tinta-3: #9f96b8;
      --acento: #aa9aff; --acento-suave: #2a2250; --enlace: #c3b8ff;
      --accion: #aa9aff; --accion-encima: #bdb0ff; --accion-tinta: #211939;
      --ok: #5cca94; --aviso: #f0b94a; --error: #ff8d80; --info: #8fb2ff;
      --marca-torre: #aa9aff; --marca-letras: #ffffff;
    }
  }
  * { box-sizing: border-box; }
  html { font-size: 16px; -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
  @media (min-width: 1900px) { html { font-size: 18px; } }
  body { font: .9375rem/1.55 var(--texto); margin: 0; background: var(--fondo); color: var(--tinta); -webkit-font-smoothing: antialiased; }
  h1, h2, h3 { font-family: var(--display); color: var(--tinta); text-wrap: balance; }
  h1 { font-size: clamp(2.25rem, 3.6vw, 3.25rem); font-weight: 400; letter-spacing: -.035em; line-height: 1; margin: 0 0 .75rem; }
  h2 { font-size: 1.625rem; font-weight: 400; letter-spacing: -.02em; line-height: 1.12; margin: 2.75rem 0 .875rem; }
  h3 { font-size: 1rem; font-weight: 500; letter-spacing: -.005em; margin: 0 0 .5rem; }
  b, strong { font-weight: 600; }
  p { text-wrap: pretty; }
  .sub { color: var(--tinta-2); margin: 0 0 1.375rem; max-width: 64ch; }
  .gris, small { color: var(--tinta-2); }
  a { color: var(--enlace); text-decoration-color: color-mix(in srgb, var(--enlace) 35%, transparent); text-underline-offset: 3px; }
  a:hover { text-decoration-color: currentColor; }
  :focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
  ::selection { background: var(--lavanda); color: var(--noche); }
  .tarjeta { background: var(--tablero); border: 0; border-radius: var(--radio); padding: 1.25rem 1.375rem; margin-bottom: 4px; }
  .tarjeta + :not(.tarjeta) { margin-top: 1rem; }
  .tarjeta > h2:first-child { margin-top: 0; }
  code { font-family: var(--mono); font-size: .86em; background: var(--acento-suave); padding: 1px 5px; }
  table { border-collapse: collapse; width: 100%; font-size: .875rem; }
  th, td { padding: .625rem .875rem .625rem 0; text-align: left; vertical-align: top; border: 0; border-bottom: 1px solid var(--linea); }
  th { font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; letter-spacing: .02em; color: var(--tinta-2); background: none; border-bottom-color: var(--tinta); }
  tbody th { font: inherit; text-transform: none; letter-spacing: 0; color: var(--tinta); border-bottom-color: var(--linea); }
  tr:last-child td, tr:last-child > th { border-bottom: 0; }
  td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; }
  .kicker { display: inline-block; font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; letter-spacing: .03em; color: var(--fondo); background: var(--tinta); padding: .1875rem .5rem; margin: 0 0 .875rem; }
  .kicker::before { content: ":: "; }
  .etiqueta-seccion { font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; letter-spacing: .03em; color: var(--tinta-2); }
  .firma { display: block; flex: none; }
  .firma-torre { fill: var(--marca-torre); }
  .firma-letras { fill: var(--marca-letras); }
  .puntos { background-image: var(--puntos); background-size: 5px 5px; }
  [hidden] { display: none !important; }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; } }
`;

/** Componentes comunes: botones, formularios, estados, indicadores y mensajes. */
export const ESTILOS_COMPONENTES = `
  .barra { display: flex; gap: .75rem; align-items: center; flex-wrap: wrap; padding: .625rem 1rem; border-radius: var(--radio-chico);
    margin: .875rem 0 1.375rem; border: 0; background: var(--tablero); font-size: .875rem; }
  .barra.observacion { background: color-mix(in srgb, var(--sol) 45%, var(--superficie)); }
  .barra.piloto { background: var(--acento-suave); }
  .chip { display: inline-flex; align-items: center; gap: .375rem; font: 400 .6875rem/1.5 var(--mono); text-transform: uppercase; letter-spacing: .02em; padding: .0625rem .4375rem;
    white-space: nowrap; color: var(--tinta-2); background: var(--tablero); --c: var(--tinta-3); }
  .chip::before { content: ""; width: 6px; height: 6px; background: var(--c); flex: none; }
  .chip.ok { --c: var(--ok); color: var(--ok); background: color-mix(in srgb, var(--ok) 10%, transparent); }
  .chip.alerta { --c: var(--aviso); color: var(--aviso); background: color-mix(in srgb, var(--sol) 40%, transparent); }
  .chip.mal { --c: var(--error); color: var(--error); background: color-mix(in srgb, var(--error) 10%, transparent); }
  .chip.curso { --c: var(--acento); color: var(--enlace); background: var(--acento-suave); }
  select, input, textarea, button, .boton { font: inherit; font-size: .8125rem; line-height: 1.4; padding: .5rem .75rem; border-radius: var(--radio-chico);
    border: 1px solid var(--linea-fuerte); background: var(--superficie); color: var(--tinta); }
  select, input, textarea { max-width: 100%; }
  input:hover, select:hover, textarea:hover { border-color: var(--tinta-3); }
  input:focus, select:focus, textarea:focus { outline: 2px solid var(--acento); outline-offset: -1px; border-color: var(--acento); }
  input::placeholder, textarea::placeholder { color: var(--tinta-3); }
  input[type="checkbox"], input[type="radio"] { accent-color: var(--acento); width: 1rem; height: 1rem; padding: 0; vertical-align: -2px; }
  button, .boton { cursor: pointer; font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: .5rem; text-decoration: none; min-height: 2.25rem;
    transition: background-color .15s, border-color .15s, color .15s; }
  button:hover, .boton:hover { border-color: var(--tinta); color: var(--tinta); }
  button:active, .boton:active { transform: translateY(1px); }
  button:disabled { opacity: .5; cursor: default; transform: none; }
  .primario { background: var(--accion); color: var(--accion-tinta); border-color: var(--accion); justify-content: space-between; gap: 1.5rem; }
  .primario:not([aria-busy="true"])::after { content: "▸"; font-size: .625rem; }
  .primario:hover { background: var(--accion-encima); border-color: var(--accion-encima); color: var(--accion-tinta); }
  .oscuro { background: var(--tinta); color: var(--fondo); border-color: var(--tinta); }
  .oscuro:hover { background: var(--tinta-2); border-color: var(--tinta-2); color: var(--fondo); }
  .peligro { background: transparent; color: var(--error); border-color: color-mix(in srgb, var(--error) 55%, transparent); }
  .peligro:hover { background: color-mix(in srgb, var(--error) 10%, transparent); border-color: var(--error); color: var(--error); }
  button[aria-busy="true"] { opacity: .75; }
  button[aria-busy="true"]::after { content: ""; width: .8em; height: .8em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: girar .7s linear infinite; }
  @keyframes girar { to { transform: rotate(1turn); } }
  .error { color: var(--error); font-weight: 500; font-size: .84375rem; }
  .error:empty { display: none; }
  form.linea { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; margin-top: .625rem; }
  details summary { cursor: pointer; font-weight: 500; }
  details summary:hover { color: var(--enlace); }
  details[open] > summary { margin-bottom: .5rem; }
  .grilla { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 4px; }
  .grilla > .tarjeta { margin-bottom: 0; }
  dl.campos { display: grid; grid-template-columns: minmax(120px, 190px) 1fr; gap: 0 1rem; margin: .75rem 0; font-size: .875rem; }
  dl.campos dt { font: 400 .6875rem/2.1 var(--mono); text-transform: uppercase; color: var(--tinta-2); padding: .375rem 0; border-top: 1px solid var(--linea); }
  dl.campos dd { margin: 0; min-width: 0; padding: .4375rem 0; border-top: 1px solid var(--linea); }
  .tabla { overflow-x: auto; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 4px; margin-bottom: .5rem; }
  .kpi { padding: 1.125rem 1.25rem 1.25rem; background: var(--tablero); display: flex; flex-direction: column; }
  .kpi .rotulo { font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; letter-spacing: .02em; color: var(--tinta-2); }
  .kpi .valor { font: 400 2.5rem/1 var(--display); letter-spacing: -.035em; font-variant-numeric: tabular-nums; margin: 1.5rem 0 .375rem; }
  .kpi .valor small { font-size: 1rem; color: var(--tinta-3); letter-spacing: 0; }
  .kpi .detalle { font-size: .78125rem; color: var(--tinta-2); }
  .sin-datos { background-image: var(--puntos); background-size: 5px 5px; padding: 2rem 1.5rem; text-align: center; color: var(--tinta-2); }
  .sin-datos > * { position: relative; }
  .sin-datos b, .sin-datos p { display: block; width: fit-content; max-width: 52ch; margin: 0 auto; background: var(--fondo); padding: .25rem .75rem; }
  .sin-datos b { font: 400 1.25rem/1.3 var(--display); letter-spacing: -.015em; color: var(--tinta); padding-top: .625rem; }
  .sin-datos p { padding-bottom: .625rem; margin-bottom: .75rem; }
  .nota { background: var(--acento-suave); padding: .75rem 1rem; color: var(--tinta); font-size: .875rem; max-width: 72ch; }
  .aviso-flotante { position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 40; max-width: 420px; padding: .75rem 1rem; border-radius: var(--radio-chico);
    background: var(--noche); color: #fff; font-size: .875rem; font-weight: 500; animation: entrar .25s ease-out; }
  .aviso-flotante.falla { background: var(--error); }
  @media (prefers-color-scheme: dark) { .tema-auto .aviso-flotante { background: var(--lavanda); color: var(--noche); } .tema-auto .aviso-flotante.falla { color: var(--noche); } }
  @keyframes entrar { from { opacity: 0; transform: translateY(8px); } }
  @media (max-width: 700px) { dl.campos { grid-template-columns: 1fr; } dl.campos dd { border-top: 0; padding-top: 0; } }
`;
