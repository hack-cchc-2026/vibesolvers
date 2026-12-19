// /cierre: después de la visita, quien fue (técnico o subcontratista) confirma o corrige lo que
// dijo el agente y dice si quedó resuelto. Se arma en el servidor; el script solo envía el
// formulario (cierre-script.ts). Cada cierre queda con su auditoría: valor del agente → corregido.

import { EJEMPLO_CIERRE } from "../datos/demo.ts";
import {
  causaDelAgente,
  CAUSAS,
  NOMBRE_CAUSA,
  type Cierre,
  type FilaCierre,
  type Partida,
} from "../dominio/cierre.ts";
import { REGLA_APRENDIZAJE, type Leccion } from "../dominio/aprendizaje.ts";
import { CATEGORIAS, type Tecnico } from "../dominio/tipos.ts";
import { scriptCierre } from "./cierre-script.ts";
import { escapar } from "./comun.ts";
import { encabezado, paginaConMarco, sinDatos } from "./marco.ts";

const ESTILOS_CIERRE = `
  .grupo { margin: 2rem 0 .875rem; display: flex; gap: .625rem; align-items: baseline; }
  .grupo small { font: 400 .9375rem/1.4 var(--texto); letter-spacing: 0; }
  .visita { padding: 1.25rem 1.5rem; scroll-margin-top: 4.5rem; }
  .visita > header { display: flex; gap: .375rem .75rem; align-items: center; flex-wrap: wrap; }
  .visita h3 { margin: 0; font-size: 1.1875rem; letter-spacing: -.01em; }
  .visita .quien { margin: .125rem 0 .75rem; color: var(--tinta-2); font-size: .875rem; }
  .visita .relato { margin: 0 0 .75rem; max-width: 72ch; }
  .visita details { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--linea); }
  .visita summary { color: var(--enlace); width: fit-content; }
  .cierre-form { display: grid; grid-template-columns: minmax(11rem, 15rem) minmax(0, 32rem); gap: 1.125rem 1.5rem; align-items: start; margin-top: 1rem; }
  .cierre-form .campo { font-weight: 600; padding-top: .4375rem; }
  .cierre-form .agente { display: block; font-size: .8125rem; font-weight: 400; color: var(--tinta-2); margin-top: .125rem; }
  .cierre-form select, .cierre-form input:not([type="radio"]), .cierre-form textarea { width: 100%; }
  .cierre-form [name="subcontratista"] { margin-top: .5rem; }
  .cierre-form textarea { min-height: 5rem; resize: vertical; }
  .opciones { display: flex; gap: .5rem; flex-wrap: wrap; }
  .opciones label { display: inline-flex; align-items: center; gap: .5rem; padding: .4375rem .875rem; border: 1px solid var(--linea-fuerte); border-radius: var(--radio-chico); cursor: pointer; font-size: .875rem; }
  .opciones label:hover { border-color: var(--acento); }
  .opciones label:has(:checked) { border-color: var(--acento); background: var(--acento-suave); font-weight: 600; }
  .opciones label:has(:focus-visible) { outline: 2px solid var(--acento); outline-offset: 2px; }
  .acciones { grid-column: 2; display: flex; gap: .625rem; align-items: center; flex-wrap: wrap; }
  .acciones .error { flex-basis: 100%; }
  .historial { list-style: none; margin: 1rem 0 0; padding: 0; border-top: 1px solid var(--linea); }
  .historial > li { padding: .75rem 0 0; display: grid; grid-template-columns: 11rem minmax(0, 1fr); gap: .125rem 1.5rem; font-size: .875rem; }
  .historial p { margin: .125rem 0 0; }
  .historial .cuando { color: var(--tinta-2); }
  .tachado { text-decoration: line-through; color: var(--tinta-3); }
  .lecciones { list-style: none; margin: 0; padding: 0; }
  .lecciones > li { border-top: 1px solid var(--linea); padding: .75rem 0; display: grid; grid-template-columns: 6rem minmax(0, 1fr); gap: .125rem 1.5rem; font-size: .875rem; }
  .lecciones p { margin: .125rem 0 0; color: var(--tinta-2); }
  @media (max-width: 700px) {
    .visita { padding: 1.125rem; }
    .cierre-form { grid-template-columns: minmax(0, 1fr); gap: .375rem; }
    .cierre-form .campo { padding-top: .75rem; }
    .acciones { grid-column: 1; margin-top: .75rem; }
    .acciones button { min-height: 2.75rem; flex: 1 1 auto; }
    .opciones label { min-height: 2.75rem; flex: 1 1 auto; }
    .historial > li { grid-template-columns: 1fr; }
  }
`;

/** Las categorías como se leen; el valor que viaja en el formulario sigue siendo el del dominio. */
const NOMBRE_CATEGORIA: Record<string, string> = {
  humedad: "Humedad",
  filtracion: "Filtración",
  electrico: "Electricidad",
  gasfiteria: "Gasfitería",
  terminaciones: "Terminaciones",
  ventanas_puertas: "Ventanas y puertas",
  otro: "Otro",
};

export function nombreCategoria(categoria: string): string {
  return NOMBRE_CATEGORIA[categoria] ?? categoria;
}

const NOMBRE_CAMPO = { categoria: "Categoría", partida: "Partida", causa: "Causa" } as const;

/** Lo que dijo el agente tachado y lo que corrigió la persona; vacío si el agente acertó. */
function cambiosDe(c: Cierre): string {
  return c.correcciones
    .map((k) => {
      const leer = (v: string) => escapar(k.campo === "categoria" ? nombreCategoria(v) : v);
      return `${NOMBRE_CAMPO[k.campo]}: <span class="tachado">${k.agente ? leer(k.agente) : "sin identificar"}</span> → <b>${leer(k.corregido)}</b>`;
    })
    .join("<br>");
}

function fecha(iso: string): string {
  return new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function opciones(valores: readonly { id: string; texto: string }[], elegido: string): string {
  return valores
    .map(
      (v) =>
        `<option value="${escapar(v.id)}"${v.id === elegido ? " selected" : ""}>${escapar(v.texto)}</option>`,
    )
    .join("");
}

/** La auditoría de los cierres de un reclamo: cuándo, quién, agente → corregido y resultado. */
function auditoria(historial: readonly Cierre[]): string {
  if (!historial.length) return "";
  const filas = historial
    .map((c) => {
      const quien = `${escapar(c.por.nombre)}, ${c.por.tipo === "tecnico" ? "técnico" : "subcontratista"}`;
      return `<li><span class="cuando">${escapar(fecha(c.creado))}<br>${escapar(c.id)}</span>
        <div><b>${quien}</b> <span class="chip ${c.resuelto ? "ok" : "mal"}">${c.resuelto ? "Resuelto" : "No resuelto, se reabre"}</span>
        <p>${cambiosDe(c) || "Confirmó lo que dijo el agente, sin correcciones."}</p>
        ${c.comentario ? `<p class="gris">«${escapar(c.comentario)}»</p>` : ""}</div></li>`;
    })
    .join("");
  return `<ul class="historial" aria-label="Historial de cierres">${filas}</ul>`;
}

function formulario(fila: FilaCierre, equipo: readonly Tecnico[], partidas: readonly Partida[]) {
  const r = fila.reclamo;
  const causaAgente = causaDelAgente(r);
  const actual = r.cierre?.causa ?? causaAgente;
  // El valor dice si cierra el equipo de la constructora o la persona de un subcontratista.
  const valor = (t: Tecnico) =>
    t.empresa ? `subcontratista|${t.nombre} (${t.empresa})` : `tecnico|${t.nombre}`;
  const enVisita = equipo.find((t) => t.id === fila.visita?.tecnico_id);
  const quien = opciones(
    [
      ...equipo.map((t) => ({
        id: valor(t),
        texto: `${t.nombre} · ${t.cargo}${t.empresa ? ` (${t.empresa})` : ""}`,
      })),
      { id: "", texto: "Otro subcontratista…" },
    ],
    enVisita ? valor(enVisita) : "",
  );
  const id = (campo: string) => `${escapar(r.id)}-${campo}`;
  const partida = partidas.length
    ? `<label class="campo" for="${id("partida")}">Partida real<span class="agente">El agente dijo: ${escapar(r.decision?.partida.nombre ?? "sin identificar")}</span></label>
      <select id="${id("partida")}" name="partida_id">${opciones(
        [
          { id: "", texto: "— sin identificar —" },
          ...partidas.map((p) => ({ id: p.id, texto: p.nombre })),
        ],
        r.decision?.partida.id ?? "",
      )}</select>`
    : "";
  const causas = CAUSAS.map(
    (c) =>
      `<label><input type="radio" name="causa" value="${c}"${c === actual ? " checked" : ""}> ${escapar(mayuscula(NOMBRE_CAUSA[c]))}</label>`,
  ).join("");
  return `<form class="cierre-form" data-reclamo="${escapar(r.id)}">
    <label class="campo" for="${id("por")}">Quién fue</label>
    <div><select id="${id("por")}" name="por">${quien}</select><input name="subcontratista" placeholder="Nombre del subcontratista" aria-label="Nombre del subcontratista" hidden></div>
    <label class="campo" for="${id("categoria")}">Categoría real<span class="agente">El agente dijo: ${escapar(nombreCategoria(r.categoria))}</span></label>
    <select id="${id("categoria")}" name="categoria">${opciones(
      CATEGORIAS.map((c) => ({ id: c, texto: nombreCategoria(c) })),
      r.categoria,
    )}</select>
    ${partida}
    <span class="campo" id="${id("causa")}">Causa real<span class="agente">El agente supuso: ${escapar(NOMBRE_CAUSA[causaAgente])}</span></span>
    <div class="opciones" role="radiogroup" aria-labelledby="${id("causa")}">${causas}</div>
    <span class="campo" id="${id("resuelto")}">¿Quedó resuelto?</span>
    <div class="opciones" role="radiogroup" aria-labelledby="${id("resuelto")}"><label><input type="radio" name="resuelto" value="true"> Sí, cerrar</label><label><input type="radio" name="resuelto" value="false"> No, hay que volver</label></div>
    <label class="campo" for="${id("comentario")}">Comentario</label>
    <textarea id="${id("comentario")}" name="comentario" placeholder="Qué encontraste y qué hiciste"></textarea>
    <div class="acciones"><button type="submit" class="primario">Guardar cierre</button><button type="button" data-ejemplo>Usar ejemplo</button><span class="error" role="alert"></span></div>
  </form>`;
}

function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const ESTADO = {
  pendiente: ["Visita por cerrar", "alerta"],
  reabierto: ["Reabierto", "mal"],
  cerrado: ["Cerrado", "ok"],
} as const;

function tarjeta(
  fila: FilaCierre,
  abierta: boolean,
  equipo: readonly Tecnico[],
  partidas: readonly Partida[],
) {
  const r = fila.reclamo;
  const [texto, clase] = ESTADO[r.cierre?.estado ?? "pendiente"];
  const tecnico = equipo.find((t) => t.id === fila.visita?.tecnico_id);
  const visita = fila.visita
    ? `${escapar(tecnico?.nombre ?? fila.visita.tecnico_id)}, ${escapar(fecha(fila.visita.inicio))} · <a href="/orden/${escapar(fila.visita.id)}">ver la orden</a>`
    : "Sin visita agendada";
  const dato = (rotulo: string, valor: string) => `<dt>${rotulo}</dt><dd>${valor}</dd>`;
  return `<article class="tarjeta visita" id="${escapar(r.id)}">
    <header><h3>${escapar(nombreCategoria(r.categoria))} en ${escapar(r.unidad)}, ${escapar(r.proyecto)}</h3><span class="chip ${clase}">${texto}</span></header>
    <p class="quien">${escapar(r.id)} · ${escapar(r.nombre_cliente)}</p>
    <p class="relato">${escapar(r.descripcion)}</p>
    <dl class="campos">${dato("Visita", visita)}${r.decision ? dato("Partida", escapar(r.decision.partida.nombre)) : ""}${r.diagnostico ? dato("Revisado en la llamada", escapar(r.diagnostico)) : ""}${r.aprendizaje ? dato("Cierres parecidos", escapar(r.aprendizaje.frase)) : ""}${r.cierre ? dato("Recupero", `<a href="/expediente/${escapar(r.id)}">ver el expediente de recupero</a>`) : ""}</dl>
    ${auditoria(fila.historial)}
    <details${abierta ? " open" : ""}><summary>${fila.pendiente ? "Cerrar visita" : "Corregir el cierre"}</summary>${formulario(fila, equipo, partidas)}</details>
  </article>`;
}

/** Las lecciones que dejaron los cierres: las correcciones primero, lo más nuevo arriba. */
function lecciones(lista: readonly Leccion[]): string {
  if (!lista.length) return "";
  const orden = [...lista].reverse().sort((a, b) => Number(b.corrigio) - Number(a.corrigio));
  const filas = orden
    .slice(0, 8)
    .map(
      (l) =>
        `<li><span class="gris">${escapar(l.origen)}</span><div>${
          l.corrigio
            ? `Partida: <span class="tachado">${escapar(l.partida_agente ?? "sin identificar")}</span> → <b>${escapar(l.partida_real.nombre)}</b>`
            : `Confirmó <b>${escapar(l.partida_real.nombre)}</b>`
        } · ${escapar(NOMBRE_CAUSA[l.causa])}<p>«${escapar(l.relato)}»</p></div></li>`,
    )
    .join("");
  return `<h2 class="grupo">Lo que aprendió el agente de los cierres <small>${String(lista.length)}</small></h2>
    <p class="gris">Cuando llega un reclamo parecido, la ficha del técnico lleva lo que confirmaron estos cierres. No cambia la garantía: la partida la confirma quien va a la visita. Regla <code>${escapar(REGLA_APRENDIZAJE.id)}</code>.</p>
    <ul class="lecciones">${filas}</ul>`;
}

export function paginaCierre(
  inmobiliaria: string,
  datos: {
    equipo: readonly Tecnico[];
    partidas: readonly Partida[];
    filas: readonly FilaCierre[];
    lecciones?: readonly Leccion[];
  },
  elegido: string | null,
): string {
  const primera = datos.filas.find((f) => f.pendiente)?.reclamo.id;
  const tarjetas = (filas: readonly FilaCierre[]) =>
    filas
      .map((f) =>
        tarjeta(
          f,
          f.pendiente && f.reclamo.id === (elegido ?? primera),
          datos.equipo,
          datos.partidas,
        ),
      )
      .join("");
  const pendientes = datos.filas.filter((f) => f.pendiente);
  const cerradas = datos.filas.filter((f) => !f.pendiente);
  const grupo = (titulo: string, filas: readonly FilaCierre[], vacio = "") =>
    filas.length || vacio
      ? `<h2 class="grupo">${titulo} <small>${String(filas.length)}</small></h2>${filas.length ? tarjetas(filas) : vacio}`
      : "";
  const cuerpo = datos.filas.length
    ? `${grupo("Por cerrar", pendientes, `<p class="gris">No queda ninguna visita por cerrar.</p>`)}${grupo("Cerradas", cerradas)}`
    : sinDatos(
        "Todavía no hay visitas que cerrar",
        "Una visita aparece aquí cuando el técnico la confirma. Agenda una con la llamada de prueba y vuelve.",
        `<a class="boton" href="/llamada?prueba">Hacer la llamada de prueba</a>`,
      );
  return paginaConMarco({
    titulo: "Cierre de visitas",
    inmobiliaria,
    ruta: "/cierre",
    estilos: ESTILOS_CIERRE,
    cuerpo: `${encabezado("Cierre de visitas", "Confirma o corrige lo que pasó en cada visita.")}
  ${cuerpo}${lecciones(datos.lecciones ?? [])}`,
    script: scriptCierre(EJEMPLO_CIERRE),
  });
}
