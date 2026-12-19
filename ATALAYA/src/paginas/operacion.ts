// Lo que comparten las páginas de operación: estilos, la barra con el modo y la pausa, el selector
// del actor (en el demo no hay cuentas: el servidor revisa el permiso del actor elegido; con
// Cloudflare Access el selector se cambia por quién entró, ver paginas/acceso.ts) y el formato de
// fechas en hora de Chile.

import {
  ACTORES,
  NOMBRE_ACTOR,
  NOMBRE_MODO,
  type ActorGobernanza,
  type EstadoGobernanza,
} from "../dominio/gobernanza.ts";
import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { scriptOperacion } from "./operacion-script.ts";

const ESTILOS_OPERACION = `
  ${ESTILOS}
  ${ESTILOS_COMPONENTES}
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

const NAV = [
  ["/", "Inicio"],
  ["/gobernanza", "Gobernanza"],
  ["/incidentes", "Incidentes"],
  ["/conversaciones", "Conversaciones"],
  ["/activacion", "Activación"],
  ["/proactivo", "Clima y mudanza"],
  ["/constructora", "Constructora"],
  ["/agenda", "Agenda"],
  ["/chat", "Chat"],
  ["/panel", "Panel"],
  ["/traza", "Traza"],
] as const;

/** La navegación superior: pastillas, con la página actual marcada. */
export function navegacion(actual: string): string {
  return `<nav class="nav"><span class="nav-marca" title="La postventa inmobiliaria que se anticipa">ATALAYA</span>${NAV.map(([href, t]) => `<a href="${href}"${href === actual ? ' aria-current="page"' : ""}>${t}</a>`).join("")}<span class="nav-demo">Datos ficticios</span></nav>`;
}

/** La barra de arriba: el modo, si hay pausa global, y el selector del actor. */
export function cabecera(
  titulo: string,
  inmobiliaria: string,
  g: EstadoGobernanza,
  pagina: string,
  actorPorDefecto: ActorGobernanza,
): string {
  const global = g.pausas.find((p) => p.alcance === "global");
  const opciones = ACTORES.map(
    (a) =>
      `<option value="${a}"${a === actorPorDefecto ? " selected" : ""}>${escapar(NOMBRE_ACTOR[a])}</option>`,
  ).join("");
  return `
  ${navegacion(`/${pagina}`)}
  <p class="kicker">${escapar(inmobiliaria)} · postventa</p>
  <h1>${escapar(titulo)}</h1>
  <div class="barra ${g.modo}">
    <strong>Modo ${escapar(g.modo)}</strong><span class="gris">${escapar(NOMBRE_MODO[g.modo])}</span>
    ${global ? `<span class="pausa">⏸ Pausa global: ${escapar(global.motivo)}</span>` : ""}
    <label id="actuar-como" style="margin-left:auto">Actuar como
      <select id="actor" data-pagina="${escapar(pagina)}">${opciones}</select></label>
  </div>`;
}

export function documento(
  titulo: string,
  inmobiliaria: string,
  estilos: string,
  cuerpo: string,
): string {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(titulo)} · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS_OPERACION}${estilos}</style></head>
<body>${cuerpo}
<script>${scriptOperacion()}</script>
</body></html>`;
}

/** Un formulario de acción: el script lo envía a `api` con el actor elegido. */
export function formulario(
  api: string,
  accion: string,
  contenido: string,
  campos: Record<string, unknown> = {},
  clase = "linea",
): string {
  return `<form class="${clase}" data-api="${escapar(api)}" data-accion="${escapar(accion)}" data-campos="${escapar(JSON.stringify(campos))}">${contenido}<span class="error"></span></form>`;
}
