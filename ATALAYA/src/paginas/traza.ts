// /traza: la línea de tiempo de un reclamo, para mostrarla en el proyector. Cada paso dice quién
// actuó (una persona, la IA, una regla o el sistema), qué regla se aplicó y con qué fundamento, qué
// herramienta usó, qué lo disparó y cuánto costó. Se arma en el servidor; el script solo vuelve a
// pedir la página cada 3 s para verla en vivo.

import { partesLocales } from "../dominio/tiempo.ts";
import {
  type Actor,
  type Evento,
  type Intento,
  type Regla,
  type TipoEvento,
  tipoDeCosto,
} from "../dominio/traza.ts";
import type { VistaTraza } from "../dominio/trazador.ts";
import { escapar } from "./comun.ts";
import { etiquetaCosto, ESTILOS_INDICADORES } from "./indicadores.ts";
import { encabezado, paginaConMarco, sinDatos } from "./marco.ts";

/** Las cuatro formas de actuar: es lo que distingue el color (siempre con el nombre escrito). */
type Familia = "ia" | "regla" | "persona" | "sistema";

const FAMILIA: Record<Familia, string> = {
  ia: "Inteligencia artificial: conversa y propone",
  regla: "Regla: decide siempre igual",
  persona: "Persona: confirma o resuelve",
  sistema: "Sistema: registra",
};

const ACTOR: Record<Actor, { nombre: string; familia: Familia }> = {
  cliente: { nombre: "Residente", familia: "persona" },
  agente_ia: { nombre: "IA", familia: "ia" },
  regla: { nombre: "Regla", familia: "regla" },
  tecnico: { nombre: "Técnico", familia: "persona" },
  subcontratista: { nombre: "Subcontratista", familia: "persona" },
  supervisor: { nombre: "Supervisor", familia: "persona" },
  sistema: { nombre: "Sistema", familia: "sistema" },
  constructora: { nombre: "Constructora", familia: "persona" },
  administracion: { nombre: "Administración", familia: "persona" },
  ejecutivo: { nombre: "Ejecutivo", familia: "persona" },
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
  .filtros { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; margin: 0 0 1.25rem; }
  .filtros > span { font-size: .875rem; font-weight: 600; color: var(--tinta-2); margin-right: .25rem; }
  .filtro { padding: .375rem .75rem; border: 1px solid var(--linea-fuerte); border-radius: var(--radio-chico); font: 600 .84375rem/1.4 var(--mono); color: var(--tinta); text-decoration: none; }
  .filtro:hover { border-color: var(--acento); }
  .filtro[aria-current] { background: var(--accion); border-color: var(--accion); color: var(--accion-tinta); }
  .falla-traza { border: 1px solid var(--error); color: var(--error); border-radius: var(--radio-chico); padding: .75rem 1rem; margin: 0 0 1.25rem; }

  .resumen { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14.5rem), 1fr)); gap: 1rem 2rem; padding: 1.125rem 0 1.25rem; border-block: 1px solid var(--linea-fuerte); margin-bottom: 1.5rem; }
  .dato small { display: block; font-size: .875rem; font-weight: 600; }
  .dato > b { display: block; font: 700 1.75rem/1.25 var(--display); letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .dato > span { color: var(--tinta-2); font-size: .9rem; }
  .conceptos { display: grid; grid-template-columns: 1fr auto; gap: .125rem 1rem; margin: .25rem 0 0; font-size: .9375rem; max-width: 18rem; }
  .conceptos dt { margin: 0; }
  .conceptos dd { margin: 0; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }

  .leyenda { display: flex; flex-wrap: wrap; gap: .375rem 1.5rem; margin: 0 0 1rem; padding: 0; list-style: none; font-size: .875rem; color: var(--tinta-2); }
  .leyenda li { display: flex; align-items: center; gap: .5rem; }
  .leyenda b { color: var(--tinta); font-variant-numeric: tabular-nums; }
  .muestra { width: .875rem; height: .875rem; border-radius: 4px; background: var(--f); border: 1px solid var(--fb, var(--f)); flex: none; }
  .ia { --f: var(--accion); --ft: var(--accion-tinta); }
  .regla { --f: var(--sol); --ft: var(--noche); }
  .persona { --f: var(--tinta); --ft: var(--fondo); }
  .sistema { --f: var(--tablero); --ft: var(--tinta-2); --fb: var(--linea-fuerte); }
  .actor { display: inline-block; background: var(--f); color: var(--ft); border: 1px solid var(--fb, var(--f)); border-radius: 6px; padding: .1875rem .625rem; font-size: .9375rem; font-weight: 600; line-height: 1.35; }

  .linea { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--linea); }
  .ev { display: grid; grid-template-columns: 5rem 8.5rem minmax(0, 1fr) 11.5rem; gap: .25rem 1.125rem; align-items: start; padding: 1rem .5rem; border-bottom: 1px solid var(--linea); scroll-margin-top: 5rem; }
  .ev:target { background: var(--acento-suave); }
  .ev.reciente { animation: llega 4s ease-out; }
  @keyframes llega { 0%, 40% { background: var(--acento-suave); } }
  .ev time { font-size: .9375rem; font-variant-numeric: tabular-nums; color: var(--tinta-2); padding-top: .25rem; }
  .ev p { margin: 0; }
  .ev .que { font-size: 1.125rem; line-height: 1.42; font-weight: 600; }
  .ev .paso { color: var(--tinta-2); font-size: .9rem; margin-top: .125rem; }
  .fundamento { margin-top: .5rem; border-left: 3px solid var(--sol); padding: .125rem 0 .125rem .875rem; font-size: 1rem; max-width: 78ch; }
  .fundamento > span { font-size: .875rem; color: var(--tinta-2); }
  .fundamento ul { margin: .125rem 0 0; padding-left: 1.125rem; }
  .herramienta { margin-top: .5rem !important; font-size: .9375rem; color: var(--tinta-2); }
  .herramienta b { color: var(--tinta); font-variant-numeric: tabular-nums; }
  .herramienta .ok { color: var(--ok); font-weight: 600; }
  .herramienta .falla { color: var(--error); font-weight: 600; }
  .ev details { margin-top: .5rem; font-size: .875rem; }
  .ev summary { font-weight: 500; color: var(--tinta-2); width: fit-content; }
  .ev dl.campos { margin: .25rem 0 .5rem; grid-template-columns: minmax(8rem, 11rem) minmax(0, 1fr); overflow-wrap: anywhere; }
  .costo { text-align: right; font-size: .9375rem; }
  .costo b { display: block; font-size: 1.0625rem; font-variant-numeric: tabular-nums; }
  .costo small { display: block; font-size: .8125rem; line-height: 1.4; }
  .pie-traza { color: var(--tinta-2); font-size: .875rem; max-width: 90ch; margin: 1.5rem 0 0; }
  .incrustada .cabeza .sub { display: none; }
  .incrustada .cabeza { margin-bottom: 1rem; }
  @media (max-width: 1100px) { .ev { grid-template-columns: 4.75rem 8rem minmax(0, 1fr); } .costo { grid-column: 3; text-align: left; } .costo b, .costo small { display: inline; margin-right: .375rem; } }
  @media (max-width: 640px) {
    .ev { grid-template-columns: auto minmax(0, 1fr); padding: 1rem 0; }
    .ev time { order: 1; text-align: right; }
    .ev > :nth-child(3), .costo { order: 2; grid-column: 1 / -1; }
    .ev .que { font-size: 1.0625rem; }
    .ev dl.campos { grid-template-columns: 7rem minmax(0, 1fr); }
  }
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

/** Sin ningún costo registrado no se muestra «US$ 0»: sería pasar un desconocido por medido. */
const monto = (n: number, vacio = "—") => (n > 0 ? usd(n) : vacio);

function clp(n: number, clpPorUsd: number): string {
  return `$${Math.round(n * clpPorUsd).toLocaleString("es-CL")} CLP`;
}

function actor(a: Actor): string {
  const { nombre, familia } = ACTOR[a];
  return `<span class="actor ${familia}">${escapar(nombre)}</span>`;
}

/** Hora con milisegundos, para leer inicio y fin de un intento. */
function horaMs(iso: string | null): string {
  return iso ? `${hora(iso)}.${String(new Date(iso).getUTCMilliseconds()).padStart(3, "0")}` : "—";
}

const ms = (n: number | null) => (n === null ? "sin medir" : `${n.toLocaleString("es-CL")} ms`);

const campo = (rotulo: string, valorHtml: string) => `<dt>${rotulo}</dt><dd>${valorHtml}</dd>`;

/** La regla que se aplicó y su fundamento: un texto con varias razones va como lista. */
function bloqueRegla(r: Regla): string {
  const razones = r.texto.split(" · ").map(escapar);
  const texto =
    razones.length > 1
      ? `<ul>${razones.map((x) => `<li>${x}</li>`).join("")}</ul>`
      : `<p>${razones.join("")}</p>`;
  return `<div class="fundamento"><span>Regla <code>${escapar(r.id)}</code></span>${texto}</div>`;
}

/** La herramienta en una línea: cuál, cuánto tardó (y cuánto fue esperar a una persona) y cómo terminó. */
function lineaHerramienta(i: Intento): string {
  const espera = i.espera_humana_ms ? `, de ellos ${ms(i.espera_humana_ms)} de espera humana` : "";
  return `<p class="herramienta" data-intento="${escapar(i.tool)}">Herramienta <code>${escapar(i.tool)}</code> <b>${ms(i.duracion_ms)}</b>${espera}, resultado <span class="${i.resultado === "ok" ? "ok" : "falla"}">${i.resultado}</span>${i.error ? `: ${escapar(i.error)}` : ""}</p>`;
}

/** Lo técnico del intento, para los detalles: tiempos, reintentos, versiones de reglas y de agente. */
function camposIntento(i: Intento): string {
  const repite = i.reintento_de
    ? `, repite <a href="#${escapar(i.reintento_de)}">${escapar(i.reintento_de)}</a>`
    : "";
  return [
    campo("Inicio y fin", `${horaMs(i.inicio)} a ${horaMs(i.fin)}`),
    campo(
      "Tiempos",
      `${ms(i.duracion_ms)} en total, ${ms(i.procesamiento_ms)} de procesamiento, ${ms(i.espera_humana_ms)} de espera humana`,
    ),
    campo("Repeticiones", `${String(i.reintentos)} reintentos${repite}`),
    campo(
      "Reglas vigentes",
      i.reglas.map((r) => `<code>${escapar(r)}</code>`).join(" ") || "ninguna",
    ),
    campo("Agente", escapar(i.version_agente)),
    campo("Fuente", escapar(i.fuente)),
  ].join("");
}

function columnaCosto(e: Evento): string {
  if (e.costo) {
    return `<b>${usd(e.costo.usd)}</b> ${etiquetaCosto(tipoDeCosto(e.costo))}<small>${escapar(e.costo.detalle)}</small>`;
  }
  if (!e.intento) return "";
  const c = e.intento.costo;
  return `${c.usd === null ? "" : `<b>${usd(c.usd)}</b> `}<small>Costo ${etiquetaCosto(c.tipo)}</small>`;
}

function filaEvento(e: Evento, porId: Map<string, Evento>): string {
  const causa = e.disparado_por ? porId.get(e.disparado_por) : undefined;
  const disparo = e.disparado_por
    ? `. Causa: <a href="#${escapar(e.disparado_por)}">${escapar(causa ? TIPO[causa.tipo] : e.disparado_por)}</a>${causa ? `, ${hora(causa.hora)}` : ""}`
    : "";
  const tipo = TIPO[e.tipo];
  const datos = Object.entries(e.datos)
    .filter(([, v]) => v !== null && v !== "")
    .map(([k, v]) => campo(escapar(k.replaceAll("_", " ")), escapar(String(v))))
    .join("");
  const costoIntento = e.intento ? campo("Costo", escapar(e.intento.costo.detalle)) : "";
  return `<li class="ev" id="${escapar(e.id)}">
    <time datetime="${escapar(e.hora)}">${hora(e.hora)}</time>
    <div>${actor(e.actor)}</div>
    <div>
      <p class="que">${escapar(e.resumen)}</p>
      <p class="paso">${escapar(tipo.charAt(0).toUpperCase() + tipo.slice(1))}${disparo}</p>
      ${e.regla ? bloqueRegla(e.regla) : ""}
      ${e.intento ? lineaHerramienta(e.intento) : ""}
      <details data-clave="${escapar(e.id)}"><summary>Detalles técnicos</summary><dl class="campos">${campo("Evento", `<code>${escapar(e.id)}</code>`)}${e.intento ? camposIntento(e.intento) : ""}${costoIntento}${datos}</dl></details>
    </div>
    <div class="costo">${columnaCosto(e)}</div>
  </li>`;
}

/** Cuántos pasos hizo cada familia: la IA, las reglas, las personas y el sistema. */
function leyenda(eventos: Evento[]): string {
  const cuenta = (f: Familia) => eventos.filter((e) => ACTOR[e.actor].familia === f).length;
  const filas = (Object.keys(FAMILIA) as Familia[]).map(
    (f) =>
      `<li class="${f}"><span class="muestra"></span><span>${FAMILIA[f]}</span><b>${String(cuenta(f))}</b></li>`,
  );
  return `<ul class="leyenda" aria-label="Pasos por quién actuó">${filas.join("")}</ul>`;
}

// En vivo: vuelve a pedir la página y cambia el contenido solo si es distinto. Conserva los
// detalles abiertos y el foco, marca los pasos nuevos y sigue el final si ya estabas ahí.
const SCRIPT_TRAZA = `
const viva = document.getElementById("traza-viva");
let ultima = viva.innerHTML;
const ids = (raiz, filtro) => new Set([...raiz.querySelectorAll(filtro)].map((e) => e.id || e.dataset.clave));
setInterval(async () => {
  if (document.hidden) return;
  try {
    const r = await fetch(location.href, { cache: "no-store" });
    if (!r.ok) return;
    const nueva = new DOMParser().parseFromString(await r.text(), "text/html").getElementById("traza-viva");
    if (!nueva || nueva.innerHTML === ultima) return;
    ultima = nueva.innerHTML;
    const abiertos = ids(viva, "details[open]");
    const antes = ids(viva, ".ev");
    const foco = document.activeElement && document.activeElement.closest("#traza-viva details");
    for (const d of nueva.querySelectorAll("details")) d.open = abiertos.has(d.dataset.clave);
    if (antes.size) for (const e of nueva.querySelectorAll(".ev")) e.classList.toggle("reciente", !antes.has(e.id));
    const alFinal = scrollY > 0 && innerHeight + scrollY > document.documentElement.scrollHeight - 160;
    viva.replaceChildren(...nueva.childNodes);
    if (foco) { const s = viva.querySelector('[data-clave="' + foco.dataset.clave + '"] summary'); if (s) s.focus({ preventScroll: true }); }
    if (alFinal) scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  } catch {}
}, 3000);
`;

export function paginaTraza(inmobiliaria: string, v: VistaTraza): string {
  const porId = new Map(v.eventos.map((e) => [e.id, e]));
  const r = v.costos_reclamo;
  const t = v.costos_total;
  const c = v.precios.clp_por_usd;
  const titulo = v.reclamo_id ? `Traza del reclamo ${v.reclamo_id}` : "Traza";
  const exportar = `/api/traza?descargar=1${v.reclamo_id ? `&reclamo=${encodeURIComponent(v.reclamo_id)}` : ""}`;
  const filtros = v.reclamos
    .map(
      (id) =>
        `<a class="filtro" href="/traza?reclamo=${encodeURIComponent(id)}"${id === v.reclamo_id ? ' aria-current="true"' : ""}>${escapar(id)}</a>`,
    )
    .join("");
  const resuelto = v.reclamo_id
    ? (t.por_reclamo.find((f) => f.reclamo_id === v.reclamo_id)?.resuelto ?? false)
    : false;
  const estado = v.reclamo_id ? (resuelto ? ", reclamo resuelto" : ", reclamo en curso") : "";
  const cuerpo = `<div id="traza-viva">
  ${encabezado(
    titulo,
    "Quién decidió cada paso, con qué regla, qué lo causó y cuánto costó. Se actualiza sola.",
    `<a class="boton" href="${escapar(exportar)}">Exportar JSON</a>`,
  )}
  ${v.falla ? `<p class="falla-traza">La traza no pudo anotar un evento (${escapar(hora(v.falla.hora))}): ${escapar(v.falla.error)}. El reclamo siguió su curso.</p>` : ""}
  ${filtros ? `<nav class="filtros" aria-label="Elegir reclamo"><span>Reclamo</span>${filtros}</nav>` : ""}
  ${
    v.eventos.length
      ? `<section class="resumen" aria-label="Costos">
    <div class="dato"><small>${v.reclamo_id ? "Costo de este reclamo" : "Costo total"}</small><b>${monto(r.total_usd, "Sin registro")}</b>
      <span>${r.total_usd > 0 ? clp(r.total_usd, c) : "Aún no llega un costo medido ni estimado"}${estado}</span></div>
    <div class="dato"><small>Por concepto</small><dl class="conceptos">
      <dt>Voz</dt><dd>${monto(r.por_concepto.voz)}</dd>
      <dt>Modelo de lenguaje</dt><dd>${monto(r.por_concepto.llm)}</dd>
      <dt>Workers AI</dt><dd>${monto(r.por_concepto.workers_ai)}</dd></dl></div>
    <div class="dato"><small>Según cómo se sabe</small><dl class="conceptos">
      <dt>${etiquetaCosto("medido")}</dt><dd>${monto(r.por_tipo.medido)}</dd>
      <dt>${etiquetaCosto("estimado")}</dt><dd>${monto(r.por_tipo.estimado)}</dd>
      <dt>${etiquetaCosto("desconocido")}</dt><dd>${String(r.intentos_sin_costo)} ${r.intentos_sin_costo === 1 ? "intento" : "intentos"}</dd></dl></div>
    <div class="dato"><small>Promedio por reclamo resuelto</small>
      <b>${monto(t.por_reclamo_resuelto_usd ?? 0, "Sin registro")}</b>
      <span>${String(t.reclamos_resueltos)} de ${String(t.reclamos)} reclamos resueltos${t.total_usd > 0 ? `, ${usd(t.total_usd)} en total` : ""}</span></div>
  </section>
  ${leyenda(v.eventos)}
  <ol class="linea">${v.eventos.map((e) => filaEvento(e, porId)).join("")}</ol>
  <p class="pie-traza">La voz se cobra por minuto (ElevenLabs), el modelo de lenguaje por token (medido por ElevenLabs o estimado de la transcripción) y Workers AI por neurona (estimado). Cada intento de herramienta lleva su costo como desconocido: no se mide por intento y no suma al total. Los precios están en /api/traza y se cambian con la variable PRECIOS.</p>`
      : sinDatos(
          "Todavía no hay pasos que mostrar",
          "Haz una llamada y cada decisión aparece aquí con su regla, su causa y su costo.",
          `<a class="boton primario" href="/llamada?prueba" target="_blank" rel="noopener">Hacer la llamada de prueba</a>`,
        )
  }
</div>`;
  return paginaConMarco({
    titulo,
    inmobiliaria,
    ruta: "/traza",
    estilos: `${ESTILOS_INDICADORES}${ESTILOS_TRAZA}`,
    cuerpo,
    script: SCRIPT_TRAZA,
  });
}
