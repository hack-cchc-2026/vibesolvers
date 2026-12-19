// Lo que comparten las páginas: escapar texto para HTML y los estilos base.

/** Versión del SDK de ElevenLabs (@elevenlabs/client) que cargan /llamada y /tecnico. */
export const VERSION_SDK_ELEVENLABS = "1.44.0";

export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * El sistema visual de las páginas de escritorio: neutros cálidos, un acento violeta reservado
 * para foco, selección y «en curso», y el color solo con significado (estado o categoría).
 * Tipografía con carácter en los títulos (display apretado), cifras tabulares en mono.
 * Inspirado en los principios de diseño de Plazip («nada de ruido, todo con propósito»),
 * reinterpretado en CSS plano. Los alias --borde y --suave siguen para las páginas existentes.
 */
export const ESTILOS = `
  :root {
    color-scheme: light dark;
    --fondo: #fbfaf8; --tablero: #f3f2ee; --superficie: #ffffff; --superficie-2: #fcfbf9;
    --linea: #eae8e2; --linea-fuerte: #dedbd3;
    --tinta: #1b1a18; --tinta-2: #6b6760; --tinta-3: #a29d92;
    --acento: #5b49e4; --acento-suave: #eeebfc;
    --ok: #1b9e63; --aviso: #b07d00; --error: #d2483e; --info: #3b6fd8;
    --sombra: 0 1px 2px rgb(27 26 24 / .05);
    --radio: 14px; --radio-chico: 10px;
    --display: "Bricolage Grotesque", "Inter Tight", ui-sans-serif, system-ui, sans-serif;
    --texto: "Instrument Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    --mono: "Space Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
    --borde: var(--linea); --suave: var(--tablero); --verde: var(--ok); --gris: var(--tinta-3);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --fondo: #141311; --tablero: #1a1916; --superficie: #221f1b; --superficie-2: #26231f;
      --linea: #2e2b26; --linea-fuerte: #3c3833;
      --tinta: #f1ede5; --tinta-2: #a9a499; --tinta-3: #78726a;
      --acento: #9585ff; --acento-suave: #241f3e;
      --ok: #3fbe82; --aviso: #ffc93d; --error: #e0655a; --info: #7aa2f7;
      --sombra: none;
    }
  }
  * { box-sizing: border-box; }
  body { font: 15px/1.55 var(--texto); margin: 0 auto; padding: 28px 40px 48px; max-width: 1200px;
    background: var(--fondo); color: var(--tinta); -webkit-font-smoothing: antialiased; }
  h1, h2, h3 { font-family: var(--display); color: var(--tinta); }
  h1 { font-size: 30px; font-weight: 800; letter-spacing: -.6px; line-height: 1.15; margin: 0 0 6px; }
  h2 { font-size: 19px; font-weight: 700; letter-spacing: -.3px; margin: 34px 0 12px; }
  h3 { font-size: 16px; font-weight: 700; margin: 0 0 8px; }
  .sub { color: var(--tinta-2); margin: 0 0 22px; max-width: 72ch; }
  .gris, small { color: var(--tinta-2); }
  a { color: inherit; text-decoration-color: var(--linea-fuerte); text-underline-offset: 3px; }
  a:hover { text-decoration-color: var(--acento); }
  :focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
  .tarjeta { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio);
    padding: 18px 22px; margin-bottom: 14px; box-shadow: var(--sombra); }
  code { font-family: var(--mono); font-size: .86em; background: var(--tablero); padding: 1px 6px; border-radius: 6px; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  th, td { padding: 8px 12px 8px 0; text-align: left; vertical-align: top; border: 0; border-bottom: 1px solid var(--linea); }
  th { font-weight: 500; color: var(--tinta-2); background: none; }
  tr:last-child td { border-bottom: 0; }
  td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; }
  .kicker { font: 700 11px/1 var(--mono); text-transform: uppercase; letter-spacing: .18em; color: var(--tinta-3); margin: 0 0 10px; }
  .etiqueta-seccion { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .7px; color: var(--tinta-3); }
`;

/** Componentes comunes de las páginas de escritorio (navegación, chips, botones, KPIs, formularios). */
export const ESTILOS_COMPONENTES = `
  .nav { position: sticky; top: 0; z-index: 5; display: flex; gap: 6px; flex-wrap: wrap; align-items: center;
    margin: -28px -40px 26px; padding: 12px 40px; background: color-mix(in srgb, var(--fondo) 88%, transparent);
    backdrop-filter: blur(8px); border-bottom: 1px solid var(--linea); font-size: 14px; }
  .nav a { text-decoration: none; color: var(--tinta-2); padding: 5px 12px; border-radius: 999px; border: 1px solid transparent; font-weight: 500; }
  .nav a:hover { color: var(--tinta); background: var(--tablero); }
  .nav a[aria-current="page"] { color: var(--tinta); background: var(--superficie); border-color: var(--linea-fuerte); box-shadow: var(--sombra); }
  .nav-marca { font: 800 12px/1 var(--mono); letter-spacing: .2em; color: var(--tinta); margin-right: 10px; }
  .nav-demo { margin-left: auto; font: 700 10px/1 var(--mono); letter-spacing: .14em; text-transform: uppercase; color: var(--tinta-3); }
  .barra { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; padding: 10px 16px; border-radius: var(--radio-chico);
    margin: 14px 0 22px; border: 1px solid var(--linea); background: var(--superficie); font-size: 14px; }
  .barra.observacion { border-color: color-mix(in srgb, var(--aviso) 45%, var(--linea)); background: color-mix(in srgb, var(--aviso) 8%, var(--superficie)); }
  .barra.piloto { border-color: color-mix(in srgb, var(--acento) 45%, var(--linea)); background: color-mix(in srgb, var(--acento) 7%, var(--superficie)); }
  .barra .pausa { color: var(--error); font-weight: 600; }
  .chip { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; padding: 2px 9px; border-radius: 999px;
    white-space: nowrap; color: var(--tinta-2); background: var(--tablero); --c: var(--tinta-3); }
  .chip::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--c); }
  .chip.ok { --c: var(--ok); color: var(--ok); background: color-mix(in srgb, var(--ok) 13%, transparent); }
  .chip.alerta { --c: var(--aviso); color: var(--aviso); background: color-mix(in srgb, var(--aviso) 15%, transparent); }
  .chip.mal { --c: var(--error); color: var(--error); background: color-mix(in srgb, var(--error) 13%, transparent); }
  .chip.curso { --c: var(--acento); color: var(--acento); background: var(--acento-suave); }
  select, input, textarea, button { font: inherit; font-size: 14px; padding: 7px 11px; border-radius: var(--radio-chico);
    border: 1px solid var(--linea-fuerte); background: var(--superficie); color: var(--tinta); }
  input::placeholder, textarea::placeholder { color: var(--tinta-3); }
  button { cursor: pointer; font-weight: 600; transition: opacity .12s, border-color .12s; }
  button:hover { border-color: var(--tinta-3); }
  button:disabled { opacity: .5; cursor: default; }
  .primario { background: var(--tinta); color: var(--fondo); border-color: var(--tinta); }
  .primario:hover { opacity: .88; border-color: var(--tinta); }
  .peligro { background: var(--error); color: #fff; border-color: var(--error); }
  .peligro:hover { opacity: .9; border-color: var(--error); }
  .error { color: var(--error); font-weight: 600; font-size: 13.5px; }
  form.linea { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 10px; }
  details summary { cursor: pointer; font-weight: 600; }
  details[open] > summary { margin-bottom: 8px; }
  .grilla { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 14px; }
  dl.campos { display: grid; grid-template-columns: 190px 1fr; gap: 6px 16px; margin: 12px 0; font-size: 14px; }
  dl.campos dt { color: var(--tinta-2); }
  dl.campos dd { margin: 0; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 8px; }
  .kpi { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: 14px 16px; box-shadow: var(--sombra); }
  .kpi .rotulo { font-size: 13px; color: var(--tinta-2); }
  .kpi .valor { font: 700 30px/1.15 var(--mono); letter-spacing: -1px; font-variant-numeric: tabular-nums; margin: 6px 0 2px; }
  .kpi .valor small { font-size: 15px; font-weight: 400; color: var(--tinta-3); letter-spacing: 0; }
  .kpi .detalle { font-size: 12.5px; color: var(--tinta-2); }
  @media (max-width: 700px) { body { padding: 20px; } .nav { margin: -20px -20px 20px; padding: 10px 20px; } dl.campos { grid-template-columns: 1fr; } }
`;
