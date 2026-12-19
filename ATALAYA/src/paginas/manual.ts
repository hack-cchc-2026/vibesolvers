// /manual: de dónde sale lo que el agente explica en la llamada. Busca en las fichas del manual
// del propietario con la misma búsqueda que usa la tool consultar_manual y muestra cada ficha con
// su fuente. Se arma en el servidor con un formulario GET, sin scripts.

import { FICHAS, buscarFichas } from "../conocimiento/buscar.ts";
import { fuenteLegible, plazoLegal } from "../conocimiento/tool.ts";
import { FUENTES, type Ficha } from "../conocimiento/tipos.ts";
import { DATOS_GARANTIA } from "../datos/garantias.ts";
import { escapar } from "./comun.ts";
import { encabezado, paginaConMarco, sinDatos } from "./marco.ts";

const ESTILOS_MANUAL = `
  .buscador { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--radio); padding: 1.5rem; margin-bottom: 2rem; }
  .buscador label { flex: 1 1 100%; font: 700 1.1875rem/1.3 var(--display); margin-bottom: .125rem; }
  .buscador form { display: flex; gap: .625rem; flex-wrap: wrap; }
  .buscador input { flex: 1 1 18rem; min-width: 0; font-size: 1.0625rem; padding: .75rem 1rem; }
  .buscador button { font-size: 1rem; padding: .75rem 1.5rem; }
  .ejemplos { display: flex; gap: .375rem 1.125rem; flex-wrap: wrap; font-size: .875rem; margin: .875rem 0 0; color: var(--tinta-2); }
  .resultados { margin: 0 0 1rem; }
  .ficha { padding: 1.5rem; scroll-margin-top: 4.5rem; }
  .ficha h2 { margin: 0 0 .5rem; font-size: 1.375rem; }
  .ficha .meta { display: flex; gap: .375rem .75rem; flex-wrap: wrap; align-items: center; font-size: .84375rem; color: var(--tinta-2); margin-bottom: 1.125rem; }
  .ficha dl { display: grid; grid-template-columns: minmax(9rem, 13rem) minmax(0, 1fr); gap: .875rem 1.5rem; margin: 0; }
  .ficha dt { font-weight: 600; }
  .ficha dt small { display: block; font-weight: 400; }
  .ficha dd { margin: 0; max-width: 68ch; }
  .ficha dd ul { margin: 0; padding-left: 1.125rem; }
  .ficha .claves { color: var(--tinta-2); font-size: .875rem; }
  .ficha blockquote { margin: 1.25rem 0 0; font: 400 1.0625rem/1.5 var(--display); max-width: 60ch; }
  .ficha .fuente { margin: 1.125rem 0 0; padding-top: .875rem; border-top: 1px solid var(--linea); font-size: .84375rem; color: var(--tinta-2); }
  .indice-grupo h3 { margin: 1.5rem 0 .5rem; }
  .indice-grupo h3 small { font: 400 .875rem/1.4 var(--texto); }
  .indice { list-style: none; margin: 0; padding: 0; columns: 3 17rem; column-gap: 2rem; }
  .indice li { break-inside: avoid; padding: .3125rem 0; }
  .indice a { text-decoration: none; }
  .indice a:hover { text-decoration: underline; }
  .fuentes { padding-left: 1.125rem; font-size: .875rem; }
  .fuentes li { margin-bottom: .5rem; overflow-wrap: anywhere; max-width: 80ch; }
  .pie { font-size: .84375rem; color: var(--tinta-2); margin-top: 1.5rem; max-width: 80ch; }
  @media (max-width: 700px) {
    .buscador, .ficha { padding: 1.125rem; }
    .buscador button { flex: 1 1 100%; }
    .ficha dl { grid-template-columns: 1fr; gap: .125rem; }
    .ficha dd { margin-bottom: .875rem; }
  }
`;

const TIPOS = {
  uso: ["Uso de la vivienda", "Se resuelve cambiando un hábito"],
  mantencion: ["Mantención", "Tarea periódica del propietario"],
  falla: ["Posible falla", "Apunta a un defecto que revisa un técnico"],
  informacion: ["Información", "Plazos, permisos y preguntas generales"],
} as const satisfies Record<Ficha["tipo"], readonly [string, string]>;

/** El nombre de la partida como lo usa la garantía; las dos que no están en ese catálogo, aquí. */
function nombrePartida(id: Ficha["partida"]): string {
  if (id === "general") return "General";
  return DATOS_GARANTIA.partidas.find((p) => p.id === id)?.nombre ?? "Fisuras";
}

const EJEMPLOS = [
  "los vidrios amanecen mojados",
  "salta el automático",
  "grieta en el tabique",
  "el wáter sigue corriendo",
  "cuánto dura la garantía",
];

function ficha(f: Ficha, puntaje?: number): string {
  const plazo = plazoLegal(f);
  const lista = (xs: string[]) => `<ul>${xs.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`;
  const datos = [
    nombrePartida(f.partida),
    ...(plazo ? [`plazo legal ${plazo}`] : []),
    ...(puntaje === undefined ? [] : [`coincidencia ${puntaje.toFixed(1).replace(".", ",")}`]),
  ];
  return `<article class="tarjeta ficha" id="${escapar(f.id)}">
    <h2>${escapar(f.titulo)}</h2>
    <div class="meta">${f.urgente ? '<span class="chip mal">Urgente</span>' : ""}<span class="chip">${TIPOS[f.tipo][0]}</span><span>${escapar(datos.join(" · "))}</span></div>
    <dl>
      <dt>Por qué pasa</dt><dd>${escapar(f.explicacion)}</dd>
      <dt>Qué preguntar<small>Primera escucha, sin juicio</small></dt><dd>${lista(f.preguntar)}</dd>
      <dt>Qué hacer ahora</dt><dd>${escapar(f.hacer)}</dd>
      <dt>Cuándo agendar visita</dt><dd>${escapar(f.agendar_si)}</dd>
      <dt>Cómo lo dice el cliente</dt><dd class="claves">${escapar(f.claves.map((c) => `«${c}»`).join(", "))}</dd>
    </dl>
    ${f.cita ? `<blockquote>«${escapar(f.cita)}»</blockquote>` : ""}
    <p class="fuente">Fuente: ${escapar(fuenteLegible(f))}</p>
  </article>`;
}

/** El índice: cada ficha una sola vez, agrupada por lo que suele ser. */
function indice(): string {
  const grupos = (Object.keys(TIPOS) as (keyof typeof TIPOS)[]).map((tipo) => {
    const fichas = FICHAS.filter((f) => f.tipo === tipo);
    return `<section class="indice-grupo"><h3>${TIPOS[tipo][0]} <small>${TIPOS[tipo][1]} · ${String(fichas.length)} fichas</small></h3><ul class="indice">${fichas
      .map(
        (f) =>
          `<li><a href="/manual?q=${encodeURIComponent(f.claves[0] ?? f.titulo)}">${escapar(f.titulo)}</a></li>`,
      )
      .join("")}</ul></section>`;
  });
  return `<h2>Las ${String(FICHAS.length)} fichas</h2>${grupos.join("")}`;
}

function fuentes(): string {
  return Object.values(FUENTES)
    .map(
      (d) =>
        `<li><b>${escapar(d.titulo)}</b>, ${escapar(d.autor)}, ${escapar(d.fecha)}. <a href="${escapar(d.url)}">${escapar(d.url)}</a>${
          d.copia
            ? ` (copia pública usada: <a href="${escapar(d.copia)}">${escapar(d.copia)}</a>)`
            : ""
        }</li>`,
    )
    .join("");
}

export function paginaManual(inmobiliaria: string, consulta: string): string {
  const q = consulta.trim().slice(0, 200);
  const resultados = q ? buscarFichas(q, 3) : [];
  const cuerpo = q
    ? resultados.length
      ? `<p class="resultados">Esto es lo que recibe el agente durante la llamada cuando alguien dice «${escapar(q)}». <a href="/manual">Ver todas las fichas</a></p>${resultados.map((r) => ficha(r.ficha, r.puntaje)).join("")}`
      : sinDatos(
          "El manual no cubre este tema",
          `No hay fichas sobre «${escapar(q)}». En una llamada, el agente sigue con su diagnóstico y registra el reclamo.`,
          `<a class="boton" href="/manual">Ver todas las fichas</a>`,
        )
    : indice();
  return paginaConMarco({
    titulo: "Manual del propietario",
    inmobiliaria,
    ruta: "/manual",
    estilos: ESTILOS_MANUAL,
    cuerpo: `${encabezado(
      "Manual del propietario",
      "Lo que el agente explica en la llamada sale de estas fichas, escritas a partir del manual de uso y mantención de la Cámara Chilena de la Construcción y de la Ley General de Urbanismo y Construcciones.",
    )}
  <div class="buscador">
    <form method="get" action="/manual" role="search">
      <label for="q">Escribe el problema como lo diría un cliente</label>
      <input id="q" type="search" name="q" value="${escapar(q)}" placeholder="Los vidrios amanecen mojados"${q ? "" : " autofocus"}>
      <button type="submit" class="primario">Buscar</button>
    </form>
    <p class="ejemplos"><span>Ejemplos:</span>${EJEMPLOS.map((e) => `<a href="/manual?q=${encodeURIComponent(e)}">${escapar(e)}</a>`).join("")}</p>
  </div>
  ${cuerpo}
  <h2>Fuentes</h2>
  <ul class="fuentes">${fuentes()}</ul>
  <p class="pie">Las fichas son texto propio, parafraseado: el manual tiene derechos de autor y no se copia, y cada ficha dice de qué sección y página sale. La búsqueda compara palabras y sinónimos chilenos, sin IA, así que la misma frase siempre da el mismo resultado. Que una ficha sea de uso, mantención o falla es lo típico: si está cubierto lo deciden las reglas de garantía.</p>`,
  });
}
