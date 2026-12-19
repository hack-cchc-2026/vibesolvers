// /traza: la línea de tiempo de un reclamo, para mostrarla en el proyector. Cada paso dice quién
// actuó (cliente, IA, regla, técnico…), qué regla se aplicó, qué lo disparó y cuánto costó.
// Se arma en el servidor; el script solo vuelve a pedir la página cada 3 s para verla en vivo.

import { partesLocales } from "../dominio/tiempo.ts";
import {
  type Actor,
  type Evento,
  type Intento,
  type TipoEvento,
  tipoDeCosto,
} from "../dominio/traza.ts";
import type { VistaTraza } from "../dominio/trazador.ts";
import { ESTILOS, escapar } from "./comun.ts";
import { etiquetaCosto, ESTILOS_INDICADORES } from "./indicadores.ts";

const ACTOR: Record<Actor, { nombre: string; color: string }> = {
  cliente: { nombre: "Cliente", color: "#2563eb" },
  agente_ia: { nombre: "IA", color: "#7c3aed" },
  regla: { nombre: "Regla", color: "#b45309" },
  tecnico: { nombre: "Técnico", color: "#047857" },
  subcontratista: { nombre: "Subcontratista", color: "#0f766e" },
  supervisor: { nombre: "Supervisor", color: "#be185d" },
  sistema: { nombre: "Sistema", color: "#4b5563" },
  constructora: { nombre: "Constructora", color: "#9a3412" },
  administracion: { nombre: "Administración", color: "#1d4ed8" },
  ejecutivo: { nombre: "Ejecutivo", color: "#be185d" },
};

const TIPO: Record<TipoEvento, string> = {
  llamada_iniciada: "llamada iniciada",
  llamada_terminada: "llamada terminada",
  dato_extraido: "dato extraído",
  tool_llamada: "acción del agente",
  reclamo_registrado: "reclamo registrado",
  regla_aplicada: "regla aplicada",
  decision_garantia: "decisión de garantía",
  disponibilidad_consultada: "horas consultadas",
  visita_propuesta: "visita propuesta",
  llamada_tecnico: "llamada al técnico",
  visita_confirmada: "visita confirmada",
  visita_rechazada: "visita rechazada",
  visita_agendada: "visita agendada",
  contacto_solicitado: "contacto solicitado",
  llamada_subcontratista: "llamada al subcontratista",
  cierre: "cierre",
  correccion: "corrección",
  costo: "costo",
  error: "error",
  reintento: "reintento",
  encuesta: "encuesta",
  decision_retencion: "decisión de retención",
  filtro_aplicado: "filtro aplicado",
  solicitud_constructora: "solicitud a la constructora",
  respuesta_constructora: "respuesta de la constructora",
  incidente: "incidente",
  contacto_preventivo: "contacto preventivo",
  alerta_emergencia: "alerta de emergencia",
  accion_descartada: "acción descartada",
  tarea: "tarea programada",
  validacion_foto: "foto del chat",
  control_conversacion: "control de la conversación",
  cierre_llamada: "fin de la llamada",
};

const ESTILOS_TRAZA = `
  body { font-size: 17px; max-width: 1280px; }
  .cab { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px 18px; margin-bottom: 14px; }
  .cab h1 { font-size: 28px; }
  .cab nav { margin-left: auto; display: flex; gap: 12px; flex-wrap: wrap; font-size: 15px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 18px; }
  .chip { border: 1px solid var(--borde); border-radius: 999px; padding: 3px 12px; text-decoration: none; font-size: 15px; }
  .chip.activo { background: #2563eb; color: #fff; border-color: #2563eb; font-weight: 600; }
  .resumen { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 20px; }
  .dato { border: 1px solid var(--borde); border-radius: 12px; padding: 12px 16px; }
  .dato small { display: block; font-size: 13px; opacity: .7; text-transform: uppercase; letter-spacing: .05em; }
  .dato b { font-size: 26px; font-variant-numeric: tabular-nums; }
  .dato span { display: block; font-size: 14px; opacity: .8; }
  .quien { display: flex; flex-wrap: wrap; gap: 8px 14px; margin: 4px 0 0; }
  .quien > span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; opacity: 1; font-size: 15px; }
  .quien .actor { display: inline-block; opacity: 1; }
  .conceptos { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; margin-top: 4px; font-size: 16px; }
  .conceptos b { font-size: 16px; text-align: right; white-space: nowrap; }
  .linea { list-style: none; padding: 0; margin: 0; border-left: 3px solid var(--borde); }
  .ev { display: grid; grid-template-columns: 92px 128px minmax(0, 1fr) auto; gap: 4px 14px; align-items: start;
    padding: 12px 10px 12px 16px; border-bottom: 1px solid var(--borde); scroll-margin-top: 20px; }
  .ev:target { background: #facc1533; }
  .ev time { font-variant-numeric: tabular-nums; opacity: .75; padding-top: 2px; }
  .actor { display: inline-block; color: #fff; border-radius: 6px; padding: 2px 10px; font-weight: 600; font-size: 15px; text-align: center; }
  .ev p { margin: 0; }
  .ev .que { font-size: 18px; }
  .regla { margin-top: 6px !important; border-left: 4px solid #b45309; background: #b4530914; padding: 6px 10px; border-radius: 0 8px 8px 0; font-size: 15.5px; }
  .regla code { font-weight: 700; background: none; padding: 0; }
  .meta { font-size: 14px; opacity: .75; margin-top: 4px !important; }
  .costo { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; text-align: right; }
  .costo small { display: block; font-weight: 400; font-size: 12.5px; opacity: .7; max-width: 260px; white-space: normal; }
  details { font-size: 13.5px; margin-top: 4px; }
  details code { display: inline-block; margin: 2px 6px 0 0; }
  .intento { margin-top: 6px !important; font-size: 14px; color: var(--tinta-2); border-left: 3px solid var(--linea-fuerte); padding: 4px 10px; }
  .intento b { color: var(--tinta); font-variant-numeric: tabular-nums; }
  .intento .ok { color: var(--ok); font-weight: 600; }
  .intento .falla { color: var(--error); font-weight: 600; }
  .aviso { border: 1px solid #dc2626; background: #dc262614; border-radius: 10px; padding: 10px 14px; margin-bottom: 16px; }
  .vacio { opacity: .7; }
  @media (max-width: 760px) { .ev { grid-template-columns: 1fr; } .costo { text-align: left; } }
`;

function hora(iso: string): string {
  const f = new Date(iso);
  const p = partesLocales(f);
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${dos(p.hora)}:${dos(p.minuto)}:${dos(f.getUTCSeconds())}`;
}

function usd(n: number): string {
  return `US$ ${n.toLocaleString("es-CL", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
}

function clp(n: number, clpPorUsd: number): string {
  return `$${Math.round(n * clpPorUsd).toLocaleString("es-CL")} CLP`;
}

function actor(a: Actor): string {
  const { nombre, color } = ACTOR[a];
  return `<span class="actor" style="background:${color}">${escapar(nombre)}</span>`;
}

/** Hora con milisegundos, para leer inicio y fin de un intento. */
function horaMs(iso: string | null): string {
  return iso ? `${hora(iso)}.${String(new Date(iso).getUTCMilliseconds()).padStart(3, "0")}` : "—";
}

const ms = (n: number | null) => (n === null ? "sin medir" : `${n.toLocaleString("es-CL")} ms`);

/** El intento de la tool: inicio, fin, duración, resultado, reintentos, costo y reglas. */
function filaIntento(i: Intento): string {
  const espera = i.espera_humana_ms
    ? ` (procesamiento ${ms(i.procesamiento_ms)} · espera humana ${ms(i.espera_humana_ms)})`
    : "";
  const costo = i.costo.usd === null ? "sin monto" : usd(i.costo.usd);
  return `<p class="intento" data-intento="${escapar(i.tool)}">
    Intento de <code>${escapar(i.tool)}</code>: inicio <b>${horaMs(i.inicio)}</b> · fin <b>${horaMs(i.fin)}</b> ·
    <b>${ms(i.duracion_ms)}</b>${espera} ·
    resultado <span class="${i.resultado === "ok" ? "ok" : "falla"}">${i.resultado}</span>${i.error ? ` (${escapar(i.error)})` : ""} ·
    reintentos <b>${String(i.reintentos)}</b>${i.reintento_de ? ` (repite <a href="#${escapar(i.reintento_de)}">${escapar(i.reintento_de)}</a>)` : ""}<br>
    Costo: ${etiquetaCosto(i.costo.tipo)} ${costo} <small>${escapar(i.costo.detalle)}</small><br>
    Reglas: ${i.reglas.length ? i.reglas.map((r) => `<code>${escapar(r)}</code>`).join(" ") : "—"} ·
    agente: ${escapar(i.version_agente)} · fuente: ${escapar(i.fuente)}
  </p>`;
}

function filaEvento(e: Evento, porId: Map<string, Evento>): string {
  const causa = e.disparado_por ? porId.get(e.disparado_por) : undefined;
  const disparo = e.disparado_por
    ? ` · disparado por <a href="#${escapar(e.disparado_por)}">${escapar(e.disparado_por)}${causa ? ` (${escapar(TIPO[causa.tipo])})` : ""}</a>`
    : "";
  const datos = Object.entries(e.datos).filter(([, v]) => v !== null && v !== "");
  return `<li class="ev" id="${escapar(e.id)}">
    <time datetime="${escapar(e.hora)}">${hora(e.hora)}</time>
    <div>${actor(e.actor)}</div>
    <div>
      <p class="que">${escapar(e.resumen)}</p>
      ${e.regla ? `<p class="regla"><code>${escapar(e.regla.id)}</code> ${escapar(e.regla.texto)}</p>` : ""}
      ${e.intento ? filaIntento(e.intento) : ""}
      <p class="meta">${escapar(e.id)} · ${escapar(TIPO[e.tipo])}${disparo}</p>
      ${
        datos.length
          ? `<details><summary>datos</summary>${datos
              .map(([k, v]) => `<code>${escapar(k)}: ${escapar(String(v))}</code>`)
              .join("")}</details>`
          : ""
      }
    </div>
    <div class="costo">${e.costo ? `${usd(e.costo.usd)} ${etiquetaCosto(tipoDeCosto(e.costo))}<small>${escapar(e.costo.detalle)}</small>` : ""}</div>
  </li>`;
}

/** Cuántas decisiones tomó cada tipo de actor: personas, IA, reglas y sistema. */
function quienDecidio(eventos: Evento[]): string {
  const cuenta = new Map<Actor, number>();
  for (const e of eventos) cuenta.set(e.actor, (cuenta.get(e.actor) ?? 0) + 1);
  return [...cuenta].map(([a, n]) => `<span>${actor(a)} × ${n}</span>`).join("");
}

export function paginaTraza(inmobiliaria: string, v: VistaTraza): string {
  const porId = new Map(v.eventos.map((e) => [e.id, e]));
  const r = v.costos_reclamo;
  const t = v.costos_total;
  const c = v.precios.clp_por_usd;
  const titulo = v.reclamo_id ? `Traza del reclamo ${v.reclamo_id}` : "Traza";
  const exportar = `/api/traza?descargar=1${v.reclamo_id ? `&reclamo=${encodeURIComponent(v.reclamo_id)}` : ""}`;
  const chips = v.reclamos
    .map(
      (id) =>
        `<a class="chip${id === v.reclamo_id ? " activo" : ""}" href="/traza?reclamo=${encodeURIComponent(id)}">${escapar(id)}</a>`,
    )
    .join("");
  const resuelto = v.reclamo_id
    ? (t.por_reclamo.find((f) => f.reclamo_id === v.reclamo_id)?.resuelto ?? false)
    : false;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(titulo)} · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_TRAZA}${ESTILOS_INDICADORES}</style>
</head>
<body>
<div id="contenido">
  <div class="cab">
    <h1>${escapar(titulo)}</h1>
    <span class="sub">Quién decidió qué, con qué regla, qué lo disparó y cuánto costó</span>
    <nav><a href="/agenda">Agenda</a><a href="${escapar(exportar)}">Exportar JSON</a></nav>
  </div>
  ${v.falla ? `<p class="aviso">La traza no pudo anotar un evento (${escapar(hora(v.falla.hora))}): ${escapar(v.falla.error)}. El reclamo siguió su curso.</p>` : ""}
  ${chips ? `<p class="chips">${chips}</p>` : ""}
  <div class="resumen">
    <div class="dato"><small>${v.reclamo_id ? "Costo de este reclamo" : "Costo total"}</small><b>${usd(r.total_usd)}</b>
      <span>${clp(r.total_usd, c)}${v.reclamo_id ? ` · ${resuelto ? "resuelto" : "en curso"}` : ""}</span></div>
    <div class="dato"><small>Por concepto</small><div class="conceptos">
      <span>Voz</span><b>${usd(r.por_concepto.voz)}</b>
      <span>LLM</span><b>${usd(r.por_concepto.llm)}</b>
      <span>Workers AI</span><b>${usd(r.por_concepto.workers_ai)}</b></div></div>
    <div class="dato"><small>Por reclamo resuelto (todos)</small>
      <b>${t.por_reclamo_resuelto_usd === null ? "—" : usd(t.por_reclamo_resuelto_usd)}</b>
      <span>${t.reclamos_resueltos} de ${t.reclamos} reclamos · total ${usd(t.total_usd)}</span></div>
    <div class="dato"><small>Medido / estimado</small><div class="conceptos">
      <span>${etiquetaCosto("medido")}</span><b>${usd(r.por_tipo.medido)}</b>
      <span>${etiquetaCosto("estimado")}</span><b>${usd(r.por_tipo.estimado)}</b>
      <span>${etiquetaCosto("desconocido")}</span><b>${String(r.intentos_sin_costo)} intentos</b></div></div>
    <div class="dato"><small>Quién actuó</small><div class="quien">${quienDecidio(v.eventos) || '<span class="vacio">—</span>'}</div></div>
  </div>
  ${
    v.eventos.length
      ? `<ol class="linea">${v.eventos.map((e) => filaEvento(e, porId)).join("")}</ol>`
      : `<p class="vacio">Todavía no hay eventos. Haz una llamada (o una <a href="/llamada?prueba">llamada de prueba</a>) y aparecen aquí.</p>`
  }
  <p class="meta">Costos: voz por minuto (ElevenLabs), LLM por token (medido por ElevenLabs o estimado de la transcripción) y Workers AI por neurona (estimado). Cada intento de tool lleva su costo como desconocido: no se mide por intento y no suma al total. Precios en /api/traza → precios; se cambian con la variable PRECIOS.</p>
</div>
<script>
// En vivo: vuelve a pedir la página y reemplaza el contenido si cambió (salvo con datos abiertos).
setInterval(async () => {
  if (document.hidden || document.querySelector("details[open]")) return;
  try {
    const r = await fetch(location.href, { cache: "no-store" });
    const html = await r.text();
    const nuevo = new DOMParser().parseFromString(html, "text/html").getElementById("contenido");
    const actual = document.getElementById("contenido");
    if (nuevo && actual && nuevo.innerHTML !== actual.innerHTML) actual.innerHTML = nuevo.innerHTML;
  } catch {}
}, 3000);
</script>
</body>
</html>`;
}
