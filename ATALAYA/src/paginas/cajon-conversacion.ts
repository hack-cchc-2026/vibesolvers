// El historial de llamadas en el navegador: una lista de llamadas y el cajón con la transcripción.
// /conversaciones muestra todas (en curso y guardadas). /agenda muestra las anteriores, bajo las
// llamadas en vivo. Los dos piden GET /api/historial.
// Motivo: una sola pieza para las dos páginas. El cajón es el mismo de /traza (dialog.cajon).
// Atención: el script va como texto dentro de esta plantilla. No lleva comillas invertidas ni
// interpolaciones propias; solo la configuración entra desde el servidor, como JSON.

export interface OpcionesListaLlamadas {
  /** El id del <ul> donde va la lista. */
  lista: string;
  /** Cuántas filas se muestran. */
  cuantas: number;
  /** true: solo las terminadas (en /agenda, las en curso ya están arriba). */
  soloTerminadas: boolean;
  /** El texto cuando no hay ninguna. */
  vacio: string;
}

export const ESTILOS_CAJON_CONVERSACION = `
  dialog.cajon { margin: 0 0 0 auto; padding: 0; width: min(34rem, 100vw); height: 100dvh; max-height: none; max-width: none; border: 0; border-left: 1px solid var(--linea-fuerte); background: var(--superficie); color: var(--tinta); box-shadow: -24px 0 48px -24px rgb(14 12 30 / .25); transition: translate .22s ease, opacity .22s ease, overlay .22s allow-discrete, display .22s allow-discrete; }
  dialog.cajon[open] { translate: 0 0; opacity: 1; }
  @starting-style { dialog.cajon[open] { translate: 2rem 0; opacity: 0; } }
  dialog.cajon:not([open]) { translate: 2rem 0; opacity: 0; }
  dialog.cajon::backdrop { background: rgb(14 12 30 / .18); }
  .cajon-barra { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; padding: .75rem 1.25rem; border-bottom: 1px solid var(--linea); background: var(--superficie); }
  .cajon-barra span { font: 600 .75rem/1 var(--mono); letter-spacing: .06em; color: var(--tinta-2); }
  .cajon-barra button { all: unset; cursor: pointer; font-size: 1.25rem; line-height: 1; padding: .25rem .5rem; color: var(--tinta-2); }
  .cajon-barra button:hover { color: var(--tinta); }
  .cajon-cuerpo { padding: 1.25rem; }
  .cajon-cuerpo .cajon-hora { margin: 0 0 .75rem; color: var(--tinta-2); font-size: .875rem; display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
  .cajon-titulo { font: 600 1.25rem/1.35 var(--display); margin: 0 0 .25rem; letter-spacing: -.01em; overflow-wrap: anywhere; }
  .conv-datos { margin: 0 0 1rem; color: var(--tinta-2); font-size: .875rem; }
  .conv-datos:empty { display: none; }
  .conv-resumen { margin: 0 0 1rem; font-size: .9375rem; max-width: 70ch; }
  .conv-resumen:empty { display: none; }
  .conv-frases { display: flex; flex-direction: column; gap: .5rem; }
  .conv-frases .vacio { color: var(--tinta-2); font-size: .9rem; margin: 0; }
  .frase { max-width: 88%; padding: .5rem .75rem; font-size: .9375rem; line-height: 1.42; background: var(--tablero); overflow-wrap: anywhere; }
  .frase small { display: flex; justify-content: space-between; gap: .75rem; font-size: .78125rem; font-weight: 600; color: var(--tinta-2); }
  .frase small time { font-weight: 400; font-variant-numeric: tabular-nums; }
  .frase.agente { align-self: flex-start; background: var(--acento-suave); }
  .frase.agente small { color: var(--enlace); }
  .frase.cliente { align-self: flex-end; }
  .frase.nueva { animation: frase-entra .25s ease-out; }
  @keyframes frase-entra { from { transform: translateY(6px); opacity: 0; } }
  .lista-llamadas { list-style: none; margin: 0; padding: 0; display: grid; gap: .375rem; }
  .lista-llamadas > li.vacio { color: var(--tinta-2); font-size: .875rem; }
  .lista-llamadas button { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .25rem .75rem; padding: .5rem .75rem; border: 1px solid var(--linea); background: var(--superficie); font-size: .9375rem; }
  .lista-llamadas button:hover, .lista-llamadas button:focus-visible { border-color: var(--acento); }
  .lista-llamadas button.viva { border-color: var(--acento); }
  .lista-llamadas .cuando { font-variant-numeric: tabular-nums; color: var(--tinta-2); font-size: .875rem; }
  .lista-llamadas .que { display: flex; gap: .375rem; align-items: center; flex-wrap: wrap; min-width: 0; }
  .lista-llamadas .que b { font-weight: 600; overflow-wrap: anywhere; }
  .lista-llamadas .cuantas { color: var(--tinta-2); font-size: .8125rem; white-space: nowrap; }
`;

/** El cajón donde se abre una conversación (una vez por página). */
export const CAJON_CONVERSACION = `<dialog class="cajon" id="cajon-conversacion" aria-label="Conversación">
  <div class="cajon-barra"><span>:: CONVERSACIÓN</span><button type="button" data-cerrar aria-label="Cerrar">×</button></div>
  <div class="cajon-cuerpo">
    <p class="cajon-hora"></p>
    <h2 class="cajon-titulo"></h2>
    <p class="conv-datos"></p>
    <p class="conv-resumen"></p>
    <div class="conv-frases"></div>
  </div>
</dialog>`;

/**
 * La lista y el cajón. La lista se pide cada 3 s. Con el cajón abierto en una llamada en curso,
 * la transcripción se pide cada 1,5 s hasta que la llamada termina.
 * Motivo: la jefatura sigue una conversación en vivo sin recargar la página. Al terminar, la
 * conversación sigue abierta, ahora leída de D1.
 */
export function scriptCajonConversacion(o: OpcionesListaLlamadas): string {
  return `
(() => {
const CONF = ${JSON.stringify(o)};
const lista = document.getElementById(CONF.lista);
const cajon = document.getElementById("cajon-conversacion");
if (!lista || !cajon) return;
const hora = cajon.querySelector(".cajon-hora");
const titulo = cajon.querySelector(".cajon-titulo");
const datos = cajon.querySelector(".conv-datos");
const resumen = cajon.querySelector(".conv-resumen");
const frases = cajon.querySelector(".conv-frases");
const ORIGEN = { pagina: "Página", elevenlabs: "ElevenLabs" };
const ESTADO = { sonando: ["Sonando", "curso"], en_curso: ["En curso", "curso"], terminada: ["Terminada", "ok"] };
let abierto = "";
let mostradas = 0;
let ultimaPintada = "";
let espera = 0;
let ultimaLista = "";
function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined && texto !== null) e.textContent = texto;
  return e;
}
function chip(texto, clase) { return el("span", "chip " + clase, texto); }
function horaDe(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso || "";
  const hoy = new Date().toDateString() === d.toDateString();
  const h = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return hoy ? h : d.toLocaleDateString("es-CL", { day: "numeric", month: "short" }) + " " + h;
}
function chips(l, dentro) {
  const [nombre, clase] = ESTADO[l.estado] || [l.estado, ""];
  dentro.append(chip(nombre, clase));
  dentro.append(chip(ORIGEN[l.origen] || l.origen, ""));
  if (l.prueba) dentro.append(chip("Prueba", ""));
  if (l.crisis) dentro.append(chip("Crisis", "mal"));
  if (l.motivo_corte) dentro.append(chip("Cortada", "alerta"));
}
function fila(l) {
  const li = el("li");
  const b = el("button", l.estado === "terminada" ? "" : "viva");
  b.type = "button";
  b.dataset.conversacion = l.id;
  b.append(el("span", "cuando", horaDe(l.inicio)));
  const que = el("span", "que");
  que.append(el("b", "", l.reclamo_id || "Sin reclamo"));
  chips(l, que);
  b.append(que);
  b.append(el("span", "cuantas", l.frases === 1 ? "1 frase" : l.frases + " frases"));
  li.append(b);
  return li;
}
async function cargarLista() {
  if (document.hidden) return;
  try {
    const r = await fetch("/api/historial", { cache: "no-store" });
    if (!r.ok) return;
    const todas = (await r.json()).llamadas || [];
    const filas = todas.filter((l) => !CONF.soloTerminadas || l.estado === "terminada").slice(0, CONF.cuantas);
    const firma = JSON.stringify(filas);
    if (firma === ultimaLista) return;
    ultimaLista = firma;
    lista.replaceChildren(...(filas.length ? filas.map(fila) : [el("li", "vacio", CONF.vacio)]));
  } catch {
    // Sin red: la lista queda como estaba y se vuelve a pedir en 3 s.
  }
}
function frase(f) {
  const p = el("div", "frase nueva " + (f.fuente === "cliente" ? "cliente" : "agente"));
  const cab = el("small");
  cab.append(el("span", "", f.fuente === "cliente" ? "Cliente" : "Asistente"));
  if (f.t) cab.append(el("time", "", /^\\d{4}-/.test(f.t) ? new Date(f.t).toLocaleTimeString("es-CL") : f.t));
  p.append(cab, el("span", "", f.texto));
  return p;
}
function pintar(c) {
  hora.replaceChildren(el("span", "", horaDe(c.inicio)));
  chips(c, hora);
  titulo.textContent = c.reclamo_id ? "Reclamo " + c.reclamo_id : "Llamada sin reclamo";
  const partes = [];
  if (c.fin) partes.push("Terminó " + horaDe(c.fin));
  if (c.crisis) partes.push("Crisis: " + c.crisis);
  if (c.motivo_corte) partes.push("Corte: " + c.motivo_corte);
  datos.textContent = partes.join(". ");
  resumen.textContent = c.resumen || "";
  const todas = c.transcripcion || [];
  const alFinal = cajon.scrollHeight - cajon.scrollTop - cajon.clientHeight < 80;
  // Atención: la llamada en vivo guarda las últimas 200 frases. Con el tope, el largo no cambia
  // aunque lleguen frases: se compara también la última.
  const ultima = todas.length ? todas[todas.length - 1].t + todas[todas.length - 1].texto : "";
  if (todas.length < mostradas || (todas.length === mostradas && ultima !== ultimaPintada)) { frases.replaceChildren(); mostradas = 0; }
  ultimaPintada = ultima;
  if (!todas.length) frases.replaceChildren(el("p", "vacio", c.estado === "terminada" ? "La llamada no dejó frases." : "Todavía nadie habla."));
  else if (mostradas === 0) frases.replaceChildren();
  for (const f of todas.slice(mostradas)) frases.append(frase(f));
  const crecio = todas.length > mostradas;
  mostradas = todas.length;
  if (crecio && (alFinal || c.estado !== "terminada")) cajon.scrollTop = cajon.scrollHeight;
}
async function refrescar(id) {
  clearTimeout(espera);
  try {
    const r = await fetch("/api/historial?id=" + encodeURIComponent(id), { cache: "no-store" });
    if (abierto !== id) return;
    // Un error del servidor (D1 caído) no detiene el cajón: reintenta.
    if (!r.ok) throw new Error("HTTP " + r.status);
    const c = (await r.json()).conversacion;
    if (abierto !== id) return;
    if (!c) { titulo.textContent = "La conversación ya no está"; return; }
    pintar(c);
    if (c.estado !== "terminada") espera = setTimeout(() => { if (cajon.open && abierto === id) void refrescar(id); }, 1500);
  } catch {
    if (cajon.open && abierto === id) espera = setTimeout(() => void refrescar(id), 3000);
  }
}
function abrir(id) {
  abierto = id;
  mostradas = 0;
  ultimaPintada = "";
  hora.replaceChildren();
  titulo.textContent = "Cargando…";
  datos.textContent = "";
  resumen.textContent = "";
  frases.replaceChildren();
  if (!cajon.open) cajon.showModal();
  void refrescar(id);
}
cajon.addEventListener("close", () => { abierto = ""; clearTimeout(espera); });
cajon.addEventListener("click", (ev) => {
  if (ev.target === cajon || ev.target.closest("[data-cerrar]")) cajon.close();
});
lista.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-conversacion]");
  if (b) abrir(b.dataset.conversacion);
});
void cargarLista();
setInterval(() => void cargarLista(), 3000);
})();
`;
}
