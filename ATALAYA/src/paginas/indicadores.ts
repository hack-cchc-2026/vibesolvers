// La sección «Seguimiento» de /panel: latencia por tool y los indicadores con su período,
// numerador y denominador (src/dominio/indicadores.ts). Un costo dice si es medido, estimado o
// desconocido; lo que no tiene datos o no se puede medir aún lo dice en vez de mostrar un cero.

import type { Indicador, Indicadores, LatenciaTool } from "../dominio/indicadores.ts";
import type { TipoCosto } from "../dominio/traza.ts";
import { escapar } from "./comun.ts";

export const ESTILOS_INDICADORES = `
  .seguimiento > summary { cursor: pointer; list-style: none; display: flex; align-items: baseline; gap: 1rem; flex-wrap: wrap; }
  .seguimiento > summary::-webkit-details-marker { display: none; }
  .seguimiento > summary h2 { margin: 0; }
  .seguimiento > summary h2::after { content: " ▸"; font-size: .75em; color: var(--tinta-3); }
  .seguimiento[open] > summary { margin-bottom: 1rem; }
  .seguimiento[open] > summary h2::after { content: " ▾"; }
  .indicadores td { vertical-align: baseline; }
  .indicadores .resultado { font: 400 1.375rem/1.2 var(--display); letter-spacing: -.015em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .indicadores .sin-numero .resultado { font: 600 .9375rem/1.4 var(--texto); letter-spacing: 0; color: var(--tinta-2); }
  .indicadores .fraccion { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .indicadores .como { color: var(--tinta-2); font-size: .8125rem; max-width: 62ch; }
  .indicadores .motivos { margin: .375rem 0 0; padding-left: 1.125rem; }
  .tipo-costo { font-size: .78125rem; font-weight: 600; white-space: nowrap; }
  .tipo-costo.medido { color: var(--ok); }
  .tipo-costo.estimado { color: var(--aviso); }
  .tipo-costo.desconocido { color: var(--tinta-2); }
  @media (max-width: 700px) {
    .indicadores tr:first-child { display: none; }
    .indicadores tr { display: grid; grid-template-columns: 1fr auto; gap: .125rem 1rem; padding: .75rem 0; border-bottom: 1px solid var(--linea); }
    .indicadores tr:last-child { border-bottom: 0; }
    .indicadores td { padding: 0; border: 0; }
    .indicadores td:nth-child(1) { grid-column: 1; }
    .indicadores td:nth-child(2) { grid-column: 2; grid-row: 1; text-align: right; }
    .indicadores td:nth-child(3), .indicadores td:nth-child(4) { grid-column: 1 / -1; }
  }
`;

const ETIQUETA_COSTO: Record<TipoCosto, string> = {
  medido: "medido",
  estimado: "estimado",
  desconocido: "desconocido",
};

export function etiquetaCosto(tipo: TipoCosto): string {
  return `<span class="tipo-costo ${tipo}">${ETIQUETA_COSTO[tipo]}</span>`;
}

const usd = (n: number) =>
  `US$ ${n.toLocaleString("es-CL", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
const entero = (n: number) => n.toLocaleString("es-CL");
const ms = (n: number | null) => (n === null ? "—" : `${entero(Math.round(n))} ms`);

function valor(i: Indicador): string {
  if (i.estado === "sin_datos") return "sin datos";
  if (i.estado === "no_medible") return "no medible aún";
  if (i.valor === null) return "—";
  return i.unidad === "usd" ? usd(i.valor) : `${String(Math.round(i.valor * 100))}%`;
}

function fraccion(i: Indicador): string {
  if (i.numerador === null || i.denominador === null) return "";
  // Sin ningún costo registrado no se muestra «US$ 0»: sería presentar un desconocido como medido.
  const num =
    i.unidad !== "usd"
      ? entero(i.numerador)
      : i.tipo_costo === "desconocido"
        ? "sin costos registrados"
        : usd(i.numerador);
  return i.unidad === "usd"
    ? `${num} en ${entero(i.denominador)} casos`
    : `${num} de ${entero(i.denominador)}`;
}

function filaIndicador(i: Indicador): string {
  const motivos = i.motivos.length
    ? `<ul class="motivos">${i.motivos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>`
    : "";
  return `<tr class="${i.estado === "medido" ? "" : "sin-numero"}" data-indicador="${escapar(i.id)}">
    <td><b>${escapar(i.nombre)}</b>${i.tipo_costo ? `<br>${etiquetaCosto(i.tipo_costo)}` : ""}</td>
    <td class="resultado">${valor(i)}</td>
    <td class="fraccion">${fraccion(i)}</td>
    <td class="como">${escapar(i.detalle)}${motivos}</td></tr>`;
}

function filaLatencia(l: LatenciaTool): string {
  // «buscar_disponibilidad» → «Buscar disponibilidad».
  const accion = l.tool.charAt(0).toUpperCase() + l.tool.slice(1).replaceAll("_", " ");
  return `<tr><td>${escapar(accion)}</td><td class="n">${entero(l.intentos)}</td>
    <td class="n">${entero(l.errores)}</td><td class="n">${entero(l.reintentos)}</td>
    <td class="n"><b>${ms(l.mediana_ms)}</b></td><td class="n">${ms(l.p95_ms)}</td>
    <td class="n">${ms(l.espera_humana_mediana_ms)}</td></tr>`;
}

export function seccionIndicadores(ind: Indicadores): string {
  const tabla = ind.latencias.length
    ? `<div class="recuadro"><table>
        <tr><th>Acción del agente</th><th class="n">Intentos medidos</th><th class="n">Errores</th><th class="n">Repetidos</th><th class="n">Mediana</th><th class="n">95 % bajo</th><th class="n">Espera humana (mediana)</th></tr>
        ${ind.latencias.map(filaLatencia).join("")}
      </table></div>`
    : `<p class="gris">Sin intentos medidos en el período. Haz una <a href="/llamada?prueba">llamada de prueba</a> y aparecen aquí.</p>`;
  // Plegado: es para quien revisa el detalle, no para decidir de un vistazo.
  return `<details class="bloque seguimiento" id="seguimiento">
    <summary><h2>Seguimiento: tiempos, costos y calidad</h2><span class="etiqueta-seccion">${escapar(ind.periodo.texto)}</span></summary>
    <div class="recuadro indicadores"><table>
      <tr><th>Indicador</th><th>Resultado</th><th>Casos</th><th>Cómo se cuenta</th></tr>
      ${ind.indicadores.map(filaIndicador).join("")}
    </table></div>
    <h3>Tiempo de respuesta del agente</h3>
    ${tabla}
    <p class="nota">La mediana y el p95 incluyen los intentos fallidos y repetidos. Agendar incluye la espera del técnico al teléfono.</p>
  </details>`;
}
