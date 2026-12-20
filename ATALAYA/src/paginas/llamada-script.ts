// Script del navegador para /llamada (módulo). Va como texto dentro de una plantilla: no usa
// comillas invertidas ni ${} propios; los valores del servidor se insertan con JSON.stringify.

import { GUION, GUION_CRISIS, GUION_LOOP, GUION_SILENCIO } from "../datos/demo.ts";
import { VERSION_SDK_ELEVENLABS } from "./comun.ts";

export function scriptLlamada(agentId: string): string {
  return `
import { Conversation } from "https://cdn.jsdelivr.net/npm/@elevenlabs/client@${VERSION_SDK_ELEVENLABS}/+esm";

const AGENT_ID = ${JSON.stringify(agentId)};
const PRUEBA = new URLSearchParams(location.search).has("prueba");
// ?prueba sigue el guion normal; ?prueba=crisis, ?prueba=loop y ?prueba=silencio muestran los
// protocolos de /gobernanza.
const GUIONES = ${JSON.stringify({ normal: GUION, crisis: GUION_CRISIS, loop: GUION_LOOP, silencio: GUION_SILENCIO })};
const GUION = GUIONES[new URLSearchParams(location.search).get("prueba") || "normal"] || GUIONES.normal;
const $ = (id) => document.getElementById(id);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let conversacion = null;
let inicio = 0;
let reloj = 0;
let silenciado = false;
let conSubtitulos = true;
let modo = "listening"; // speaking, listening o, en la prueba, coordinando (mientras se ve la visita)
let nivelPrueba = 0;
let colgada = false;
let llamadaId = 0;  // cada llamada nueva invalida la simulación anterior
let audio = null;
let timbre = null;

let llamadaActual = "";
let cortadaPor = ""; // «crisis» o «control» si el servidor cortó la llamada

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
  if (!llamadaActual) return Promise.resolve(null);
  if (evento.tipo === "inicio") secuencia = 0;
  secuencia++;
  return enviarSeguro("/api/llamada", Object.assign({ llamada_id: llamadaActual, n: secuencia }, evento));
}

// Los protocolos de /gobernanza los decide el servidor con cada frase (src/transporte/protocolo-llamada.ts).
// Aquí solo se obedece: avisar al agente, cortar, o cortar con los números de emergencia.
function aplicarControl(c) {
  if (c.accion === "advertir") {
    contexto(c.decir);
    enHilo("sistema", (c.motivo === "silencio" ? "Nadie habla: aviso " : "Control de la llamada: aviso ") + c.aviso + " de " + c.max + (c.detalle ? " · " + c.detalle : ""));
    return;
  }
  if (c.accion === "crisis" && !c.cortar) {
    contexto("PROTOCOLO DE CRISIS. Di exactamente esto, con calma, y no sigas con el reclamo: " + c.decir);
    mostrarCrisis(c);
    return;
  }
  cortadaPor = c.accion === "crisis" ? "crisis" : "control";
  terminar(c.accion === "crisis" ? "" : c.motivo === "silencio" ? "La llamada se cortó porque nadie hablaba." : c.motivo === "abuso" ? "La llamada se cortó por troleo o abuso." : "La llamada se cortó: la conversación no avanzaba.");
  decirEnVoz(c.decir);
  if (c.accion === "crisis") mostrarCrisis(c);
}

// Le pasa al agente de voz una instrucción sin que la persona la escuche.
function contexto(texto) {
  if (conversacion && conversacion.sendContextualUpdate) {
    try { conversacion.sendContextualUpdate(texto); } catch {}
  }
}

// Con la sesión de voz ya cerrada, el navegador lee la despedida.
function decirEnVoz(texto) {
  try {
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = "es-CL";
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {}
}

function mostrarCrisis(c) {
  const caja = document.createElement("div");
  caja.className = "crisis";
  caja.setAttribute("role", "alert");
  const titulo = document.createElement("strong");
  titulo.textContent = c.titulo;
  caja.appendChild(titulo);
  for (const n of c.numeros) {
    const linea = document.createElement("span");
    linea.textContent = n;
    caja.appendChild(linea);
  }
  $("aviso").replaceChildren(caja);
  $("hilo").scrollTop = $("hilo").scrollHeight;
}

function estado(texto) { $("estado").textContent = texto; }
function aviso(html) { $("aviso").innerHTML = html || ""; }
// El mensaje de un error, escapado: aviso() escribe HTML.
function texto(e) {
  const d = document.createElement("div");
  d.textContent = String(e && e.message ? e.message : e);
  return d.innerHTML;
}

const TITULOS = {};
const TITULO_MODO = { speaking: "Habla Javi, el asistente", listening: "Te escucha", coordinando: "Coordinando la visita" };

function vista(nombre) {
  document.body.className = nombre;
  $("titulo").textContent = TITULOS[nombre] || "";
  $("ctrl-llamar").hidden = nombre !== "inicio" && nombre !== "terminada";
  $("ctrl-mic").hidden = $("ctrl-cc").hidden = $("ctrl-colgar").hidden = !(nombre === "llamando" || nombre === "en-llamada");
}

// Cada frase queda también en el hilo, como en una app de mensajería.
function enHilo(clase, contenido) {
  const b = document.createElement(clase === "sistema" ? "p" : "div");
  b.className = clase;
  b.textContent = contenido;
  $("hilo").insertBefore(b, document.querySelector(".despues"));
  $("hilo").scrollTop = $("hilo").scrollHeight;
}

function frase(fuente, texto) {
  if (texto) ultimaFrase = Date.now();
  subtitulo(fuente, texto);
  if (texto) enHilo(fuente === "ai" ? "burbuja otra" : "burbuja mia", texto);
  if (!texto) return;
  const id = llamadaActual;
  enviar({ tipo: "mensaje", fuente: fuente, texto: texto })
    .then((r) => (r && r.ok ? r.json() : null))
    .then((d) => {
      if (!d || !d.control || id !== llamadaActual) return;
      // Peligro: si la persona ya colgó, igual ve los números de emergencia de una crisis.
      if (!colgada) aplicarControl(d.control);
      else if (d.control.accion === "crisis") mostrarCrisis(d.control);
    })
    .catch(() => {});
}

function subtitulo(fuente, texto) {
  $("sub-quien").textContent = !texto ? "" : fuente === "ai" ? "Javi" : "Tú";
  $("subtitulos").classList.toggle("de-ti", fuente !== "ai");
  $("subtitulos").classList.toggle("largo", texto.length > 140);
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

// Silencio: si nadie habla en 25 s, el servidor lo cuenta. Avisa y, pasado el máximo, corta.
// Motivo: una llamada abierta sin hablar gasta voz y créditos.
const SILENCIO_MS = 25000;
let ultimaFrase = 0;
let vigia = 0;
function vigilarSilencio() {
  clearInterval(vigia);
  ultimaFrase = Date.now();
  let tic = 0;
  vigia = setInterval(() => {
    if (colgada) { clearInterval(vigia); return; }
    tic++;
    if (tic % 2 === 0) consultarJuez();
    // Mientras habla el agente no hay silencio: los 25 s cuentan desde que termina de hablar.
    if (modo === "speaking") ultimaFrase = Date.now();
    if (Date.now() - ultimaFrase < SILENCIO_MS) return;
    ultimaFrase = Date.now();
    const id = llamadaActual;
    enviar({ tipo: "silencio" })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((d) => { if (d && d.control && id === llamadaActual && !colgada) aplicarControl(d.control); })
      .catch(() => {});
  }, 1000);
}

// El juez de troleo (Claude) decide en segundo plano, después de cada frase.
// Cada 2 s se pregunta si dejó un aviso o un corte; el servidor lo entrega una sola vez.
let consultando = false;
function consultarJuez() {
  const id = llamadaActual;
  if (!id || consultando) return;
  consultando = true;
  fetch("/api/llamada/control?llamada_id=" + encodeURIComponent(id))
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d && d.control && id === llamadaActual && !colgada) aplicarControl(d.control); })
    .catch(() => {})
    .finally(() => { consultando = false; });
}

function conectado() {
  pararTimbre();
  enviar({ tipo: "conectada" });
  vista("en-llamada");
  inicio = Date.now();
  estado("00:00");
  reloj = setInterval(() => estado(mmss(Date.now() - inicio)), 500);
  vigilarSilencio();
}

// Con motivo, la llamada no se pudo hacer o se cortó: el título lo dice y el motivo queda abajo.
async function terminar(motivo) {
  if (colgada) return;
  colgada = true;
  pararTimbre();
  clearInterval(reloj);
  clearInterval(vigia);
  const duracion = inicio ? mmss(Date.now() - inicio) : null;
  if (conversacion) { const c = conversacion; conversacion = null; try { await c.endSession(); } catch {} }
  enviar({ tipo: "fin" });
  vista("terminada");
  estado(duracion ? "Duró " + duracion : "Postventa");
  enHilo("sistema", duracion ? "Llamada de voz · " + duracion : "Llamada sin conectar");
  if (motivo) aviso(motivo);
  $("siguiente").hidden = !duracion;
  $("llamar-texto").textContent = motivo ? "Reintentar" : "Llamar";
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  // Si el servidor cortó (crisis o loop), no se pide nota.
  if (duracion && !cortadaPor) ofrecerEncuesta(llamadaActual);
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
      $("encuesta-pregunta").textContent = "Tu nota quedó registrada. Gracias.";
    } catch {
      $("encuesta-pregunta").textContent = "No se pudo guardar la nota. Elígela de nuevo.";
    }
  });
}

async function llamar() {
  // La pantalla completa tiene que pedirse en el mismo clic, antes de cualquier await.
  // Dentro de la sala de demostración (un iframe) no se pide: taparía las otras vistas.
  if (window.self === window.top && !document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
  colgada = false;
  cortadaPor = "";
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
    return terminar("Esta instalación todavía no tiene el agente de voz conectado (falta AGENT_ID). " +
      'Mientras tanto, <a href="?prueba">mira la conversación de prueba</a>: sigue un guion y no usa el micrófono.');
  }
  try {
    await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return terminar("El navegador no dio permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones y vuelve a intentar.");
  }
  try {
    await esperar(1200); // que alcance a sonar el timbre
    conversacion = await Conversation.startSession({
      agentId: AGENT_ID,
      connectionType: "webrtc",
      onConnect: conectado,
      onDisconnect: () => terminar(),
      onError: (m) => terminar("ElevenLabs informó un problema: " + texto(m)),
      onModeChange: (m) => { modo = m.mode; },
      onMessage: (m) => frase(m.source, m.message),
    });
    // Para la traza: el id de ElevenLabs une esta llamada con su webhook post-llamada (costo, duración).
    try { enviar({ tipo: "conversacion", conversacion_id: conversacion.getId() }); } catch {}
    if (colgada) { const c = conversacion; conversacion = null; c.endSession(); }
  } catch (e) {
    terminar("No hubo conexión con el agente de voz: " + texto(e));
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
    if (accion === "quedarse_callado") {
      // La persona no habla más: la llamada sigue abierta hasta que el servidor corta.
      modo = "listening";
      while (vigente()) await esperar(1000);
      return;
    }
    if (accion === "simular_visita") {
      // Como el agente: anota la preferencia si depende de la constructora; si no, llama al técnico.
      modo = "coordinando";
      resultado = await pedirVisita();
    } else if (accion) enviar({ tipo: accion });
  }
  modo = "listening";
  await esperar(1200);
  if (vigente()) terminar();
}

// La onda sigue el volumen real: en Sol cuando habla el asistente, en blanco cuando habla el residente.
const barras = [...document.querySelectorAll(".barras i")];
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
let vistaPintada = "";
let tituloModo = "";
function animarAudio() {
  const enLlamada = document.body.className === "en-llamada";
  let nivel = 0;
  if (enLlamada) {
    if (conversacion) {
      try { nivel = modo === "speaking" ? conversacion.getOutputVolume() : (silenciado ? 0 : conversacion.getInputVolume()); } catch {}
    } else if (PRUEBA && modo !== "coordinando") {
      nivelPrueba += (Math.random() * 0.9 - nivelPrueba) * 0.25;
      nivel = modo === "speaking" ? nivelPrueba : nivelPrueba * 0.5;
    }
    nivel = Math.min(1, nivel * 1.6);
    if (sinMovimiento) nivel = modo === "speaking" ? 0.6 : 0.15;
    const color = modo === "speaking" ? "#ffc399" : "#ffffff";
    for (const b of barras) {
      b.style.height = (5 + nivel * Number(b.dataset.p) * (sinMovimiento ? 1 : 0.7 + Math.random() * 0.3)) + "%";
      b.style.backgroundColor = color;
    }
    if (tituloModo !== modo) { tituloModo = modo; $("titulo").textContent = TITULO_MODO[modo] || TITULO_MODO.listening; }
  } else if (vistaPintada === "en-llamada") {
    // Al salir de la llamada, la onda vuelve a la forma que le da el CSS en cada estado.
    tituloModo = "";
    for (const b of barras) { b.style.height = ""; b.style.backgroundColor = ""; }
  }
  // La esfera de puntos (particulas-script.ts) lee estos dos valores en cada cuadro.
  if (!enLlamada) nivel = document.body.className === "llamando" ? 0.3 + 0.2 * Math.sin(performance.now() / 260) : 0.06;
  window.nivelVoz = nivel;
  window.modoVoz = enLlamada ? modo : "listening";
  vistaPintada = document.body.className;
  requestAnimationFrame(animarAudio);
}

$("llamar").addEventListener("click", llamar);
$("colgar").addEventListener("click", () => terminar());
$("mic").addEventListener("click", () => {
  silenciado = !silenciado;
  $("mic").classList.toggle("encendido", silenciado);
  $("mic").setAttribute("aria-pressed", String(silenciado));
  $("mic").querySelector(".tachado").setAttribute("opacity", silenciado ? "1" : "0");
  $("mic-texto").textContent = silenciado ? "Silenciado" : "Silenciar";
  if (conversacion) conversacion.setMicMuted(silenciado);
});
$("cc").addEventListener("click", () => {
  conSubtitulos = !conSubtitulos;
  $("cc").classList.toggle("encendido", conSubtitulos);
  $("cc").setAttribute("aria-pressed", String(conSubtitulos));
  $("subtitulos").classList.toggle("oculto", !conSubtitulos);
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && conversacion) terminar(); });

if (PRUEBA) {
  $("llamar-texto").textContent = "Probar";
}
vista("inicio");
animarAudio();
`;
}
