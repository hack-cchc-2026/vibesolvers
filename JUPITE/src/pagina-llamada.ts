// /llamada: simulador de llamada a pantalla completa. Conecta el micrófono del navegador
// con el agente de ElevenLabs (SDK @elevenlabs/client). Con ?prueba simula la conversación
// para ver la interfaz sin agente.

import { escapar } from "./paginas.ts";

const VERSION_SDK = "1.44.0";

const ESTILOS = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body { font: 16px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #f9fafb; overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #1e293b 0%, #0b1120 55%, #05070d 100%); }
  .pantalla { height: 100%; display: grid; grid-template-rows: auto 1fr auto; padding: max(24px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom)); }
  .arriba { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #94a3b8; min-height: 24px; }
  .arriba a { color: inherit; text-decoration: none; }
  .hd { border: 1px solid #334155; border-radius: 5px; padding: 0 6px; font-size: 11px; font-weight: 600; letter-spacing: .05em; }
  .centro { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; min-height: 0; }
  .estado { font-size: 17px; color: #cbd5e1; font-variant-numeric: tabular-nums; min-height: 26px; }
  .avatar-caja { position: relative; width: 168px; height: 168px; display: grid; place-items: center; margin: 18px 0 8px; }
  .halo { position: absolute; inset: 0; border-radius: 50%; background: #22c55e; opacity: 0; transform: scale(1); }
  .halo.dos { background: #22c55e; }
  .anillo { position: absolute; inset: 0; border-radius: 50%; border: 2px solid #22c55e88; opacity: 0; }
  .llamando .anillo { animation: anillo 1.8s ease-out infinite; }
  .llamando .anillo.b { animation-delay: .6s; }
  .llamando .anillo.c { animation-delay: 1.2s; }
  @keyframes anillo { from { transform: scale(.85); opacity: .9; } to { transform: scale(1.7); opacity: 0; } }
  .avatar { position: relative; width: 140px; height: 140px; border-radius: 50%; display: grid; place-items: center;
    background: linear-gradient(145deg, #16a34a, #0f766e); box-shadow: 0 18px 50px #0009; }
  .avatar svg { width: 64px; height: 64px; }
  h1 { font-size: 30px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
  .sub { color: #94a3b8; margin: -6px 0 0; }
  .barras { display: flex; gap: 5px; align-items: center; height: 34px; margin-top: 6px; opacity: 0; transition: opacity .3s; }
  .en-llamada .barras { opacity: 1; }
  .barras i { width: 5px; height: 6px; border-radius: 3px; background: #e2e8f0; transition: height .08s; }
  .subtitulos { max-width: 640px; min-height: 76px; margin-top: 10px; font-size: 19px; line-height: 1.4; color: #e2e8f0; }
  .subtitulos small { display: block; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
  .subtitulos.oculto { visibility: hidden; }
  .aviso { color: #fca5a5; font-size: 14px; max-width: 420px; min-height: 20px; }
  .aviso a { color: #fecaca; }
  .abajo { display: flex; justify-content: center; align-items: flex-end; gap: 34px; }
  .control { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; color: #cbd5e1; }
  .control button { width: 64px; height: 64px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center;
    background: #ffffff1f; color: #fff; transition: transform .1s, background .2s; backdrop-filter: blur(8px); }
  .control button:active { transform: scale(.93); }
  .control button.encendido { background: #f8fafc; color: #0f172a; }
  .control button svg { width: 28px; height: 28px; }
  .control.grande button { width: 76px; height: 76px; }
  .verde button { background: #22c55e; }
  .rojo button { background: #ef4444; }
  .rojo button svg { transform: rotate(135deg); }
  .completa { background: none; border: 0; color: inherit; font-size: 18px; cursor: pointer; padding: 0 0 0 8px; vertical-align: middle; }
  [hidden] { display: none !important; }
`;

const ICONOS = {
  agente: `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17c0 2-2 3-6 3"/></svg>`,
  telefono: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path class="tachado" d="M3 3l18 18" opacity="0"/></svg>`,
  cc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6" stroke-linecap="round"/></svg>`,
};

// Diálogo de muestra para ?prueba (sin agente real). El tercer elemento pide al Worker
// que haga lo que haría el agente con sus tools (registrar el reclamo; agendar, que llama
// al técnico y espera). El cuarto dice en qué caso va la frase: si el técnico aceptó o no.
const GUION = [
  ["ai", "Hola, buenas, te habla Javi, de postventa. Cuéntame, ¿qué pasó?"],
  ["user", "Oye, llevo tres semanas con una mancha de humedad en el dormitorio y nadie me pesca."],
  [
    "ai",
    "Uf, tres semanas… no, tienes toda la razón en estar molesto. ¿La mancha ha ido creciendo?",
  ],
  ["user", "Sí, y ahora huele a hongo. Tengo una guagua."],
  [
    "ai",
    "Ya, ya, eso es grave, lo vemos con prioridad. Oye, ¿la mancha está en un muro que da al baño o hacia afuera? ¿Está mojada?",
  ],
  ["user", "Da al baño, a la altura de la cama. Mojada no, pero está oscura."],
  ["ai", "Perfecto, eso le sirve harto al técnico. ¿Me das tu nombre y el número del depto?"],
  ["user", "Pedro, depto 1204 del Mirador Ñuñoa."],
  [
    "ai",
    "A ver, para confirmar: Pedro, Edificio Mirador Ñuñoa, depto uno dos cero cuatro, por una mancha de humedad que crece en el muro del baño. ¿Está todo bien?",
  ],
  ["user", "Sí, todo bien.", "simular_reclamo"],
  ["ai", "Listo, quedó registrado. ¿Qué día te acomoda que vaya el técnico?"],
  ["user", "El miércoles, ojalá en la mañana."],
  [
    "ai",
    "A ver… el miércoles tengo a Jorge, que ve justo humedad, a las 9 o a las 11. ¿Cuál prefieres?",
  ],
  ["user", "A las 11."],
  ["ai", "Entonces el miércoles a las 11, va Jorge. ¿Te queda bien?"],
  ["user", "Sí, perfecto."],
  ["ai", "Ya, dame unos segunditos que llamo a Jorge para confirmarle la hora…", "simular_visita"],
  [
    "ai",
    "Listo, hablé con Jorge y me confirmó: va el miércoles entre las 11 y la 1, y ya sabe lo del muro del baño. ¿Algo más?",
    null,
    "aceptada",
  ],
  [
    "ai",
    "Uy, Jorge no me pudo confirmar esa hora. Le pido que te llame dentro de 72 horas para dejarla coordinada, ¿te parece?",
    null,
    "otro",
  ],
  ["user", "Ya, dale.", null, "otro"],
  ["ai", "Listo. ¿Algo más en que te pueda ayudar?", null, "otro"],
  ["user", "No, eso. Gracias."],
  ["ai", "A ti, Pedro. Que estés bien, chao."],
];

// Script del navegador (módulo). Sin comillas invertidas ni ${}: vive dentro de una plantilla.
function script(agentId: string): string {
  return `
import { Conversation } from "https://cdn.jsdelivr.net/npm/@elevenlabs/client@${VERSION_SDK}/+esm";

const AGENT_ID = ${JSON.stringify(agentId)};
const PRUEBA = new URLSearchParams(location.search).has("prueba");
const GUION = ${JSON.stringify(GUION)};
const $ = (id) => document.getElementById(id);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let conversacion = null;
let inicio = 0;
let reloj = 0;
let silenciado = false;
let conSubtitulos = true;
let modo = "listening";
let nivelPrueba = 0;
let colgada = false;
let llamadaId = 0;  // cada llamada nueva invalida la simulación anterior
let audio = null;
let timbre = null;

let llamadaActual = "";

// Cada frase y cada cambio de estado van al Worker, para que la agenda del PC los muestre.
async function pedirVisita() {
  try {
    const r = await fetch("/api/llamada/visita", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ llamada_id: llamadaActual }),
    });
    return (await r.json()).resultado || null;
  } catch { return null; }
}

function enviar(evento) {
  if (!llamadaActual) return;
  fetch("/api/llamada", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(Object.assign({ llamada_id: llamadaActual }, evento)),
  }).catch(() => {});
}

function estado(texto) { $("estado").textContent = texto; }
function aviso(html) { $("aviso").innerHTML = html || ""; }

function vista(nombre) {
  document.body.className = nombre;
  $("ctrl-llamar").hidden = nombre !== "inicio" && nombre !== "terminada";
  $("ctrl-mic").hidden = $("ctrl-cc").hidden = $("ctrl-colgar").hidden = !(nombre === "llamando" || nombre === "en-llamada");
}

function frase(fuente, texto) {
  subtitulo(fuente, texto);
  if (texto) enviar({ tipo: "mensaje", fuente: fuente, texto: texto });
}

function subtitulo(fuente, texto) {
  $("sub-quien").textContent = !texto ? "" : fuente === "ai" ? "Javi · postventa" : "Tú";
  $("sub-texto").textContent = texto;
}

function mmss(ms) {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

// Tono de llamada chileno: 425 Hz, 1 s sonando y 3 s de silencio.
function sonarTimbre() {
  try {
    audio = audio || new AudioContext();
    const osc = audio.createOscillator();
    const vol = audio.createGain();
    osc.frequency.value = 425;
    vol.gain.value = 0;
    osc.connect(vol).connect(audio.destination);
    osc.start();
    const ciclo = () => {
      const t = audio.currentTime;
      vol.gain.setValueAtTime(0.0001, t);
      vol.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      vol.gain.setValueAtTime(0.12, t + 1);
      vol.gain.exponentialRampToValueAtTime(0.0001, t + 1.03);
    };
    ciclo();
    const id = setInterval(ciclo, 4000);
    timbre = () => { clearInterval(id); try { osc.stop(); } catch {} timbre = null; };
  } catch {}
}

function pararTimbre() { if (timbre) timbre(); }

function conectado() {
  pararTimbre();
  enviar({ tipo: "conectada" });
  vista("en-llamada");
  inicio = Date.now();
  estado("00:00");
  reloj = setInterval(() => estado(mmss(Date.now() - inicio)), 500);
}

async function terminar(motivo) {
  if (colgada) return;
  colgada = true;
  pararTimbre();
  clearInterval(reloj);
  const duracion = inicio ? mmss(Date.now() - inicio) : null;
  if (conversacion) { const c = conversacion; conversacion = null; try { await c.endSession(); } catch {} }
  enviar({ tipo: "fin" });
  vista("terminada");
  estado(duracion ? "Llamada finalizada · " + duracion : "Llamada finalizada");
  if (motivo) aviso(motivo);
  $("llamar-texto").textContent = "Volver a llamar";
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

async function llamar() {
  // La pantalla completa tiene que pedirse en el mismo clic, antes de cualquier await.
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
  colgada = false;
  llamadaId++;
  llamadaActual = crypto.randomUUID();
  enviar({ tipo: "inicio", prueba: PRUEBA });
  inicio = 0;
  aviso("");
  subtitulo("ai", "");
  vista("llamando");
  estado("Llamando…");
  sonarTimbre();

  if (PRUEBA) return simular();
  if (!AGENT_ID) {
    return terminar("Este demo todavía no tiene el agente de ElevenLabs conectado (falta AGENT_ID). " +
      'Mientras, puedes ver la interfaz en <a href="?prueba">modo prueba</a>.');
  }
  try {
    await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return terminar("Necesito permiso para usar el micrófono. Actívalo en el navegador y vuelve a llamar.");
  }
  try {
    await esperar(1200); // que alcance a sonar el timbre
    conversacion = await Conversation.startSession({
      agentId: AGENT_ID,
      connectionType: "webrtc",
      onConnect: conectado,
      onDisconnect: () => terminar(),
      onError: (m) => terminar("Se cortó la llamada: " + (m && m.message ? m.message : m)),
      onModeChange: (m) => { modo = m.mode; },
      onMessage: (m) => frase(m.source, m.message),
    });
    if (colgada) { const c = conversacion; conversacion = null; c.endSession(); }
  } catch (e) {
    terminar("No se pudo conectar con el agente: " + (e && e.message ? e.message : e));
  }
}

async function simular() {
  const id = llamadaId;
  const vigente = () => !colgada && id === llamadaId;
  await esperar(2600);
  if (!vigente()) return;
  conectado();
  let resultado = null;
  for (const [fuente, texto, accion, caso] of GUION) {
    if (!vigente()) return;
    if (caso && (caso === "aceptada") !== (resultado === "aceptada")) continue;
    modo = fuente === "ai" ? "speaking" : "listening";
    frase(fuente, texto);
    await esperar(900 + texto.length * 45);
    if (accion === "simular_visita") {
      // Como el agente: llama al técnico y espera que conteste (en /tecnico o simulado).
      modo = "listening";
      resultado = await pedirVisita();
    } else if (accion) enviar({ tipo: accion });
  }
  modo = "listening";
  await esperar(1200);
  if (vigente()) terminar();
}

// Barras y halo según quién habla: el agente (verde) o tú (blanco).
const barras = [...document.querySelectorAll(".barras i")];
function animarAudio() {
  let nivel = 0;
  if (document.body.className === "en-llamada") {
    if (conversacion) {
      try { nivel = modo === "speaking" ? conversacion.getOutputVolume() : (silenciado ? 0 : conversacion.getInputVolume()); } catch {}
    } else if (PRUEBA) {
      nivelPrueba += (Math.random() * 0.9 - nivelPrueba) * 0.25;
      nivel = modo === "speaking" ? nivelPrueba : nivelPrueba * 0.5;
    }
  }
  nivel = Math.min(1, nivel * 1.6);
  const color = modo === "speaking" ? "#22c55e" : "#e2e8f0";
  const halo = $("halo");
  halo.style.background = color;
  halo.style.opacity = String(nivel * 0.35);
  halo.style.transform = "scale(" + (1 + nivel * 0.25) + ")";
  barras.forEach((b, i) => {
    const forma = [0.55, 0.85, 1, 0.85, 0.55][i];
    b.style.height = (6 + nivel * 28 * forma * (0.7 + Math.random() * 0.3)) + "px";
    b.style.background = color;
  });
  requestAnimationFrame(animarAudio);
}

$("llamar").addEventListener("click", llamar);
$("colgar").addEventListener("click", () => terminar());
$("mic").addEventListener("click", () => {
  silenciado = !silenciado;
  $("mic").classList.toggle("encendido", silenciado);
  $("mic").querySelector(".tachado").setAttribute("opacity", silenciado ? "1" : "0");
  $("mic-texto").textContent = silenciado ? "Silenciado" : "Silenciar";
  if (conversacion) conversacion.setMicMuted(silenciado);
});
$("cc").addEventListener("click", () => {
  conSubtitulos = !conSubtitulos;
  $("cc").classList.toggle("encendido", conSubtitulos);
  $("subtitulos").classList.toggle("oculto", !conSubtitulos);
});
$("completa").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && conversacion) terminar(); });

vista("inicio");
animarAudio();
`;
}

export function paginaLlamada(inmobiliaria: string, agentId: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b1120">
<title>Llamada · Postventa ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}</style>
</head>
<body class="inicio">
  <div class="pantalla">
    <div class="arriba">
      <a href="/agenda" target="_blank" rel="noopener">Ver agenda ↗</a>
      <span><span class="hd">HD</span> <button id="completa" class="completa" type="button" aria-label="Pantalla completa" title="Pantalla completa">⛶</button></span>
    </div>
    <div class="centro">
      <div class="estado" id="estado">Asistente virtual</div>
      <div class="avatar-caja">
        <div class="anillo a"></div><div class="anillo b"></div><div class="anillo c"></div>
        <div class="halo" id="halo"></div>
        <div class="avatar">${ICONOS.agente}</div>
      </div>
      <h1>Postventa</h1>
      <p class="sub">${escapar(inmobiliaria)}</p>
      <div class="barras" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="subtitulos" id="subtitulos" aria-live="polite"><small id="sub-quien"></small><span id="sub-texto"></span></div>
      <div class="aviso" id="aviso"></div>
    </div>
    <div class="abajo">
      <div class="control" id="ctrl-mic" hidden><button id="mic" type="button" aria-label="Silenciar">${ICONOS.mic}</button><span id="mic-texto">Silenciar</span></div>
      <div class="control grande verde" id="ctrl-llamar"><button id="llamar" type="button" aria-label="Llamar">${ICONOS.telefono}</button><span id="llamar-texto">Llamar</span></div>
      <div class="control grande rojo" id="ctrl-colgar" hidden><button id="colgar" type="button" aria-label="Colgar">${ICONOS.telefono}</button><span>Colgar</span></div>
      <div class="control" id="ctrl-cc" hidden><button id="cc" class="encendido" type="button" aria-label="Subtítulos">${ICONOS.cc}</button><span>Subtítulos</span></div>
    </div>
  </div>
<script type="module">${script(agentId)}</script>
</body>
</html>`;
}
