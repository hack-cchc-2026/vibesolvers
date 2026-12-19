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
  @media (max-width: 700px) { .control { justify-items: start; } }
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

const CHIP_MODO = { demo: "curso", observacion: "alerta", piloto: "ok" } as const;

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
    <span class="modo" title="${escapar(NOMBRE_MODO[g.modo])}"><span class="chip ${CHIP_MODO[g.modo]}">Modo ${escapar(g.modo)}</span>${g.modo === "demo" ? "Datos ficticios" : g.modo === "observacion" ? "Nada sale a terceros" : "Salidas con límites por edificio"}</span>
    <label id="actuar-como">Actuar como
      <select id="actor" data-pagina="${escapar(pagina)}">${opciones}</select></label>
  </div>`;
  return `${encabezado(titulo, descripcion, lado)}
  ${global ? `<div class="pausa-global" role="status"><b>Pausa global activa</b><span>${escapar(global.motivo)}. Las salidas quedan retenidas hasta reanudar en <a href="/gobernanza">Gobernanza</a>.</span></div>` : ""}`;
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
