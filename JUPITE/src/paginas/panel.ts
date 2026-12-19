// /panel: lo que el agente le entrega a la constructora. Fallas repetidas por partida y
// subcontratista (para decidir retenciones y con quién seguir), garantía vs mal uso, acierto del
// agente según los técnicos, resueltos en la llamada y primera respuesta. Se arma en el servidor,
// sin scripts ni gráficos: HTML simple que se lee en un proyector. Se recarga solo cada 20 s.

import type { Cierre } from "../dominio/cierre.ts";
import type { Indicadores } from "../dominio/indicadores.ts";
import type { Alerta, Nivel, Panel, Promedio } from "../dominio/panel.ts";
import type { Patrones } from "../dominio/patrones.ts";
import type { Retenciones } from "../dominio/retenciones.ts";
import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESTILOS_INDICADORES, seccionIndicadores } from "./indicadores.ts";
import { navegacion } from "./operacion.ts";
import { ESTILOS_PATRONES, seccionPatrones } from "./patrones.ts";
import { ESTILOS_RETENCIONES, seccionRetenciones } from "./retenciones.ts";

const ESTILOS_PANEL = `
  body { max-width: 1180px; }
  .seccion { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: 20px 24px; margin-bottom: 16px; box-shadow: var(--sombra); }
  .seccion > header { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .seccion > header h2 { margin: 0; font-size: 18px; }
  .seccion > header .etiqueta-seccion { margin-left: auto; }
  .dos { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 16px; }
  .dos .seccion { margin-bottom: 0; }
  .decisiones { display: grid; gap: 10px; }
  .alerta { --color: var(--tinta-3); position: relative; border: 1px solid var(--linea); border-radius: var(--radio-chico); padding: 12px 16px 12px 18px; background: var(--superficie-2); }
  .alerta::before { content: ""; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 3px; background: var(--color); }
  .alerta.retencion { --color: var(--error); }
  .alerta.revision { --color: var(--aviso); }
  .alerta.uso { --color: var(--info); }
  .alerta strong { font-size: 15px; font-weight: 600; }
  .alerta .accion { margin-top: 3px; color: var(--tinta); }
  .alerta .regla { font-size: 12.5px; color: var(--tinta-3); margin-top: 4px; }
  .etiqueta { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .6px; color: var(--color); margin-right: 8px; }
  .tabla { overflow-x: auto; }
  .barra-apilada { display: flex; height: 10px; border-radius: 999px; overflow: hidden; background: var(--tablero); margin: 6px 0 14px; gap: 2px; }
  .barra-apilada div { min-width: 0; }
  .leyenda { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 6px 18px; font-size: 13.5px; color: var(--tinta-2); }
  .leyenda b { font: 700 14px var(--mono); color: var(--tinta); font-variant-numeric: tabular-nums; }
  .leyenda i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 7px; }
  .tachado { text-decoration: line-through; color: var(--tinta-3); }
  .encuesta { display: grid; grid-template-columns: minmax(200px, 1fr) 1fr; gap: 10px 28px; align-items: start; }
  @media (max-width: 700px) { .encuesta, .dos { grid-template-columns: 1fr; } }
  .encuesta p { margin: 0 0 8px; }
  .nota-fila { display: grid; grid-template-columns: 14px 1fr 26px; gap: 10px; align-items: center; font: 12px var(--mono); color: var(--tinta-2); margin-bottom: 5px; }
  .nota-barra { height: 8px; background: var(--tablero); border-radius: 999px; overflow: hidden; }
  .nota-barra div { height: 100%; background: var(--acento); border-radius: 999px; }
  .grande { font: 700 26px var(--mono); letter-spacing: -.8px; }
  .pie { font-size: 12.5px; color: var(--tinta-3); margin-top: 28px; }
`;

const ETIQUETA: Record<Nivel, string> = {
  retencion: "Retención",
  revision: "Revisar partida",
  uso: "Mal uso / mantención",
};

const QUE_HACER: Record<Nivel | "ninguno", string> = {
  retencion: "<b>Revisar antes de liquidar la retención</b>",
  revision: "Pedir revisión de la partida",
  uso: "Explicar uso y mantención al propietario",
  ninguno: "✓ Sin fallas repetidas",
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
  return `<div class="alerta ${a.nivel}">
    <span class="etiqueta">${ETIQUETA[a.nivel]}</span><strong>${escapar(a.texto)}</strong>
    <div class="accion">→ ${escapar(a.accion)}</div>
    <div class="regla">Proyectos: ${escapar(a.proyectos.join(", ") || "—")} · ${a.casos} reclamos en total · Regla: ${escapar(a.regla)}</div>
  </div>`;
}

function garantia(g: Panel["garantia"]): string {
  const partes = [
    ["Cubiertas por garantía", g.cubiertas, "#e06666"],
    ["Falla, fuera de plazo legal", g.fueraDePlazo, "#a07bd6"],
    ["Mal uso", g.malUso, "#5b8def"],
    ["Falta de mantención", g.mantencion, "#2fb3b3"],
  ] as const;
  const total = partes.reduce((s, [, n]) => s + n, 0);
  const barra = partes
    .filter(([, n]) => n > 0)
    .map(
      ([, n, color]) =>
        `<div title="${pct(n, total)}" style="width:${(n * 100) / total}%;background:${color}"></div>`,
    )
    .join("");
  const leyenda = partes
    .map(
      ([t, n, color]) =>
        `<span><i style="background:${color}"></i>${t} <b>${n}</b> <small>/ ${total}</small></span>`,
    )
    .join("");
  return `<div class="barra-apilada">${barra}</div><div class="leyenda">${leyenda}<span><i style="background:var(--linea-fuerte)"></i>Visitas sin cerrar <b>${g.sinCerrar}</b></span></div>`;
}

/** «5,6 / 7» o «—». */
function nota(p: Promedio): string {
  return p.promedio === null ? "—" : `${p.promedio.toLocaleString("es-CL")} / 7`;
}

function encuesta(e: Panel["encuesta"]): string {
  const max = Math.max(1, ...e.distribucion);
  const filas = e.distribucion
    .map(
      (n, i) =>
        `<div class="nota-fila"><span>${String(i + 1)}</span><div class="nota-barra"><div style="width:${(n * 100) / max}%"></div></div><span>${String(n)}</span></div>`,
    )
    .join("");
  return `<div class="encuesta">
    <div>${filas}</div>
    <div>
      <p><span class="grande">${nota(e)}</span><br><span class="gris">promedio · ${String(e.n)} respuestas</span></p>
      <p>Resueltos en la llamada: <b>${nota(e.resueltosEnLlamada)}</b> (${String(e.resueltosEnLlamada.n)}) · Con visita: <b>${nota(e.conVisita)}</b> (${String(e.conVisita.n)})</p>
      <p class="gris">«Del 1 al 7, ¿qué tan útil te fue esta llamada?»: la pregunta el agente al final o la marca la persona en /llamada al colgar.</p>
    </div>
  </div>`;
}

function correcciones(cierres: readonly Cierre[]): string {
  if (!cierres.length)
    return `<p class="gris">Todavía no hay cierres en la demo. Cierra una visita en <a href="/cierre">/cierre</a> y aparece aquí.</p>`;
  const filas = cierres
    .map((c) => {
      const cambios = c.correcciones.length
        ? c.correcciones
            .map(
              (k) =>
                `${escapar(k.campo)}: <span class="tachado">${escapar(k.agente ?? "—")}</span> → <b>${escapar(k.corregido)}</b>`,
            )
            .join("<br>")
        : "✓ el agente acertó";
      return `<tr><td>${escapar(c.reclamo_id)}</td><td>${escapar(c.por.nombre)}</td><td>${cambios}</td><td>${c.estado === "cerrado" ? "Cerrado" : "<b>Reabierto</b>"}</td></tr>`;
    })
    .join("");
  return `<div class="tabla"><table><tr><th>Reclamo</th><th>Quién cerró</th><th>Agente → corregido</th><th>Estado</th></tr>${filas}</table></div>`;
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
    : `<p>Sin fallas repetidas.</p>`;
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
  const seccion = (titulo: string, contenido: string, etiqueta = "") =>
    `<section class="seccion"><header><h2>${titulo}</h2>${etiqueta ? `<span class="etiqueta-seccion">${etiqueta}</span>` : ""}</header>${contenido}</section>`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="20">
<title>Panel de postventa · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_PANEL}${ESTILOS_PATRONES}${ESTILOS_RETENCIONES}${ESTILOS_INDICADORES}</style>
</head>
<body>
  ${navegacion("/panel")}
  <p class="kicker">${escapar(inmobiliaria)} · postventa</p>
  <h1>Panel de postventa</h1>
  <p class="sub">Qué retener, a quién pedir revisión y con quién trabajar en el próximo proyecto. Cuenta lo que corrigió el técnico al cerrar, no lo que supuso el agente.</p>

  <div class="kpis">
    ${kpi("Reclamos", String(p.total), `${String(p.enVivo)} de la demo en vivo`)}
    ${kpi("Resueltos en la llamada", `${String(p.resueltosEnLlamada.n)}<small> / ${String(p.resueltosEnLlamada.deVoz)}</small>`, `${pct(p.resueltosEnLlamada.n, p.resueltosEnLlamada.deVoz)} de los atendidos por voz, sin visita`)}
    ${kpi("Primera respuesta", duracion(p.primeraRespuesta.voz), `antes, por correo: ${duracion(p.primeraRespuesta.correo)}`)}
    ${kpi("Nota de la llamada", nota(p.encuesta), `${String(p.encuesta.n)} respuestas de clientes`)}
    ${kpi("Acierto del agente", `${String(p.acierto.n)}<small> / ${String(p.acierto.de)}</small>`, `${pct(p.acierto.n, p.acierto.de)} de los cierres sin corrección del técnico`)}
  </div>

  ${indicadores ? seccionIndicadores(indicadores) : ""}

  ${retenciones ? seccionRetenciones(retenciones) : ""}

  ${seccion("Decisiones sugeridas", `<div class="decisiones">${alertas}</div>`, "reglas en src/dominio/panel.ts")}

  <div class="dos">
    ${seccion("Garantía vs. mal uso", garantia(p.garantia), "visitas cerradas")}
    ${seccion("Encuesta al final de la llamada", encuesta(p.encuesta), "1 a 7")}
  </div>

  ${seccion(
    "Por subcontratista",
    `<div class="tabla"><table>
    <tr><th>Subcontratista</th><th>Partidas</th><th class="n">Proyectos</th><th class="n">Reclamos</th><th class="n">Fallas de construcción</th><th class="n">Mal uso / mantención</th><th class="n">Corregidas</th><th>Qué hacer</th></tr>
    ${subs}
  </table></div>`,
  )}

  ${seccion(
    "Por proyecto",
    `<div class="tabla"><table>
    <tr><th>Proyecto</th><th class="n">Reclamos</th><th class="n">Resueltos en la llamada</th><th class="n">Fallas de construcción</th><th class="n">Nota</th><th>Partidas con más reclamos</th></tr>
    ${proyectos}
  </table></div>`,
  )}

  ${seccion("Cierres de la demo en vivo", correcciones(cierres), "agente → técnico")}

  ${patrones ? seccionPatrones(patrones) : ""}

  <p class="pie">Historial ficticio de la demo (junio a diciembre de 2026; hasta octubre por correo, desde noviembre con el agente de voz) más los reclamos de la demo en vivo. Las reglas de las decisiones están en src/dominio/panel.ts.</p>
</body>
</html>`;
}
