// Lo que comparten las páginas de operación: el encabezado con el modo y la pausa, el selector
// del actor (en el demo no hay cuentas: el servidor revisa el permiso del actor elegido; con
// Cloudflare Access el selector se cambia por quién entró, ver paginas/acceso.ts) y el formato de
// fechas en hora de Chile. El menú y el marco están en marco.ts.

import {
  ACTORES,
  NOMBRE_ACTOR,
  NOMBRE_MODO,
  type ActorGobernanza,
  type EstadoGobernanza,
} from "../dominio/gobernanza.ts";
import type { Tarea } from "../dominio/tareas.ts";
import { escapar } from "./comun.ts";
import { encabezado, paginaConMarco } from "./marco.ts";
import { scriptOperacion } from "./operacion-script.ts";

const ESTILOS_OPERACION = `
  .control { display: grid; gap: .5rem; justify-items: end; font-size: .84375rem; }
  .control .modo { display: inline-flex; align-items: center; gap: .5rem; color: var(--tinta-2); }
  .control label { display: inline-flex; align-items: center; gap: .5rem; color: var(--tinta-2); }
  .control select { padding-block: .375rem; }
  .pausa-global { display: flex; gap: .75rem; align-items: baseline; flex-wrap: wrap; border: 1px solid color-mix(in srgb, var(--error) 45%, var(--linea)); background: color-mix(in srgb, var(--error) 7%, var(--superficie));
    border-radius: var(--radio-chico); padding: .625rem 1rem; margin-bottom: 1.25rem; font-size: .9rem; }
  .pausa-global b { color: var(--error); }
  .seccion { margin-top: 2.75rem; scroll-margin-top: 1.5rem; }
  .seccion-cabeza { display: flex; align-items: baseline; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
  .seccion-cabeza h2 { margin: 0; font-size: 1.5rem; }
  .ayuda { font-size: .8125rem; color: var(--tinta-3); }
  .ayuda summary { cursor: pointer; list-style: none; }
  .ayuda summary::-webkit-details-marker { display: none; }
  .ayuda summary:hover, .ayuda[open] summary { color: var(--enlace); }
  .ayuda p { margin: .375rem 0 0; max-width: 64ch; color: var(--tinta-2); font-size: .875rem; }
  .ayuda[open] { flex-basis: 100%; }
  .topes-plegados summary { cursor: pointer; width: fit-content; font-size: .875rem; color: var(--enlace); }
  .topes-plegados[open] summary { margin-bottom: .75rem; }
  .recuadro { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: .375rem 1.25rem; overflow-x: auto; }
  .recuadro tr:last-child > td { border-bottom: 0; }
  .atencion { list-style: none; margin: 0 0 2rem; padding: 0 1.25rem; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); }
  .atencion li { display: grid; grid-template-columns: minmax(8.5rem, auto) minmax(0, 1fr) auto; gap: .375rem 1rem; align-items: center; padding: .75rem 0; border-top: 1px solid var(--linea); }
  .atencion li:first-child { border-top: 0; }
  .atencion .chip { justify-self: start; }
  .atencion small { display: block; font-size: .84375rem; color: var(--tinta-2); }
  .al-dia { display: flex; gap: .75rem; align-items: center; flex-wrap: wrap; margin: 0 0 2rem; color: var(--tinta-2); }
  .expediente { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: 1.25rem 1.5rem; margin-bottom: 1.25rem; scroll-margin-top: 1.5rem; }
  .expediente:target { border-color: var(--acento); }
  .expediente > header { display: flex; gap: .25rem .875rem; align-items: baseline; flex-wrap: wrap; }
  .expediente > header h2 { margin: 0; font-size: 1.25rem; }
  .expediente > header .cuando { margin-left: auto; font-size: .84375rem; color: var(--tinta-2); }
  .expediente h3 { margin: 1.375rem 0 .25rem; font-size: 1rem; }
  .expediente h3 + .gris { margin: 0 0 .75rem; }
  .expediente > details { margin-top: .875rem; }
  .estado-general { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 1.25rem 2rem; margin: 0 0 .5rem; padding-bottom: 1.5rem; border-bottom: 1px solid var(--linea); }
  .estado-general dt { font-size: .8125rem; color: var(--tinta-2); }
  .estado-general dd { margin: .125rem 0 0; font: 500 1.25rem/1.3 var(--display); letter-spacing: -.015em; }
  .estado-general small { display: block; font: 400 .8125rem/1.45 var(--texto); letter-spacing: 0; color: var(--tinta-2); margin-top: .125rem; }
  .linea-tiempo { list-style: none; margin: 0; padding: 0; font-size: .875rem; }
  .linea-tiempo li { display: grid; grid-template-columns: 10.5rem 11rem minmax(0, 1fr); gap: 0 1rem; padding: .4375rem 0; border-top: 1px solid var(--linea); }
  .linea-tiempo time, .linea-tiempo .quien { color: var(--tinta-2); }
  .pasos-pendientes { margin: 1rem 0 0; padding: .75rem 1rem; list-style: none; background: var(--tablero); border-radius: var(--radio-chico); font-size: .9rem; }
  .pasos-pendientes li + li { margin-top: .5rem; }
  .pasos-pendientes small { display: block; font-size: .8125rem; color: var(--tinta-2); }
  .plegable > summary { display: flex; gap: .25rem .75rem; flex-wrap: wrap; align-items: center; list-style: none; }
  .plegable > summary::-webkit-details-marker { display: none; }
  .plegable > summary::before { content: ""; width: .4rem; height: .4rem; flex: none; border: solid var(--tinta-3); border-width: 0 2px 2px 0; transform: rotate(-45deg); transition: transform .15s; }
  .plegable[open] > summary::before { transform: rotate(45deg); }
  .prueba-demo { margin-top: 2.75rem; border-top: 1px solid var(--linea); padding-top: 1.25rem; }
  .prueba-demo > summary { font: 500 1.0625rem/1.3 var(--display); }
  .incrustada .prueba-demo { display: none; }
  .incrustada .cabeza { margin-bottom: 1rem; }
  .incrustada .cabeza .sub { display: none; }
  .incrustada .control { display: flex; flex-wrap: wrap; align-items: center; gap: .375rem 1rem; }
  @media (max-width: 700px) {
    .control { justify-items: start; }
    .seccion { margin-top: 2.25rem; }
    .expediente { padding: 1rem; }
    .expediente > header .cuando { margin-left: 0; width: 100%; }
    .atencion { padding: 0 1rem; }
    .atencion li { grid-template-columns: minmax(0, 1fr) auto; }
    .atencion li > .chip { grid-column: 1 / -1; }
    .recuadro { padding: .25rem 1rem; }
    .linea-tiempo li { grid-template-columns: 1fr 1fr; }
    .linea-tiempo li > :last-child { grid-column: 1 / -1; }
  }
`;

export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ROTULO_MODO = {
  demo: "Modo demo",
  observacion: "Modo observación",
  piloto: "Modo piloto",
  produccion: "Producción",
} as const;
const CHIP_MODO = { demo: "curso", observacion: "alerta", piloto: "ok", produccion: "ok" } as const;
const LINEA_MODO = {
  demo: "Datos ficticios",
  observacion: "Nada sale a terceros",
  piloto: "Salidas con límites por edificio",
  produccion: "Datos propios en D1",
} as const;

/**
 * El encabezado de las páginas de operación: título, para qué sirve, el modo vigente y el
 * selector del actor. Con pausa global, un aviso a todo el ancho con el motivo.
 */
export function cabecera(
  titulo: string,
  descripcion: string,
  g: EstadoGobernanza,
  pagina: string,
  actorPorDefecto: ActorGobernanza,
): string {
  const global = g.pausas.find((p) => p.alcance === "global");
  const opciones = ACTORES.map(
    (a) =>
      `<option value="${a}"${a === actorPorDefecto ? " selected" : ""}>${escapar(NOMBRE_ACTOR[a])}</option>`,
  ).join("");
  const lado = `<div class="control">
    <span class="modo" title="${escapar(NOMBRE_MODO[g.modo])}"><span class="chip ${CHIP_MODO[g.modo]}">${ROTULO_MODO[g.modo]}</span>${LINEA_MODO[g.modo]}</span>
    <label id="actuar-como">Actuar como
      <select id="actor" data-pagina="${escapar(pagina)}">${opciones}</select></label>
  </div>`;
  return `${encabezado(titulo, descripcion, lado)}
  ${global ? `<div class="pausa-global" role="status"><b>Pausa global activa</b><span>${escapar(global.motivo)}. Las salidas quedan retenidas hasta reanudar en <a href="/gobernanza">Gobernanza</a>.</span></div>` : ""}`;
}

/** El estado de un vistazo: rótulo, valor y un detalle que lo explica (ya escapados). */
export function estadoGeneral(datos: readonly (readonly [string, string, string])[]): string {
  return `<dl class="estado-general">${datos
    .map(
      ([rotulo, valor, detalle]) =>
        `<div><dt>${rotulo}</dt><dd>${valor}<small>${detalle}</small></dd></div>`,
    )
    .join("")}</dl>`;
}

/**
 * Una sección de la página: título y contenido. La línea que la explica (`sub`) va plegada en
 * «¿Qué es esto?», para que la pantalla muestre primero lo que hay que hacer.
 */
export function seccion(id: string, titulo: string, sub: string, cuerpo: string): string {
  const ayuda = sub
    ? `<details class="ayuda"><summary>¿Qué es esto?</summary><p>${sub}</p></details>`
    : "";
  return `<section class="seccion" id="${id}"><div class="seccion-cabeza"><h2>${titulo}</h2>${ayuda}</div>${cuerpo}</section>`;
}

export interface Pendiente {
  chip: string;
  clase: "alerta" | "mal" | "curso";
  /** Texto ya escapado. */
  texto: string;
  detalle?: string;
  href: string;
  enlace: string;
}

/** Lo que espera a una persona, primero en la página. Sin pendientes lo dice. */
export function porAtender(lista: readonly Pendiente[], alDia: string): string {
  if (!lista.length)
    return `<p class="al-dia"><span class="chip ok">Al día</span> ${escapar(alDia)}</p>`;
  return `<ul class="atencion" aria-label="Requiere tu atención">${lista
    .map(
      (p) =>
        `<li><span class="chip ${p.clase}">${p.chip}</span><span>${p.texto}${p.detalle ? `<small>${p.detalle}</small>` : ""}</span><a class="boton" href="${escapar(p.href)}">${p.enlace}</a></li>`,
    )
    .join("")}</ul>`;
}

const NOMBRES: Readonly<Partial<Record<string, string>>> = {
  ...NOMBRE_ACTOR,
  sistema: "Sistema",
  regla: "Regla automática",
};

/** El nombre para mostrar de un actor; lo que no es un actor conocido queda como viene. */
export const nombreActor = (actor: string): string => NOMBRES[actor] ?? actor;

/** El historial de un caso, lo más reciente primero. */
export function historial(
  pasos: readonly { hora: string; actor: string; detalle: string }[],
): string {
  return `<details><summary>Historial (${String(pasos.length)})</summary><ol class="linea-tiempo">${[
    ...pasos,
  ]
    .reverse()
    .map(
      (p) =>
        `<li><time>${fechaCorta(p.hora)}</time><span class="quien">${escapar(nombreActor(p.actor))}</span><span>${escapar(p.detalle)}</span></li>`,
    )
    .join("")}</ol></details>`;
}

/** Los seguimientos abiertos de un caso, con su responsable y su plazo. */
export function pasosPendientes(tareas: readonly Tarea[]): string {
  if (!tareas.length) return "";
  return `<ul class="pasos-pendientes" aria-label="Siguiente paso">${tareas
    .map(
      (t) =>
        `<li>${escapar(t.siguiente_paso)}<small>${escapar(nombreActor(t.responsable))}, vence ${fechaCorta(t.vence)}</small></li>`,
    )
    .join("")}</ul>`;
}

/** Una página de operación: el marco con el menú y el script que envía los formularios. */
export function documento(
  titulo: string,
  inmobiliaria: string,
  ruta: string,
  estilos: string,
  cuerpo: string,
): string {
  return paginaConMarco({
    titulo,
    inmobiliaria,
    ruta,
    estilos: `${ESTILOS_OPERACION}${estilos}`,
    cuerpo,
    script: scriptOperacion(),
  });
}

/** Un formulario de acción: el script lo envía a `api` con el actor elegido. */
export function formulario(
  api: string,
  accion: string,
  contenido: string,
  campos: Record<string, unknown> = {},
  clase = "linea",
): string {
  return `<form class="${clase}" data-api="${escapar(api)}" data-accion="${escapar(accion)}" data-campos="${escapar(JSON.stringify(campos))}">${contenido}<span class="error" role="alert"></span></form>`;
}
