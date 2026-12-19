// /panel: lo que el agente le entrega a la constructora. Fallas repetidas por partida y
// subcontratista (para decidir retenciones y con quién seguir), garantía vs mal uso, acierto del
// agente según los técnicos, resueltos en la llamada y primera respuesta. Se arma en el servidor,
// sin scripts ni gráficos: HTML simple que se lee en un proyector. Se recarga solo cada 20 s.

import type { Cierre } from "../dominio/cierre.ts";
import type { Indicadores } from "../dominio/indicadores.ts";
import type { Alerta, Nivel, Panel, Promedio } from "../dominio/panel.ts";
import type { Patrones } from "../dominio/patrones.ts";
import type { Retenciones } from "../dominio/retenciones.ts";
import { cambiosDe } from "./cierre.ts";
import { escapar } from "./comun.ts";
import { ESTILOS_INDICADORES, seccionIndicadores } from "./indicadores.ts";
import { encabezado, paginaConMarco, sinDatos } from "./marco.ts";
import { ESTILOS_PATRONES, seccionPatrones } from "./patrones.ts";
import { ESTILOS_RETENCIONES, seccionContratos, seccionRetenciones } from "./retenciones.ts";

// Los bloques del panel los comparten retenciones.ts, patrones.ts e indicadores.ts: una sección
// con título y, dentro, un solo nivel de recuadro (una tabla o una lista de decisiones).
const ESTILOS_PANEL = `
  .kpis { grid-template-columns: repeat(3, 1fr); }
  @media (min-width: 1280px) { .kpis { grid-template-columns: repeat(6, 1fr); } }
  .indice { display: flex; gap: .25rem 1.25rem; flex-wrap: wrap; font-size: .875rem; margin: 1rem 0 0; padding-bottom: .75rem; border-bottom: 1px solid var(--linea); }
  .indice a { text-decoration: none; font-weight: 600; padding: .25rem 0; }
  .indice a:hover { text-decoration: underline; }
  .bloque { margin-top: 2.75rem; scroll-margin-top: 4rem; }
  .bloque > header { display: flex; align-items: baseline; gap: .375rem 1rem; flex-wrap: wrap; margin-bottom: .875rem; }
  .bloque > header h2 { margin: 0; font-size: 1.5rem; }
  .bloque > header .etiqueta-seccion { margin-left: auto; font-size: .8125rem; }
  .bloque > .sub { margin: -.375rem 0 1.125rem; }
  .bloque h3 { margin: 1.75rem 0 .625rem; font-size: 1.0625rem; }
  .recuadro { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: .375rem 1.25rem; overflow-x: auto; }
  .recuadro th, .recuadro td { padding-block: .625rem; }
  .recuadro th { vertical-align: bottom; }
  .dos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 0 2.5rem; }
  .decision { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr); gap: .25rem 1.25rem; padding: .9375rem 0; border-bottom: 1px solid var(--linea); }
  .decision:last-child { border-bottom: 0; }
  .decision > div:first-child { padding-top: .125rem; }
  .decision strong { display: block; font-size: 1.0625rem; line-height: 1.4; font-weight: 600; }
  .decision p { margin: .25rem 0 0; }
  .decision .regla { font-size: .8125rem; color: var(--tinta-2); }
  .barras { display: grid; grid-template-columns: max-content minmax(4rem, 1fr) max-content; gap: .5rem .875rem; align-items: center; margin: 0; font-variant-numeric: tabular-nums; }
  .barras > div { display: contents; }
  .barras dt { color: var(--tinta-2); }
  .barras dd { margin: 0; text-align: right; }
  .barras .riel { height: .625rem; background: var(--tablero); border-radius: 3px; overflow: hidden; }
  .barras .riel i { display: block; height: 100%; background: var(--acento); border-radius: 3px; }
  .tachado { text-decoration: line-through; color: var(--tinta-3); }
  .pie { font-size: .8125rem; color: var(--tinta-2); margin-top: 2.75rem; max-width: 80ch; }
  @media (max-width: 700px) {
    .bloque { margin-top: 2.25rem; }
    .recuadro { padding: .25rem 1rem; }
    .recuadro:not(.indicadores) > table { min-width: 46rem; }
    .kpi .valor { font-size: 1.5rem; }
    .decision { grid-template-columns: 1fr; }
    .kpis { grid-template-columns: 1fr 1fr; }
    .barras { grid-template-columns: max-content minmax(2rem, 1fr) max-content; gap: .5rem .625rem; }
  }
`;

const ETIQUETA: Record<Nivel, string> = {
  retencion: "Retención",
  revision: "Revisar partida",
  uso: "Mal uso o mantención",
};

const CHIP_NIVEL: Record<Nivel, string> = { retencion: "mal", revision: "alerta", uso: "" };

const QUE_HACER: Record<Nivel | "ninguno", string> = {
  retencion: "<b>Revisar antes de liquidar la retención</b>",
  revision: "Pedir revisión de la partida",
  uso: "Explicar uso y mantención al propietario",
  ninguno: `<span class="gris">Sin fallas repetidas</span>`,
};

const pct = (n: number, de: number) => (de ? `${Math.round((n * 100) / de)}%` : "—");

/** Minutos como se dicen: «al instante», «5 h», «2,5 días». */
export function duracion(min: number | null): string {
  if (min === null) return "—";
  if (min < 1) return "al instante";
  if (min < 60) return `${Math.round(min)} min`;
  if (min < 1440) return `${Math.round(min / 60)} h`;
  return `${(Math.round((min / 1440) * 10) / 10).toLocaleString("es-CL")} días`;
}

function alerta(a: Alerta): string {
  return `<div class="decision">
    <div><span class="chip ${CHIP_NIVEL[a.nivel]}">${ETIQUETA[a.nivel]}</span></div>
    <div><strong>${escapar(a.texto)}</strong>
      <p>${escapar(a.accion)}</p>
      <p class="regla">Proyectos: ${escapar(a.proyectos.join(", ") || "—")} · ${a.casos} reclamos en total · Regla: ${escapar(a.regla)}</p></div>
  </div>`;
}

/** Una distribución en barras de un solo color: el nombre, la barra y la cifra, sin leyenda. */
function barras(filas: readonly { rotulo: string; n: number; cifra: string }[], max: number) {
  return `<dl class="barras">${filas
    .map(
      (f) =>
        `<div><dt>${f.rotulo}</dt><span class="riel"><i style="width:${String((f.n * 100) / Math.max(1, max))}%"></i></span><dd>${f.cifra}</dd></div>`,
    )
    .join("")}</dl>`;
}

function garantia(g: Panel["garantia"]): string {
  const partes = [
    ["Cubiertas por garantía", g.cubiertas],
    ["Falla, fuera de plazo legal", g.fueraDePlazo],
    ["Mal uso", g.malUso],
    ["Falta de mantención", g.mantencion],
  ] as const;
  const total = partes.reduce((s, [, n]) => s + n, 0);
  return `${barras(
    partes.map(([rotulo, n]) => ({
      rotulo,
      n,
      cifra: `<b>${String(n)}</b> <small>de ${String(total)} (${pct(n, total)})</small>`,
    })),
    total,
  )}
  <p class="gris">Visitas sin cerrar, que todavía no cuentan: <b>${String(g.sinCerrar)}</b>. Se cierran en <a href="/cierre">Cierre de visitas</a>.</p>`;
}

/** «5,6 / 7» o «—». */
function nota(p: Promedio): string {
  return p.promedio === null ? "—" : `${p.promedio.toLocaleString("es-CL")}&nbsp;/&nbsp;7`;
}

function encuesta(e: Panel["encuesta"]): string {
  return `${barras(
    e.distribucion.map((n, i) => ({
      rotulo: `Nota ${String(i + 1)}`,
      n,
      cifra: `<b>${String(n)}</b>`,
    })),
    Math.max(...e.distribucion),
  )}
  <p>Promedio: <b>${nota(e)}</b> (${String(e.n)} respuestas) · Resueltos en la llamada: <b>${nota(e.resueltosEnLlamada)}</b> (${String(e.resueltosEnLlamada.n)}) · Con visita: <b>${nota(e.conVisita)}</b> (${String(e.conVisita.n)})</p>
  <p class="gris">«Del 1 al 7, ¿qué tan útil te fue esta llamada?»: la pregunta el agente al final o la marca la persona en la pantalla de la llamada al colgar.</p>`;
}

function correcciones(cierres: readonly Cierre[]): string {
  if (!cierres.length)
    return sinDatos(
      "Todavía no hay cierres en la demostración",
      "Cuando quien fue a la visita la cierra, aquí se ve qué dijo el agente y qué corrigió la persona.",
      `<a class="boton" href="/cierre">Cerrar una visita</a>`,
    );
  const filas = cierres
    .map((c) => {
      const cambios = cambiosDe(c) || `<span class="chip ok">El agente acertó</span>`;
      return `<tr><td><a href="/traza?reclamo=${encodeURIComponent(c.reclamo_id)}">${escapar(c.reclamo_id)}</a></td><td>${escapar(c.por.nombre)}</td><td>${cambios}</td><td>${c.estado === "cerrado" ? `<span class="chip ok">Cerrado</span>` : `<span class="chip mal">Reabierto</span>`}</td></tr>`;
    })
    .join("");
  return `<div class="recuadro"><table><tr><th>Reclamo</th><th>Quién cerró</th><th>Agente → corregido</th><th>Estado</th></tr>${filas}</table></div>`;
}

/** Los pendientes vencidos suben al resumen: son lo primero que hay que atender. */
function kpiVencidos(ind: Indicadores): string {
  const i = ind.indicadores.find((x) => x.id === "pendientes_vencidos");
  if (!i) return "";
  const n = i.numerador ?? 0;
  return `<div class="kpi"><div class="rotulo">Pendientes vencidos</div><div class="valor">${i.numerador === null ? "—" : String(n)}${i.denominador === null ? "" : `<small> / ${String(i.denominador)}</small>`}</div><div class="detalle">${
    i.denominador === null
      ? "sin datos en el período"
      : n > 0
        ? `<span class="chip mal">Requieren atención</span>`
        : i.denominador > 0
          ? "todos dentro de plazo"
          : "no hay tareas pendientes"
  }</div></div>`;
}

export function paginaPanel(
  inmobiliaria: string,
  {
    panel: p,
    cierres,
    patrones,
    retenciones,
    indicadores,
  }: {
    panel: Panel;
    cierres: readonly Cierre[];
    patrones?: Patrones;
    retenciones?: Retenciones;
    indicadores?: Indicadores;
  },
): string {
  const alertas = p.alertas.length
    ? p.alertas.map(alerta).join("")
    : `<p class="gris">Sin fallas repetidas.</p>`;
  const subs = p.subcontratistas
    .map(
      (s) => `<tr><td><b>${escapar(s.nombre)}</b></td><td>${escapar(s.partidas.join(", "))}</td>
        <td class="n">${s.proyectos.length}</td><td class="n">${s.casos}</td><td class="n"><b>${s.fallas}</b></td>
        <td class="n">${s.malUsoOMantencion}</td><td class="n">${s.corregidas}</td>
        <td>${QUE_HACER[s.nivel ?? "ninguno"]}</td></tr>`,
    )
    .join("");
  const proyectos = p.proyectos
    .map(
      (r) => `<tr><td><b>${escapar(r.proyecto)}</b></td><td class="n">${r.casos}</td>
        <td class="n">${r.resueltosEnLlamada}</td><td class="n">${r.fallas}</td><td class="n">${nota(r.encuesta)}</td>
        <td>${r.partidas
          .slice(0, 4)
          .map((x) => `${escapar(x.partida)} (${x.casos})`)
          .join(", ")}</td></tr>`,
    )
    .join("");
  const kpi = (rotulo: string, valor: string, detalle: string) =>
    `<div class="kpi"><div class="rotulo">${rotulo}</div><div class="valor">${valor}</div><div class="detalle">${detalle}</div></div>`;
  const bloque = (id: string, titulo: string, contenido: string, etiqueta = "") =>
    `<section class="bloque" id="${id}"><header><h2>${titulo}</h2>${etiqueta ? `<span class="etiqueta-seccion">${etiqueta}</span>` : ""}</header>${contenido}</section>`;
  const indice = [
    retenciones ? ["retenciones", "Retenciones y decisiones"] : null,
    ["decisiones", "Decisiones sugeridas"],
    indicadores ? ["seguimiento", "Seguimiento"] : null,
    ["calidad", "Garantía y encuesta"],
    ["subcontratistas", "Subcontratistas y proyectos"],
    retenciones ? ["contratos", "Contratos"] : null,
    ["cierres", "Cierres"],
    patrones ? ["patrones", "Patrones"] : null,
  ]
    .flatMap((x) => (x ? [`<a href="#${x[0] ?? ""}">${x[1] ?? ""}</a>`] : []))
    .join("");
  return paginaConMarco({
    titulo: "Panel de postventa",
    inmobiliaria,
    ruta: "/panel",
    cabeza: `\n<meta http-equiv="refresh" content="20">`,
    estilos: `${ESTILOS_PANEL}${ESTILOS_PATRONES}${ESTILOS_RETENCIONES}${ESTILOS_INDICADORES}`,
    cuerpo: `${encabezado(
      "Panel de postventa",
      "Qué retener, a quién pedir revisión y con quién trabajar en el próximo proyecto. Cuenta lo que corrigió el técnico al cerrar, no lo que supuso el agente.",
      `<span class="gris">Se actualiza solo cada 20 segundos</span>`,
    )}

  <div class="kpis">
    ${kpi("Reclamos", String(p.total), `${String(p.enVivo)} de la demostración en vivo`)}
    ${kpi("Resueltos en la llamada", `${String(p.resueltosEnLlamada.n)}<small> / ${String(p.resueltosEnLlamada.deVoz)}</small>`, `${pct(p.resueltosEnLlamada.n, p.resueltosEnLlamada.deVoz)} de los atendidos por voz, sin visita`)}
    ${kpi("Primera respuesta", duracion(p.primeraRespuesta.voz), `antes, por correo: ${duracion(p.primeraRespuesta.correo)}`)}
    ${kpi("Nota de la llamada", nota(p.encuesta), `${String(p.encuesta.n)} respuestas de clientes`)}
    ${kpi("Acierto del agente", `${String(p.acierto.n)}<small> / ${String(p.acierto.de)}</small>`, `${pct(p.acierto.n, p.acierto.de)} de los cierres sin corrección del técnico`)}
    ${indicadores ? kpiVencidos(indicadores) : ""}
  </div>
  <nav class="indice" aria-label="Secciones del panel">${indice}</nav>

  ${retenciones ? seccionRetenciones(retenciones) : ""}

  ${bloque("decisiones", "Decisiones sugeridas", `<div class="recuadro">${alertas}</div>`, "Cada una cita la regla que la disparó")}

  ${indicadores ? seccionIndicadores(indicadores) : ""}

  <div class="dos" id="calidad">
    ${bloque("garantia", "Garantía vs. mal uso", garantia(p.garantia), "visitas cerradas")}
    ${bloque("encuesta", "Encuesta al final de la llamada", encuesta(p.encuesta), "de 1 a 7")}
  </div>

  ${bloque(
    "subcontratistas",
    "Por subcontratista",
    `<div class="recuadro"><table>
    <tr><th>Subcontratista</th><th>Partidas</th><th class="n">Proyectos</th><th class="n">Reclamos</th><th class="n">Fallas de construcción</th><th class="n">Mal uso o mantención</th><th class="n">Corregidas</th><th>Qué hacer</th></tr>
    ${subs}
  </table></div>`,
  )}

  ${bloque(
    "proyectos",
    "Por proyecto",
    `<div class="recuadro"><table>
    <tr><th>Proyecto</th><th class="n">Reclamos</th><th class="n">Resueltos en la llamada</th><th class="n">Fallas de construcción</th><th class="n">Nota</th><th>Partidas con más reclamos</th></tr>
    ${proyectos}
  </table></div>`,
  )}

  ${retenciones ? seccionContratos(retenciones) : ""}

  ${bloque("cierres", "Cierres de la demostración en vivo", correcciones(cierres), "Lo que dijo el agente y lo que corrigió el técnico")}

  ${patrones ? seccionPatrones(patrones) : ""}

  <p class="pie">Historial ficticio de la demostración (junio a diciembre de 2026; hasta octubre por correo, desde noviembre con el agente de voz) más los reclamos de la demostración en vivo.</p>`,
  });
}
