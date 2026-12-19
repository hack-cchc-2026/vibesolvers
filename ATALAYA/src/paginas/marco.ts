// El marco de las páginas de escritorio: el menú lateral con la firma, agrupado por lo que hace
// cada persona del equipo que contrata el servicio (operar, supervisar, administrar). Los
// simuladores del demo (/llamada, /tecnico) no van en el menú. Las páginas de Operación llevan la
// flecha del agente (agente-script.ts). En el celular pasa a un menú
// desplegable, sin script (/panel no lleva ninguno). Si una página se abre dentro de un iframe, el
// menú se esconde (clase «incrustada», que pone src/index.ts según el encabezado Sec-Fetch-Dest).

import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESTILOS_AGENTE, scriptAgente } from "./agente-script.ts";
import { CABEZA_MARCA, firma, LEMA } from "./marca.ts";

const SECCIONES = [
  {
    titulo: "Operación",
    enlaces: [
      ["/agenda", "Agenda"],
      ["/incidentes", "Incidentes"],
      ["/constructora", "Constructora"],
      ["/chat", "Chat"],
      ["/cierre", "Cierre de visitas"],
      ["/proactivo", "Clima y mudanza"],
      ["/manual", "Manual del propietario"],
    ],
  },
  {
    titulo: "Supervisión",
    enlaces: [
      ["/panel", "Panel"],
      ["/traza", "Traza"],
      ["/conversaciones", "Conversaciones"],
    ],
  },
  {
    titulo: "Administración",
    enlaces: [
      ["/gobernanza", "Gobernanza"],
      ["/activacion", "Activación"],
    ],
  },
] as const;

/** Las rutas del grupo Operación: donde trabaja el agente y se ve su flecha. */
const OPERACION = new Set<string>(SECCIONES[0].enlaces.map(([href]) => href));

const ESTILOS_MARCO = `
  .marco { display: grid; grid-template-columns: 15rem minmax(0, 1fr); min-height: 100vh; }
  .lateral { position: sticky; top: 0; height: 100vh; overflow-y: auto; display: flex; flex-direction: column; gap: 2rem;
    padding: 1.5rem 1.5rem 1.25rem 1.75rem; border-right: 1px solid var(--linea); background: var(--fondo); }
  .lateral-marca { display: block; text-decoration: none; width: fit-content; }
  .menu { display: grid; gap: 1.5rem; font-size: .875rem; }
  .menu-grupo { display: grid; }
  .menu-grupo > span { justify-self: start; font: 400 .625rem/1.4 var(--mono); text-transform: uppercase; letter-spacing: .04em; color: var(--fondo); background: var(--tinta); padding: .1875rem .5rem; margin-bottom: .5rem; }
  .menu-grupo > span::before { content: ":: "; }
  .menu a { display: flex; justify-content: space-between; align-items: center; color: var(--tinta-2); text-decoration: none; padding: .5rem 0; border-bottom: 1px solid var(--linea); }
  .menu a:hover { color: var(--tinta); }
  .menu a[aria-current="page"] { color: var(--tinta); }
  .menu a[aria-current="page"]::after { content: ""; width: 7px; height: 7px; background: var(--acento); }
  .lateral-pie { margin-top: auto; padding: 0; font: 400 .6875rem/1.6 var(--mono); text-transform: uppercase; color: var(--tinta-2); }
  .lateral-pie b { display: block; font-weight: 400; color: var(--tinta); }
  .barra-movil { display: none; }
  .lienzo { padding: 1.75rem 2.5rem 4.5rem; max-width: 80rem; width: 100%; min-width: 0; }
  .lienzo.ancho { max-width: none; }
  .cabeza { display: flex; gap: 1rem 2rem; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; margin: 0 -2.5rem 2rem; padding: 0 2.5rem 1.75rem;
    background-image: linear-gradient(var(--fondo), var(--fondo)), var(--puntos); background-size: 100% calc(100% - 1.25rem), 5px 5px; background-repeat: no-repeat, repeat; background-position: top, bottom; }
  .cabeza > div:first-child { flex: 1 1 24rem; min-width: 0; }
  .cabeza .sub { margin-bottom: 1.25rem; }
  .saltar { position: absolute; left: -999px; top: .5rem; background: var(--accion); color: var(--accion-tinta); padding: .5rem 1rem; z-index: 50; }
  .saltar:focus { left: .5rem; }
  @media (max-width: 1000px) {
    .marco { display: block; }
    .lateral { display: none; }
    .barra-movil { display: flex; align-items: center; justify-content: space-between; padding: .75rem 1.25rem; border-bottom: 1px solid var(--linea); background: var(--fondo); position: sticky; top: 0; z-index: 20; }
    .barra-movil details { position: static; }
    .barra-movil summary { list-style: none; padding: .4rem .875rem; border: 1px solid var(--linea-fuerte); font-size: .8125rem; margin: 0; }
    .barra-movil summary::-webkit-details-marker { display: none; }
    .barra-movil details[open] .menu { position: absolute; left: 0; right: 0; top: 100%; background: var(--fondo); border-bottom: 1px solid var(--linea-fuerte);
      padding: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 1.25rem 2rem; max-height: 80vh; overflow-y: auto; }
    .lienzo { padding: 1.5rem 1.25rem 3rem; }
    .cabeza { margin-inline: -1.25rem; padding-inline: 1.25rem; }
  }
  .incrustada .lateral, .incrustada .barra-movil, .incrustada .saltar { display: none; }
  .incrustada .marco { display: block; }
  .incrustada .lienzo { padding: 1.25rem 1.5rem 2.5rem; max-width: none; }
  .incrustada .cabeza { margin-inline: -1.5rem; padding-inline: 1.5rem; }
  .incrustada h1 { font-size: 2rem; }
  @media print { .lateral, .barra-movil { display: none; } .marco { display: block; } }
`;

/** El menú con la página actual marcada. */
function menu(actual: string): string {
  const enlace = ([href, texto]: readonly [string, string]) =>
    `<a href="${href}" data-agente="menu:${href}"${href === actual ? ' aria-current="page"' : ""}>${texto}</a>`;
  const grupos = SECCIONES.map(
    (s) =>
      `<div class="menu-grupo"><span>${s.titulo}</span>${s.enlaces.map(enlace).join("")}</div>`,
  ).join("");
  return `<nav class="menu" aria-label="Páginas"><div class="menu-grupo">${enlace(["/", "Inicio"])}</div>${grupos}</nav>`;
}

/**
 * El <head> común: título, marca y estilos. Lo usan también las páginas sin menú. `extra` va antes
 * de la marca porque el navegador toma el primer theme-color que calza (los teléfonos usan Noche).
 */
export function cabezaHtml(titulo: string, estilos: string, extra = ""): string {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapar(titulo)}</title>
${extra}${CABEZA_MARCA}
<style>${estilos}</style>`;
}

export interface Marco {
  /** El título de la pestaña; se le agrega la inmobiliaria. */
  titulo: string;
  inmobiliaria: string;
  /** La ruta de la página, para marcarla en el menú: «/incidentes». */
  ruta: string;
  estilos?: string;
  cuerpo: string;
  /** El script del navegador, si la página lo necesita. */
  script?: string;
  /** Etiquetas extra para el <head> (p. ej. la recarga automática del panel). */
  cabeza?: string;
  /** Sin tope de ancho: tableros y vistas a pantalla completa. */
  ancho?: boolean;
}

/** Una página completa con el menú lateral. */
export function paginaConMarco(m: Marco): string {
  const navegacion = menu(m.ruta);
  // En las páginas de operación se ve la flecha del agente (agente-script.ts).
  const conAgente = OPERACION.has(m.ruta);
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`${m.titulo} · ${m.inmobiliaria}`, `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_MARCO}${conAgente ? ESTILOS_AGENTE : ""}${m.estilos ?? ""}`, m.cabeza)}
</head>
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
<div class="barra-movil"><a href="/" title="${LEMA}">${firma(140)}</a><details><summary>Menú</summary>${navegacion}</details></div>
<div class="marco">
  <aside class="lateral">
    <a class="lateral-marca" href="/" title="${LEMA}">${firma(152)}</a>
    ${navegacion}
    <p class="lateral-pie"><b>${escapar(m.inmobiliaria)}</b>Postventa</p>
  </aside>
  <main id="contenido" class="lienzo${m.ancho ? " ancho" : ""}">
${m.cuerpo}
  </main>
</div>${m.script ? `\n<script>${m.script}</script>` : ""}${conAgente ? `\n<script>${scriptAgente()}</script>` : ""}
</body>
</html>`;
}

/** El encabezado de una página: qué es, para qué sirve y, a la derecha, lo que la acompaña. */
export function encabezado(titulo: string, descripcion: string, lado = ""): string {
  return `<header class="cabeza"><div><h1>${escapar(titulo)}</h1><p class="sub">${descripcion}</p></div>${lado}</header>`;
}

/** Un estado vacío: qué falta y qué hacer para que aparezca algo. */
export function sinDatos(titulo: string, detalle: string, accion = ""): string {
  return `<div class="sin-datos"><b>${escapar(titulo)}</b><p>${detalle}</p>${accion}</div>`;
}
