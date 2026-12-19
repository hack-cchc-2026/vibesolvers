// Script del navegador para /chat y las vistas de celular (/chat/cliente, /chat/tecnico,
// /chat/constructora). Va como texto dentro de una plantilla: no usa comillas invertidas ni ${}
// propios; los valores del servidor se insertan con JSON.stringify.

import { MAX_FOTO_BASE64 } from "../dominio/chat.ts";

export interface ConfigChat {
  /** La conversación abierta al cargar (null en /chat sin ?c=). */
  conversacion: string | null;
  /** Quién escribe desde esta página: la persona (celular) o postventa (escritorio). */
  yo: "persona" | "postventa";
  bandeja: boolean;
  /** Los contactos de la lista de /chat (vacío en el celular). */
  contactos: unknown[];
}

/** JSON para un <script> en línea: un «</script>» en un nombre no puede cerrar el script. */
function enLinea(valor: unknown): string {
  return JSON.stringify(valor).replace(/</g, "\\u003c");
}

export function scriptChat(cfg: ConfigChat): string {
  return `
const CFG = ${enLinea(cfg)};
const MAX_FOTO = ${JSON.stringify(MAX_FOTO_BASE64)};
const $ = (id) => document.getElementById(id);
let actual = CFG.conversacion;
let conversacion = null;
let firma = "";
let filtro = "todos";
let contactos = CFG.contactos;
let firmaContactos = "";
let sinConexion = false;

const REVISION = {
  validada: ["ok", "Compatible con el relato"],
  dudosa: ["alerta", "Dudosa"],
  no_corresponde: ["mal", "No corresponde"],
  sin_validar: ["alerta", "Sin validar"],
};
const ACTOR = { cliente: "cliente", tecnico: "técnico", subcontratista: "subcontratista", constructora: "constructora" };

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
}
function chip(clase, texto) { return el("span", "chip " + clase, texto); }
function hora(iso) {
  return new Date(iso).toLocaleTimeString("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit" });
}
function dia(iso) {
  return new Date(iso).toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" });
}
function iniciales(t) {
  return (t || "?").split(/[\\s·]+/).filter(Boolean).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join("");
}
function estado(texto, error) {
  const e = $("estado-envio");
  e.textContent = texto || "";
  e.className = "estado-envio" + (error ? " error" : "");
}

function nombre(de) {
  if (CFG.yo === "persona") return de === "postventa" ? "Postventa" : de === "asistente" ? "Asistente de postventa" : "Tú";
  if (de === "persona") return conversacion ? conversacion.titulo : "Persona";
  return de === "asistente" ? "Asistente automático" : "Postventa";
}

async function api(ruta, cuerpo) {
  const r = await fetch(ruta, cuerpo ? {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo),
  } : undefined);
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  if (!r.ok || !j || j.ok === false) throw new Error((j && j.error) || ("El servidor no respondió bien (código " + r.status + ")."));
  return j;
}

function revision(foto) {
  const caja = el("div", "revision");
  const v = foto.validacion;
  if (!v) { caja.append(chip("curso", "Revisando la foto…")); return caja; }
  const r = REVISION[v.estado] || REVISION.sin_validar;
  caja.append(chip(r[0], r[1]));
  caja.append(el("small", "", v.estado === "sin_validar" ? v.nota.replace(/^sin validar: /, "") : "Inferido · queda para revisión de postventa"));
  return caja;
}

function documento(d) {
  const caja = el("div", "doc");
  caja.innerHTML = $("icono-doc").innerHTML;
  caja.append(el("b", "", d.titulo));
  const acciones = el("div", "acciones-doc");
  const ver = el("a", "", "Ver e imprimir");
  ver.href = d.imprimible; ver.target = "_blank"; ver.rel = "noopener";
  const md = el("a", "", "Descargar en texto");
  md.href = d.markdown; md.setAttribute("download", d.visita_id + ".md");
  acciones.append(ver, md);
  caja.append(acciones);
  return caja;
}

const CANAL = { sms: "SMS", whatsapp: "WhatsApp", correo: "correo" };

function burbuja(m, conAutor) {
  if (m.tipo === "sistema") return el("div", "sistema", m.texto);
  const mia = m.de === CFG.yo;
  const b = el("div", "burbuja " + (mia ? "mia" : "otra"));
  b.dataset.id = m.id;
  if (!mia && conAutor) b.append(el("span", "autor", nombre(m.de)));
  if (m.foto) {
    const img = el("img");
    img.src = "/api/chat/foto/" + m.foto.id;
    img.dataset.agente = "foto:" + m.foto.id;
    img.alt = m.texto ? "Foto: " + m.texto : "Foto enviada";
    if (m.foto.ancho && m.foto.alto) { img.width = m.foto.ancho; img.height = m.foto.alto; img.style.height = "auto"; }
    b.append(img);
  }
  if (m.aviso) b.append(el("b", "asunto", m.aviso.asunto));
  if (m.documento) b.append(documento(m.documento));
  else if (m.texto) b.append(el("p", "", m.texto));
  if (m.aviso) b.append(el("span", "canal", "Aviso automático · " + (CANAL[m.aviso.canal] || m.aviso.canal)));
  if (m.foto) { const rev = revision(m.foto); rev.dataset.agente = "revision:" + m.foto.id; b.append(rev); }
  b.append(el("span", "hora", hora(m.hora)));
  return b;
}

function pintar(abajo) {
  const hilo = $("hilo");
  const cerca = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 120;
  hilo.textContent = "";
  let ultimoDia = "";
  let previo = "";
  if (!conversacion.mensajes.length) {
    const vacio = el("div", "sin-datos");
    vacio.append(el("b", "", "Todavía no hay mensajes"), CFG.yo === "postventa" ? "Escribe el primero o manda la ficha de una visita." : "Escribe lo que necesites o manda una foto del problema.");
    hilo.append(vacio);
  }
  for (const m of conversacion.mensajes) {
    const d = dia(m.hora);
    if (d !== ultimoDia) { ultimoDia = d; previo = ""; hilo.append(el("div", "dia", d)); }
    // Varios mensajes seguidos de la misma persona llevan el nombre una sola vez.
    hilo.append(burbuja(m, m.de !== previo));
    previo = m.tipo === "sistema" ? "" : m.de;
  }
  if (abajo || cerca) hilo.scrollTop = hilo.scrollHeight;
}

function cabecera() {
  if (!CFG.bandeja) return;
  const c = contactos.find((x) => x.id === actual);
  $("cab-titulo").textContent = conversacion.titulo;
  $("cab-avatar").textContent = iniciales(conversacion.titulo);
  $("cab-detalle").textContent = ACTOR[conversacion.actor] + (c ? " · " + c.detalle : "");
  const celular = $("cab-celular");
  celular.href = c ? c.enlace : "#";
  celular.hidden = !c;
}

function mostrar(c, abajo) {
  const f = JSON.stringify(c);
  if (f === firma && !abajo) return;
  firma = f;
  conversacion = c;
  const conFichas = c.actor === "tecnico" || c.actor === "subcontratista";
  $("btn-fichas").hidden = !conFichas;
  if (!conFichas) $("fichas").hidden = true;
  cabecera();
  pintar(abajo);
}

async function abrir(id) {
  actual = id;
  firma = "";
  cerrarFichas();
  $("hilo").textContent = "";
  $("hilo").append(el("p", "cargando", "Cargando la conversación…"));
  if (CFG.bandeja) {
    $("vacio").hidden = true;
    $("conversacion").hidden = false;
    document.querySelector(".bandeja").classList.add("con-chat");
    history.replaceState(null, "", "/chat?c=" + encodeURIComponent(id));
    pintarContactos();
  }
  try {
    const j = await api("/api/chat/abrir", { conversacion: id });
    if (actual !== id) return;
    mostrar(j.conversacion, true);
    estado("");
  } catch (e) {
    const carga = $("hilo").querySelector(".cargando");
    if (carga) carga.textContent = "No se pudo abrir la conversación. Se vuelve a intentar sola.";
    estado(mensajeDe(e), true);
  }
}

function mensajeDe(e) {
  return e instanceof TypeError ? "Sin conexión: revisa la red. Se vuelve a intentar sola." : e.message;
}

// En el celular la bandeja muestra la lista o la conversación, no las dos.
function volverALista() {
  actual = null;
  conversacion = null;
  firma = "";
  cerrarFichas();
  $("conversacion").hidden = true;
  $("vacio").hidden = false;
  document.querySelector(".bandeja").classList.remove("con-chat");
  history.replaceState(null, "", "/chat");
  pintarContactos(true);
}

async function refrescar() {
  const id = actual;
  if (!id) return;
  try {
    const j = await api("/api/chat/conversacion?id=" + encodeURIComponent(id));
    if (actual !== id) return;
    mostrar(j.conversacion, false);
    if (sinConexion) { sinConexion = false; estado(""); }
  } catch (e) {
    // Se reintenta en el próximo ciclo; mientras tanto se avisa, sin tapar otro error.
    if (e instanceof TypeError && !$("estado-envio").textContent) { sinConexion = true; estado(mensajeDe(e), true); }
  }
}

async function enviarTexto(ev) {
  ev.preventDefault();
  const caja = $("texto");
  const texto = caja.value.trim();
  if (!texto || !actual) return;
  caja.value = "";
  ajustar();
  try {
    await api("/api/chat/mensaje", { conversacion: actual, de: CFG.yo, texto: texto });
    await refrescar();
    $("hilo").scrollTop = $("hilo").scrollHeight;
    estado("");
  } catch (e) {
    // Un tope (ráfaga, largo): el texto vuelve a la caja y se ve el aviso del asistente, si lo hubo.
    caja.value = texto; ajustar(); estado(mensajeDe(e), true); refrescar();
  }
}

function cargarImagen(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("No se pudo leer la imagen")); };
    img.src = url;
  });
}

// El Durable Object guarda hasta 128 KiB por valor: la foto se achica aquí (máx. 1024 px, JPEG).
async function achicar(archivo) {
  const img = await cargarImagen(archivo);
  let lado = 1024;
  let calidad = 0.7;
  for (let i = 0; i < 10; i++) {
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * escala));
    const alto = Math.max(1, Math.round(img.naturalHeight * escala));
    const lienzo = el("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);
    const datos = lienzo.toDataURL("image/jpeg", calidad).split(",")[1] || "";
    if (datos.length <= MAX_FOTO) return { datos: datos, ancho: ancho, alto: alto };
    if (calidad > 0.45) calidad -= 0.1; else lado = Math.round(lado * 0.8);
  }
  throw new Error("No se pudo achicar la foto bajo el máximo");
}

async function enviarFoto(archivo) {
  if (!actual || !archivo) return null;
  estado("Achicando y subiendo la foto…");
  try {
    const foto = await achicar(archivo);
    const pie = $("texto").value.trim();
    const j = await api("/api/chat/foto", {
      conversacion: actual, de: CFG.yo, media_type: "image/jpeg",
      datos: foto.datos, ancho: foto.ancho, alto: foto.alto, texto: pie,
    });
    $("texto").value = "";
    ajustar();
    estado("");
    await refrescar();
    $("hilo").scrollTop = $("hilo").scrollHeight;
    // La revisión corre aparte: se vuelve a mirar en un momento.
    setTimeout(refrescar, 1200);
    return j;
  } catch (e) { estado(mensajeDe(e), true); refrescar(); return null; }
}

function cerrarFichas() {
  $("fichas").hidden = true;
  $("btn-fichas").setAttribute("aria-expanded", "false");
}

async function fichas() {
  const caja = $("fichas");
  if (!caja.hidden) { cerrarFichas(); return; }
  caja.hidden = false;
  $("btn-fichas").setAttribute("aria-expanded", "true");
  const lista = $("fichas-lista");
  lista.textContent = "Cargando visitas…";
  try {
    const j = await api("/api/chat/visitas?conversacion=" + encodeURIComponent(actual));
    lista.textContent = "";
    if (!j.visitas.length) { lista.append(el("li", "gris", "No hay visitas agendadas para esta persona.")); return; }
    for (const v of j.visitas) {
      const li = el("li");
      li.append(el("span", "", v.id + " · " + v.reclamo_id + " · " + new Date(v.inicio).toLocaleString("es-CL", {
        timeZone: "America/Santiago", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
      }) + (v.lugar ? " · " + v.lugar : "")));
      const b = el("button", "", CFG.yo === "postventa" ? "Mandar ficha" : "Pedir ficha");
      b.type = "button";
      b.onclick = async () => {
        b.disabled = true;
        try {
          await api("/api/chat/ficha", { conversacion: actual, visita_id: v.id });
          cerrarFichas();
          await refrescar();
          $("hilo").scrollTop = $("hilo").scrollHeight;
        } catch (e) { estado(mensajeDe(e), true); b.disabled = false; }
      };
      li.append(b);
      lista.append(li);
    }
  } catch (e) { lista.textContent = mensajeDe(e); }
}

function pintarContactos(forzar) {
  if (!CFG.bandeja) return;
  // Sin cambios no se vuelve a pintar: quien navega con el teclado no pierde el foco.
  const f = JSON.stringify([contactos, filtro, actual]);
  if (f === firmaContactos && !forzar) return;
  firmaContactos = f;
  const ul = $("contactos");
  const conFoco = ul.contains(document.activeElement) ? document.activeElement.dataset.id : "";
  ul.textContent = "";
  const grupo = (a) => a === "cliente" ? "cliente" : a === "constructora" ? "constructora" : "equipo";
  const orden = contactos.slice().sort((a, b) =>
    (b.resumen ? b.resumen.hora : "").localeCompare(a.resumen ? a.resumen.hora : ""));
  for (const c of orden) {
    if (filtro !== "todos" && grupo(c.actor) !== filtro) continue;
    const b = el("button", "contacto");
    b.type = "button";
    b.dataset.id = c.id;
    b.setAttribute("aria-current", c.id === actual ? "true" : "false");
    const avatar = el("span", "avatar-chat", iniciales(c.titulo));
    avatar.setAttribute("aria-hidden", "true");
    b.append(avatar, el("b", "", c.titulo));
    b.append(el("time", "", c.resumen ? hora(c.resumen.hora) : ""));
    b.append(el("span", "previa", c.resumen ? c.resumen.ultimo : ACTOR[c.actor] + " · " + c.detalle));
    b.onclick = () => abrir(c.id);
    const li = el("li");
    li.append(b);
    ul.append(li);
    if (c.id === conFoco) b.focus();
  }
  if (!ul.children.length) ul.append(el("li", "gris", "No hay conversaciones en este grupo."));
}

async function refrescarContactos() {
  try { contactos = (await api("/api/chat/contactos")).contactos; pintarContactos(); } catch { /* reintenta */ }
}

function ajustar() {
  const caja = $("texto");
  caja.style.height = "auto";
  caja.style.height = Math.min(caja.scrollHeight + 2, 144) + "px";
}

$("composer").addEventListener("submit", enviarTexto);
$("texto").addEventListener("input", ajustar);
$("texto").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); $("composer").requestSubmit(); }
});
$("archivo").addEventListener("change", async (ev) => {
  const archivo = ev.target.files && ev.target.files[0];
  ev.target.value = "";
  if (archivo) await enviarFoto(archivo);
});
$("btn-fichas").addEventListener("click", fichas);
if (CFG.bandeja) {
  for (const b of document.querySelectorAll("[data-filtro]")) {
    b.addEventListener("click", () => {
      filtro = b.dataset.filtro;
      for (const x of document.querySelectorAll("[data-filtro]")) x.setAttribute("aria-pressed", String(x === b));
      pintarContactos();
    });
  }
  $("volver-lista").addEventListener("click", volverALista);
  pintarContactos();
  setInterval(refrescarContactos, 6000);
}
// Para probar sin elegir un archivo a mano (p. ej. una imagen hecha con canvas).
window.chatDemo = { enviarFoto: enviarFoto, abrir: abrir };
if (actual) abrir(actual);
setInterval(refrescar, 3000);
`;
}
