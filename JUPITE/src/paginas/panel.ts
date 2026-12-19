// /panel: lo que el agente le entrega a la constructora. Fallas repetidas por partida y
// subcontratista (para decidir retenciones y con quién seguir), garantía vs mal uso, acierto del
// agente según los técnicos, resueltos en la llamada y primera respuesta. Se arma en el servidor,
// sin scripts ni gráficos: HTML simple que se lee en un proyector. Se recarga solo cada 20 s.

import type { Cierre } from "../dominio/cierre.ts";
import type { Alerta, Nivel, Panel, Promedio } from "../dominio/panel.ts";
import type { Patrones } from "../dominio/patrones.ts";
import type { Retenciones } from "../dominio/retenciones.ts";
import { ESTILOS, escapar } from "./comun.ts";
import { ESTILOS_PATRONES, seccionPatrones } from "./patrones.ts";
import { ESTILOS_RETENCIONES, seccionRetenciones } from "./retenciones.ts";

const ESTILOS_PANEL = `
  body { max-width: 1280px; font-size: 16px; }
  .nav { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; margin-bottom: 16px; }
  h2 { font-size: 19px; margin: 26px 0 10px; }
  .cifras { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
  .cifra { border: 1px solid var(--borde); border-radius: 10px; padding: 12px 14px; }
  .cifra b { display: block; font-size: 30px; line-height: 1.15; font-variant-numeric: tabular-nums; }
  .cifra span { font-size: 14px; opacity: .75; }
  .alerta { border: 1px solid var(--borde); border-left: 6px solid var(--color); border-radius: 10px; padding: 12px 16px; margin-bottom: 10px; }
  .alerta.retencion { --color: #dc2626; }
  .alerta.revision { --color: #f59e0b; }
  .alerta.uso { --color: #2563eb; }
  .alerta strong { font-size: 18px; }
  .alerta .accion { font-weight: 600; margin-top: 2px; }
  .alerta .regla { font-size: 13px; opacity: .65; margin-top: 4px; }
  .etiqueta { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--color); margin-right: 6px; }
  .tabla { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 15px; }
  th, td { border: 1px solid var(--borde); padding: 7px 10px; text-align: left; vertical-align: top; }
  th { background: var(--suave); }
  td.n { text-align: right; font-variant-numeric: tabular-nums; }
  .barra { display: flex; height: 26px; border-radius: 6px; overflow: hidden; border: 1px solid var(--borde); margin: 8px 0 6px; }
  .barra div { display: grid; place-items: center; color: #fff; font-size: 13px; font-weight: 600; min-width: 0; }
  .leyenda { display: flex; gap: 16px; flex-wrap: wrap; font-size: 14px; }
  .leyenda i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
  .tachado { text-decoration: line-through; opacity: .6; }
  .encuesta { display: grid; grid-template-columns: minmax(240px, 420px) 1fr; gap: 10px 28px; align-items: start; }
  @media (max-width: 700px) { .encuesta { grid-template-columns: 1fr; } }
  .encuesta p { margin: 0 0 8px; }
  .nota-fila { display: grid; grid-template-columns: 18px 1fr 30px; gap: 8px; align-items: center; font-variant-numeric: tabular-nums; margin-bottom: 4px; }
  .nota-barra { height: 16px; background: var(--suave); border-radius: 4px; overflow: hidden; }
  .nota-barra div { height: 100%; background: #16a34a; }
  .pie { font-size: 13px; opacity: .6; margin-top: 28px; }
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
    ["Cubiertas por garantía", g.cubiertas, "#dc2626"],
    ["Falla, fuera de plazo legal", g.fueraDePlazo, "#9333ea"],
    ["Mal uso", g.malUso, "#2563eb"],
    ["Falta de mantención", g.mantencion, "#0891b2"],
  ] as const;
  const total = partes.reduce((s, [, n]) => s + n, 0);
  const barra = partes
    .filter(([, n]) => n > 0)
    .map(
      ([, n, color]) =>
        `<div style="width:${(n * 100) / total}%;background:${color}">${pct(n, total)}</div>`,
    )
    .join("");
  const leyenda = partes
    .map(([t, n, color]) => `<span><i style="background:${color}"></i>${t}: <b>${n}</b></span>`)
    .join("");
  return `<div class="barra">${barra}</div><div class="leyenda">${leyenda}<span>Visitas sin cerrar: <b>${g.sinCerrar}</b></span></div>`;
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
      <p><b>${nota(e)}</b> de promedio en ${String(e.n)} respuestas.</p>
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
  }: { panel: Panel; cierres: readonly Cierre[]; patrones?: Patrones; retenciones?: Retenciones },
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
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="20">
<title>Panel de la constructora · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_PANEL}${ESTILOS_PATRONES}${ESTILOS_RETENCIONES}</style>
</head>
<body>
  <h1>Panel de la constructora · postventa ${escapar(inmobiliaria)}</h1>
  <p class="sub">Lo que dejan los reclamos para decidir: qué retener, a quién pedir revisión y con quién trabajar en el próximo proyecto. Cuenta lo que corrigió el técnico al cerrar, no lo que supuso el agente.</p>
  <div class="nav"><a href="/">Inicio</a><a href="/agenda">Agenda</a><a href="/cierre">Cierre de visitas</a></div>

  <div class="cifras">
    <div class="cifra"><b>${p.total}</b><span>reclamos (${p.enVivo} de la demo en vivo)</span></div>
    <div class="cifra"><b>${pct(p.resueltosEnLlamada.n, p.resueltosEnLlamada.deVoz)}</b><span>resueltos en la llamada, sin visita (${p.resueltosEnLlamada.n} de ${p.resueltosEnLlamada.deVoz} por voz)</span></div>
    <div class="cifra"><b>${duracion(p.primeraRespuesta.voz)}</b><span>primera respuesta con el agente (antes, por correo: ${duracion(p.primeraRespuesta.correo)})</span></div>
    <div class="cifra"><b>${nota(p.encuesta)}</b><span>nota de la llamada según los clientes (${String(p.encuesta.n)} respuestas)</span></div>
    <div class="cifra"><b>${pct(p.acierto.n, p.acierto.de)}</b><span>acierto del agente: el técnico corrigió ${p.acierto.de - p.acierto.n} de ${p.acierto.de} cierres</span></div>
  </div>

  ${retenciones ? seccionRetenciones(retenciones) : ""}

  <h2>Decisiones sugeridas</h2>
  ${alertas}

  <h2>Garantía vs. mal uso <small class="gris">(visitas cerradas)</small></h2>
  ${garantia(p.garantia)}

  <h2>Encuesta al final de la llamada</h2>
  ${encuesta(p.encuesta)}

  <h2>Por subcontratista</h2>
  <div class="tabla"><table>
    <tr><th>Subcontratista</th><th>Partidas</th><th>Proyectos</th><th>Reclamos</th><th>Fallas de construcción</th><th>Mal uso / mantención</th><th>Corregidas por el técnico</th><th>Qué hacer</th></tr>
    ${subs}
  </table></div>

  <h2>Por proyecto</h2>
  <div class="tabla"><table>
    <tr><th>Proyecto</th><th>Reclamos</th><th>Resueltos en la llamada</th><th>Fallas de construcción</th><th>Nota de la llamada</th><th>Partidas con más reclamos</th></tr>
    ${proyectos}
  </table></div>

  <h2>Cierres de la demo en vivo</h2>
  ${correcciones(cierres)}

  ${patrones ? seccionPatrones(patrones) : ""}

  <p class="pie">Historial ficticio de la demo (junio a diciembre de 2026; hasta octubre por correo, desde noviembre con el agente de voz) más los reclamos de la demo en vivo. Las reglas de las decisiones están en src/dominio/panel.ts.</p>
</body>
</html>`;
}
