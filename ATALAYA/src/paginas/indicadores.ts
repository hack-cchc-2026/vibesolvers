// La sección «Seguimiento» de /panel: latencia por tool y los indicadores con su período,
// numerador y denominador (src/dominio/indicadores.ts). Un costo dice si es medido, estimado o
// desconocido; lo que no tiene datos o no se puede medir aún lo dice en vez de mostrar un cero.

import type { Indicador, Indicadores, LatenciaTool } from "../dominio/indicadores.ts";
import type { TipoCosto } from "../dominio/traza.ts";
import { escapar } from "./comun.ts";

export const ESTILOS_INDICADORES = `
  .kpis.seguimiento { margin-bottom: 18px; }
  .kpi .fraccion { font: 12.5px var(--mono); color: var(--tinta-2); }
  .kpi.sin-numero .valor { font-size: 18px; color: var(--tinta-3); letter-spacing: 0; }
  .kpi .motivos { margin: 6px 0 0; padding-left: 16px; font-size: 12px; color: var(--tinta-2); }
  .tipo-costo { font: 600 10.5px/1 var(--texto); text-transform: uppercase; letter-spacing: .6px; }
  .tipo-costo.medido { color: var(--ok); }
  .tipo-costo.estimado { color: var(--aviso); }
  .tipo-costo.desconocido { color: var(--tinta-3); }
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
  return `<div class="fraccion">${num} / ${entero(i.denominador)}</div>`;
}

function tarjeta(i: Indicador): string {
  const motivos = i.motivos.length
    ? `<ul class="motivos">${i.motivos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>`
    : "";
  return `<div class="kpi${i.estado === "medido" ? "" : " sin-numero"}" data-indicador="${escapar(i.id)}">
    <div class="rotulo">${escapar(i.nombre)}${i.tipo_costo ? ` · ${etiquetaCosto(i.tipo_costo)}` : ""}</div>
    <div class="valor">${valor(i)}</div>
    ${fraccion(i)}
    <div class="detalle">${escapar(i.detalle)}</div>
    ${motivos}
  </div>`;
}

function filaLatencia(l: LatenciaTool): string {
  return `<tr><td><code>${escapar(l.tool)}</code></td><td class="n">${entero(l.intentos)}</td>
    <td class="n">${entero(l.errores)}</td><td class="n">${entero(l.reintentos)}</td>
    <td class="n"><b>${ms(l.mediana_ms)}</b></td><td class="n">${ms(l.p95_ms)}</td>
    <td class="n">${ms(l.espera_humana_mediana_ms)}</td></tr>`;
}

export function seccionIndicadores(ind: Indicadores): string {
  const tabla = ind.latencias.length
    ? `<div class="tabla"><table>
        <tr><th>Tool</th><th class="n">Intentos medidos</th><th class="n">Errores</th><th class="n">Repetidos</th><th class="n">Mediana</th><th class="n">p95</th><th class="n">Espera humana (mediana)</th></tr>
        ${ind.latencias.map(filaLatencia).join("")}
      </table></div>`
    : `<p class="gris">Sin intentos medidos en el período. Haz una <a href="/llamada?prueba">llamada de prueba</a> y aparecen aquí.</p>`;
  return `<section class="seccion" id="seguimiento">
    <header><h2>Seguimiento: tiempos, costos y calidad</h2><span class="etiqueta-seccion">${escapar(ind.periodo.texto)}</span></header>
    <div class="kpis seguimiento">${ind.indicadores.map(tarjeta).join("")}</div>
    <h3>Latencia por tool</h3>
    ${tabla}
    <p class="gris">La mediana y el p95 (rango más cercano) se calculan sobre los intentos medidos del período, también los fallidos y los repetidos; la duración de agendar_visita incluye la espera del técnico, que se muestra aparte. En Cloudflare el reloj del Worker avanza solo con la entrada y salida, así que un intento sin E/S externa puede marcar 0 ms. Reglas en src/dominio/indicadores.ts.</p>
  </section>`;
}
