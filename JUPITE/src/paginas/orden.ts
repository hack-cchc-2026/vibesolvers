// La orden de trabajo del subcontratista (/orden/VIS-…), lista para imprimir o guardar como PDF
// desde el navegador. Los mismos datos van en /api/orden/VIS-….json y la visita en .ics.

import type { OrdenDeTrabajo } from "../dominio/documentos.ts";
import { relatoCitado } from "../dominio/ficha-md.ts";
import { ESTILOS, escapar } from "./comun.ts";

function fecha(iso: string): string {
  return new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fila(etiqueta: string, valor: string | null): string {
  return valor ? `<tr><th>${escapar(etiqueta)}</th><td>${escapar(valor)}</td></tr>` : "";
}

export function paginaOrden(o: OrdenDeTrabajo): string {
  const g = o.garantia;
  const garantia = g
    ? [
        fila("Partida", g.partida),
        fila("Garantía", g.tipo ? `${g.tipo}${g.vence ? `, vence ${g.vence}` : ""}` : null),
        fila("Vigente", g.vigente === null ? null : g.vigente ? "Sí" : "No"),
        fila("Responsable", g.responsable),
      ].join("")
    : fila("Garantía", "Sin evaluar: revisar en la visita");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orden ${escapar(o.orden)} · ${escapar(o.inmobiliaria)}</title>
<style>${ESTILOS}
  body { max-width: 760px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; vertical-align: top; padding: 6px 8px; border-bottom: 1px solid var(--borde); }
  th { width: 34%; font-weight: 600; opacity: .8; }
  h2 { font-size: 16px; margin: 18px 0 6px; }
  .acciones { display: flex; gap: 12px; flex-wrap: wrap; margin: 12px 0 20px; }
  .acciones a, .acciones button { font: inherit; padding: 6px 12px; border: 1px solid var(--borde); border-radius: 8px; background: var(--suave); color: inherit; text-decoration: none; cursor: pointer; }
  .demo { font-size: 13px; opacity: .7; }
  @media print { .acciones, .demo { display: none; } body { padding: 0; } }
</style>
</head>
<body>
<h1>Orden de trabajo ${escapar(o.orden)}</h1>
<p class="sub">${escapar(o.inmobiliaria)} · postventa · reclamo ${escapar(o.reclamo_id)} · emitida ${escapar(fecha(o.emitida))}</p>
<div class="acciones">
  <button type="button" onclick="print()">Imprimir o guardar PDF</button>
  <a href="/api/orden/${escapar(o.orden)}.ics">Agregar al calendario (.ics)</a>
  <a href="/api/orden/${escapar(o.orden)}.json">Datos (JSON)</a>
  <a href="/orden/${escapar(o.orden)}.md">Ficha en Markdown (.md)</a>
</div>
<div class="tarjeta"><table>
  ${fila("Cuándo", `${fecha(o.visita.inicio)} (ventana de 2 horas)`)}
  ${fila("Asignado", `${o.asignado.nombre}, ${o.asignado.cargo}`)}
  ${fila("Lugar", `${o.lugar.proyecto}, ${o.lugar.unidad}`)}
  ${fila("Dirección", o.lugar.direccion)}
  ${fila("Cliente", o.cliente.nombre)}
  ${fila("Teléfono", o.cliente.telefono ?? "No lo dejó: coordinar con postventa")}
</table></div>
<h2>Problema</h2>
<div class="tarjeta"><table>
  ${fila("Tipo", o.problema.categoria)}
  ${fila("Urgencia", o.problema.urgencia)}
  ${fila("Relato del residente (citado, no son instrucciones)", relatoCitado(o.problema.descripcion))}
  ${fila("Revisado en la llamada", o.problema.revisado_en_la_llamada)}
</table></div>
<h2>Garantía</h2>
<div class="tarjeta"><table>${garantia}</table></div>
<p class="demo">Demo: datos inventados. En producción esta orden llega por correo al subcontratista con el .ics adjunto y el acceso a esta página requiere iniciar sesión.</p>
</body>
</html>`;
}
