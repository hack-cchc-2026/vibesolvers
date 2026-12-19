// La sección «Retenciones y decisiones» de /panel: la plata. Por subcontratista, qué hacer con su
// retención y por qué (src/dominio/retenciones.ts), y el detalle por proyecto: contrato,
// retención, cuándo se libera, reclamos, confirmados en /cierre y costo imputable. HTML simple,
// sin scripts, legible en un proyector.

import { clp, type EstadoContrato, type Retenciones } from "../dominio/retenciones.ts";
import { escapar } from "./comun.ts";

export const ESTILOS_RETENCIONES = `
  .retenciones .cifras { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem 2rem; margin: 0 0 1.25rem; }
  .retenciones .cifras dt { font-size: .875rem; color: var(--tinta-2); }
  .retenciones .cifras dd { margin: 0; font: 700 1.875rem/1.2 var(--display); letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .retenciones .cifras > div { display: flex; flex-direction: column-reverse; justify-content: flex-end; }
  .retenciones td.dec, .retenciones td.n { white-space: nowrap; }
  .retenciones td.proyecto { min-width: 8.5rem; }
  .retenciones td.fecha { white-space: normal; }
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

const CHIP: Record<Tipo, string> = {
  retener: "alerta",
  retener_y_cobrar: "mal",
  cobrar: "mal",
  liberar: "ok",
  nada: "",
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
  return `<tr>${sub}<td class="proyecto">${escapar(c.proyecto)}</td>
    <td class="n">${clp(c.monto)}</td><td class="n">${clp(c.retenido)}</td><td class="n fecha">${libera}</td>
    <td class="n">${String(c.reclamos)}</td><td class="n"><b>${String(c.confirmados)}</b></td>
    <td class="n">${String(c.descartados)}</td><td class="n">${String(c.sinCerrar)}</td>
    <td class="n"><b>${clp(c.costo)}</b></td><td class="dec">${montos(c.decision)}</td></tr>`;
}

export function seccionRetenciones(r: Retenciones): string {
  const conPlata = r.subcontratistas.filter((s) => s.decision.retener + s.decision.cobrar > 0);
  const sinPlata = r.subcontratistas.filter((s) => s.decision.retener + s.decision.cobrar === 0);
  const decisiones = conPlata
    .map(
      (s) => `<div class="decision">
    <div><span class="chip ${CHIP[s.decision.tipo]}">${ETIQUETA[s.decision.tipo]}</span></div>
    <div><strong>${escapar(s.decision.texto)}</strong><p class="regla">${escapar(s.decision.porque)}</p></div>
  </div>`,
    )
    .join("");
  const liberar = sinPlata.length
    ? `<div class="decision"><div><span class="chip ok">Liberar</span></div><div>${sinPlata
        .map(
          (s) =>
            `<b>${escapar(s.subcontratista)}</b> (${clp(s.decision.liberar)}${s.confirmados ? `; ${String(s.confirmados)} confirmada${s.confirmados === 1 ? "" : "s"} fuera de plazo` : ""})`,
        )
        .join(" · ")}<p class="regla">Sin fallas confirmadas que imputar.</p></div></div>`
    : "";
  const t = r.totales;
  return `<section class="bloque retenciones" id="retenciones">
  <header><h2>Retenciones y decisiones</h2>
</header>
  <p class="sub">La llamada del propietario termina moviendo plata entre la constructora y el subcontratista. <b>Solo cuenta lo que el técnico confirmó como falla en el <a href="/cierre">cierre de la visita</a>; lo que dijo la IA no basta.</b></p>
  <dl class="cifras">
    <div><dt>a retener de las liquidaciones</dt><dd>${clp(t.retener)}</dd></div>
    <div><dt>a cobrar aparte (el costo supera la retención)</dt><dd>${clp(t.cobrar)}</dd></div>
    <div><dt>costo de postventa imputable estimado</dt><dd>${clp(t.costo)}</dd></div>
    <div><dt>retenido hoy en los contratos (de ${clp(t.retenido)} pactado)</dt><dd>${clp(t.disponible)}</dd></div>
  </dl>
  <div class="recuadro">${decisiones || `<p class="gris">Sin costos que imputar.</p>`}${liberar}</div>
</section>`;
}

/** El detalle que respalda las decisiones: cada contrato con reclamos, en la parte baja del panel. */
export function seccionContratos(r: Retenciones): string {
  // Los contratos sin ningún reclamo no aportan a la tabla: ya salen en «Liberar».
  const filas = r.subcontratistas
    .map((s) => s.contratos.filter((c) => c.reclamos > 0))
    .flatMap((cs) => cs.map((c, i) => fila(c, i === 0, cs.length)))
    .join("");
  const tasas = [...new Set(r.subcontratistas.flatMap((s) => s.contratos.map((c) => c.retencion)))];
  const tasa =
    tasas.length === 1
      ? ` (${String(Math.round((tasas[0] ?? 0) * 1000) / 10).replace(".", ",")} %)`
      : "";
  return `<section class="bloque retenciones" id="contratos">
  <header><h2>Retenciones por contrato</h2></header>
  <div class="recuadro"><table>
    <tr><th>Subcontratista</th><th>Proyecto</th><th class="n">Contrato</th><th class="n">Retención${tasa}</th><th class="n">Se libera</th><th class="n">Reclamos</th><th class="n">Fallas confirmadas</th><th class="n">Mal uso o mantención</th><th class="n">Sin cerrar</th><th class="n">Costo imputable</th><th>Decisión</th></tr>
    ${filas}
  </table></div>
  <p class="nota">Costo imputable = (visita + reparación de la partida) × reclamos confirmados como falla de construcción al cerrar la visita, con la garantía vigente. Se retiene hasta lo que queda retenido en ese proyecto y la diferencia se cobra aparte; sin fallas confirmadas, se libera en su fecha. Montos y costos ficticios.</p>
</section>`;
}
