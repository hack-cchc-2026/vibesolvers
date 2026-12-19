// El marco de las páginas de escritorio: el menú lateral con la firma, agrupado por lo que hace
// cada persona (operar, supervisar, administrar) y, aparte, los simuladores del demo. En el
// celular pasa a un menú desplegable, sin script (/panel no lleva ninguno). Dentro de la sala de
// demostración de / las páginas se abren en un iframe: ahí el menú se esconde (clase «incrustada»,
// que pone src/index.ts según el encabezado Sec-Fetch-Dest).

import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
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
      ["/manual", "Manual del propietario"],
    ],
  },
  {
    titulo: "Simuladores",
    enlaces: [
      ["/llamada", "Llamada del residente"],
      ["/tecnico", "Teléfono del técnico"],
    ],
  },
] as const;

const ESTILOS_MARCO = `
  .marco { display: grid; grid-template-columns: 15.5rem minmax(0, 1fr); min-height: 100vh; }
  .lateral { position: sticky; top: 0; height: 100vh; overflow-y: auto; display: flex; flex-direction: column; gap: 1.5rem;
    padding: 1.5rem 1rem 1.25rem; border-right: 1px solid var(--linea); background: var(--superficie-2); }
  .lateral-marca { display: block; padding: .25rem .625rem; text-decoration: none; border-radius: var(--radio-chico); width: fit-content; }
  .menu { display: grid; gap: 1.125rem; font-size: .9rem; }
  .menu-grupo { display: grid; gap: 1px; }
  .menu-grupo > span { font-size: .75rem; color: var(--tinta-3); padding: 0 .625rem .25rem; }
  .menu a { color: var(--tinta-2); text-decoration: none; padding: .34rem .625rem; border-radius: var(--radio-chico); font-weight: 500; }
  .menu a:hover { color: var(--tinta); background: var(--tablero); }
  .menu a[aria-current="page"] { color: var(--enlace); background: var(--acento-suave); font-weight: 600; }
  .lateral-pie { margin-top: auto; padding: .75rem .625rem 0; border-top: 1px solid var(--linea); font-size: .8125rem; color: var(--tinta-2); }
  .lateral-pie b { display: block; color: var(--tinta); }
  .barra-movil { display: none; }
  .lienzo { padding: 2rem 2.5rem 4rem; max-width: 80rem; width: 100%; min-width: 0; }
  .lienzo.ancho { max-width: none; }
  .cabeza { display: flex; gap: 1rem 2rem; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; margin-bottom: 1.5rem; }
  .cabeza > div:first-child { flex: 1 1 24rem; min-width: 0; }
  .cabeza .sub { margin-bottom: 0; }
  .saltar { position: absolute; left: -999px; top: .5rem; background: var(--accion); color: var(--accion-tinta); padding: .5rem 1rem; border-radius: var(--radio-chico); z-index: 50; }
  .saltar:focus { left: .5rem; }
  @media (max-width: 1000px) {
    .marco { display: block; }
    .lateral { display: none; }
    .barra-movil { display: flex; align-items: center; justify-content: space-between; padding: .75rem 1.25rem; border-bottom: 1px solid var(--linea); background: var(--fondo); position: sticky; top: 0; z-index: 20; }
    .barra-movil details { position: static; }
    .barra-movil summary { list-style: none; padding: .4rem .875rem; border: 1px solid var(--linea-fuerte); border-radius: var(--radio-chico); font-size: .875rem; margin: 0; }
    .barra-movil summary::-webkit-details-marker { display: none; }
    .barra-movil details[open] .menu { position: absolute; left: 0; right: 0; top: 100%; background: var(--superficie); border-bottom: 1px solid var(--linea-fuerte);
      padding: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); max-height: 80vh; overflow-y: auto; }
    .menu a { padding: .55rem .625rem; }
    .lienzo { padding: 1.5rem 1.25rem 3rem; }
  }
  .incrustada .lateral, .incrustada .barra-movil, .incrustada .saltar { display: none; }
  .incrustada .marco { display: block; }
  .incrustada .lienzo { padding: 1.25rem 1.5rem 2.5rem; max-width: none; }
  .incrustada h1 { font-size: 1.5rem; }
  @media print { .lateral, .barra-movil { display: none; } .marco { display: block; } }
`;

/** El menú con la página actual marcada. */
function menu(actual: string): string {
  const enlace = ([href, texto]: readonly [string, string]) =>
    `<a href="${href}"${href === actual ? ' aria-current="page"' : ""}>${texto}</a>`;
  const grupos = SECCIONES.map(
    (s) =>
      `<div class="menu-grupo"><span>${s.titulo}</span>${s.enlaces.map(enlace).join("")}</div>`,
  ).join("");
  return `<nav class="menu" aria-label="Páginas"><div class="menu-grupo">${enlace(["/", "Inicio y demostración"])}</div>${grupos}</nav>`;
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
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`${m.titulo} · ${m.inmobiliaria}`, `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_MARCO}${m.estilos ?? ""}`, m.cabeza)}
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
</div>${m.script ? `\n<script>${m.script}</script>` : ""}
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
