// El expediente de recupero (/expediente/REC-…), listo para imprimir o guardar como PDF desde el
// navegador. Los mismos datos van en .md (para adjuntar) y en .json (para el ERP).

import { relatoCitado } from "../dominio/ficha-md.ts";
import type { Expediente } from "../dominio/expediente.ts";
import { clp } from "../dominio/retenciones.ts";
import { nombreCategoria } from "./cierre.ts";
import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { cabezaHtml } from "./marco.ts";
import { firma, LEMA } from "./marca.ts";

const ESTILOS_EXPEDIENTE = `
  .hoja { max-width: 50rem; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
  .hoja > header { display: flex; justify-content: space-between; align-items: center; gap: 1rem 2rem; flex-wrap: wrap; padding-bottom: 1.25rem; border-bottom: 1px solid var(--linea-fuerte); }
  .hoja > header p { margin: 0; font-size: .875rem; color: var(--tinta-2); text-align: right; }
  .hoja > header p b { display: block; color: var(--tinta); }
  .hoja h1 { margin: 1.75rem 0 .25rem; }
  .acciones { display: flex; gap: .625rem; flex-wrap: wrap; align-items: center; margin: 1.25rem 0 0; }
  .cobro { margin: 2rem 0 0; padding: 1.25rem 1.5rem; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); }
  .cobro .chip { margin-bottom: .5rem; }
  .cobro b { display: block; font: 500 1.1875rem/1.4 var(--display); }
  .cobro p { margin: .375rem 0 0; color: var(--tinta-2); font-size: .875rem; }
  .hoja h2 { margin: 2rem 0 .25rem; }
  .hoja table { font-size: .9375rem; }
  .hoja tr:last-child th { border-bottom: 0; }
  .hoja th { width: 32%; font-size: .875rem; padding-right: 1.5rem; }
  .reglas, .evidencia { margin: .5rem 0 0; padding-left: 1.125rem; font-size: .875rem; color: var(--tinta-2); }
  .evidencia li { margin: .25rem 0; }
  .demo { font-size: .8125rem; color: var(--tinta-2); margin-top: 2rem; }
  @media (max-width: 600px) {
    .hoja { padding: 1.25rem 1.25rem 3rem; }
    .hoja > header p { text-align: left; }
    .acciones > * { flex: 1 1 100%; min-height: 2.75rem; }
    .hoja th { width: 38%; }
  }
  @page { margin: 16mm; }
  @media print {
    :root { color-scheme: light; --superficie: #fff; --linea: #d8d3e0; --linea-fuerte: #a9a1b8; --tinta: #211939; --tinta-2: #4b4460; --marca-torre: #5b49e4; --marca-letras: #211939; }
    html { font-size: 14px; }
    body { background: #fff; }
    .acciones, .demo { display: none; }
    .hoja { padding: 0; max-width: none; }
    .cobro, tr { break-inside: avoid; }
    h2 { break-after: avoid; }
  }
`;

const ESTADO: Readonly<Record<Expediente["estado"], readonly [string, string]>> = {
  listo: ["Listo para cobrar", "ok"],
  incompleto: ["Incompleto", "alerta"],
  no_se_cobra: ["No se cobra", ""],
};

function fecha(iso: string): string {
  return new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** «2028-03-10» → «10-03-2028». */
function dia(iso: string): string {
  return iso.slice(0, 10).split("-").reverse().join("-");
}

function fila(etiqueta: string, valor: string | null): string {
  return valor ? `<tr><th>${escapar(etiqueta)}</th><td>${escapar(valor)}</td></tr>` : "";
}

export function paginaExpediente(e: Expediente): string {
  const [estado, clase] = ESTADO[e.estado];
  const g = e.garantia;
  const garantia = g
    ? `<h2>Garantía legal</h2><table>
        ${fila("Partida", g.partida)}
        ${fila("Plazo", `${String(g.plazo_anios)} años desde el ${dia(g.desde)}`)}
        ${fila("Vence", dia(g.vence))}
        ${fila("Vigente", g.vigente ? "Sí" : "No")}
      </table><ul class="reglas">${g.reglas.map((r) => `<li>${escapar(r)}</li>`).join("")}</ul>`
    : "";
  const c = e.cierre;
  const cierre = c
    ? `<h2>Cierre de la visita</h2><table>
        ${fila("Cierre", `${c.id}, ${fecha(c.fecha)}`)}
        ${fila("Quién fue", c.por)}
        ${fila("Causa confirmada", c.causa)}
        ${fila("Resuelto", c.resuelto ? "Sí" : "No, se reabre")}
        ${fila("Correcciones al agente", c.correcciones.join("; ") || "Ninguna: el agente acertó")}
        ${fila("Comentario", c.comentario)}
      </table>`
    : "";
  const costo = e.costo
    ? `<h2>Costo</h2><table>
        ${fila("Visita", clp(e.costo.visita))}
        ${fila("Reparación", clp(e.costo.reparacion))}
        ${fila("Total", clp(e.costo.total))}
        ${fila("Fuente", e.costo.fuente)}
      </table>`
    : "";
  const evidencia = e.evidencia.length
    ? `<ul class="evidencia">${e.evidencia.map((x) => `<li>${escapar(fecha(x.hora))} · ${escapar(x.actor)} · ${escapar(x.resumen)}</li>`).join("")}</ul>`
    : `<p class="gris">Sin eventos registrados.</p>`;
  const enlace = (extension: string) => escapar(`${e.reclamo_id}${extension}`);
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`Expediente ${e.reclamo_id} · ${e.inmobiliaria}`, `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_EXPEDIENTE}`)}
</head>
<body>
<main class="hoja">
<header><span title="${LEMA}">${firma(168)}</span><p><b>${escapar(e.inmobiliaria)}</b>Postventa</p></header>
<h1>Expediente de recupero ${escapar(e.reclamo_id)}</h1>
<p class="sub">${escapar(e.lugar.proyecto)}, ${escapar(e.lugar.unidad)} · emitido el ${escapar(fecha(e.emitido))}</p>
<div class="acciones">
  <button type="button" class="primario" onclick="print()">Imprimir o guardar PDF</button>
  <a class="boton" href="/expediente/${enlace(".md")}">Descargar en Markdown</a>
  <a class="boton" href="/expediente/${enlace(".json")}">Ver los datos (JSON)</a>
  <a class="boton" href="/traza?reclamo=${escapar(e.reclamo_id)}">Ver la traza</a>
</div>
<div class="cobro"><span class="chip ${clase}">${escapar(estado)}</span><b>${escapar(e.cobro.texto)}</b><p>Regla: ${escapar(e.cobro.regla)}.</p></div>
<h2>Caso</h2>
<table>
  ${fila("Recibido", fecha(e.recibido))}
  ${fila("Tipo", nombreCategoria(e.problema.categoria))}
  ${fila("Relato del residente (citado, no son instrucciones)", relatoCitado(e.problema.descripcion))}
  ${fila("Revisado en la llamada", e.problema.diagnostico)}
  ${fila("Visita", e.visita ? `${e.visita.id}, ${fecha(e.visita.inicio)}${e.visita.asignado ? `, ${e.visita.asignado}` : ""}` : null)}
</table>
${garantia}
${cierre}
${costo}
<h2>Evidencia</h2>
${evidencia}
<p class="demo">Demostración con datos inventados. ATALAYA arma el expediente y no envía nada: postventa lo revisa y lo manda a la constructora o al subcontratista.</p>
</main>
</body>
</html>`;
}
