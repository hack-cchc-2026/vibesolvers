// /proactivo: clima y mudanza con reloj de prueba. Elige la hora y el escenario del clima y se ve
// qué haría ATALAYA, con qué datos (proveedor, consulta, vigencia, pronóstico y observación por
// separado) y por qué; «Aplicar» deja las tareas. El adaptador real de clima queda apagado.

import { ESCENARIOS_CLIMA } from "../datos/proactivo.ts";
import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { Tarea } from "../dominio/tareas.ts";
import type { VistaProactivo } from "../transporte/proactivo.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario } from "./operacion.ts";

export interface DatosProactivo {
  gobernanza: EstadoGobernanza;
  vista: VistaProactivo;
  /** El reloj como lo escribió la persona (hora de Chile, AAAA-MM-DDTHH:MM). */
  relojLocal: string;
  tareas: Tarea[];
}

const CHIP_CLIMA = {
  suspendido: "mal",
  sin_accion: "",
  preventiva: "alerta",
  seguimiento: "curso",
} as const;
const CHIP_MUDANZA = { programar: "ok", omitir: "", reprogramar: "alerta" } as const;
const TIPOS = ["preventiva_clima", "llamada_mudanza", "seguimiento"];

function ventanas(
  v: { desde: string; hasta: string; mm: number; probabilidad?: number }[],
): string {
  return v.length
    ? v
        .map(
          (x) =>
            `${fechaCorta(x.desde)} → ${fechaCorta(x.hasta)}: <b>${String(x.mm)} mm</b>${x.probabilidad === undefined ? "" : ` (${String(x.probabilidad)} %)`}`,
        )
        .join("<br>")
    : `<span class="gris">—</span>`;
}

export function paginaProactivo(inmobiliaria: string, d: DatosProactivo): string {
  const v = d.vista;
  const escenarios = ESCENARIOS_CLIMA.map(
    (e) =>
      `<option value="${e}"${e === v.escenario ? " selected" : ""}>${e.replaceAll("_", " ")}</option>`,
  ).join("");
  const clima = v.clima
    .map(
      (c) => `<tr><td><b>${escapar(c.proyecto)}</b></td>
        <td><span class="chip ${CHIP_CLIMA[c.estado]}">${c.estado.replaceAll("_", " ")}</span></td>
        <td>${escapar(c.causa)}${c.tarea ? `<br><span class="gris">Tarea para administración: ${escapar(c.tarea.texto)}</span>` : ""}${c.seguimiento.length ? `<br><span class="gris">Propuesta: ${c.seguimiento.map((s) => `${escapar(s.unidad)} (${escapar(s.porque)})`).join(", ")}</span>` : ""}</td>
        <td class="gris">${c.lectura ? `${escapar(c.lectura.proveedor)} · ${escapar(c.lectura.zona)}<br>consultado ${fechaCorta(c.lectura.consultado)}<br>vigente hasta ${fechaCorta(c.lectura.vigente_hasta)}` : "sin lectura"}</td>
        <td>${c.lectura ? ventanas(c.lectura.pronostico) : "—"}</td>
        <td>${c.lectura ? ventanas(c.lectura.observado) : "—"}</td></tr>`,
    )
    .join("");
  const mudanzas = v.mudanzas
    .map(
      ({
        mudanza: m,
        plan: p,
      }) => `<tr><td>${escapar(m.proyecto)} · <b>${escapar(m.unidad)}</b></td>
        <td>${m.fecha ? escapar(m.fecha) : "—"} <span class="gris">${escapar(m.estado.replaceAll("_", " "))}</span></td>
        <td><span class="chip ${CHIP_MUDANZA[p.accion]}">${p.accion}</span></td>
        <td>${p.accion === "programar" ? `${fechaCorta(p.cuando)} · ${escapar(p.canal)}` : "—"}</td>
        <td>${escapar(p.motivo)}</td></tr>`,
    )
    .join("");
  const tareas = d.tareas.filter((t) => TIPOS.includes(t.tipo) && t.estado !== "hecha").slice(-12);
  return documento(
    "Clima y mudanza",
    inmobiliaria,
    "/proactivo",
    `.reloj { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; }
     .reloj label { display: grid; gap: 4px; font-size: 13px; }`,
    `${cabecera("Clima y mudanza", "", d.gobernanza, "proactivo", "ejecutivo")}
    <div class="tarjeta"><h2>Reloj de prueba</h2>
      <form class="reloj" method="get" action="/proactivo">
        <label>Hora (Chile)<input type="datetime-local" name="reloj" value="${escapar(d.relojLocal)}"></label>
        <label>Escenario de clima<select name="escenario">${escenarios}</select></label>
        <button type="submit">Ver qué haría</button>
      </form>
      <p class="gris">Fuente: datos de prueba reproducibles. El adaptador real (Open-Meteo) está apagado hasta que se autorice. Umbrales de la regla ${escapar(v.reglas.clima)}: ${String(v.umbral.mm_relevante)} mm, ${String(v.umbral.probabilidad_min)} %, ${String(v.umbral.horas_anticipacion)} h de anticipación (la jefatura los cambia en /gobernanza).</p>
      ${formulario("/api/proactivo", "aplicar", `<button type="submit" class="primario">Aplicar: crear las tareas</button>`, { reloj: v.reloj, escenario: v.escenario })}
    </div>
    <div class="tarjeta"><h2>Clima</h2>
      <p class="gris">Una predicción aislada no genera reclamos, visitas ni llamadas: solo una tarea para administración. Con datos vencidos o sin proveedor se suspende y se muestra la causa.</p>
      <div class="tabla"><table><tr><th>Proyecto</th><th>Estado</th><th>Qué hace y por qué</th><th>Lectura</th><th>Pronóstico</th><th>Observado</th></tr>${clima}</table></div></div>
    <div class="tarjeta"><h2>Seguimiento de mudanza <span class="gris">regla ${escapar(v.reglas.mudanza)}</span></h2>
      <p class="gris">Una sola llamada 48 h después de la mudanza confirmada (no la entrega de llaves), en horario autorizado y por el canal preferido.</p>
      <div class="tabla"><table><tr><th>Unidad</th><th>Mudanza</th><th>Plan</th><th>Cuándo</th><th>Motivo</th></tr>${mudanzas}</table></div></div>
    <div class="tarjeta"><h2>Tareas creadas</h2>
      ${tareas.length ? `<table><tr><th>Tarea</th><th>Estado</th><th>Responsable</th><th>Vence</th><th>Qué</th></tr>${tareas.map((t) => `<tr><td>${escapar(t.id)}</td><td>${escapar(t.estado)}</td><td>${escapar(t.responsable)}</td><td>${fechaCorta(t.vence)}</td><td>${escapar(t.siguiente_paso)}${t.historial.length > 1 ? `<br><span class="gris">${escapar(t.historial.at(-1)?.detalle ?? "")}</span>` : ""}</td></tr>`).join("")}</table>` : `<p class="gris">Todavía no se aplicó ningún reloj.</p>`}</div>`,
  );
}
