// /activacion: lo que falta para el lunes. La lista de requisitos (estado, evidencia, responsable
// y qué bloquea) y la importación por CSV con errores por fila: un archivo con errores no
// reemplaza nada y sigue vigente la última versión válida.

import { EJEMPLOS_CSV } from "../datos/importacion.ts";
import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import {
  columnaOpcional,
  columnasDe,
  TIPOS_IMPORTACION,
  type IntentoImportacion,
  type TipoImportacion,
  type VersionImportada,
} from "../dominio/importacion.ts";
import type { EstadoRequisito, Requisito } from "../dominio/requisitos.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario } from "./operacion.ts";

export interface DatosActivacion {
  gobernanza: EstadoGobernanza;
  importaciones: {
    vigentes: Partial<Record<TipoImportacion, VersionImportada>>;
    intentos: IntentoImportacion[];
  };
  requisitos: Requisito[];
  /** De dónde sale el catálogo con que trabaja el agente ahora. */
  catalogo?: {
    origen: "demo" | "importado";
    versiones: string;
    faltan: string[];
    resumen: { proyectos: number; equipo: number; unidades: number; subcontratos: number } | null;
  };
}

function tarjetaCatalogo(c: NonNullable<DatosActivacion["catalogo"]>, modo: string): string {
  const r = c.resumen;
  const cifras = r
    ? `${String(r.proyectos)} proyectos, ${String(r.equipo)} personas del equipo, ${String(r.subcontratos)} subcontratos y ${String(r.unidades)} unidades importados`
    : "";
  const estado =
    c.origen === "importado"
      ? `<span class="chip ok">catálogo importado</span> ${escapar(c.versiones)}`
      : c.faltan.length
        ? `<span class="chip alerta">catálogo del demo</span> faltan: ${escapar(c.faltan.join(", "))}`
        : `<span class="chip alerta">catálogo del demo</span> el importado está completo y se usa al pasar a observación o piloto`;
  return `<div class="tarjeta"><h2>Con qué trabaja el agente</h2>
    <p>${estado}</p>
    <p class="gris">Modo ${escapar(modo)}. ${escapar(cifras)}. Fuera del modo demo, con proyectos, equipo y unidades importados, el agente valida proyectos y unidades, decide la garantía por partida y elige a quién llamar con estos datos: una inmobiliaria o un proyecto nuevo es un archivo, no un cambio de código. Las partidas y plazos de garantía (art. 18 LGUC) vienen del sistema.</p></div>`;
}

const API = "/api/activacion";

const CHIP: Readonly<Record<EstadoRequisito, string>> = {
  cumplido: "ok",
  pendiente: "alerta",
  bloqueado: "mal",
};

function tablaRequisitos(lista: readonly Requisito[]): string {
  const grupos = [...new Set(lista.map((r) => r.grupo))];
  return grupos
    .map((g) => {
      const filas = lista
        .filter((r) => r.grupo === g)
        .map(
          (r) => `<tr><td><b>${escapar(r.requisito)}</b></td>
            <td><span class="chip ${CHIP[r.estado]}">${r.estado}</span></td>
            <td>${escapar(r.evidencia)}</td><td>${escapar(r.responsable)}</td><td>${escapar(r.bloquea)}</td></tr>`,
        )
        .join("");
      return `<h3>${escapar(g)}</h3><div class="tabla"><table>
        <tr><th>Requisito</th><th>Estado</th><th>Evidencia</th><th>Responsable</th><th>Bloquea</th></tr>${filas}</table></div>`;
    })
    .join("");
}

function tarjetaImportacion(
  tipo: TipoImportacion,
  vigente: VersionImportada | undefined,
  ultimo: IntentoImportacion | undefined,
): string {
  const errores = ultimo?.errores.length
    ? `<div class="errores"><p><span class="chip mal">Último intento rechazado</span> ${fechaCorta(ultimo.hora)} · ${String(ultimo.errores.length)} error${ultimo.errores.length === 1 ? "" : "es"}. ${vigente ? `Sigue vigente la versión ${String(vigente.version)}.` : "No hay versión vigente."}</p>
       <table><tr><th>Fila</th><th>Columna</th><th>Error</th></tr>${ultimo.errores
         .map(
           (e) =>
             `<tr><td class="n">${String(e.fila)}</td><td>${escapar(e.columna)}</td><td>${escapar(e.error)}</td></tr>`,
         )
         .join("")}</table></div>`
    : "";
  return `<details class="importacion" ${ultimo?.errores.length ? "open" : ""}>
    <summary><b>${escapar(tipo)}</b> ${vigente ? `<span class="chip ok">v${String(vigente.version)} · ${String(vigente.filas.length)} filas</span> <span class="gris">${escapar(vigente.por)} · ${fechaCorta(vigente.hora)}</span>` : `<span class="chip">sin importar</span>`}</summary>
    <p class="gris">Columnas: <code>${columnasDe(tipo)
      .map((c) => (columnaOpcional(tipo, c) ? `${c} (opcional)` : c))
      .join(", ")}</code>. El ejemplo es ficticio; pega tu archivo encima.</p>
    ${errores}
    ${formulario(API, "importar", `<textarea name="csv" rows="6" spellcheck="false">${escapar(EJEMPLOS_CSV[tipo])}</textarea><button type="submit" class="primario">Validar e importar</button>`, { tipo }, "bloque")}
  </details>`;
}

export function paginaActivacion(inmobiliaria: string, d: DatosActivacion): string {
  const cumplidos = d.requisitos.filter((r) => r.estado === "cumplido").length;
  const ultimoDe = (t: TipoImportacion) =>
    [...d.importaciones.intentos].reverse().find((i) => i.tipo === t);
  return documento(
    "Activación",
    inmobiliaria,
    `.importacion { border-top: 1px solid var(--linea); padding: 10px 0; }
     .importacion summary { cursor: pointer; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
     form.bloque { display: grid; gap: 8px; margin-top: 8px; justify-items: start; }
     .importacion textarea { width: 100%; font: 12.5px/1.5 var(--mono); }
     .importacion .errores { margin: 8px 0; }
     .tabla td { vertical-align: top; }`,
    `${cabecera("Activación del lunes", inmobiliaria, d.gobernanza, "activacion", "jefatura")}
    <div class="tarjeta"><h2>Requisitos <span class="gris">${String(cumplidos)} de ${String(d.requisitos.length)} cumplidos</span></h2>
      <p class="gris">Ningún canal se declara listo sin una prueba de extremo a extremo. Lo que falta bloquea la función indicada; el resto puede operar en modo observación. Instalación, pausa y reversión: <code>docs/activacion.md</code>.</p>
      ${tablaRequisitos(d.requisitos)}</div>
    ${d.catalogo ? tarjetaCatalogo(d.catalogo, d.gobernanza.modo) : ""}
    <div class="tarjeta"><h2>Importar datos por CSV</h2>
      <p class="gris">Cada archivo se valida fila por fila y contra lo ya cargado (proyectos, equipo, partidas). Si una fila falla no se guarda nada y sigue vigente la última versión válida. Importa primero proyectos, equipo, subcontratos y unidades. Los datos importados se usan en observación y piloto; el modo demo sigue con los edificios ficticios.</p>
      ${TIPOS_IMPORTACION.map((t) => tarjetaImportacion(t, d.importaciones.vigentes[t], ultimoDe(t))).join("")}</div>`,
  );
}
