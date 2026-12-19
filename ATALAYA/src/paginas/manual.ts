// /manual: de dónde sale lo que el agente explica en la llamada. Busca en las fichas del manual
// del propietario con la misma búsqueda que usa la tool consultar_manual y muestra cada ficha con
// su fuente. Se arma en el servidor con un formulario GET, sin scripts.

import { FICHAS, buscarFichas } from "../conocimiento/buscar.ts";
import { fuenteLegible, plazoLegal } from "../conocimiento/tool.ts";
import { FUENTES, type Ficha } from "../conocimiento/tipos.ts";
import { ESTILOS, escapar } from "./comun.ts";

const ESTILOS_MANUAL = `
  body { max-width: 980px; }
  .nav { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; margin-bottom: 16px; }
  form { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
  input[type=search] { flex: 1 1 280px; font: inherit; padding: 9px 12px; border: 1px solid var(--borde); border-radius: 8px; }
  button { font: inherit; padding: 9px 16px; border-radius: 8px; border: 1px solid var(--borde); cursor: pointer; }
  .ejemplos { font-size: 14px; opacity: .8; margin: -8px 0 18px; }
  .ficha h3 { margin: 0 0 4px; font-size: 17px; }
  .meta { font-size: 13px; opacity: .75; margin-bottom: 8px; }
  .tipo { display: inline-block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; padding: 1px 7px; border-radius: 5px; background: var(--suave); margin-right: 6px; }
  .tipo.falla { color: #dc2626; } .tipo.uso { color: #2563eb; } .tipo.mantencion { color: #0891b2; } .tipo.urgente { color: #fff; background: #dc2626; }
  .ficha ul { margin: 4px 0 8px; padding-left: 20px; }
  .ficha dt { font-weight: 600; margin-top: 6px; }
  .ficha dd { margin: 0; }
  .fuente { font-size: 13px; opacity: .75; margin-top: 8px; }
  .indice { columns: 2 280px; font-size: 14px; }
  .indice li { break-inside: avoid; }
  .pie { font-size: 13px; opacity: .65; margin-top: 28px; }
`;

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
  return `<div class="tarjeta ficha" id="${escapar(f.id)}">
    <h3>${escapar(f.titulo)}</h3>
    <div class="meta">
      ${f.urgente ? '<span class="tipo urgente">Urgente</span>' : ""}<span class="tipo ${escapar(f.tipo)}">${escapar(f.tipo)}</span>
      partida <code>${escapar(f.partida)}</code>${plazo ? ` · plazo legal ${escapar(plazo)}` : ""}${puntaje === undefined ? "" : ` · puntaje BM25 ${puntaje.toFixed(1)}`}
    </div>
    <dl>
      <dt>Por qué pasa</dt><dd>${escapar(f.explicacion)}</dd>
      <dt>Qué preguntar (primera escucha, sin juicio)</dt><dd>${lista(f.preguntar)}</dd>
      <dt>Qué hacer ahora</dt><dd>${escapar(f.hacer)}</dd>
      <dt>Cuándo agendar visita</dt><dd>${escapar(f.agendar_si)}</dd>
      <dt>Cómo lo dice el cliente</dt><dd>${escapar(f.claves.map((c) => `«${c}»`).join(", "))}</dd>
    </dl>
    ${f.cita ? `<blockquote>«${escapar(f.cita)}»</blockquote>` : ""}
    <div class="fuente">Fuente: ${escapar(fuenteLegible(f))}</div>
  </div>`;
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
      ? `<p>Las fichas que recibiría el agente con <code>consultar_manual</code> para «${escapar(q)}»:</p>${resultados.map((r) => ficha(r.ficha, r.puntaje)).join("")}`
      : `<p>El manual no tiene nada sobre «${escapar(q)}»: el agente sigue con su diagnóstico y registra el reclamo.</p>`
    : `<h2>Las ${FICHAS.length} fichas</h2><ul class="indice">${FICHAS.map(
        (f) =>
          `<li><a href="/manual?q=${encodeURIComponent(f.claves[0] ?? f.titulo)}">${escapar(f.titulo)}</a></li>`,
      ).join("")}</ul>`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Manual del propietario · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_MANUAL}</style>
</head>
<body>
  <h1>Manual del propietario · lo que sabe el agente</h1>
  <p class="sub">La IA conversa; lo que explica sale de estas fichas, escritas a partir del manual de uso y mantención de la vivienda de la Cámara Chilena de la Construcción y de la Ley General de Urbanismo y Construcciones. Escribe el problema como lo diría un cliente.</p>
  <div class="nav"><a href="/">Inicio</a><a href="/agenda">Agenda</a><a href="/panel">Panel</a><a href="/manual">Todas las fichas</a></div>
  <form method="get" action="/manual">
    <input type="search" name="q" value="${escapar(q)}" placeholder="por ejemplo: los vidrios amanecen mojados" autofocus>
    <button type="submit">Buscar</button>
  </form>
  <p class="ejemplos">Prueba: ${EJEMPLOS.map((e) => `<a href="/manual?q=${encodeURIComponent(e)}">${escapar(e)}</a>`).join(" · ")}</p>
  ${cuerpo}
  <h2>Fuentes</h2>
  <ul>${fuentes()}</ul>
  <p class="pie">Las fichas son texto propio, parafraseado; el manual no se copia (tiene derechos de autor) y cada ficha dice de qué sección y página sale. La búsqueda es léxica y determinista (BM25 con sinónimos chilenos), en src/conocimiento/. Si una ficha es de uso, mantención o falla es lo típico: si está cubierto lo deciden las reglas de garantía.</p>
</body>
</html>`;
}
