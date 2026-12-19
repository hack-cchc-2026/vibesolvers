// Dos páginas: la de demo (botón para hablar con el agente desde el navegador)
// y la agenda en vivo, donde aparece la visita apenas el agente la agenda.

function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const ESTILOS = `
  :root { color-scheme: light dark; --borde: #8884; --suave: #8881; --verde: #1f9d55; --gris: #8886; }
  * { box-sizing: border-box; }
  body { font: 15px/1.5 system-ui, sans-serif; margin: 0; padding: 24px; max-width: 1200px; margin-inline: auto; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .sub { opacity: .7; margin: 0 0 20px; }
  a { color: inherit; }
  .tarjeta { border: 1px solid var(--borde); border-radius: 10px; padding: 16px 18px; margin-bottom: 16px; }
  code { background: var(--suave); padding: 1px 5px; border-radius: 4px; }
`;

export function paginaDemo(inmobiliaria: string, agentId: string): string {
  const widget = agentId
    ? `<elevenlabs-convai agent-id="${escapar(agentId)}"></elevenlabs-convai>
       <script src="https://unpkg.com/@elevenlabs/convai-widget-embed" async type="text/javascript"></script>`
    : `<p class="tarjeta">Falta <code>AGENT_ID</code> en <code>wrangler.jsonc</code>: corre <code>pnpm run agente</code> y vuelve a desplegar.</p>`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Postventa ${escapar(inmobiliaria)} · demo</title>
<style>${ESTILOS}</style>
</head>
<body>
  <h1>Postventa ${escapar(inmobiliaria)}</h1>
  <p class="sub">Demo de agente de voz: reclama por un problema de tu departamento y el agente agenda la visita técnica.</p>
  <div class="tarjeta">
    <strong>Cómo probarlo</strong>
    <ol>
      <li>Llama al número del agente o aprieta el botón de abajo a la derecha.</li>
      <li>Reclama: una mancha de humedad, un enchufe que no funciona, una filtración en el baño…</li>
      <li>Abre la <a href="/agenda" target="_blank">agenda del equipo</a> y mira cómo aparece la visita.</li>
    </ol>
    <p>Proyectos de prueba: Edificio Mirador Ñuñoa, Condominio Los Robles (Chicureo) y Edificio Parque Providencia.</p>
  </div>
  ${widget}
</body>
</html>`;
}

export function paginaAgenda(inmobiliaria: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agenda postventa · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}
  .cabecera { display: flex; justify-content: space-between; align-items: start; gap: 12px; flex-wrap: wrap; }
  button { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--borde); background: var(--suave); cursor: pointer; }
  .tabla { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; min-width: 760px; }
  th, td { border: 1px solid var(--borde); padding: 6px; vertical-align: top; text-align: left; }
  th { font-weight: 600; background: var(--suave); }
  td.hora { white-space: nowrap; font-weight: 600; width: 70px; }
  .celda { display: flex; flex-direction: column; gap: 4px; }
  .slot { border-radius: 6px; padding: 3px 6px; font-size: 12.5px; }
  .libre { border: 1px dashed var(--borde); opacity: .55; }
  .ocupado { background: var(--gris); opacity: .6; }
  .visita { background: var(--verde); color: #fff; }
  .nueva { animation: brillo 1.2s ease-in-out infinite; }
  @keyframes brillo { 50% { box-shadow: 0 0 0 4px #1f9d5588; transform: scale(1.03); } }
  .reclamos { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .reclamo { border: 1px solid var(--borde); border-radius: 8px; padding: 10px; font-size: 13.5px; }
  .etiqueta { display: inline-block; font-size: 11.5px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--borde); }
  .alta { border-color: #d33; color: #d33; }
  .vacio { opacity: .6; }
</style>
</head>
<body>
  <div class="cabecera">
    <div>
      <h1>Agenda de postventa · ${escapar(inmobiliaria)}</h1>
      <p class="sub">Se actualiza sola cada 3 segundos. Verde: visitas que agendó el agente. Gris: horas que el equipo ya tenía ocupadas.</p>
    </div>
    <button id="reiniciar" type="button">Reiniciar demo</button>
  </div>
  <div class="tabla"><table id="calendario"></table></div>
  <h2>Reclamos</h2>
  <div id="reclamos" class="reclamos"><p class="vacio">Todavía no hay reclamos. Llama al agente.</p></div>
<script>
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
// id de visita → cuándo apareció en pantalla (0 si ya estaba al abrir la página).
const vistas = new Map();
let primera = true;

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

function pintar(datos) {
  const equipo = Object.fromEntries(datos.equipo.map((t) => [t.id, t]));
  const reclamos = Object.fromEntries(datos.reclamos.map((r) => [r.id, r]));
  const horas = [...new Set(datos.calendario.flatMap((d) => d.bloques.map((b) => b.hora)))].sort((a, b) => a - b);

  const tabla = document.getElementById("calendario");
  tabla.replaceChildren();
  const cab = el("tr");
  cab.append(el("th", null, ""));
  for (const d of datos.calendario) cab.append(el("th", null, DIAS[d.diaSemana] + " " + d.dia + "/" + d.mes));
  tabla.append(cab);

  for (const hora of horas) {
    const fila = el("tr");
    fila.append(el("td", "hora", hora + ":00–" + (hora + 2) + ":00"));
    for (const d of datos.calendario) {
      const td = el("td");
      const bloque = d.bloques.find((b) => b.hora === hora);
      const celda = el("div", "celda");
      for (const t of bloque ? bloque.tecnicos : []) {
        if (t.estado === "no_trabaja" || t.estado === "pasado") continue;
        const nombre = equipo[t.tecnico_id].nombre.split(" ")[0];
        if (t.estado === "visita") {
          const r = reclamos[t.visita.reclamo_id];
          const s = el("div", "slot visita", nombre + " · " + (r ? r.nombre_cliente + ", " + r.unidad : t.visita.reclamo_id));
          if (r) s.title = r.proyecto + " — " + r.descripcion;
          if (!vistas.has(t.visita.id)) vistas.set(t.visita.id, primera ? 0 : Date.now());
          if (Date.now() - vistas.get(t.visita.id) < 8000) s.classList.add("nueva");
          celda.append(s);
        } else {
          celda.append(el("div", "slot " + t.estado, nombre + (t.estado === "ocupado" ? " · otra visita" : " · libre")));
        }
      }
      td.append(celda);
      fila.append(td);
    }
    tabla.append(fila);
  }

  const lista = document.getElementById("reclamos");
  if (datos.reclamos.length) {
    lista.replaceChildren();
    for (const r of [...datos.reclamos].reverse()) {
      const v = datos.visitas.find((x) => x.reclamo_id === r.id);
      const c = el("div", "reclamo");
      const titulo = el("div");
      titulo.append(el("strong", null, r.id + " · " + r.nombre_cliente + " "), el("span", "etiqueta " + r.urgencia, r.urgencia));
      c.append(titulo, el("div", null, r.proyecto + ", " + r.unidad + " · " + r.categoria), el("div", null, r.descripcion));
      c.append(el("div", "vacio", v
        ? "Visita: " + equipo[v.tecnico_id].nombre + ", " + new Date(v.inicio).toLocaleString("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
        : "Sin visita agendada"));
      lista.append(c);
    }
  } else {
    lista.replaceChildren(el("p", "vacio", "Todavía no hay reclamos. Llama al agente."));
  }
  primera = false;
}

async function cargar() {
  try {
    const r = await fetch("/api/agenda", { cache: "no-store" });
    if (r.ok) pintar(await r.json());
  } catch {}
}

document.getElementById("reiniciar").addEventListener("click", async () => {
  if (!confirm("¿Borrar todos los reclamos y visitas del demo?")) return;
  await fetch("/api/reiniciar", { method: "POST" });
  vistas.clear();
  primera = true;
  cargar();
});

cargar();
setInterval(cargar, 3000);
</script>
</body>
</html>`;
}
