// /proactivo: clima, mudanza y avisos de mantención con reloj de prueba. Elige la hora y el
// escenario del clima y se ve qué haría ATALAYA, con qué datos (proveedor, consulta, vigencia,
// pronóstico y observación por separado) y por qué; «Crear las tareas» las deja. El adaptador real
// de clima queda apagado.

import { ESCENARIOS_CLIMA, type EscenarioClima } from "../datos/proactivo.ts";
import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { Tarea } from "../dominio/tareas.ts";
import { fechaAviso } from "../dominio/mantencion.ts";
import { TIPOS_CAMPANA, type VistaProactivo } from "../transporte/proactivo.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario, nombreActor, seccion } from "./operacion.ts";

export interface DatosProactivo {
  gobernanza: EstadoGobernanza;
  vista: VistaProactivo;
  /** El reloj como lo escribió la persona (hora de Chile, AAAA-MM-DDTHH:MM). */
  relojLocal: string;
  tareas: Tarea[];
}

const ESTILOS_PROACTIVO = `
  .reloj { display: flex; gap: .75rem 1rem; flex-wrap: wrap; align-items: end; }
  .reloj label { display: grid; gap: .25rem; font-size: .84375rem; color: var(--tinta-2); }
  .simulador { border-bottom: 1px solid var(--linea); padding-bottom: 1.25rem; }
  .simulador .gris { margin: .75rem 0 0; max-width: 80ch; }
  .clima, .mudanzas, .creadas, .avisos { list-style: none; margin: 0; padding: 0; }
  .clima > li { border-top: 1px solid var(--linea); padding: 1rem 0; }
  .clima .detalle summary { cursor: pointer; width: fit-content; font-size: .84375rem; color: var(--enlace); }
  .clima .detalle[open] { padding-top: .5rem; color: var(--tinta-2); }
  .clima .detalle dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .25rem 1rem; margin-top: .5rem; }
  .clima h3 { display: flex; gap: .25rem .75rem; flex-wrap: wrap; align-items: baseline; margin: 0 0 .375rem; font-size: 1.0625rem; }
  .clima p { margin: 0 0 .375rem; max-width: 68ch; }
  .clima dl { margin: 0; font-size: .875rem; }
  .clima dt { color: var(--tinta-2); font-size: .8125rem; }
  .clima dd { margin: 0 0 .5rem; }
  .mudanzas > li, .creadas > li, .avisos > li { border-top: 1px solid var(--linea); padding: .75rem 0; display: grid; grid-template-columns: 7.5rem minmax(0, 1fr); gap: .25rem 1rem; }
  .mudanzas .chip, .creadas .chip, .avisos .chip { justify-self: start; align-self: start; }
  .mudanzas small, .creadas small, .avisos small { display: block; font-size: .84375rem; color: var(--tinta-2); }
  .avisos details { margin-top: .375rem; font-size: .875rem; }
  .avisos summary { cursor: pointer; width: fit-content; color: var(--enlace); }
  .avisos details p { margin: .375rem 0 0; max-width: 68ch; color: var(--tinta-2); }
  .avisos ul { margin: .375rem 0 0; padding-left: 1.125rem; color: var(--tinta-2); }
  .aplicar { margin-top: 1.25rem; }
  .aplicar form { margin: 0; }
`;

const CLIMA: Readonly<Record<string, readonly [string, string]>> = {
  suspendido: ["Suspendido", "mal"],
  sin_accion: ["Sin acción", ""],
  preventiva: ["Tarea preventiva", "alerta"],
  seguimiento: ["Seguimiento", "curso"],
};
const MUDANZA: Readonly<Record<string, readonly [string, string]>> = {
  programar: ["Programar", "ok"],
  omitir: ["Omitir", ""],
  reprogramar: ["Reprogramar", "alerta"],
};
const ESCENARIO: Readonly<Record<EscenarioClima, string>> = {
  lluvia_pronosticada: "Lluvia pronosticada",
  lluvia_observada: "Lluvia observada",
  seco: "Tiempo seco",
  datos_vencidos: "Datos vencidos",
  proveedor_caido: "El proveedor no responde",
};
const AVISO: Readonly<Record<string, readonly [string, string]>> = {
  avisar: ["Avisar", "ok"],
  omitir: ["Omitir", ""],
};
const TIPOS = ["preventiva_clima", "llamada_mudanza", "seguimiento", "campana_mantencion"];

function ventanas(
  v: { desde: string; hasta: string; mm: number; probabilidad?: number }[],
): string {
  return v.length
    ? v
        .map(
          (x) =>
            `${fechaCorta(x.desde)} a ${fechaCorta(x.hasta)}: <b>${String(x.mm)} mm</b>${x.probabilidad === undefined ? "" : ` (${String(x.probabilidad)} %)`}`,
        )
        .join("<br>")
    : "Sin lluvia";
}

function clima(c: VistaProactivo["clima"][number]): string {
  const [nombre, clase] = CLIMA[c.estado] ?? [c.estado, ""];
  const l = c.lectura;
  // A la vista: el edificio, la decisión y la tarea. El pronóstico, la causa y la fuente, plegados.
  const datos = l
    ? `<dl><dt>Pronóstico</dt><dd>${ventanas(l.pronostico)}</dd><dt>Observado</dt><dd>${ventanas(l.observado)}</dd>
          <dt>Fuente</dt><dd>${escapar(l.proveedor)}, ${escapar(l.zona)}. Consultado ${fechaCorta(l.consultado)}, vigente hasta ${fechaCorta(l.vigente_hasta)}</dd></dl>`
    : `<dl><dt>Fuente</dt><dd>Sin lectura</dd></dl>`;
  return `<li><h3>${escapar(c.proyecto)} <span class="chip ${clase}">${escapar(nombre)}</span></h3>
      <p>${c.tarea ? escapar(c.tarea.texto) : escapar(c.causa)}</p>
      <details class="detalle"><summary>Ver el pronóstico</summary><p>${escapar(c.causa)}</p>
      ${c.seguimiento.length ? `<p><b>A quién seguiría.</b> ${c.seguimiento.map((s) => `${escapar(s.unidad)} (${escapar(s.porque)})`).join(", ")}</p>` : ""}${datos}</details></li>`;
}

function mudanza({ mudanza: m, plan: p }: VistaProactivo["mudanzas"][number]): string {
  const [nombre, clase] = MUDANZA[p.accion] ?? [p.accion, ""];
  return `<li><span class="chip ${clase}">${escapar(nombre)}</span><span><b>${escapar(m.proyecto)}, unidad ${escapar(m.unidad)}</b>
    <small>${p.accion === "programar" ? `Llamada el ${fechaCorta(p.cuando)} por ${escapar(p.canal)}. ` : ""}${escapar(p.motivo)}</small>
    <small>Mudanza ${m.fecha ? escapar(m.fecha) : "sin fecha"}, ${escapar(m.estado.replaceAll("_", " "))}</small></span></li>`;
}

function aviso({ unidad: u, plan: p }: VistaProactivo["avisos"][number]): string {
  const [nombre, clase] = AVISO[p.accion] ?? [p.accion, ""];
  const garantias = p.garantias.map(
    (g) =>
      `<li>Garantía de ${escapar(g.nombre)}: vence el ${escapar(fechaAviso(g.vence))} (en ${String(g.dias)} días)</li>`,
  );
  const mantenciones = p.mantenciones.map(
    (m) =>
      `<li>${escapar(m.partida)}: ${escapar(m.tarea)} (desde el ${escapar(fechaAviso(m.cuando))})</li>`,
  );
  const mensaje = p.accion === "avisar" ? `<p><b>Mensaje.</b> ${escapar(p.mensaje)}</p>` : "";
  return `<li><span class="chip ${clase}">${escapar(nombre)}</span><span><b>${escapar(u.proyecto)}, unidad ${escapar(u.unidad)}</b>
    <small>${escapar(p.motivo)}</small>
    <details><summary>Ver qué le toca</summary><ul>${[...garantias, ...mantenciones].join("")}</ul>${mensaje}</details></span></li>`;
}

/** Las campañas (seguimiento tras la lluvia, aviso de mantención) las aprueba quien tenga aprobar_campana. */
function aprobar(t: Tarea): string {
  if (!(TIPOS_CAMPANA as readonly string[]).includes(t.tipo) || t.estado !== "pendiente") return "";
  return formulario(
    "/api/proactivo",
    "aprobar_campana",
    `<input name="motivo" aria-label="Motivo de la aprobación" placeholder="Motivo de la aprobación" size="28"><button type="submit">Aprobar campaña</button>`,
    { id: t.id },
  );
}

function tarea(t: Tarea): string {
  const detalle = t.historial.length > 1 ? (t.historial.at(-1)?.detalle ?? "") : "";
  return `<li><span class="chip ${t.estado === "pendiente" ? "alerta" : ""}">${escapar(t.estado)}</span><span>${escapar(t.siguiente_paso)}
    <small>${escapar(t.id)}, ${escapar(nombreActor(t.responsable))}, vence ${fechaCorta(t.vence)}</small>${detalle ? `<small>${escapar(detalle)}</small>` : ""}${aprobar(t)}</span></li>`;
}

function seccionAvisos(v: VistaProactivo): string {
  const conAlgo = v.avisos.filter((a) => a.plan.accion !== "sin_aviso");
  const sinNada = v.avisos.length - conAlgo.length;
  const lista = conAlgo.length
    ? `<ul class="avisos">${conAlgo.map(aviso).join("")}</ul>`
    : `<p class="gris">Ninguna unidad tiene una garantía por vencer ni una mantención en el período.</p>`;
  const resto = sinNada
    ? `<p class="gris">${String(sinNada)} unidad${sinNada === 1 ? "" : "es"} sin nada que avisar.</p>`
    : "";
  return seccion(
    "avisos",
    "Mantención y garantía por vencer",
    `Un solo aviso por unidad: las garantías legales que vencen en ${String(v.aviso.dias_garantia)} días y las mantenciones del manual de los próximos ${String(v.aviso.dias_mantencion)}. No promete cobertura, y la jefatura aprueba la campaña de cada edificio. Regla <code>${escapar(v.reglas.mantencion)}</code>.`,
    `${lista}${resto}`,
  );
}

export function paginaProactivo(inmobiliaria: string, d: DatosProactivo): string {
  const v = d.vista;
  const escenarios = ESCENARIOS_CLIMA.map(
    (e) => `<option value="${e}"${e === v.escenario ? " selected" : ""}>${ESCENARIO[e]}</option>`,
  ).join("");
  const tareas = d.tareas.filter((t) => TIPOS.includes(t.tipo)).slice(-12);
  return documento(
    "Proactividad",
    inmobiliaria,
    "/proactivo",
    ESTILOS_PROACTIVO,
    `${cabecera("Proactividad", "A quién llamar para ver cómo va su compra, qué mantención o garantía recordarle y avisos antes de que alguien llame.", d.gobernanza, "proactivo", "ejecutivo")}
    <div class="simulador">
      <form class="reloj" method="get" action="/proactivo">
        <label>Hora de Chile<input type="datetime-local" name="reloj" value="${escapar(d.relojLocal)}"></label>
        <label>Escenario del clima<select name="escenario">${escenarios}</select></label>
        <button type="submit">Ver qué haría</button>
      </form>
      <p class="gris">Actúa desde ${String(v.umbral.mm_relevante)} mm con ${String(v.umbral.probabilidad_min)} % de probabilidad y ${String(v.umbral.horas_anticipacion)} h de anticipación (<code>${escapar(v.reglas.clima)}</code>). Clima de prueba.</p>
    </div>
    ${seccion("clima", "Clima", "Un pronóstico no genera reclamos, visitas ni llamadas: solo una tarea para administración. Con datos vencidos o sin proveedor, se suspende.", `<ul class="clima">${v.clima.map(clima).join("")}</ul>`)}
    ${seccionAvisos(v)}
    ${seccion("mudanzas", "Seguimiento de mudanza", `Una sola llamada 48 h después de la mudanza confirmada, en horario autorizado y por el canal que prefiere la persona. Regla <code>${escapar(v.reglas.mudanza)}</code>.`, `<ul class="mudanzas">${v.mudanzas.map(mudanza).join("")}</ul>`)}
    <div class="aplicar">${formulario("/api/proactivo", "aplicar", `<button type="submit" class="primario">Crear las tareas de este momento</button>`, { reloj: v.reloj, escenario: v.escenario })}</div>
    ${seccion("tareas", "Tareas creadas", "", tareas.length ? `<ul class="creadas">${tareas.map(tarea).join("")}</ul>` : `<p class="gris">Ninguna todavía.</p>`)}`,
  );
}
