// Script del navegador para /llamada (módulo). Va como texto dentro de una plantilla: no usa
// comillas invertidas ni ${} propios; los valores del servidor se insertan con JSON.stringify.

import { GUION } from "../datos/demo.ts";
import { VERSION_SDK_ELEVENLABS } from "./comun.ts";

export function scriptLlamada(agentId: string): string {
  return `
import { Conversation } from "https://cdn.jsdelivr.net/npm/@elevenlabs/client@${VERSION_SDK_ELEVENLABS}/+esm";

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

// Cada evento lleva un número correlativo: si se reintenta uno que sí había llegado, el Worker
// no lo duplica. La cola (enviarSeguro) los manda en orden aunque se corte la conexión.
let secuencia = 0;
function enviar(evento) {
  if (!llamadaActual) return;
  if (evento.tipo === "inicio") secuencia = 0;
  secuencia++;
  enviarSeguro("/api/llamada", Object.assign({ llamada_id: llamadaActual, n: secuencia }, evento));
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
  if (duracion) ofrecerEncuesta(llamadaActual);
}

// Encuesta de respaldo: si el agente no alcanzó a registrar la nota por voz, se pide con botones.
async function ofrecerEncuesta(id) {
  $("encuesta").hidden = true;
  await esperar(1500); // la tool de la encuesta puede estar terminando
  try {
    const r = await fetch("/api/encuesta?llamada=" + encodeURIComponent(id));
    if ((await r.json()).encuesta || id !== llamadaActual || !colgada) return;
  } catch { return; }
  $("encuesta-pregunta").textContent = "¿Qué tan útil fue la llamada?";
  for (const b of document.querySelectorAll("#encuesta [data-nota]")) b.className = "";
  $("encuesta").hidden = false;
}

for (const b of document.querySelectorAll("#encuesta [data-nota]")) {
  b.addEventListener("click", async () => {
    try {
      const r = await fetch("/api/encuesta", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ llamada_id: llamadaActual, nota: Number(b.dataset.nota) }),
      });
      if (!(await r.json()).ok) throw new Error();
      for (const x of document.querySelectorAll("#encuesta [data-nota]")) x.className = x === b ? "elegida" : "";
      $("encuesta-pregunta").textContent = "¡Gracias! Quedó registrada tu nota.";
    } catch {
      $("encuesta-pregunta").textContent = "No se pudo guardar; prueba de nuevo.";
    }
  });
}

async function llamar() {
  // La pantalla completa tiene que pedirse en el mismo clic, antes de cualquier await.
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
  colgada = false;
  $("encuesta").hidden = true;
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
    // Para la traza: el id de ElevenLabs une esta llamada con su webhook post-llamada (costo, duración).
    try { enviar({ tipo: "conversacion", conversacion_id: conversacion.getId() }); } catch {}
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
    // La rama de cada frase: el técnico aceptó, quedó pendiente de la constructora, u otra cosa.
    const rama = resultado === "aceptada" ? "aceptada" : resultado === "pendiente_constructora" ? "pendiente" : "otro";
    if (caso && caso !== rama) continue;
    modo = fuente === "ai" ? "speaking" : "listening";
    frase(fuente, texto);
    await esperar(900 + texto.length * 45);
    if (accion === "simular_visita") {
      // Como el agente: anota la preferencia si depende de la constructora; si no, llama al técnico.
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
