// Agenda en vivo del equipo de postventa. Parte vacía; cada vez que el agente registra
// un reclamo o agenda una visita, sale una flecha animada desde el ícono del agente
// hasta el lugar donde aparece el evento.

import { EQUIPO } from "./agenda.ts";
import { ESTILOS, escapar } from "./paginas.ts";

const ESTILOS_AGENDA = `
  body { padding-top: 0; }
  .barra { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between;
    gap: 16px; flex-wrap: wrap; padding: 14px 0; background: Canvas; border-bottom: 1px solid var(--borde); margin-bottom: 16px; }
  .agente { display: flex; align-items: center; gap: 12px; }
  .icono { position: relative; width: 48px; height: 48px; border-radius: 50%; background: #111827; color: #fff;
    display: grid; place-items: center; flex: none; }
  .icono svg { width: 26px; height: 26px; }
  .icono::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid #22c55e; opacity: .5; }
  .agente.activo .icono::after { animation: pulso 0.9s ease-out infinite; opacity: 1; }
  @keyframes pulso { from { transform: scale(1); opacity: 1; } to { transform: scale(1.45); opacity: 0; } }
  .agente strong { display: block; font-size: 16px; }
  #estado-agente { font-size: 13.5px; opacity: .75; }
  .agente.activo #estado-agente { opacity: 1; font-weight: 600; }
  .equipo { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 13px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--borde); }
  .chip i { width: 10px; height: 10px; border-radius: 50%; }
  button { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--borde); background: var(--suave); cursor: pointer; }
  .tabla { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; min-width: 760px; table-layout: fixed; }
  th, td { border: 1px solid var(--borde); padding: 6px; vertical-align: top; text-align: left; }
  th { font-weight: 600; background: var(--suave); }
  th.hora, td.hora { width: 96px; white-space: nowrap; font-weight: 600; }
  td { height: 78px; }
  td.cerrado { background: repeating-linear-gradient(45deg, transparent 0 6px, var(--suave) 6px 12px); }
  td.pasado { background: var(--suave); }
  .visita { border-radius: 8px; padding: 5px 8px; font-size: 12.5px; color: #fff; margin-bottom: 4px; line-height: 1.35; }
  .visita b { display: block; font-size: 13px; }
  .pendiente { visibility: hidden; }
  .nueva { animation: aparece .5s cubic-bezier(.2, 1.6, .4, 1), brillo 1.2s ease-in-out .5s 4; }
  @keyframes aparece { from { transform: scale(.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  @keyframes brillo { 50% { box-shadow: 0 0 0 5px #22c55e99; } }
  h2 { font-size: 17px; margin: 22px 0 10px; }
  .reclamos { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .reclamo { border: 1px solid var(--borde); border-radius: 8px; padding: 10px; font-size: 13.5px; }
  .etiqueta { display: inline-block; font-size: 11.5px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--borde); }
  .alta { border-color: #d33; color: #d33; }
  .vacio { opacity: .6; }
  #flechas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 10; overflow: visible; }
`;

const ICONO_AGENTE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17c0 2-2 3-6 3"/></svg>`;

// El script va sin plantillas de JS (ni comillas invertidas ni ${}) porque vive dentro de esta plantilla.
const SCRIPT = `
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const ESPERANDO = "Esperando llamadas…";
const vistos = new Set();      // ids de reclamos y visitas ya mostrados
const pendientes = new Set();  // ids que esperan su flecha
let firma = "";
let primera = true;
let cola = Promise.resolve();

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

function hora(iso) {
  return new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function marcar(id, e, nuevos, evento) {
  e.dataset.id = id;
  if (!vistos.has(id)) {
    vistos.add(id);
    if (!primera) { pendientes.add(id); nuevos.push(Object.assign({ id: id }, evento)); }
  }
  if (pendientes.has(id)) e.classList.add("pendiente");
}

function pintar(datos) {
  const nuevos = [];
  const equipo = Object.fromEntries(datos.equipo.map((t) => [t.id, t]));
  const reclamos = Object.fromEntries(datos.reclamos.map((r) => [r.id, r]));
  const ahora = new Date(datos.ahora).getTime();
  const horas = [...new Set(datos.calendario.flatMap((d) => d.bloques.map((b) => b.hora)))].sort((a, b) => a - b);

  // Reclamos primero: así su flecha sale antes que la de la visita.
  const lista = document.getElementById("reclamos");
  lista.replaceChildren();
  if (!datos.reclamos.length) lista.append(el("p", "vacio", "Todavía no hay reclamos. Llama al agente."));
  for (const r of [...datos.reclamos].reverse()) {
    const v = datos.visitas.find((x) => x.reclamo_id === r.id);
    const c = el("div", "reclamo");
    const titulo = el("div");
    titulo.append(el("strong", null, r.id + " · " + r.nombre_cliente + " "), el("span", "etiqueta " + r.urgencia, r.urgencia));
    c.append(titulo, el("div", null, r.proyecto + ", " + r.unidad + " · " + r.categoria), el("div", null, r.descripcion));
    c.append(el("div", "vacio", v ? "Visita: " + equipo[v.tecnico_id].nombre + ", " + hora(v.inicio) : "Sin visita agendada"));
    marcar(r.id, c, nuevos, { color: "#22c55e", texto: "Registró el reclamo de " + r.nombre_cliente + " (" + r.unidad + ")" });
    lista.append(c);
  }

  const tabla = document.getElementById("calendario");
  tabla.replaceChildren();
  const cab = el("tr");
  cab.append(el("th", "hora", ""));
  for (const d of datos.calendario) cab.append(el("th", null, DIAS[d.diaSemana] + " " + d.dia + "/" + d.mes));
  tabla.append(cab);
  for (const h of horas) {
    const fila = el("tr");
    fila.append(el("td", "hora", h + ":00 – " + (h + 2) + ":00"));
    for (const d of datos.calendario) {
      const bloque = d.bloques.find((b) => b.hora === h);
      const td = el("td");
      if (!bloque) td.classList.add("cerrado");
      else if (new Date(bloque.inicio).getTime() < ahora) td.classList.add("pasado");
      for (const t of bloque ? bloque.tecnicos : []) {
        if (t.estado === "ocupado") {
          const o = el("div", "visita", equipo[t.tecnico_id].nombre.split(" ")[0] + " · otra visita");
          o.style.background = "#6b7280";
          td.append(o);
        }
        if (t.estado !== "visita") continue;
        const tec = equipo[t.tecnico_id];
        const r = reclamos[t.visita.reclamo_id];
        const card = el("div", "visita");
        card.style.background = tec.color;
        card.append(el("b", null, tec.nombre.split(" ")[0]), el("span", null, r ? r.nombre_cliente + " · " + r.unidad : t.visita.reclamo_id));
        if (r) card.title = r.proyecto + " — " + r.descripcion;
        marcar(t.visita.id, card, nuevos, {
          color: card.style.background,
          texto: "Agendó a " + tec.nombre.split(" ")[0] + (r ? " para " + r.nombre_cliente : "") + " · " + hora(t.visita.inicio),
        });
        td.append(card);
      }
      fila.append(td);
    }
    tabla.append(fila);
  }
  return nuevos;
}

function estadoAgente(texto, activo) {
  document.getElementById("estado-agente").textContent = texto;
  document.getElementById("agente").classList.toggle("activo", activo);
}

function flecha(destino, color) {
  return new Promise((listo) => {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.getElementById("flechas");
    const a = document.getElementById("icono-agente").getBoundingClientRect();
    const b = destino.getBoundingClientRect();
    const x1 = a.left + a.width / 2, y1 = a.top + a.height / 2;
    const x2 = b.left + Math.min(b.width / 2, 36), y2 = b.top + b.height / 2;
    const cx = (x1 + x2) / 2 + (y2 - y1) * 0.35, cy = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.25;
    const g = document.createElementNS(NS, "g");
    const linea = document.createElementNS(NS, "path");
    linea.setAttribute("d", "M" + x1 + "," + y1 + " Q" + cx + "," + cy + " " + x2 + "," + y2);
    linea.setAttribute("fill", "none");
    linea.setAttribute("stroke", color);
    linea.setAttribute("stroke-width", "4");
    linea.setAttribute("stroke-linecap", "round");
    const punta = document.createElementNS(NS, "polygon");
    punta.setAttribute("points", "4,0 -14,-9 -9,0 -14,9");
    punta.setAttribute("fill", color);
    punta.setAttribute("stroke", "#fff");
    punta.setAttribute("stroke-width", "1.5");
    g.append(linea, punta);
    svg.append(g);
    const largo = linea.getTotalLength();
    linea.style.strokeDasharray = largo;
    linea.style.strokeDashoffset = largo;
    const duracion = 1200, t0 = performance.now();
    function paso(t) {
      const k = Math.min(1, (t - t0) / duracion);
      const L = largo * (1 - Math.pow(1 - k, 3));
      linea.style.strokeDashoffset = largo - L;
      const p = linea.getPointAtLength(L), q = linea.getPointAtLength(Math.max(0, L - 2));
      const ang = Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI;
      punta.setAttribute("transform", "translate(" + p.x + "," + p.y + ") rotate(" + ang + ")");
      if (k < 1) return requestAnimationFrame(paso);
      listo();
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 900, fill: "forwards" }).finished.then(() => g.remove());
    }
    requestAnimationFrame(paso);
  });
}

async function animar(evento) {
  const buscar = () => document.querySelector('[data-id="' + evento.id + '"]');
  let destino = buscar();
  if (!destino) { pendientes.delete(evento.id); return; }
  estadoAgente(evento.texto, true);
  destino.scrollIntoView({ block: "center", behavior: "smooth" });
  await esperar(500);
  destino = buscar() || destino;
  await flecha(destino, evento.color);
  pendientes.delete(evento.id);
  destino = buscar() || destino;
  destino.classList.remove("pendiente");
  destino.classList.add("nueva");
  await esperar(1400);
  if (!pendientes.size) estadoAgente(ESPERANDO, false);
}

async function cargar() {
  let datos;
  try {
    const r = await fetch("/api/agenda", { cache: "no-store" });
    if (!r.ok) return;
    datos = await r.json();
  } catch { return; }
  const nueva = JSON.stringify([datos.reclamos, datos.visitas, datos.calendario.map((d) => d.dia)]);
  if (nueva === firma) return;
  firma = nueva;
  const nuevos = pintar(datos);
  primera = false;
  for (const evento of nuevos) cola = cola.then(() => animar(evento));
}

document.getElementById("reiniciar").addEventListener("click", async () => {
  if (!confirm("¿Borrar todos los reclamos y visitas del demo?")) return;
  await fetch("/api/reiniciar", { method: "POST" });
  vistos.clear();
  pendientes.clear();
  firma = "";
  primera = true;
  estadoAgente(ESPERANDO, false);
  cargar();
});

cargar();
setInterval(cargar, 1500);
`;

export function paginaAgenda(inmobiliaria: string): string {
  const chips = EQUIPO.map(
    (t) => `<span class="chip"><i style="background:${escapar(t.color)}"></i>${escapar(t.nombre.split(" ")[0] ?? t.nombre)} · ${escapar(t.cargo)}</span>`,
  ).join("");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agenda postventa · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_AGENDA}</style>
</head>
<body>
  <div class="barra">
    <div class="agente" id="agente">
      <div class="icono" id="icono-agente">${ICONO_AGENTE}</div>
      <div>
        <strong>Agente de voz · postventa ${escapar(inmobiliaria)}</strong>
        <span id="estado-agente">Esperando llamadas…</span>
      </div>
    </div>
    <div class="equipo">
      ${chips}
      <button id="reiniciar" type="button">Reiniciar demo</button>
    </div>
  </div>
  <div class="tabla"><table id="calendario"></table></div>
  <h2>Reclamos</h2>
  <div id="reclamos" class="reclamos"></div>
  <svg id="flechas" aria-hidden="true"></svg>
<script>${SCRIPT}</script>
</body>
</html>`;
}
