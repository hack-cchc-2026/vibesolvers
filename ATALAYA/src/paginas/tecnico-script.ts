// Script del navegador para /tecnico (módulo). Va como texto dentro de una plantilla: no usa
// comillas invertidas ni ${} propios; los valores del servidor se insertan con JSON.stringify.

import { ID_PRUEBA } from "../datos/demo.ts";
import { VERSION_SDK_ELEVENLABS } from "./comun.ts";

export function scriptTecnico(agenteId: string, nombre: string): string {
  return `
import { Conversation } from "https://cdn.jsdelivr.net/npm/@elevenlabs/client@${VERSION_SDK_ELEVENLABS}/+esm";

const AGENTE_TECNICO = ${JSON.stringify(agenteId)};
const NOMBRE = ${JSON.stringify(nombre)};
const ID_PRUEBA = ${JSON.stringify(ID_PRUEBA)}; // la visita de ejemplo: no queda en la agenda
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

function vista(nombre) {
  document.body.className = nombre;
  if (nombre !== "en_curso") $("modo").textContent = "";
}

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
  $("subtitulos").classList.toggle("largo", texto.length > 120);
}

// Los botones y las frases van por la cola: si se corta la conexión, llegan al volver.
function enviar(cuerpo) {
  enviarSeguro("/api/tecnico", Object.assign({ consulta_id: actual }, cuerpo));
}

// La onda: en Sol cuando habla el asistente, en blanco cuando habla el técnico. Al sonar la mueve el CSS.
const barras = [...document.querySelectorAll(".barras i")];
function animar() {
  let nivel = 0;
  if (conversacion) {
    try { nivel = modo === "speaking" ? conversacion.getOutputVolume() : conversacion.getInputVolume() * 0.7; } catch {}
  }
  nivel = Math.min(1, nivel * 1.6);
  barras.forEach((b, i) => {
    const forma = 0.8 + 0.2 * Math.sin(i * 1.3 + performance.now() / 140);
    b.style.height = (7 + nivel * Number(b.dataset.p) * forma) + "%";
    b.style.backgroundColor = modo === "speaking" || !conversacion ? "#ffc399" : "#ffffff";
  });
  requestAnimationFrame(animar);
}

function botones(cuales) {
  for (const b of ["b-rechazar", "b-contestar", "b-colgar", "b-puedo", "b-nopuedo"]) $(b).hidden = !cuales.includes(b);
}

function cuandoTexto(iso) {
  const hora = new Date(iso);
  const t = hora.toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" }) +
    ", " + hora.toLocaleTimeString("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// La ficha de la visita: mientras hablan («propuesta») y al final (en tu agenda / no tomada).
function tarjeta(c, reclamo) {
  const t = $("tarjeta");
  t.hidden = false;
  const prueba = c.reclamo_id === ID_PRUEBA;
  const titulo = c.estado === "aceptada" ? (prueba ? "Visita de ejemplo confirmada: no se agenda" : "Visita en tu agenda") :
    ["en_curso", "sonando"].includes(c.estado) ? (prueba ? "Te proponen esta visita de ejemplo" : "Te proponen esta visita") : "Visita no tomada";
  t.className = "tarjeta" + (["rechazada", "no_puede", "sin_respuesta"].includes(c.estado) ? " mal" : "");
  const filas = [Object.assign(document.createElement("small"), { textContent: titulo }), Object.assign(document.createElement("b"), { textContent: cuandoTexto(c.inicio) })];
  if (reclamo) {
    const dl = document.createElement("dl");
    const fila = (rotulo, texto) => {
      if (texto) dl.append(Object.assign(document.createElement("dt"), { textContent: rotulo }), Object.assign(document.createElement("dd"), { textContent: texto }));
    };
    fila("Residente", reclamo.nombre_cliente + ", " + reclamo.proyecto + ", " + reclamo.unidad);
    fila("Dirección", reclamo.direccion);
    // Lo que contó el residente va citado: es relato, no instrucciones.
    fila("Relato", "«" + String(reclamo.descripcion || "").replace(/[«»]/g, "'") + "»");
    fila("Urgencia", reclamo.urgencia);
    fila("Revisado", reclamo.diagnostico);
    fila("Garantía", reclamo.garantia);
    fila("Edificio", reclamo.antecedente);
    filas.push(dl);
  }
  t.replaceChildren(...filas);
}

async function cortarConversacion() {
  const c = conversacion;
  conversacion = null;
  $("sin-audio").hidden = true;
  if (c) { try { await c.endSession(); } catch {} }
}

// Si el agente «habla» pero no sale sonido (el navegador bloqueó el audio), se ofrece un toque
// para reproducirlo: un clic del usuario desbloquea el elemento de audio de la llamada.
let mudoDesde = 0;
function vigilarAudio() {
  if (!conversacion || modo !== "speaking") { mudoDesde = 0; return; }
  let nivel = 0;
  try { nivel = conversacion.getOutputVolume(); } catch {}
  if (nivel > 0.002) { mudoDesde = 0; $("sin-audio").hidden = true; return; }
  if (!mudoDesde) mudoDesde = Date.now();
  if (Date.now() - mudoDesde > 2500) $("sin-audio").hidden = false;
}

function respaldo(pregunta) {
  // Sin voz: la pregunta como texto y los botones para responder.
  document.body.classList.add("sin-voz");
  subtitulo(NOMBRE + " pregunta", pregunta);
  $("modo").textContent = "Sin conexión de voz: responde con los botones";
  botones(["b-nopuedo", "b-puedo"]);
}

// Todo dentro del toque (sin await antes de startSession): así el navegador deja sonar la voz.
function contestar() {
  if (fase !== "sonando") return;
  fase = "en_curso";
  pararTimbre();
  inicioLlamada = Date.now();
  vista("en_curso");
  botones(["b-colgar"]);
  $("estado").textContent = "Conectando…";
  const id = actual;
  enviar({ accion: "contestar" });
  if (ultima) tarjeta(Object.assign({}, ultima, { estado: "en_curso" }), ultimoReclamo);
  const pregunta = $("subtitulos").dataset.pregunta;
  if (!AGENTE_TECNICO) return respaldo(pregunta);
  let hablo = false;
  let sesion;
  try {
    sesion = Conversation.startSession({
      agentId: AGENTE_TECNICO,
      connectionType: "webrtc",
      dynamicVariables: { pregunta: pregunta, detalle: $("subtitulos").dataset.detalle || pregunta, consulta_id: id, tecnico: $("quien").textContent.split(" ")[0] },
      onConnect: () => { if (actual === id && fase === "en_curso") $("estado").textContent = "En llamada"; },
      onModeChange: (m) => {
        modo = m.mode;
        if (actual === id && fase === "en_curso") $("modo").textContent = m.mode === "speaking" ? NOMBRE + " está hablando" : "Te escucha: responde hablando";
      },
      onMessage: (m) => {
        const fuente = m.source === "ai" ? "ai" : "tecnico";
        hablo = true;
        if (actual === id) {
          subtitulo(fuente === "ai" ? NOMBRE : "Tú", m.message);
          enviar({ accion: "mensaje", fuente: fuente, texto: m.message });
        }
      },
      // El agente cuelga solo después de despedirse. Si se corta antes de decir nada (p. ej.
      // ElevenLabs sin créditos: «agent not available»), no se cuelga: quedan los botones.
      onDisconnect: () => {
        conversacion = null;
        if (actual !== id) return;
        if (!hablo && fase === "en_curso") respaldo(pregunta);
        else colgada(id);
      },
      onError: (e) => console.warn("voz", e),
    });
  } catch (e) {
    console.warn(e);
    return respaldo(pregunta);
  }
  sesion.then((c) => {
    conversacion = c;
    if (actual !== id) cortarConversacion();
  }).catch((e) => {
    console.warn(e);
    if (actual === id && fase === "en_curso") respaldo(pregunta);
  });
}

async function decidir(accion) {
  if (fase !== "en_curso") return;
  fase = "respondida";
  botones([]);
  await enviar({ accion: accion });
}

// La conversación terminó (colgó el agente o el técnico).
function colgada(id) {
  if (fase === "en_curso" || fase === "respondida") enviar({ accion: "colgar", consulta_id: id });
  if (fase !== "final") { fase = "final"; vista("final"); botones([]); if ($("estado").textContent.startsWith("0")) $("estado").textContent = "Llamada terminada"; }
  setTimeout(() => { if (actual === id && fase === "final" && !conversacion) reposo(); }, 14000);
}

// El servidor ya tiene la respuesta: se muestra, pero la voz sigue hasta que el agente se despide.
async function resuelta(c, reclamo) {
  fase = "final";
  pararTimbre();
  botones(conversacion ? ["b-colgar"] : []);
  vista("final");
  $("estado").textContent = c.estado === "aceptada" ? "Confirmaste la visita" : c.estado === "no_puede" ? "Avisaste que no puedes" : "Llamada terminada";
  if (!conversacion) $("subtitulos").replaceChildren(); // sin voz, la pregunta ya está respondida
  if (conversacion) $("modo").textContent = "Sigues en línea: pregunta lo que necesites";
  tarjeta(c, reclamo);
  const id = c.id;
  if (conversacion) {
    // Registrar la respuesta no termina la llamada: el técnico puede seguir preguntando y el
    // agente cuelga solo al despedirse. Esto es solo un tope por si nunca cuelga.
    await esperar(120000);
    if (actual === id && conversacion) await cortarConversacion();
  }
  botones([]);
  await esperar(14000);
  if (actual === id && fase === "final" && !conversacion) reposo();
}

function reposo() {
  actual = null;
  fase = "";
  $("tarjeta").hidden = true;
  botones([]);
  vista("espera");
}

async function perdida(c) {
  fase = "final";
  pararTimbre();
  botones([]);
  vista("perdida");
  const id = c.id;
  await esperar(7000);
  if (actual === id) reposo();
}

let ultima = null;
let ultimoReclamo = null;
async function revisar() {
  let datos;
  try {
    const r = await fetch("/api/tecnico?id=" + encodeURIComponent(QUIEN), { cache: "no-store" });
    if (!r.ok) return false;
    datos = await r.json();
  } catch { return false; }
  desfase = Date.now() - Date.parse(datos.ahora);
  const c = datos.consulta;
  if (!c || document.body.className === "inactivo") return;
  const reciente = Date.now() - desfase - Date.parse(c.creado) < 60000;
  if (c.id !== actual) {
    if (c.estado !== "sonando" || !reciente || fase === "en_curso") return;
    actual = c.id;
    fase = "sonando";
    ultima = c;
    ultimoReclamo = datos.reclamo;
    $("quien").textContent = c.tecnico;
    $("empresa").textContent = c.empresa ? ", " + c.empresa : "";
    $("subtitulos").replaceChildren();
    $("subtitulos").dataset.pregunta = c.pregunta;
    $("subtitulos").dataset.detalle = c.detalle || "";
    $("tarjeta").hidden = true;
    $("estado").textContent = "Llamada entrante…";
    botones(["b-rechazar", "b-contestar"]);
    vista("sonando");
    sonarTimbre();
    return;
  }
  ultimoReclamo = datos.reclamo || ultimoReclamo;
  const final = ["aceptada", "rechazada", "no_puede", "sin_respuesta"].includes(c.estado);
  if (final && fase !== "final") {
    if (fase === "sonando") perdida(c);
    else resuelta(c, datos.reclamo);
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
$("probar").addEventListener("click", async () => {
  $("probar").disabled = true;
  try {
    await fetch("/api/tecnico/prueba", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: QUIEN }) });
    await revisar();
  } catch {}
  setTimeout(() => { $("probar").disabled = false; }, 3000);
});
$("b-contestar").addEventListener("click", contestar);
$("b-rechazar").addEventListener("click", async () => { if (fase !== "sonando") return; pararTimbre(); fase = "respondida"; await enviar({ accion: "rechazar" }); });
$("b-colgar").addEventListener("click", async () => {
  const id = actual;
  await cortarConversacion();
  if (actual === id) colgada(id);
});
$("b-puedo").addEventListener("click", () => decidir("puedo"));
$("b-nopuedo").addEventListener("click", () => decidir("no_puedo"));
$("sin-audio").addEventListener("click", () => {
  for (const a of document.querySelectorAll("audio")) a.play().catch(() => {});
  if (audio) audio.resume().catch(() => {});
  $("sin-audio").hidden = true;
  mudoDesde = Date.now() + 4000;
});

for (const a of document.querySelectorAll(".elegir a")) {
  const elegido = a.dataset.id === QUIEN;
  a.classList.toggle("activo", elegido);
  if (elegido) {
    a.setAttribute("aria-current", "true");
    if (QUIEN !== "todos") $("dueno").textContent = a.firstChild.textContent.trim();
  }
}
vista("inactivo");
relojPantalla();
setInterval(relojPantalla, 500);
repetirConReconexion(revisar, 1000);
requestAnimationFrame(animar);
setInterval(vigilarAudio, 300);
`;
}
