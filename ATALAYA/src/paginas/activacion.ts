// /activacion: el asistente de implementación. Cada etapa dice quién la hace, qué hay que hacer,
// cómo se comprueba y qué requisitos le faltan (evaluados desde el estado real, con su evidencia,
// su responsable y lo que bloquean). La carga es por CSV con errores por fila: un archivo con
// errores no reemplaza nada y sigue vigente la última versión válida.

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
import {
  CAMINOS_TELEFONO,
  DISPONIBILIDAD,
  ETAPAS,
  NOMBRE_DISPONIBILIDAD,
  NOMBRE_EQUIPO,
  PLANILLAS,
  PREGUNTAS,
  ROLES_ACCESO,
  TAREAS,
  type EtapaActivacion,
} from "./activacion-contenido.ts";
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

const API = "/api/activacion";

const ESTILOS_ACTIVACION = `
  .asistente { display: grid; grid-template-columns: minmax(0, 1fr) 18.5rem; gap: 2.5rem; align-items: start; }
  .preparacion { position: sticky; top: 1.5rem; display: grid; gap: 1.5rem; font-size: .9375rem; }
  .preparacion h2 { font-size: 1.125rem; margin: 0 0 .5rem; }
  .avance { font: 700 2.25rem/1 var(--display); letter-spacing: -.03em; margin: 0; }
  .avance small { font: 400 .9375rem/1.4 var(--texto); letter-spacing: 0; }
  .avance-barra { display: flex; gap: 2px; margin: .75rem 0 .625rem; }
  .avance-barra i { flex: 1; height: .5rem; border-radius: 2px; background: var(--linea-fuerte); }
  .avance-barra .cumplido { background: var(--acento); }
  .avance-barra .bloqueado { background: var(--error); }
  .siguiente { background: var(--acento-suave); border-radius: var(--radio); padding: 1rem 1.125rem; }
  .siguiente p { margin: 0 0 .75rem; }
  .siguiente b { display: block; font: 700 1.0625rem/1.3 var(--display); margin-bottom: .25rem; }
  .etapas { list-style: none; margin: 0; padding: 0; }
  .etapa { position: relative; padding: 0 0 1.25rem 3.25rem; }
  .etapa::before { content: attr(data-n); position: absolute; left: 0; top: .125rem; width: 2.125rem; height: 2.125rem; border-radius: 50%; display: grid; place-items: center;
    background: var(--acento-suave); color: var(--enlace); font: 700 1rem/1 var(--display); z-index: 1; }
  .etapa.lista::before { background: var(--acento); color: var(--superficie); }
  .etapa:not(:last-child)::after { content: ""; position: absolute; left: 1.0625rem; top: 2.25rem; bottom: 0; width: 1px; background: var(--linea-fuerte); }
  .etapa > details > summary { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .125rem 1rem; cursor: pointer; list-style: none; padding: .25rem .5rem .75rem; margin: 0 -.5rem; border-radius: var(--radio-chico); font-weight: 400; color: var(--tinta); }
  .etapa > details > summary::-webkit-details-marker { display: none; }
  .etapa > details > summary:hover h2 { color: var(--enlace); }
  .etapa h2 { margin: 0; font-size: 1.375rem; }
  .etapa summary .chip { align-self: center; }
  .etapa summary p { grid-column: 1 / -1; margin: 0; color: var(--tinta-2); }
  .etapa summary .cuando { font-size: .84375rem; color: var(--tinta-2); grid-column: 1 / -1; }
  .etapa-cuerpo { border-top: 1px solid var(--linea); padding: 1.125rem 0 1.25rem; }
  .etapa-cuerpo h3 { margin: 1.5rem 0 .5rem; font-size: 1.0625rem; }
  .etapa-cuerpo > :first-child { margin-top: 0; }
  .pasos { margin: 0; padding-left: 1.25rem; max-width: 68ch; }
  .pasos li { margin-bottom: .375rem; }
  .comprobar { margin: 1.125rem 0 0; max-width: 68ch; }
  .requisitos { list-style: none; margin: 0; padding: 0; }
  .requisitos > li { border-top: 1px solid var(--linea); padding: .75rem 0; display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: .25rem 1rem; }
  .requisitos .chip { justify-self: start; align-self: start; }
  .requisitos p { margin: .125rem 0 0; font-size: .875rem; color: var(--tinta-2); overflow-wrap: anywhere; }
  .importacion { border-top: 1px solid var(--linea); padding: .25rem 0; }
  .importacion:last-of-type { border-bottom: 1px solid var(--linea); }
  .importacion > summary { padding: .625rem 0; color: var(--tinta); }
  .importacion > div { padding: 0 0 1rem 1.125rem; }
  .importacion .plantillas { display: flex; gap: .5rem; flex-wrap: wrap; margin: .75rem 0; }
  form.bloque { display: grid; grid-template-columns: minmax(0, 1fr); gap: .625rem; justify-items: start; }
  .archivo input { min-width: 0; }
  .importacion textarea { width: 100%; font: .8125rem/1.5 var(--mono); }
  .importacion .errores { margin: .75rem 0; overflow-x: auto; }
  .archivo { display: flex; gap: .5rem 1rem; align-items: center; flex-wrap: wrap; font-size: .875rem; }
  .caminos { margin: 0; padding: 0; list-style: none; }
  .caminos li { padding: .75rem 0; border-top: 1px solid var(--linea); max-width: 72ch; }
  .caminos b { display: block; }
  .referencia { margin-top: 3rem; padding-top: 2.5rem; border-top: 1px solid var(--linea); }
  .reparto-tareas, .disponible { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 1.5rem 2.5rem; }
  .reparto-tareas h3, .disponible h3 { font-size: 1.0625rem; margin: 0 0 .5rem; }
  .reparto-tareas ul, .disponible ul { margin: 0; padding: 0; list-style: none; }
  .reparto-tareas li, .disponible li { padding: .4375rem 0; border-top: 1px solid var(--linea); font-size: .9375rem; }
  .preguntas details { border-top: 1px solid var(--linea); }
  .preguntas details:last-child { border-bottom: 1px solid var(--linea); }
  .preguntas summary { padding: .875rem 0; font: 600 1.0625rem/1.35 var(--display); color: var(--tinta); cursor: pointer; }
  .preguntas p { margin: 0 0 1rem; max-width: 68ch; color: var(--tinta-2); }
  @media (max-width: 1180px) { .asistente { grid-template-columns: minmax(0, 1fr); } .preparacion { position: static; order: -1; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); } }
  @media (max-width: 700px) { .etapa { padding-left: 2.625rem; } .etapa::before { width: 1.75rem; height: 1.75rem; font-size: .875rem; } .etapa:not(:last-child)::after { left: .875rem; } .requisitos > li { grid-template-columns: 1fr; } }
`;

const CHIP: Readonly<Record<EstadoRequisito, string>> = {
  cumplido: "ok",
  pendiente: "alerta",
  bloqueado: "mal",
};

function listaRequisitos(lista: readonly Requisito[]): string {
  if (!lista.length) return "";
  const filas = lista
    .map(
      (r) => `<li><span class="chip ${CHIP[r.estado]}">${r.estado}</span>
        <div><b>${escapar(r.requisito)}</b>
          <p>${escapar(r.evidencia)}.</p>
          ${r.estado === "cumplido" ? "" : `<p>Responsable: ${escapar(r.responsable)}. Bloquea: ${escapar(r.bloquea)}.</p>`}</div></li>`,
    )
    .join("");
  return `<h3>Requisitos</h3><ul class="requisitos">${filas}</ul>`;
}

/** Un CSV para descargar sin pasar por el servidor (con BOM, para que Excel lea las tildes). */
function descarga(nombre: string, csv: string, texto: string): string {
  return `<a class="boton" download="${nombre}.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${csv}\n`)}">${texto}</a>`;
}

function tablaErrores(ultimo: IntentoImportacion, vigente: VersionImportada | undefined): string {
  if (!ultimo.errores.length) return "";
  const filas = ultimo.errores
    .map(
      (e) =>
        `<tr><td class="n">${String(e.fila)}</td><td>${escapar(e.columna)}</td><td>${escapar(e.error)}</td></tr>`,
    )
    .join("");
  const n = ultimo.errores.length;
  return `<div class="errores"><p><span class="chip mal">Último intento rechazado</span> ${fechaCorta(ultimo.hora)}, con ${String(n)} ${n === 1 ? "error" : "errores"}. ${vigente ? `Sigue vigente la versión ${String(vigente.version)}.` : "No se guardó nada."} Corrige estas filas y vuelve a subir el archivo.</p>
    <table><tr><th>Fila</th><th>Columna</th><th>Error</th></tr>${filas}</table></div>`;
}

function tarjetaImportacion(
  tipo: TipoImportacion,
  vigente: VersionImportada | undefined,
  ultimo: IntentoImportacion | undefined,
): string {
  const ejemplo = EJEMPLOS_CSV[tipo];
  const encabezado = ejemplo.split("\n")[0] ?? "";
  const columnas = columnasDe(tipo)
    .map((c) => (columnaOpcional(tipo, c) ? `${c} (opcional)` : c))
    .join(", ");
  const estado = vigente
    ? `<span class="chip ok">Versión ${String(vigente.version)}, ${String(vigente.filas.length)} filas</span> <span class="gris">${escapar(vigente.por)}, ${fechaCorta(vigente.hora)}</span>`
    : `<span class="chip">Sin cargar</span>`;
  return `<details class="importacion plegable" id="planilla-${tipo}"${ultimo?.errores.length ? " open" : ""}>
    <summary><b>${PLANILLAS[tipo].nombre}</b> ${estado}</summary>
    <div><p>${PLANILLAS[tipo].para}</p>
    <p class="gris">Columnas: <code>${columnas}</code></p>
    <div class="plantillas">${descarga(`plantilla-${tipo}`, encabezado, "Descargar plantilla")}${descarga(`ejemplo-${tipo}`, ejemplo, "Descargar con un ejemplo")}</div>
    ${ultimo ? tablaErrores(ultimo, vigente) : ""}
    ${formulario(
      API,
      "importar",
      `<label class="archivo">Elige tu archivo CSV <input type="file" accept=".csv,text/csv" data-cargar="csv-${tipo}"></label>
      <label for="csv-${tipo}" class="gris">O pega aquí las filas, con su encabezado</label>
      <textarea id="csv-${tipo}" name="csv" rows="5" spellcheck="false" required placeholder="${escapar(ejemplo)}"></textarea>
      <button type="submit" class="primario">Validar e importar</button>`,
      { tipo },
      "bloque",
    )}</div>
  </details>`;
}

function cargaDeDatos(d: DatosActivacion): string {
  const ultimoDe = (t: TipoImportacion) => d.importaciones.intentos.findLast((i) => i.tipo === t);
  return `<p>Cada archivo se revisa fila por fila y contra lo que ya cargaste. Si una fila tiene un error no se guarda nada, y sigue vigente la última versión válida. Sirven los CSV con coma o punto y coma.</p>
    ${TIPOS_IMPORTACION.map((t) => tarjetaImportacion(t, d.importaciones.vigentes[t], ultimoDe(t))).join("")}`;
}

function rolesDeAcceso(): string {
  const filas = ROLES_ACCESO.map(
    (r) => `<tr><td><b>${r.rol}</b></td><td>${r.ve}</td><td>${r.entra}</td></tr>`,
  ).join("");
  return `<h3>Qué ve cada rol</h3><div class="tabla"><table><tr><th>Rol</th><th>Qué ve y qué hace</th><th>Cómo entra</th></tr>${filas}</table></div>`;
}

function caminosTelefono(): string {
  return `<p>Hay tres formas de conectar el teléfono, de la más simple a la más completa.</p>
    <ul class="caminos">${CAMINOS_TELEFONO.map((c) => `<li><b>${c.titulo}</b>${c.detalle}</li>`).join("")}</ul>`;
}

interface EstadoEtapa {
  etapa: EtapaActivacion;
  requisitos: Requisito[];
  faltan: number;
}

function etapa(e: EstadoEtapa, n: number, abierta: boolean, d: DatosActivacion): string {
  const { etapa: x, faltan } = e;
  const chip = faltan
    ? `<span class="chip alerta">${faltan === 1 ? "Falta 1 requisito" : `Faltan ${String(faltan)} requisitos`}</span>`
    : `<span class="chip ok">Lista</span>`;
  const propio = x.id === "datos" ? cargaDeDatos(d) : x.id === "telefono" ? caminosTelefono() : "";
  const pasos = x.pasos.length
    ? `<ol class="pasos">${x.pasos.map((p) => `<li>${p}</li>`).join("")}</ol>`
    : "";
  return `<li class="etapa${faltan ? "" : " lista"}" id="etapa-${x.id}" data-n="${String(n)}"><details${abierta ? " open" : ""}>
    <summary><h2>${x.titulo}</h2>${chip}<p>${x.resumen}</p>
      <span class="cuando">${x.cuando}. A cargo de: ${x.quien.map((q) => NOMBRE_EQUIPO[q]).join(", ")}</span></summary>
    <div class="etapa-cuerpo">${propio}${pasos}${x.id === "acceso" ? rolesDeAcceso() : ""}
      <p class="comprobar"><b>Cómo lo compruebas.</b> ${x.comprobar}</p>
      ${x.enlace ? `<p><a class="boton" href="${x.enlace.href}">${x.enlace.texto}</a></p>` : ""}
      ${listaRequisitos(e.requisitos)}</div>
  </details></li>`;
}

function catalogo(c: NonNullable<DatosActivacion["catalogo"]>): string {
  const r = c.resumen;
  const estado =
    c.origen === "importado"
      ? `<span class="chip ok">catálogo importado</span><p class="gris">${escapar(c.versiones)}</p>`
      : `<span class="chip curso">catálogo del demo</span><p class="gris">${
          c.faltan.length
            ? `Para usar tus datos falta cargar: ${escapar(c.faltan.join(", "))}.`
            : "El tuyo está completo. Se usa al pasar a observación o piloto."
        }</p>`;
  const cifras =
    r && r.proyectos + r.equipo + r.unidades + r.subcontratos > 0
      ? `<p>${String(r.proyectos)} proyectos, ${String(r.equipo)} personas del equipo, ${String(r.subcontratos)} subcontratos y ${String(r.unidades)} unidades.</p>`
      : "";
  return `<div><h2>Con qué trabaja el agente</h2>${estado}${cifras}</div>`;
}

function preparacion(d: DatosActivacion, actual: EstadoEtapa | undefined): string {
  const total = d.requisitos.length;
  const cumplidos = d.requisitos.filter((r) => r.estado === "cumplido").length;
  const orden: readonly EstadoRequisito[] = ["cumplido", "pendiente", "bloqueado"];
  const barra = [...d.requisitos]
    .sort((a, b) => orden.indexOf(a.estado) - orden.indexOf(b.estado))
    .map((r) => `<i class="${r.estado}" title="${escapar(r.requisito)}: ${r.estado}"></i>`)
    .join("");
  const bloqueados = d.requisitos.filter((r) => r.estado === "bloqueado").length;
  const siguiente = actual
    ? `<div class="siguiente"><b>Siguiente paso: ${actual.etapa.titulo.toLowerCase()}</b><p>${actual.etapa.resumen}</p><a class="boton primario" href="#etapa-${actual.etapa.id}">Ir a esta etapa</a></div>`
    : `<div class="siguiente"><b>Todo listo</b><p>Puedes ampliar a más edificios desde Gobernanza.</p><a class="boton primario" href="/gobernanza">Abrir Gobernanza</a></div>`;
  return `<aside class="preparacion" aria-label="Estado de preparación">
    <div><h2>Estado de preparación</h2>
      <p class="avance">${String(cumplidos)} <small>de ${String(total)} requisitos cumplidos</small></p>
      <div class="avance-barra" aria-hidden="true">${barra}</div>
      <p class="gris">${bloqueados ? `${String(bloqueados)} ${bloqueados === 1 ? "impide" : "impiden"} enviar avisos reales.` : "Ninguno está bloqueado."} Cada requisito dice qué función detiene mientras falte.</p></div>
    ${siguiente}
    ${d.catalogo ? catalogo(d.catalogo) : ""}
  </aside>`;
}

function referencia(): string {
  const tareas = (["atalaya", "postventa", "ti"] as const)
    .map(
      (q) =>
        `<div><h3>${NOMBRE_EQUIPO[q]}</h3><ul>${TAREAS[q].map((t) => `<li>${t}</li>`).join("")}</ul></div>`,
    )
    .join("");
  const disponible = DISPONIBILIDAD.map(([estado, piezas]) => {
    const [nombre, clase] = NOMBRE_DISPONIBILIDAD[estado];
    return `<div><h3><span class="chip ${clase}">${nombre}</span></h3><ul>${piezas.map((p) => `<li>${p}</li>`).join("")}</ul></div>`;
  }).join("");
  const preguntas = PREGUNTAS.map(
    ([p, r]) => `<details class="plegable"><summary>${p}</summary><p>${r}</p></details>`,
  ).join("");
  return `<section class="referencia"><h2>Quién hace qué</h2><div class="reparto-tareas">${tareas}</div></section>
  <section class="referencia"><h2>Qué está listo hoy</h2><div class="disponible">${disponible}</div></section>
  <section class="referencia preguntas" id="preguntas"><h2>Preguntas antes de partir</h2>${preguntas}
    <p class="gris" style="margin-top:1.25rem">La guía técnica completa está en <code>docs/producto.md</code> y <code>docs/activacion.md</code>.</p></section>`;
}

/** Sube el archivo elegido al cuadro de texto: lo valida el servidor igual que si se pegara. */
const SCRIPT_ARCHIVO = `<script>
for (const entrada of document.querySelectorAll("input[data-cargar]")) {
  entrada.addEventListener("change", async () => {
    const archivo = entrada.files[0];
    if (!archivo) return;
    const bytes = await archivo.arrayBuffer();
    let texto = new TextDecoder("utf-8").decode(bytes);
    // Excel en español suele guardar en Windows-1252: se nota por los caracteres ilegibles.
    if (texto.includes("\\uFFFD")) texto = new TextDecoder("windows-1252").decode(bytes);
    document.getElementById(entrada.dataset.cargar).value = texto;
  });
}
// Un enlace a una etapa o a una planilla también la abre.
function abrirDestino() {
  const destino = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (!destino) return;
  for (let e = destino; e; e = e.parentElement) if (e.tagName === "DETAILS") e.open = true;
  const propio = destino.querySelector("details");
  if (propio) propio.open = true;
  destino.scrollIntoView();
}
window.addEventListener("hashchange", abrirDestino);
abrirDestino();
</script>`;

export function paginaActivacion(inmobiliaria: string, d: DatosActivacion): string {
  const conocidos = new Set(ETAPAS.flatMap((e) => e.requisitos));
  const etapas: EstadoEtapa[] = ETAPAS.map((x, i) => {
    // Un requisito nuevo que nadie ubicó en una etapa se muestra en la última: nunca se pierde.
    const requisitos = d.requisitos.filter(
      (r) => x.requisitos.includes(r.id) || (i === ETAPAS.length - 1 && !conocidos.has(r.id)),
    );
    return {
      etapa: x,
      requisitos,
      faltan: requisitos.filter((r) => r.estado !== "cumplido").length,
    };
  });
  const actual = etapas.find((e) => e.faltan > 0);
  const conErrores = TIPOS_IMPORTACION.some(
    (t) => d.importaciones.intentos.findLast((i) => i.tipo === t)?.errores.length,
  );
  return documento(
    "Activación",
    inmobiliaria,
    "/activacion",
    ESTILOS_ACTIVACION,
    `${cabecera(
      "Implementa ATALAYA",
      "Seis etapas, de la instalación al primer edificio con avisos reales. Cada una dice quién la hace y cómo comprobar que quedó bien.",
      d.gobernanza,
      "activacion",
      "jefatura",
    )}
    <div class="asistente">
      <ol class="etapas">${etapas.map((e, i) => etapa(e, i + 1, e === actual || (conErrores && e.etapa.id === "datos"), d)).join("")}</ol>
      ${preparacion(d, actual)}
    </div>
    ${referencia()}
    ${SCRIPT_ARCHIVO}`,
  );
}
