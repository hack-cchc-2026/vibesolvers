// /tecnico: el celular del técnico. Cuando el agente necesita confirmar una hora, suena;
// al contestar habla con el agente de voz «técnico» de ElevenLabs (o responde con los
// botones «Sí, puedo» / «No puedo»). ?id=jorge recibe solo las llamadas de Jorge; sin id,
// las de todo el equipo.
//
// El script va dentro de una plantilla: no usa comillas invertidas ni ${} propios.

import { EQUIPO } from "./agenda.ts";
import { escapar } from "./paginas.ts";

const ESTILOS = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body { font: 16px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #f9fafb; overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #1f2a44 0%, #0b1120 55%, #05070d 100%); transition: background .6s; }
  body.sonando { background: radial-gradient(120% 90% at 50% 10%, #14532d 0%, #0b1120 60%, #05070d 100%); }
  .pantalla { height: 100%; display: grid; grid-template-rows: auto 1fr auto; padding: max(22px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom)); }
  .arriba { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #94a3b8; min-height: 24px; }
  .arriba a { color: inherit; text-decoration: none; }
  .linea { display: inline-flex; align-items: center; gap: 6px; }
  .linea::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 3px #22c55e33; }
  .centro { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; min-height: 0; }
  .vista { display: none; flex-direction: column; align-items: center; gap: 12px; width: 100%; max-width: 520px; }
  body.inactivo .v-inactivo, body.espera .v-espera, body.sonando .v-llamada, body.en_curso .v-llamada,
  body.final .v-llamada, body.perdida .v-perdida { display: flex; }
  .reloj { font-size: 84px; font-weight: 300; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .fecha { color: #cbd5e1; font-size: 18px; }
  .dueno { margin-top: 26px; color: #94a3b8; font-size: 14px; }
  .dueno b { color: #e2e8f0; font-weight: 600; }
  .elegir { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 8px; }
  .elegir a { color: #e2e8f0; text-decoration: none; border: 1px solid #334155; border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .elegir a.activo { background: #f8fafc; color: #0f172a; border-color: #f8fafc; }
  .avatar-caja { position: relative; width: 150px; height: 150px; display: grid; place-items: center; margin: 10px 0 6px; }
  .anillo { position: absolute; inset: 0; border-radius: 50%; border: 2px solid #22c55e88; opacity: 0; }
  body.sonando .anillo { animation: anillo 1.6s ease-out infinite; }
  body.sonando .anillo.b { animation-delay: .53s; }
  body.sonando .anillo.c { animation-delay: 1.06s; }
  @keyframes anillo { from { transform: scale(.85); opacity: .9; } to { transform: scale(1.75); opacity: 0; } }
  .avatar { position: relative; width: 128px; height: 128px; border-radius: 50%; display: grid; place-items: center;
    background: linear-gradient(145deg, #16a34a, #0f766e); box-shadow: 0 18px 50px #0009; }
  body.sonando .avatar { animation: temblor 1.6s ease-in-out infinite; }
  @keyframes temblor { 0%, 60%, 100% { transform: rotate(0); } 64% { transform: rotate(-7deg); } 70% { transform: rotate(7deg); } 76% { transform: rotate(-5deg); } 82% { transform: rotate(4deg); } }
  .avatar svg { width: 58px; height: 58px; }
  h1 { font-size: 28px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
  .sub { color: #94a3b8; margin: -6px 0 0; }
  .estado { font-size: 16px; color: #cbd5e1; font-variant-numeric: tabular-nums; min-height: 24px; }
  .para { font-size: 13px; color: #86efac; min-height: 18px; }
  .barras { display: flex; gap: 5px; align-items: center; height: 30px; opacity: 0; transition: opacity .3s; }
  body.en_curso .barras { opacity: 1; }
  .barras i { width: 5px; height: 6px; border-radius: 3px; background: #22c55e; transition: height .08s, background .2s; }
  .subtitulos { min-height: 96px; font-size: 18px; line-height: 1.42; color: #e2e8f0; padding: 0 6px; }
  .subtitulos small { display: block; font-size: 11.5px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
  .tarjeta { width: 100%; text-align: left; background: #ffffff12; border: 1px solid #ffffff22; border-radius: 16px; padding: 14px 16px;
    backdrop-filter: blur(10px); animation: sube .45s cubic-bezier(.2, 1.4, .4, 1); }
  .tarjeta small { color: #86efac; font-weight: 600; font-size: 12px; letter-spacing: .04em; text-transform: uppercase; }
  .tarjeta b { display: block; font-size: 17px; margin: 2px 0 4px; }
  .tarjeta p { margin: 2px 0; color: #cbd5e1; font-size: 14px; }
  .tarjeta.mal small { color: #fca5a5; }
  @keyframes sube { from { transform: translateY(24px); opacity: 0; } }
  .abajo { display: flex; justify-content: center; align-items: flex-end; gap: 46px; min-height: 104px; }
  .control { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; color: #cbd5e1; }
  .control button { width: 74px; height: 74px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center;
    color: #fff; transition: transform .1s; }
  .control button:active { transform: scale(.92); }
  .control button svg { width: 32px; height: 32px; }
  .verde button { background: #22c55e; }
  body.sonando .verde button { animation: invita 1.2s ease-in-out infinite; }
  @keyframes invita { 50% { box-shadow: 0 0 0 12px #22c55e33; } }
  .rojo button { background: #ef4444; }
  .rojo.colgar button svg { transform: rotate(135deg); }
  .activar { font: inherit; font-size: 17px; font-weight: 600; padding: 14px 26px; border-radius: 999px; border: 0; background: #22c55e; color: #052e16; cursor: pointer; margin-top: 10px; }
  .nota { color: #94a3b8; font-size: 14px; max-width: 380px; }
  .nota b { font-family: ui-monospace, monospace; color: #e2e8f0; font-weight: 600; }
  [hidden] { display: none !important; }
`;

const TELEFONO = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const CRUZ = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const AGENTE = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17c0 2-2 3-6 3"/></svg>`;

function script(agenteId: string): string {
  return `
import { Conversation } from "https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.44.0/+esm";

const AGENTE_TECNICO = ${JSON.stringify(agenteId)};
const $ = (id) => document.getElementById(id);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const QUIEN = params.get("id") || "todos";
let audio = null;          // AudioContext para el timbre, se desbloquea al apretar «Activar teléfono»
let timbre = null;
let actual = null;         // id de la llamada que se está mostrando
let fase = "";             // sonando | en_curso | respondida | final
let inicioLlamada = 0;
let desfase = 0;
let conversacion = null;   // la conversación de voz con el agente
let modo = "listening";

function vista(nombre) { document.body.className = nombre; }

function relojPantalla() {
  const ahora = new Date(Date.now() - desfase);
  $("reloj").textContent = ahora.toLocaleTimeString("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const fecha = ahora.toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" });
  $("fecha").textContent = fecha.charAt(0).toUpperCase() + fecha.slice(1);
  if (fase === "en_curso" || fase === "respondida") {
    const s = Math.max(0, Math.floor((Date.now() - inicioLlamada) / 1000));
    $("estado").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
}

// Timbre de celular: dos notas cortas, dos veces, y una pausa. Más vibración si se puede.
function nota(f, t, d) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = "triangle"; o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + d + 0.05);
}
function sonarTimbre() {
  pararTimbre();
  const tocar = () => {
    if (audio) {
      const t = audio.currentTime + 0.05;
      [0, 0.16, 0.5, 0.66].forEach((dt, i) => nota(i % 2 ? 1046.5 : 1318.5, t + dt, 0.14));
    }
    if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
  };
  tocar();
  timbre = setInterval(tocar, 2000);
}
function pararTimbre() {
  if (timbre) clearInterval(timbre);
  timbre = null;
  if (navigator.vibrate) navigator.vibrate(0);
}

function subtitulo(quien, texto) {
  $("subtitulos").replaceChildren(Object.assign(document.createElement("small"), { textContent: quien }), document.createTextNode(texto));
}

function enviar(cuerpo) {
  return fetch("/api/tecnico", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.assign({ consulta_id: actual }, cuerpo)) }).catch(() => {});
}

const barras = [...document.querySelectorAll(".barras i")];
function animar() {
  let nivel = 0;
  if (conversacion) {
    try { nivel = modo === "speaking" ? conversacion.getOutputVolume() : conversacion.getInputVolume() * 0.7; } catch {}
  }
  barras.forEach((b, i) => {
    const forma = 0.55 + 0.45 * Math.sin(i * 1.3 + performance.now() / 140);
    b.style.height = (6 + Math.min(1, nivel * 1.6) * 26 * forma) + "px";
    b.style.background = modo === "speaking" ? "#22c55e" : "#e2e8f0";
  });
  requestAnimationFrame(animar);
}

function botones(cuales) {
  for (const b of ["b-rechazar", "b-contestar", "b-puedo", "b-nopuedo"]) $(b).hidden = !cuales.includes(b);
}

function tarjetaFinal(c, reclamo) {
  const t = $("tarjeta");
  t.hidden = false;
  const bien = c.estado === "aceptada";
  t.className = "tarjeta" + (bien ? "" : " mal");
  const hora = new Date(c.inicio);
  const cuando = hora.toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" }) +
    ", " + hora.toLocaleTimeString("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const filas = [Object.assign(document.createElement("small"), { textContent: bien ? "📅 Nueva visita en tu agenda" : "Visita no tomada" }),
    Object.assign(document.createElement("b"), { textContent: cuando.charAt(0).toUpperCase() + cuando.slice(1) })];
  if (reclamo) {
    filas.push(Object.assign(document.createElement("p"), { textContent: reclamo.nombre_cliente + " · " + reclamo.proyecto + ", " + reclamo.unidad }));
    filas.push(Object.assign(document.createElement("p"), { textContent: reclamo.descripcion }));
    if (reclamo.diagnostico) filas.push(Object.assign(document.createElement("p"), { textContent: "Revisado: " + reclamo.diagnostico }));
  }
  t.replaceChildren(...filas);
}

async function cortarConversacion() {
  const c = conversacion;
  conversacion = null;
  if (c) { try { await c.endSession(); } catch {} }
}

async function contestar() {
  if (fase !== "sonando") return;
  fase = "en_curso";
  pararTimbre();
  inicioLlamada = Date.now();
  vista("en_curso");
  botones(["b-nopuedo", "b-puedo"]);
  $("estado").textContent = "Conectando…";
  await enviar({ accion: "contestar" });
  const pregunta = $("subtitulos").dataset.pregunta;
  if (!AGENTE_TECNICO) { subtitulo("Agente", pregunta); return; }
  const id = actual;
  try {
    conversacion = await Conversation.startSession({
      agentId: AGENTE_TECNICO,
      connectionType: "webrtc",
      dynamicVariables: { pregunta: pregunta, consulta_id: id, tecnico: $("quien").textContent.split(" ")[0] },
      onModeChange: (m) => { modo = m.mode; },
      onMessage: (m) => {
        const fuente = m.source === "ai" ? "ai" : "tecnico";
        subtitulo(fuente === "ai" ? "Agente" : "Tú", m.message);
        if (actual === id) enviar({ accion: "mensaje", fuente: fuente, texto: m.message });
      },
      onDisconnect: () => { conversacion = null; },
      onError: (e) => console.warn("voz", e),
    });
    if (actual !== id || fase === "final") cortarConversacion();
  } catch (e) {
    console.warn(e);
    subtitulo("Agente", pregunta);
  }
}

async function decidir(accion) {
  if (fase !== "en_curso") return;
  fase = "respondida";
  botones([]);
  await enviar({ accion: accion });
}

async function terminar(c, reclamo) {
  fase = "final";
  pararTimbre();
  botones([]);
  // Deja que el agente se despida antes de cortar.
  if (conversacion) { await esperar(5500); await cortarConversacion(); }
  vista("final");
  $("estado").textContent = c.estado === "aceptada" ? "Confirmaste la visita" : c.estado === "no_puede" ? "Dijiste que no puedes" : "Llamada terminada";
  tarjetaFinal(c, reclamo);
  const id = c.id;
  await esperar(14000);
  if (actual === id && fase === "final") reposo();
}

function reposo() {
  actual = null;
  fase = "";
  $("tarjeta").hidden = true;
  vista("espera");
}

async function perdida(c) {
  fase = "final";
  pararTimbre();
  vista("perdida");
  const id = c.id;
  await esperar(7000);
  if (actual === id) reposo();
}

async function revisar() {
  let datos;
  try {
    const r = await fetch("/api/tecnico?id=" + encodeURIComponent(QUIEN), { cache: "no-store" });
    if (!r.ok) return;
    datos = await r.json();
  } catch { return; }
  desfase = Date.now() - Date.parse(datos.ahora);
  const c = datos.consulta;
  if (!c || document.body.className === "inactivo") return;
  const reciente = Date.now() - desfase - Date.parse(c.creado) < 60000;
  if (c.id !== actual) {
    if (c.estado !== "sonando" || !reciente) return;
    actual = c.id;
    fase = "sonando";
    $("quien").textContent = c.tecnico;
    $("subtitulos").replaceChildren();
    $("subtitulos").dataset.pregunta = c.pregunta;
    $("tarjeta").hidden = true;
    $("estado").textContent = "Llamada entrante…";
    botones(["b-rechazar", "b-contestar"]);
    vista("sonando");
    sonarTimbre();
    return;
  }
  const final = ["aceptada", "rechazada", "no_puede", "sin_respuesta"].includes(c.estado);
  if (final && fase !== "final") {
    if (fase === "sonando") perdida(c);
    else terminar(c, datos.reclamo);
  }
}

$("activar").addEventListener("click", () => {
  // Todo dentro del clic (así el navegador deja sonar el timbre después), sin esperar
  // pantalla completa ni wake lock: en algunos navegadores esas promesas no terminan.
  audio = new AudioContext();
  audio.resume().catch(() => {});
  vista("espera");
  try { document.documentElement.requestFullscreen().catch(() => {}); } catch {}
  try { navigator.wakeLock.request("screen").catch(() => {}); } catch {}
  // Pide el micrófono ahora, para no hacer esperar al agente cuando suene.
  try { navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {}); } catch {}
});
$("b-contestar").addEventListener("click", contestar);
$("b-rechazar").addEventListener("click", async () => { if (fase !== "sonando") return; pararTimbre(); fase = "respondida"; await enviar({ accion: "rechazar" }); });
$("b-puedo").addEventListener("click", () => decidir("puedo"));
$("b-nopuedo").addEventListener("click", () => decidir("no_puedo"));

for (const a of document.querySelectorAll(".elegir a")) a.classList.toggle("activo", a.dataset.id === QUIEN);
vista("inactivo");
relojPantalla();
setInterval(relojPantalla, 500);
setInterval(revisar, 1000);
revisar();
requestAnimationFrame(animar);
`;
}

export function paginaTecnico(inmobiliaria: string, agente: string, host: string, agenteTecnico: string): string {
  const opciones = [{ id: "todos", nombre: "Todo el equipo" }, ...EQUIPO]
    .map((t) => `<a href="/tecnico${t.id === "todos" ? "" : `?id=${escapar(t.id)}`}" data-id="${escapar(t.id)}">${escapar(t.nombre)}</a>`)
    .join("");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b1120">
<title>Teléfono del técnico · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}</style>
</head>
<body class="inactivo">
  <div class="pantalla">
    <div class="arriba"><span class="linea">En línea</span><a href="/agenda" target="_blank">Ver agenda ↗</a></div>
    <div class="centro">
      <div class="vista v-inactivo">
        <div class="avatar-caja"><div class="avatar">${TELEFONO.replace('fill="currentColor"', 'fill="#fff"')}</div></div>
        <h1>Teléfono del técnico</h1>
        <p class="nota">Aquí recibe el técnico la llamada del agente para confirmar la hora de la visita.</p>
        <div class="elegir">${opciones}</div>
        <button id="activar" class="activar" type="button">Activar teléfono</button>
        <p class="nota">Ábrelo en otro celular: <b>${escapar(host)}/tecnico</b></p>
      </div>
      <div class="vista v-espera">
        <div class="reloj" id="reloj"></div>
        <div class="fecha" id="fecha"></div>
        <p class="dueno">Postventa ${escapar(inmobiliaria)} · <b>esperando llamadas</b></p>
      </div>
      <div class="vista v-llamada">
        <div class="avatar-caja"><span class="anillo"></span><span class="anillo b"></span><span class="anillo c"></span><div class="avatar">${AGENTE}</div></div>
        <h1>${escapar(agente)} · Postventa</h1>
        <p class="sub">${escapar(inmobiliaria)} · Agente IA</p>
        <div class="para">Para: <span id="quien"></span></div>
        <div class="estado" id="estado"></div>
        <div class="barras" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="subtitulos" id="subtitulos"></div>
        <div class="tarjeta" id="tarjeta" hidden></div>
      </div>
      <div class="vista v-perdida">
        <div class="avatar-caja"><div class="avatar" style="background:#7f1d1d">${TELEFONO.replace('fill="currentColor"', 'fill="#fff"')}</div></div>
        <h1>Llamada perdida</h1>
        <p class="sub">${escapar(agente)} · Postventa ${escapar(inmobiliaria)}</p>
      </div>
    </div>
    <div class="abajo">
      <div class="control rojo colgar" id="b-rechazar" hidden><button type="button" aria-label="Rechazar">${TELEFONO}</button>Rechazar</div>
      <div class="control verde" id="b-contestar" hidden><button type="button" aria-label="Contestar">${TELEFONO}</button>Contestar</div>
      <div class="control rojo" id="b-nopuedo" hidden><button type="button" aria-label="No puedo">${CRUZ}</button>No puedo</div>
      <div class="control verde" id="b-puedo" hidden><button type="button" aria-label="Sí, puedo">${CHECK}</button>Sí, puedo</div>
    </div>
  </div>
<script type="module">${script(agenteTecnico)}</script>
</body>
</html>`;
}
