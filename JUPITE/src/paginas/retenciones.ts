// La sección «Retenciones y decisiones» de /panel: la plata. Por subcontratista, qué hacer con su
// retención y por qué (src/dominio/retenciones.ts), y el detalle por proyecto: contrato,
// retención, cuándo se libera, reclamos, confirmados en /cierre y costo imputable. HTML simple,
// sin scripts, legible en un proyector.

import { clp, type EstadoContrato, type Retenciones } from "../dominio/retenciones.ts";
import { escapar } from "./comun.ts";

export const ESTILOS_RETENCIONES = `
  .retenciones { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: 20px 24px; margin: 22px 0 16px; box-shadow: var(--sombra); }
  .retenciones h2 { margin-top: 0; }
  .retenciones .lema { font-size: 15px; color: var(--tinta-2); margin: 0 0 14px; }
  .retenciones .alerta { margin-bottom: 8px; }
  .retenciones .cifras { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 18px; }
  .retenciones .cifra { background: var(--tablero); border-radius: var(--radio-chico); padding: 12px 14px; }
  .retenciones .cifra b { display: block; font: 700 21px/1.2 var(--mono); letter-spacing: -.5px; font-variant-numeric: tabular-nums; }
  .retenciones .cifra span { font-size: 12.5px; color: var(--tinta-2); }
  .retenciones .alerta.retener { --color: var(--aviso); }
  .retenciones .alerta.retener_y_cobrar, .retenciones .alerta.cobrar { --color: var(--error); }
  .retenciones .alerta.liberar { --color: var(--ok); }
  .retenciones .alerta.nada { --color: var(--tinta-3); }
  .retenciones .liberar-lista { font-size: 15px; margin: 4px 0 14px; }
  .retenciones td.dec, .retenciones td.n { white-space: nowrap; }
  .retenciones .cobra { color: var(--error); font-weight: 700; }
`;

type Tipo = EstadoContrato["decision"]["tipo"];

const ETIQUETA: Record<Tipo, string> = {
  retener: "Retener",
  retener_y_cobrar: "Retener y cobrar",
  cobrar: "Cobrar",
  liberar: "Liberar",
  nada: "Sin movimiento",
};

/** Lo que dice la columna «Decisión» de un contrato. */
function montos(d: EstadoContrato["decision"]): string {
  const partes: string[] = [];
  if (d.retener) partes.push(`Retener <b>${clp(d.retener)}</b>`);
  if (d.cobrar) partes.push(`<span class="cobra">Cobrar ${clp(d.cobrar)}</span>`);
  if (d.liberar) partes.push(`Liberar ${clp(d.liberar)}`);
  return partes.join("<br>") || "—";
}

/** «03-2027»: mes y año, que es lo que importa para saber si ya se puede liberar. */
function mes(iso: string): string {
  const [anio = "", m = ""] = iso.split("-");
  return `${m}-${anio}`;
}

function fila(c: EstadoContrato, primera: boolean, filas: number): string {
  const sub = primera
    ? `<td rowspan="${String(filas)}"><b>${escapar(c.subcontratista)}</b></td>`
    : "";
  const libera = c.liberada
    ? `<span class="gris">liberada (${mes(c.libera)})</span>`
    : mes(c.libera);
  return `<tr>${sub}<td>${escapar(c.proyecto)}</td>
    <td class="n">${clp(c.monto)}</td><td class="n">${clp(c.retenido)}</td><td class="n">${libera}</td>
    <td class="n">${String(c.reclamos)}</td><td class="n"><b>${String(c.confirmados)}</b></td>
    <td class="n">${String(c.descartados)}</td><td class="n">${String(c.sinCerrar)}</td>
    <td class="n"><b>${clp(c.costo)}</b></td><td class="dec">${montos(c.decision)}</td></tr>`;
}

export function seccionRetenciones(r: Retenciones): string {
  const conPlata = r.subcontratistas.filter((s) => s.decision.retener + s.decision.cobrar > 0);
  const sinPlata = r.subcontratistas.filter((s) => s.decision.retener + s.decision.cobrar === 0);
  const tarjetas = conPlata
    .map(
      (s) => `<div class="alerta ${s.decision.tipo}">
    <span class="etiqueta">${ETIQUETA[s.decision.tipo]}</span><strong>${escapar(s.decision.texto)}</strong>
    <div class="regla">${escapar(s.decision.porque)}</div>
  </div>`,
    )
    .join("");
  const liberar = sinPlata.length
    ? `<p class="liberar-lista"><span class="etiqueta" style="--color:#16a34a">Liberar</span>${sinPlata
        .map(
          (s) =>
            `<b>${escapar(s.subcontratista)}</b> (${clp(s.decision.liberar)}${s.confirmados ? `; ${String(s.confirmados)} confirmada${s.confirmados === 1 ? "" : "s"} fuera de plazo` : ""})`,
        )
        .join(" · ")}: sin fallas confirmadas que imputar.</p>`
    : "";
  // Los contratos sin ningún reclamo no aportan a la tabla: ya salen en «Liberar».
  const filas = r.subcontratistas
    .map((s) => s.contratos.filter((c) => c.reclamos > 0))
    .flatMap((cs) => cs.map((c, i) => fila(c, i === 0, cs.length)))
    .join("");
  const t = r.totales;
  const tasas = [...new Set(r.subcontratistas.flatMap((s) => s.contratos.map((c) => c.retencion)))];
  const tasa =
    tasas.length === 1
      ? ` (${String(Math.round((tasas[0] ?? 0) * 1000) / 10).replace(".", ",")} %)`
      : "";
  return `<section class="retenciones">
  <h2>Retenciones y decisiones</h2>
  <p class="lema">La llamada del propietario termina moviendo plata entre la constructora y el subcontratista. <b>Solo cuenta lo que el técnico confirmó como falla en <a href="/cierre">/cierre</a>; lo que dijo la IA no basta.</b></p>
  <div class="cifras">
    <div class="cifra"><b>${clp(t.retener)}</b><span>a retener de las liquidaciones</span></div>
    <div class="cifra"><b>${clp(t.cobrar)}</b><span>a cobrar aparte (el costo supera la retención)</span></div>
    <div class="cifra"><b>${clp(t.costo)}</b><span>costo de postventa imputable estimado</span></div>
    <div class="cifra"><b>${clp(t.disponible)}</b><span>retenido hoy en los contratos (de ${clp(t.retenido)} pactado)</span></div>
  </div>
  <h2 style="font-size:17px">Decisión sugerida por subcontratista</h2>
  ${tarjetas || `<p>Sin costos que imputar.</p>`}
  ${liberar}
  <div class="tabla"><table>
    <tr><th>Subcontratista</th><th>Proyecto</th><th>Contrato</th><th>Retención${tasa}</th><th>Se libera</th><th>Reclamos</th><th>Fallas confirmadas en /cierre</th><th>Mal uso o mantención</th><th>Sin cerrar</th><th>Costo imputable</th><th>Decisión</th></tr>
    ${filas}
  </table></div>
  <p class="gris">Regla: costo imputable = (visita + reparación de la partida) × reclamos confirmados como falla de construcción en /cierre con la garantía vigente. Se retiene hasta lo que queda retenido en ese proyecto y la diferencia se cobra aparte; sin fallas confirmadas, se libera en su fecha. Montos y costos ficticios (src/datos/retenciones.ts); reglas en src/dominio/retenciones.ts.</p>
</section>`;
}
