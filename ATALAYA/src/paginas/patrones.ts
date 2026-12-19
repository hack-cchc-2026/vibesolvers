// La sección «Patrones y recomendaciones» de /panel: lo que deja la memoria de patrones
// (src/dominio/patrones.ts). Qué proyecto tiene más reclamos de qué rubro, focos en pisos
// vecinos, unidades que reclaman de nuevo, dotación sugerida por especialidad y, en cada
// recomendación, la regla que la disparó. HTML simple, sin scripts, como el resto del panel.

import type { Patrones } from "../dominio/patrones.ts";
import { escapar } from "./comun.ts";

export const ESTILOS_PATRONES = `
  .patrones td.alto { font-weight: 700; background: var(--acento-suave); }
  .patrones td.alto, .patrones td.n { padding-left: .5rem; }
  .patrones .sube { color: var(--error); font-weight: 600; white-space: nowrap; }
  .patrones ul { margin: 0; padding-left: 1.125rem; }
`;

type Recomendacion = Patrones["recomendaciones"][number];

const ETIQUETA: Record<Recomendacion["tipo"], string> = {
  foco: "Foco",
  concentracion: "Concentración",
  tendencia: "Al alza",
  repetida: "Unidad repetida",
  dotacion: "Dotación",
};

const CHIP: Record<Recomendacion["tipo"], string> = {
  foco: "mal",
  concentracion: "alerta",
  tendencia: "alerta",
  repetida: "alerta",
  dotacion: "curso",
};

const PARA: Record<Recomendacion["para"], string> = {
  inmobiliaria: "Para la inmobiliaria",
  tecnico: "Para el técnico o el subcontratista",
};

const pct = (x: number) => `${String(Math.round(x * 100))}%`;
const coma = (x: number) => x.toLocaleString("es-CL");

function recomendacion(r: Recomendacion): string {
  return `<div class="decision">
    <div><span class="chip ${CHIP[r.tipo]}">${ETIQUETA[r.tipo]}</span></div>
    <div><strong>${escapar(r.texto)}</strong>
      <p class="regla">${PARA[r.para]}. Regla: ${escapar(r.regla)}</p></div>
  </div>`;
}

/** Proyecto × rubro: cuántos reclamos y qué parte del proyecto; resaltado si lo concentra. */
function matriz(p: Patrones): string {
  const rubros = [...new Set(p.proyectos.flatMap((x) => x.rubros.map((r) => r.rubro)))].sort();
  const concentra = (proyecto: string, rubro: string) =>
    p.concentraciones.some((c) => c.proyecto === proyecto && c.rubro === rubro);
  const filas = p.proyectos
    .map((x) => {
      const celdas = rubros
        .map((rubro) => {
          const r = x.rubros.find((y) => y.rubro === rubro);
          if (!r) return `<td class="n">—</td>`;
          const flecha = r.tendencia === "sube" ? `<br><span class="sube">al alza</span>` : "";
          return `<td class="n${concentra(x.proyecto, rubro) ? " alto" : ""}">${String(r.casos)} <small>(${pct(r.fraccion)})</small>${flecha}</td>`;
        })
        .join("");
      return `<tr><td><b>${escapar(x.proyecto)}</b></td><td class="n">${String(x.casos)}</td>${celdas}</tr>`;
    })
    .join("");
  const cabeza = rubros.map((r) => `<th class="n">${escapar(r)}</th>`).join("");
  return `<div class="recuadro"><table><tr><th>Proyecto</th><th class="n">Reclamos</th>${cabeza}</tr>${filas}</table></div>`;
}

/** Por proyecto: focos, unidades repetidas, el subcontratista que más falla y la dotación. */
function porProyecto(p: Patrones): string {
  const lista = (items: string[]) =>
    items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : "—";
  const filas = p.proyectos
    .map((x) => {
      const focos = x.focos.map(
        (f) =>
          `pisos ${String(f.pisos.desde)}–${String(f.pisos.hasta)}: ${String(f.casos)} de ${escapar(f.rubro)}${f.columna ? ` (vertical ${escapar(f.columna)})` : ""}`,
      );
      const repetidas = x.repetidas.map((r) => `${escapar(r.unidad)}: ${String(r.casos)} reclamos`);
      const subs = x.subcontratistas
        .filter((s) => s.fallas > 0)
        .slice(0, 3)
        .map(
          (s) =>
            `${escapar(s.nombre)}: ${String(s.fallas)} ${s.fallas === 1 ? "falla" : "fallas"} en ${String(s.casos)} reclamos`,
        );
      const dotacion = x.dotacion
        .slice(0, 3)
        .map((d) => `${escapar(d.especialidad)}: ~${coma(d.visitasSemana)} visitas/semana`);
      return `<tr><td><b>${escapar(x.proyecto)}</b></td><td>${lista(focos)}</td><td>${lista(repetidas)}</td><td>${lista(subs)}</td><td>${lista(dotacion)}</td></tr>`;
    })
    .join("");
  return `<div class="recuadro"><table>
    <tr><th>Proyecto</th><th>Focos (pisos vecinos)</th><th>Unidades repetidas</th><th>Fallas por subcontratista</th><th>Demanda de visitas</th></tr>
    ${filas}
  </table></div>`;
}

function dotacion(p: Patrones): string {
  if (!p.dotacion.length) return `<p class="gris">Sin visitas en las últimas semanas.</p>`;
  const filas = p.dotacion
    .map(
      (d) =>
        `<tr><td><b>${escapar(d.especialidad)}</b></td><td class="n">${coma(d.visitasSemana)}</td><td class="n"><b>${String(d.jornadasMes)}</b></td></tr>`,
    )
    .join("");
  return `<div class="recuadro"><table><tr><th>Especialidad</th><th class="n">Visitas por semana</th><th class="n">Jornadas al mes</th></tr>${filas}</table></div>`;
}

export function seccionPatrones(p: Patrones): string {
  const u = p.config.umbrales;
  return `<section class="bloque patrones" id="patrones">
  <header><h2>Patrones y recomendaciones</h2><span class="etiqueta-seccion">Memoria por proyecto</span></header>
  <p class="sub">Qué condominio tiene más problemas de qué tipo, casos parecidos en pisos vecinos y cuánta gente de cada especialidad hace falta. Sale del historial y de los cierres (manda lo que corrigió el técnico), con reglas revisables. La ficha del técnico lleva el antecedente del edificio; al cliente solo se le dice que hay casos parecidos en revisión, nunca datos de otros.</p>
  <div class="recuadro">${p.recomendaciones.map(recomendacion).join("") || `<p class="gris">Sin patrones todavía.</p>`}</div>
  <h3>Reclamos por rubro en cada proyecto</h3>
  ${matriz(p)}
  <h3>Focos, repeticiones y demanda por proyecto</h3>
  ${porProyecto(p)}
  <h3>Dotación sugerida en todos los proyectos</h3>
  ${dotacion(p)}
  <p class="nota">Umbrales vigentes: foco, ${String(u.focoCasos)} casos o más en ${String(u.focoPisos)} pisos o menos y ${String(u.focoDias)} días · concentración, ${pct(u.concentracion)} o más de un rubro (mínimo ${String(u.concentracionMinimo)}) · tendencia, los últimos ${String(u.ventanaDias)} días suman ${String(u.tendenciaFactor)} veces los anteriores o más · unidad repetida, ${String(u.repetidaCasos)} o más en ${String(u.repetidaDias)} días · ${coma(u.horasPorVisita)} h por visita y jornadas de ${String(u.horasJornada)} h.</p>
</section>`;
}
