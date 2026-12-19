// Lo que comparten las páginas de operación: estilos, la barra con el modo y la pausa, el selector
// del actor (en el demo no hay cuentas: el servidor revisa el permiso del actor elegido) y el
// formato de fechas en hora de Chile.

import {
  ACTORES,
  NOMBRE_ACTOR,
  NOMBRE_MODO,
  type ActorGobernanza,
  type EstadoGobernanza,
} from "../dominio/gobernanza.ts";
import { ESTILOS, escapar } from "./comun.ts";
import { scriptOperacion } from "./operacion-script.ts";

const ESTILOS_OPERACION = `
  ${ESTILOS}
  .nav { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; margin-bottom: 14px; }
  .barra { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; padding: 10px 14px; border-radius: 10px; margin-bottom: 16px; border: 1px solid var(--borde); background: var(--suave); }
  .barra.observacion { border-color: #f59e0b; background: #f59e0b1a; }
  .barra.piloto { border-color: #2563eb; background: #2563eb1a; }
  .barra .pausa { color: #dc2626; font-weight: 700; }
  .chip { font-size: 12px; font-weight: 600; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--borde); white-space: nowrap; }
  .chip.ok { background: #16a34a26; border-color: #16a34a; }
  .chip.alerta { background: #f59e0b26; border-color: #f59e0b; }
  .chip.mal { background: #ef444426; border-color: #ef4444; }
  table { border-collapse: collapse; width: 100%; font-size: 13.5px; }
  th, td { border: 1px solid var(--borde); padding: 5px 8px; text-align: left; vertical-align: top; }
  th { background: var(--suave); }
  .gris { opacity: .7; font-size: 13.5px; }
  form.linea { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
  select, input, textarea, button { font: inherit; padding: 5px 9px; border-radius: 8px; border: 1px solid var(--borde); background: var(--suave); color: inherit; }
  button { cursor: pointer; }
  .primario { background: #16a34a; color: #fff; border-color: #16a34a; font-weight: 600; }
  .peligro { background: #dc2626; color: #fff; border-color: #dc2626; font-weight: 600; }
  .error { color: #dc2626; font-weight: 600; }
  details summary { cursor: pointer; font-weight: 600; }
  .grilla { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 14px; }
  dl.campos { display: grid; grid-template-columns: 150px 1fr; gap: 3px 12px; margin: 8px 0; font-size: 13.5px; }
  dl.campos dt { font-weight: 600; opacity: .8; }
  dl.campos dd { margin: 0; }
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
  ["/constructora", "Constructora"],
  ["/agenda", "Agenda"],
  ["/panel", "Panel"],
  ["/traza", "Traza"],
] as const;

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
  <div class="nav">${NAV.map(([href, t]) => `<a href="${href}">${t}</a>`).join("")}</div>
  <h1>${escapar(titulo)}</h1>
  <p class="sub">${escapar(inmobiliaria)} · datos ficticios del demo</p>
  <div class="barra ${g.modo}">
    <strong>Modo ${escapar(g.modo)}</strong><span class="gris">${escapar(NOMBRE_MODO[g.modo])}</span>
    ${global ? `<span class="pausa">⏸ Pausa global: ${escapar(global.motivo)}</span>` : ""}
    <label style="margin-left:auto">Actuar como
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
