// La sección «Patrones y recomendaciones» de /panel: lo que deja la memoria de patrones
// (src/dominio/patrones.ts). Qué proyecto tiene más reclamos de qué rubro, focos en pisos
// vecinos, unidades que reclaman de nuevo, dotación sugerida por especialidad y, en cada
// recomendación, la regla que la disparó. HTML simple, sin scripts, como el resto del panel.

import type { Patrones } from "../dominio/patrones.ts";
import { escapar } from "./comun.ts";

export const ESTILOS_PATRONES = `
  .patrones { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: 20px 24px; margin-bottom: 16px; box-shadow: var(--sombra); }
  .patrones h2 { margin-top: 0; }
  .patrones h2 + .sub { margin-bottom: 14px; }
  .patrones .alerta { margin-bottom: 8px; }
  .patrones .alerta.foco { --color: var(--error); }
  .patrones .alerta.concentracion { --color: var(--acento); }
  .patrones .alerta.tendencia { --color: var(--info); }
  .patrones .alerta.repetida { --color: var(--aviso); }
  .patrones .alerta.dotacion { --color: var(--ok); }
  .patrones td.alto { font-weight: 700; background: color-mix(in srgb, var(--acento) 10%, transparent); }
  .patrones .sube { color: var(--error); font-weight: 700; }
  .patrones ul { margin: 4px 0; padding-left: 18px; }
`;

type Recomendacion = Patrones["recomendaciones"][number];

const ETIQUETA: Record<Recomendacion["tipo"], string> = {
  foco: "Foco",
  concentracion: "Concentración",
  tendencia: "Al alza",
  repetida: "Unidad repetida",
  dotacion: "Dotación",
};

const PARA: Record<Recomendacion["para"], string> = {
  inmobiliaria: "para la inmobiliaria",
  tecnico: "para el técnico o el subcontratista",
};

const pct = (x: number) => `${String(Math.round(x * 100))}%`;
const coma = (x: number) => x.toLocaleString("es-CL");

function recomendacion(r: Recomendacion): string {
  return `<div class="alerta ${r.tipo}">
    <span class="etiqueta">${ETIQUETA[r.tipo]} · ${PARA[r.para]}</span><br><strong>${escapar(r.texto)}</strong>
    <div class="regla">Regla: ${escapar(r.regla)}</div>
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
          const flecha =
            r.tendencia === "sube" ? ` <span class="sube" title="al alza">↑</span>` : "";
          return `<td class="n${concentra(x.proyecto, rubro) ? " alto" : ""}">${String(r.casos)} <small>(${pct(r.fraccion)})</small>${flecha}</td>`;
        })
        .join("");
      return `<tr><td><b>${escapar(x.proyecto)}</b></td><td class="n">${String(x.casos)}</td>${celdas}</tr>`;
    })
    .join("");
  const cabeza = rubros.map((r) => `<th>${escapar(r)}</th>`).join("");
  return `<div class="tabla"><table><tr><th>Proyecto</th><th>Reclamos</th>${cabeza}</tr>${filas}</table></div>`;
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
  return `<div class="tabla"><table>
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
  return `<div class="tabla"><table><tr><th>Especialidad</th><th>Visitas por semana</th><th>Jornadas al mes</th></tr>${filas}</table></div>`;
}

export function seccionPatrones(p: Patrones): string {
  const u = p.config.umbrales;
  return `<section class="patrones">
  <h2>Patrones y recomendaciones <small class="gris">(memoria por proyecto)</small></h2>
  <p class="sub">Qué condominio tiene más problemas de qué tipo, casos parecidos en pisos vecinos y cuánta gente de cada especialidad hace falta. Sale del historial y de los cierres (manda lo que corrigió el técnico), con reglas revisables. La ficha del técnico lleva el antecedente del edificio; al cliente solo se le dice que hay casos parecidos en revisión, nunca datos de otros.</p>
  ${p.recomendaciones.map(recomendacion).join("") || `<p>Sin patrones todavía.</p>`}
  <h2>Reclamos por rubro en cada proyecto</h2>
  ${matriz(p)}
  <h2>Por proyecto</h2>
  ${porProyecto(p)}
  <h2>Dotación sugerida <small class="gris">(todos los proyectos)</small></h2>
  ${dotacion(p)}
  <p class="pie">Umbrales en src/datos/patrones.ts: foco ≥ ${String(u.focoCasos)} casos en ≤ ${String(u.focoPisos)} pisos en ${String(u.focoDias)} días · concentración ≥ ${pct(u.concentracion)} de un rubro (mínimo ${String(u.concentracionMinimo)}) · tendencia: últimos ${String(u.ventanaDias)} días ≥ ${String(u.tendenciaFactor)}× los anteriores · unidad repetida: ≥ ${String(u.repetidaCasos)} en ${String(u.repetidaDias)} días · ${coma(u.horasPorVisita)} h por visita, jornadas de ${String(u.horasJornada)} h.</p>
</section>`;
}
