// La orden de trabajo del subcontratista (/orden/VIS-…), lista para imprimir o guardar como PDF
// desde el navegador. Los mismos datos van en /api/orden/VIS-….json y la visita en .ics.

import type { OrdenDeTrabajo } from "../dominio/documentos.ts";
import { relatoCitado } from "../dominio/ficha-md.ts";
import { nombreCategoria } from "./cierre.ts";
import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { cabezaHtml } from "./marco.ts";
import { firma, LEMA } from "./marca.ts";

// Al imprimir se vuelve a los colores claros: en modo oscuro el texto saldría casi blanco.
const ESTILOS_ORDEN = `
  .hoja { max-width: 50rem; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
  .hoja > header { display: flex; justify-content: space-between; align-items: center; gap: 1rem 2rem; flex-wrap: wrap; padding-bottom: 1.25rem; border-bottom: 1px solid var(--linea-fuerte); }
  .hoja > header p { margin: 0; font-size: .875rem; color: var(--tinta-2); text-align: right; }
  .hoja > header p b { display: block; color: var(--tinta); }
  .hoja h1 { margin: 1.75rem 0 .25rem; }
  .acciones { display: flex; gap: .625rem; flex-wrap: wrap; align-items: center; margin: 1.25rem 0 0; }
  .principal { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem 2.5rem; margin: 2rem 0 0; padding: 1.25rem 1.5rem; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); }
  .principal span { font-size: .8125rem; color: var(--tinta-2); }
  .principal b { display: block; font: 500 1.1875rem/1.35 var(--display); }
  .principal b::first-letter { text-transform: uppercase; }
  .principal p { margin: .125rem 0 0; }
  .hoja h2 { margin: 2rem 0 .25rem; }
  .hoja table { font-size: .9375rem; }
  .hoja tr:last-child th { border-bottom: 0; }
  .hoja th { width: 32%; font-size: .875rem; padding-right: 1.5rem; }
  .demo { font-size: .8125rem; color: var(--tinta-2); margin-top: 2rem; }
  @media (max-width: 600px) {
    .hoja { padding: 1.25rem 1.25rem 3rem; }
    .hoja > header p { text-align: left; }
    .principal { grid-template-columns: 1fr; padding: 1.125rem; }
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
    .principal, tr { break-inside: avoid; }
    h2 { break-after: avoid; }
  }
`;

function fecha(iso: string): string {
  const texto = new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  // «11:00 a. m.» no se parte en dos líneas.
  return texto.replace(/\s([ap])\.\s*m\./, "\u00a0$1.\u00a0m.");
}

/** «2028-03-10» → «10-03-2028». */
function dia(iso: string): string {
  return iso.slice(0, 10).split("-").reverse().join("-");
}

function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function fila(etiqueta: string, valor: string | null): string {
  return valor ? `<tr><th>${escapar(etiqueta)}</th><td>${escapar(valor)}</td></tr>` : "";
}

export function paginaOrden(o: OrdenDeTrabajo): string {
  const g = o.garantia;
  const garantia = g
    ? [
        fila("Partida", g.partida),
        fila(
          "Garantía",
          g.tipo ? `${mayuscula(g.tipo)}${g.vence ? `, vence el ${dia(g.vence)}` : ""}` : null,
        ),
        fila("Vigente", g.vigente === null ? null : g.vigente ? "Sí" : "No"),
        fila("Responsable", g.responsable),
      ].join("")
    : fila("Garantía", "Sin evaluar: revisar en la visita");
  const enlace = (extension: string) => escapar(`${o.orden}${extension}`);
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`Orden ${o.orden} · ${o.inmobiliaria}`, `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_ORDEN}`)}
</head>
<body>
<main class="hoja">
<header><span title="${LEMA}">${firma(168)}</span><p><b>${escapar(o.inmobiliaria)}</b>Postventa</p></header>
<h1>Orden de trabajo ${escapar(o.orden)}</h1>
<p class="sub">Reclamo ${escapar(o.reclamo_id)} · emitida el ${escapar(fecha(o.emitida))}</p>
<div class="acciones">
  <button type="button" class="primario" onclick="print()">Imprimir o guardar PDF</button>
  <a class="boton" href="/api/orden/${enlace(".ics")}">Agregar al calendario</a>
  <a class="boton" href="/orden/${enlace(".md")}">Descargar la ficha</a>
  <a class="boton" href="/api/orden/${enlace(".json")}">Ver los datos (JSON)</a>
</div>
<div class="principal">
  <div><span>Cuándo</span><b>${escapar(fecha(o.visita.inicio))}</b><p>Ventana de 2 horas</p></div>
  <div><span>Dónde</span><b>${escapar(o.lugar.proyecto)}, ${escapar(o.lugar.unidad)}</b>${o.lugar.direccion ? `<p>${escapar(o.lugar.direccion)}</p>` : ""}</div>
</div>
<h2>Personas</h2>
<table>
  ${fila("Quién va", `${o.asignado.nombre}, ${o.asignado.cargo}`)}
  ${fila("Residente", o.cliente.nombre)}
  ${fila("Teléfono", o.cliente.telefono ?? "No lo dejó: coordinar con postventa")}
</table>
<h2>Problema</h2>
<table>
  ${fila("Tipo", nombreCategoria(o.problema.categoria))}
  ${fila("Urgencia", mayuscula(o.problema.urgencia))}
  ${fila("Relato del residente (citado, no son instrucciones)", relatoCitado(o.problema.descripcion))}
  ${fila("Revisado en la llamada", o.problema.revisado_en_la_llamada)}
</table>
<h2>Garantía</h2>
<table>${garantia}</table>
${o.antecedente_cierres ? `<h2>Lo que dicen los cierres parecidos</h2><p>${escapar(o.antecedente_cierres)}</p>` : ""}
<p class="demo">Demostración con datos inventados. En producción esta orden llega por correo al subcontratista con el evento de calendario adjunto, y para abrir esta página hay que iniciar sesión.</p>
</main>
</body>
</html>`;
}
