// /panel: por ahora solo la fila de las cuatro cifras, con «~» en vez de un número. El panel de
// observación y de resultados llegará con los datos reales de la operación; hasta entonces la
// página no muestra nada inventado.

import { escapar } from "./comun.ts";
import { paginaConMarco } from "./marco.ts";

const CIFRAS = ["Reclamos", "Resueltos en la llamada", "Acierto del agente", "Pendientes vencidos"];

export const BAJADA =
  "Aquí irá el panel de observación y de resultados, con los datos reales de la operación.";

const kpi = (rotulo: string) =>
  `<div class="kpi"><span class="rotulo">${escapar(rotulo)}</span><span class="valor">~</span></div>`;

export function paginaPanel(inmobiliaria: string): string {
  return paginaConMarco({
    titulo: "Panel de postventa",
    inmobiliaria,
    ruta: "/panel",
    // Las «~» quedan a la misma altura aunque un rótulo ocupe dos líneas.
    estilos: ".kpi .valor { margin-top: auto; padding-top: 1.5rem; }",
    cuerpo: `<header class="cabeza"><div><h1>Panel de postventa</h1></div></header>
<div class="kpis">${CIFRAS.map(kpi).join("")}</div>
<p class="sub">${BAJADA}</p>`,
  });
}
