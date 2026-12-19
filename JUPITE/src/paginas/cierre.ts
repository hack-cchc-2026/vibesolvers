// /cierre: después de la visita, quien fue (técnico o subcontratista) confirma o corrige lo que
// dijo el agente y dice si quedó resuelto. Se arma en el servidor; el script solo envía el
// formulario (cierre-script.ts). Cada cierre queda con su auditoría: valor del agente → corregido.

import { EJEMPLO_CIERRE } from "../datos/demo.ts";
import {
  causaDelAgente,
  CAUSAS,
  NOMBRE_CAUSA,
  type Cierre,
  type FilaCierre,
  type Partida,
} from "../dominio/cierre.ts";
import { CATEGORIAS, type Tecnico } from "../dominio/tipos.ts";
import { scriptCierre } from "./cierre-script.ts";
import { ESTILOS, escapar } from "./comun.ts";

const ESTILOS_CIERRE = `
  .nav { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; margin-bottom: 14px; }
  .visitas { display: grid; gap: 12px; }
  .cab { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
  .chip { font-size: 12px; font-weight: 600; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--borde); }
  .chip.pendiente { background: #f59e0b26; border-color: #f59e0b; }
  .chip.reabierto { background: #ef444426; border-color: #ef4444; }
  .chip.cerrado { background: #16a34a26; border-color: #16a34a; }
  .gris { opacity: .7; font-size: 13.5px; }
  details { margin-top: 10px; }
  summary { cursor: pointer; font-weight: 600; color: #16a34a; }
  form { display: grid; grid-template-columns: 170px 1fr; gap: 10px 14px; align-items: start; margin-top: 12px; }
  form label.campo { font-weight: 600; padding-top: 4px; }
  form .agente { display: block; font-size: 12.5px; opacity: .65; }
  select, input, textarea, button { font: inherit; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--borde); background: var(--suave); color: inherit; }
  textarea { width: 100%; min-height: 64px; }
  .opciones { display: flex; gap: 14px; flex-wrap: wrap; padding-top: 4px; }
  .acciones { grid-column: 1 / -1; display: flex; gap: 10px; align-items: center; }
  .primario { background: #16a34a; color: #fff; border-color: #16a34a; font-weight: 600; cursor: pointer; }
  .error { color: #dc2626; font-weight: 600; }
  table.auditoria { border-collapse: collapse; width: 100%; margin-top: 10px; font-size: 13.5px; }
  .auditoria th, .auditoria td { border: 1px solid var(--borde); padding: 5px 8px; text-align: left; vertical-align: top; }
  .auditoria th { background: var(--suave); }
  .tachado { text-decoration: line-through; opacity: .6; }
  @media (max-width: 640px) { form { grid-template-columns: 1fr; } }
`;

function fecha(iso: string): string {
  return new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function opciones(valores: readonly { id: string; texto: string }[], elegido: string): string {
  return valores
    .map(
      (v) =>
        `<option value="${escapar(v.id)}"${v.id === elegido ? " selected" : ""}>${escapar(v.texto)}</option>`,
    )
    .join("");
}

/** La tabla de auditoría de los cierres de un reclamo: quién, cuándo, agente → corregido. */
function auditoria(historial: readonly Cierre[]): string {
  if (!historial.length) return "";
  const filas = historial
    .map((c) => {
      const cambios = c.correcciones.length
        ? c.correcciones
            .map(
              (k) =>
                `${escapar(k.campo)}: <span class="tachado">${escapar(k.agente ?? "—")}</span> → <b>${escapar(k.corregido)}</b>`,
            )
            .join("<br>")
        : "✓ el agente acertó";
      return `<tr><td>${escapar(c.id)}</td><td>${escapar(fecha(c.creado))}</td>
        <td>${escapar(c.por.nombre)} <span class="gris">(${c.por.tipo === "tecnico" ? "técnico" : "subcontratista"})</span></td>
        <td>${cambios}</td><td>${c.resuelto ? "Resuelto" : "<b>No: se reabre</b>"}</td><td>${escapar(c.comentario)}</td></tr>`;
    })
    .join("");
  return `<table class="auditoria"><tr><th>Cierre</th><th>Cuándo</th><th>Quién</th><th>Agente → corregido</th><th>¿Resuelto?</th><th>Comentario</th></tr>${filas}</table>`;
}

function formulario(fila: FilaCierre, equipo: readonly Tecnico[], partidas: readonly Partida[]) {
  const r = fila.reclamo;
  const causaAgente = causaDelAgente(r);
  const actual = r.cierre?.causa ?? causaAgente;
  // El valor dice si cierra el equipo de la constructora o la persona de un subcontratista.
  const valor = (t: Tecnico) =>
    t.empresa ? `subcontratista|${t.nombre} (${t.empresa})` : `tecnico|${t.nombre}`;
  const enVisita = equipo.find((t) => t.id === fila.visita?.tecnico_id);
  const quien = opciones(
    [
      ...equipo.map((t) => ({
        id: valor(t),
        texto: `${t.nombre} · ${t.cargo}${t.empresa ? ` (${t.empresa})` : ""}`,
      })),
      { id: "", texto: "Otro subcontratista…" },
    ],
    enVisita ? valor(enVisita) : "",
  );
  const partida = partidas.length
    ? `<label class="campo">Partida real<span class="agente">El agente dijo: ${escapar(r.decision?.partida.nombre ?? "—")}</span></label>
      <select name="partida_id">${opciones(
        [
          { id: "", texto: "— sin identificar —" },
          ...partidas.map((p) => ({ id: p.id, texto: p.nombre })),
        ],
        r.decision?.partida.id ?? "",
      )}</select>`
    : "";
  const causas = CAUSAS.map(
    (c) =>
      `<label><input type="radio" name="causa" value="${c}"${c === actual ? " checked" : ""}> ${escapar(NOMBRE_CAUSA[c])}</label>`,
  ).join("");
  return `<form data-reclamo="${escapar(r.id)}">
    <label class="campo">Quién fue</label>
    <div><select name="por">${quien}</select> <input name="subcontratista" placeholder="Nombre del subcontratista" hidden></div>
    <label class="campo">Categoría real<span class="agente">El agente dijo: ${escapar(r.categoria)}</span></label>
    <select name="categoria">${opciones(
      CATEGORIAS.map((c) => ({ id: c, texto: c })),
      r.categoria,
    )}</select>
    ${partida}
    <label class="campo">Causa real<span class="agente">El agente supuso: ${escapar(NOMBRE_CAUSA[causaAgente])}</span></label>
    <div class="opciones">${causas}</div>
    <label class="campo">¿Quedó resuelto?</label>
    <div class="opciones"><label><input type="radio" name="resuelto" value="true"> Sí, cerrar</label><label><input type="radio" name="resuelto" value="false"> No, hay que volver</label></div>
    <label class="campo">Comentario</label>
    <textarea name="comentario" placeholder="Qué encontraste y qué hiciste"></textarea>
    <div class="acciones"><button type="submit" class="primario">Guardar cierre</button><button type="button" data-ejemplo>Usar ejemplo</button><span class="error" role="alert"></span></div>
  </form>`;
}

function tarjeta(
  fila: FilaCierre,
  abierta: boolean,
  equipo: readonly Tecnico[],
  partidas: readonly Partida[],
) {
  const r = fila.reclamo;
  const estado = r.cierre?.estado ?? "pendiente";
  const chip = { pendiente: "Visita por cerrar", reabierto: "Reabierto", cerrado: "Cerrado" }[
    estado
  ];
  const tecnico = equipo.find((t) => t.id === fila.visita?.tecnico_id);
  const visita = fila.visita
    ? `Visita: ${escapar(tecnico?.nombre ?? fila.visita.tecnico_id)}, ${escapar(fecha(fila.visita.inicio))}`
    : "Sin visita agendada";
  const accion = fila.pendiente ? "Cerrar visita" : "Corregir el cierre";
  return `<div class="tarjeta" id="${escapar(r.id)}">
    <div class="cab"><strong>${escapar(r.id)} · ${escapar(r.nombre_cliente)}</strong><span class="chip ${estado}">${chip}</span></div>
    <div>${escapar(r.proyecto)}, ${escapar(r.unidad)} · ${escapar(r.categoria)}${r.decision ? ` · ${escapar(r.decision.partida.nombre)}` : ""}</div>
    <div>${escapar(r.descripcion)}</div>
    ${r.diagnostico ? `<div class="gris">Revisado en la llamada: ${escapar(r.diagnostico)}</div>` : ""}
    <div class="gris">${visita}</div>
    ${auditoria(fila.historial)}
    <details${abierta ? " open" : ""}><summary>${accion}</summary>${formulario(fila, equipo, partidas)}</details>
  </div>`;
}

export function paginaCierre(
  inmobiliaria: string,
  datos: { equipo: readonly Tecnico[]; partidas: readonly Partida[]; filas: readonly FilaCierre[] },
  elegido: string | null,
): string {
  const primera = datos.filas.find((f) => f.pendiente)?.reclamo.id;
  const tarjetas = datos.filas.length
    ? datos.filas
        .map((f) =>
          tarjeta(
            f,
            f.pendiente && f.reclamo.id === (elegido ?? primera),
            datos.equipo,
            datos.partidas,
          ),
        )
        .join("")
    : `<p class="tarjeta gris">Todavía no hay visitas. Haz la <a href="/llamada?prueba">llamada de prueba</a> y vuelve aquí.</p>`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cierre de visitas · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_CIERRE}</style>
</head>
<body>
  <h1>Cierre de visitas</h1>
  <p class="sub">Después de la visita, quien fue confirma o corrige lo que dijo el agente. Lo corregido manda en la agenda y en el panel, y cada cambio queda registrado.</p>
  <div class="nav"><a href="/agenda">Agenda</a><a href="/tecnico">Teléfono del técnico</a><a href="/panel">Panel de la constructora</a></div>
  <div class="visitas">${tarjetas}</div>
<script>${scriptCierre(EJEMPLO_CIERRE)}</script>
</body>
</html>`;
}
