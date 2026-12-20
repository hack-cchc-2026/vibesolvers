// Script del navegador para /agenda. Cada evento nuevo (reclamo o visita) lo "hace" un
// cursor con la etiqueta «Agente IA»: va al botón o a la celda, hace clic, escribe los
// datos en el formulario y aprieta Guardar, como una persona usando la app.
//
// Va como texto dentro de una plantilla, así que no usa comillas invertidas ni ${}.

export const SCRIPT_AGENDA = `
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const ESPERANDO = "Esperando llamadas…";
const vistos = new Set();      // ids de reclamos y visitas ya mostrados
const pendientes = new Set();  // ids que esperan que el cursor los cree
let firma = "";
let primera = true;
let cola = Promise.resolve();
// Llamadas en vivo: pueden ser varias a la vez; cada una con su fila y su ficha en una ventana.
const llamadas = new Map();  // id -> { datos, fila, ventana, mensajes, notas, confirmado }
let enfrente = 40;
let llamadaEnVivo = null;    // la última en curso, para el estado del agente
let desfase = 0;        // reloj del navegador menos reloj del servidor
// Llamadas del agente al técnico.
const telVistas = new Set();   // ya detectadas
const telListas = new Set();   // el cursor ya apretó «llamar»: se muestran
let telActual = null;
let telFirma = "";
let equipoPorId = {};
// Días y horas para el mini calendario del formulario de visita.
let diasForm = [];
let horasForm = [];
const cursor = document.getElementById("cursor");
const form = document.getElementById("form");
let cx = 0, cy = 0;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

function fechaCorta(iso) {
  return new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

function horario(iso) {
  const d = new Date(iso);
  const dia = d.toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" });
  const h = Number(d.toLocaleString("en-US", { timeZone: "America/Santiago", hour: "numeric", hourCycle: "h23" }));
  return dia + ", " + h + ":00 – " + (h + 2) + ":00";
}

function marcar(id, e, nuevos, evento) {
  e.dataset.id = id;
  if (!vistos.has(id)) {
    vistos.add(id);
    if (!primera) { pendientes.add(id); nuevos.push(Object.assign({ id: id }, evento)); }
  }
  if (pendientes.has(id)) e.classList.add("pendiente");
}

function fechaHora(iso) {
  return new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

function diaHora(iso) {
  const d = new Date(iso);
  const p = (o) => d.toLocaleString("en-US", Object.assign({ timeZone: "America/Santiago" }, o));
  return { dia: Number(p({ day: "numeric" })) + "/" + Number(p({ month: "numeric" })), hora: Number(p({ hour: "numeric", hourCycle: "h23" })) };
}

// «Red de agua potable, 5 años, vigente hasta 2028-03-10. Responde Gasfitería Los Aromos»: lo que
// decidieron las reglas de garantía.
function textoGarantia(d) {
  const plazo = d.vigente ? "vigente hasta " + d.vence : "venció el " + d.vence;
  const quien = d.responsable.tipo === "propietario" ? "No la cubre la garantía" : "Responde " + d.responsable.nombre;
  return d.partida.nombre + ", " + d.plazoAnios + " años, " + plazo + ". " + quien;
}

const CATEGORIAS = { electrico: "eléctrico", gasfiteria: "gasfitería", filtracion: "filtración", ventanas_puertas: "ventanas y puertas" };

// Un estado vacío con la próxima acción.
function sinDatos(titulo, detalle) {
  const e = el("div", "sin-datos");
  e.append(el("b", null, titulo), el("p", null, detalle));
  return e;
}

// Primero lo que sigue abierto, de la urgencia más alta a la más baja; al final, lo resuelto.
function porPrioridad(reclamos) {
  const orden = (r) => (r.cierre && r.cierre.estado === "cerrado" ? 9 : r.resuelto_en_llamada ? 8 : ["alta", "media", "baja"].indexOf(r.urgencia));
  return [...reclamos].reverse().sort((a, b) => orden(a) - orden(b));
}

function conEmpresa(t) {
  return t.nombre + (t.empresa ? " (" + t.empresa + ")" : "");
}

function pintar(datos) {
  const nuevos = [];
  const contactos = datos.contactos || [];
  const equipo = Object.fromEntries(datos.equipo.map((t) => [t.id, t]));
  const reclamos = Object.fromEntries(datos.reclamos.map((r) => [r.id, r]));
  const ahora = new Date(datos.ahora).getTime();
  const horas = [...new Set(datos.calendario.flatMap((d) => d.bloques.map((b) => b.hora)))].sort((a, b) => a - b);
  equipoPorId = equipo;
  diasForm = datos.calendario.map((d) => ({ clave: d.dia + "/" + d.mes, texto: DIAS[d.diaSemana] + " " + d.dia }));
  horasForm = horas;

  // Reclamos primero: el cursor registra el reclamo antes de agendar su visita.
  const lista = document.getElementById("reclamos");
  lista.replaceChildren();
  if (!datos.reclamos.length) lista.append(sinDatos("Todavía no hay reclamos", "Haz una llamada o mira la prueba con guion: el asistente registra aquí lo que le cuentan."));
  for (const r of porPrioridad(datos.reclamos)) {
    const v = datos.visitas.find((x) => x.reclamo_id === r.id);
    const c = el("div", "reclamo");
    const caso = el("div"), estado = el("div", "estado-caso"), enlaces = el("div", "enlaces");
    const enlace = (texto, href) => { const a = el("a", null, texto); a.href = href; a.target = "_blank"; enlaces.append(a); };
    const titulo = el("div", "titulo");
    titulo.append(el("strong", null, r.nombre_cliente), el("span", "etiqueta " + r.urgencia, "Urgencia " + r.urgencia), el("code", null, r.id));
    caso.append(titulo, el("p", "donde", r.proyecto + ", " + r.unidad + ". Categoría: " + (CATEGORIAS[r.categoria] || r.categoria)), el("p", "relato", r.descripcion));
    if (r.diagnostico) caso.append(el("p", "revisado", "Revisado en la llamada: " + r.diagnostico));
    c.append(caso, estado);
    const k = contactos.find((x) => x.reclamo_id === r.id);
    const linea = el("div", "paso-caso", "Sin visita agendada");
    if (r.resuelto_en_llamada) { linea.classList.add("resuelto"); linea.textContent = "Resuelto en la llamada, sin visita"; }
    else if (r.decision && r.decision.responsable.tipo === "propietario") linea.textContent = "Sin visita: no la cubre la garantía y se le explicó qué hacer";
    linea.dataset.visitaDe = r.id;
    if (k && !v) {
      linea.dataset.final = "Contacto: " + equipo[k.tecnico_id].nombre.split(" ")[0] + " llama antes del " + fechaHora(k.plazo);
      if (primera || (vistos.has(k.id) && !pendientes.has(k.id))) linea.textContent = linea.dataset.final;
    }
    if (v) {
      linea.dataset.final = "Visita: " + conEmpresa(equipo[v.tecnico_id]) + ", " + fechaCorta(v.inicio);
      // Mientras el cursor no agenda la visita, el reclamo sigue «sin visita».
      if (primera || (vistos.has(v.id) && !pendientes.has(v.id))) linea.textContent = linea.dataset.final;
    }
    estado.append(linea);
    if (r.decision) estado.append(el("div", "garantia" + (r.decision.responsable.tipo === "propietario" ? " no" : ""), "Garantía: " + textoGarantia(r.decision)));
    // Quién decidió cada paso de este reclamo, con sus reglas y costos.
    enlace("Ver la traza", "/traza?reclamo=" + encodeURIComponent(r.id));
    // La orden de trabajo del técnico (imprimible, con el .ics para su calendario).
    if (v) enlace("Orden de trabajo", "/orden/" + v.id);
    // Cierre de la visita: lo corregido ya viene aplicado desde el servidor (manda sobre el agente).
    if (r.cierre) {
      const k = r.cierre;
      estado.append(el("div", k.estado === "cerrado" ? "resuelto" : "reabierto", (k.estado === "cerrado" ? "Cerrado por " : "Reabierto por ") + k.por.nombre +
        (k.acierto ? ", sin corregir al asistente" : ", que corrigió " + k.correcciones.map((x) => x.campo).join(", "))));
    }
    if (r.encuesta) estado.append(el("div", "vacio", "Encuesta: " + r.encuesta + " de 7"));
    if (v || r.cierre) enlace(r.cierre && r.cierre.estado === "cerrado" ? "Ver el cierre" : "Cerrar la visita", "/cierre?reclamo=" + encodeURIComponent(r.id));
    estado.append(enlaces);
    marcar(r.id, c, nuevos, {
      tipo: "reclamo",
      texto: "Registrando el reclamo de " + r.nombre_cliente,
      campos: [["Cliente", r.nombre_cliente], ["Proyecto", r.proyecto], ["Unidad", r.unidad], ["Problema", r.descripcion]]
        .concat(r.diagnostico ? [["Revisado", r.diagnostico]] : [])
        .concat(r.decision ? [["Garantía", textoGarantia(r.decision)]] : [])
        .concat([["Urgencia", r.urgencia + (r.resuelto_en_llamada ? ", resuelto en la llamada" : "")]]),
    });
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
    const hora = el("td", "hora", h + ":00");
    hora.append(el("small", null, "a " + (h + 2) + ":00"));
    fila.append(hora);
    for (const d of datos.calendario) {
      const bloque = d.bloques.find((b) => b.hora === h);
      const td = el("td");
      if (!bloque) td.classList.add("cerrado");
      else if (new Date(bloque.inicio).getTime() < ahora) td.classList.add("pasado");
      for (const t of bloque ? bloque.tecnicos : []) {
        if (t.estado === "ocupado") {
          td.append(el("div", "visita otra", equipo[t.tecnico_id].nombre.split(" ")[0] + ": otra visita"));
        }
        if (t.estado !== "visita") continue;
        const tec = equipo[t.tecnico_id];
        const r = reclamos[t.visita.reclamo_id];
        const card = el("div", "visita");
        card.dataset.tecnico = tec.id;
        card.style.setProperty("--color", tec.color);
        card.append(el("b", null, tec.nombre.split(" ")[0]), el("span", null, r ? r.nombre_cliente + ", " + r.unidad : t.visita.reclamo_id));
        card.title = (tec.empresa ? tec.empresa + ". " : "") + (r ? r.proyecto + ": " + r.descripcion : "");
        marcar(t.visita.id, card, nuevos, {
          tipo: "visita",
          tecnicoId: tec.id,
          reclamoId: t.visita.reclamo_id,
          texto: "Agendando a " + tec.nombre.split(" ")[0] + (r ? " para " + r.nombre_cliente : ""),
          campos: [
            ["Técnico", tec.nombre + ", " + tec.cargo + (tec.empresa ? ", " + tec.empresa : "")],
            ["Reclamo", r ? r.id + ", " + r.nombre_cliente + ", " + r.unidad : t.visita.reclamo_id],
            ["Horario", horario(t.visita.inicio), diaHora(t.visita.inicio)],
          ],
        });
        td.append(card);
      }
      fila.append(td);
    }
    tabla.append(fila);
  }
  // Contactos: un técnico llama a la persona dentro del plazo.
  const listaContactos = document.getElementById("contactos");
  listaContactos.replaceChildren();
  const derivaciones = datos.derivaciones || [];
  if (!contactos.length && !derivaciones.length) listaContactos.append(sinDatos("Nadie espera que lo llamen", "Si alguien pide hablar con una persona o no hay hora para una visita, aparece aquí con su plazo."));
  // Lo escalado o vencido primero; después, por plazo. Las derivaciones (pidió hablar con una
  // persona, o el sistema falló) las devuelve postventa; las otras, el técnico.
  const urgente = (x) => (x.escalado || Date.parse(x.plazo) < ahora ? 0 : 1);
  const porLlamar = [...derivaciones.map((d) => Object.assign({ derivada: true }, d)), ...contactos]
    .sort((a, b) => urgente(a) - urgente(b) || Date.parse(a.plazo) - Date.parse(b.plazo));
  for (const k of porLlamar) {
    const vencido = Date.parse(k.plazo) < ahora;
    const tec = equipo[k.tecnico_id];
    const r = reclamos[k.reclamo_id];
    const c = el("div", "contacto" + (vencido || k.escalado ? " vencido" : ""));
    c.append(
      el("span", "plazo", (vencido ? "Venció el " : "Antes del ") + fechaHora(k.plazo)),
      el("strong", null, (k.escalado ? "Escalado: " : "") + (k.derivada ? "Postventa llama a " + (k.nombre_cliente || k.telefono) : tec.nombre + " llama a " + (r ? r.nombre_cliente : k.reclamo_id))),
      el("span", null, k.telefono),
      el("span", "motivo", (k.reclamo_id ? k.reclamo_id + (r ? ", " + r.unidad : "") + ". " : "") + k.motivo),
    );
    listaContactos.append(c);
    if (k.derivada) continue;
    c.dataset.tecnico = tec.id;
    marcar(k.id, c, nuevos, {
      tipo: "contacto",
      tecnicoId: tec.id,
      reclamoId: k.reclamo_id,
      texto: "Pidiendo a " + tec.nombre.split(" ")[0] + " que llame" + (r ? " a " + r.nombre_cliente : ""),
      campos: [
        ["Técnico", tec.nombre + ", " + tec.cargo + (tec.empresa ? ", " + tec.empresa : "")],
        ["Reclamo", r ? r.id + ", " + r.nombre_cliente + ", " + r.unidad : k.reclamo_id],
        ["Teléfono", k.telefono],
        ["Seguimiento interno hasta", fechaHora(k.plazo) + " (72 h, no prometido al cliente)"],
        ["Motivo", k.motivo],
      ],
    });
  }
  actualizarCargas(null);
  return nuevos;
}

// Visitas visibles de cada persona del equipo. «sube» anima el contador de quien recibió una.
function actualizarCargas(sube) {
  for (const caja of document.querySelectorAll("[data-carga]")) {
    const id = caja.dataset.carga;
    const n = document.querySelectorAll('.visita[data-tecnico="' + id + '"]:not(.pendiente)').length;
    const m = document.querySelectorAll('.contacto[data-tecnico="' + id + '"]:not(.pendiente)').length;
    // Sin visitas no se escribe nada: la leyenda muestra solo la carga que existe.
    caja.textContent = (n ? String(n) : "") + (m ? (n ? " · " : "") + m + " por llamar" : "");
    caja.title = n + (n === 1 ? " visita" : " visitas") + (m ? ", " + m + " por llamar" : "");
    if (id === sube) {
      caja.classList.remove("sube");
      void caja.offsetWidth;
      caja.classList.add("sube");
    }
  }
}

function personaActiva(id, activa) {
  const p = document.querySelector('[data-persona="' + id + '"]');
  if (p) p.classList.toggle("activa", activa);
}

function estadoAgente(texto, activo) {
  document.getElementById("estado-agente").textContent = texto;
  document.getElementById("agente").classList.toggle("activo", activo);
}

// ---- Cursor ----

function centro(e) {
  const b = e.getBoundingClientRect();
  return [b.left + Math.min(b.width / 2, 60), b.top + b.height / 2];
}

function ponerCursor(x, y) {
  cx = x; cy = y;
  cursor.style.transform = "translate(" + x + "px," + y + "px)";
}

function mover(x, y, ms) {
  const x0 = cx, y0 = cy, dx = x - x0, dy = y - y0;
  const dist = Math.hypot(dx, dy) || 1;
  const arco = Math.min(50, dist * 0.12);
  const t0 = performance.now();
  return new Promise((listo) => {
    function paso(t) {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const curva = Math.sin(Math.PI * e) * arco;
      ponerCursor(x0 + dx * e - (dy / dist) * curva, y0 + dy * e + (dx / dist) * curva);
      if (k < 1) requestAnimationFrame(paso); else listo();
    }
    requestAnimationFrame(paso);
  });
}

async function irA(objetivo, ms) {
  const p = centro(objetivo);
  await mover(p[0], p[1], ms);
}

async function clic(objetivo) {
  const onda = el("div", "onda");
  onda.style.left = cx + "px";
  onda.style.top = cy + "px";
  document.body.append(onda);
  setTimeout(() => onda.remove(), 500);
  cursor.classList.add("apretando");
  if (objetivo) objetivo.classList.add("presionado");
  await esperar(140);
  cursor.classList.remove("apretando");
  if (objetivo) objetivo.classList.remove("presionado");
  await esperar(90);
}

function reposo() {
  return centro(document.getElementById("icono-agente"));
}

async function mostrarCursor() {
  if (cursor.classList.contains("visible")) return;
  const p = reposo();
  ponerCursor(p[0] + 10, p[1] + 10);
  cursor.classList.add("visible");
  await esperar(250);
}

async function guardarCursor() {
  await esperar(1500);
  if (pendientes.size) return;
  const p = reposo();
  await mover(p[0] + 10, p[1] + 10, 700);
  if (!pendientes.size) cursor.classList.remove("visible");
}

// ---- Formulario ----

function abrirForm(titulo, campos, ancla) {
  form.replaceChildren(el("h3", null, titulo));
  const selectores = [];
  const cajas = campos.map((c) => {
    form.append(el("label", null, c[0]));
    // Un horario se elige en un mini calendario: día y bloque, como en una app real.
    if (c[2]) {
      const dias = el("div", "selector");
      for (const d of diasForm) { const x = el("span", null, d.texto); x.dataset.clave = d.clave; dias.append(x); }
      const horas = el("div", "selector");
      for (const h of horasForm) { const x = el("span", null, h + ":00"); x.dataset.clave = String(h); horas.append(x); }
      form.append(dias, horas);
      selectores.push({ dias: dias, horas: horas });
    } else selectores.push(null);
    const caja = el("div", "campo");
    form.append(caja);
    return caja;
  });
  const acciones = el("div", "acciones");
  const guardar = el("button", "primario", "Guardar");
  acciones.append(el("button", null, "Cancelar"), guardar);
  form.append(acciones);
  form.classList.add("abierto");
  const b = ancla.getBoundingClientRect();
  const ancho = form.offsetWidth, alto = form.offsetHeight;
  let left = b.right + 12;
  if (left + ancho > innerWidth - 8) left = b.left - ancho - 12;
  left = Math.max(8, Math.min(left, innerWidth - ancho - 8));
  const top = Math.max(76, Math.min(b.top - 20, innerHeight - alto - 8));
  form.style.left = left + "px";
  form.style.top = top + "px";
  return { cajas: cajas, guardar: guardar, selectores: selectores };
}

async function tipear(caja, texto) {
  caja.classList.add("enfoco");
  const pausa = texto.length > 45 ? 14 : 30;
  for (const letra of texto) {
    caja.textContent += letra;
    await esperar(pausa + Math.random() * 25);
  }
  await esperar(120);
  caja.classList.remove("enfoco");
}

// ---- Llamada en vivo ----

function mmss(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

function relojLlamada() {
  for (const c of llamadas.values()) {
    const l = c.datos;
    const t = l.estado === "sonando" ? "" : mmss((l.fin ? Date.parse(l.fin) : Date.now() - desfase) - Date.parse(l.inicio));
    c.fila.querySelector(".reloj").textContent = t;
    if (c.ventana) c.ventana.querySelector(".reloj").textContent = t;
  }
}

// El reclamo que se registró durante esta llamada (ya confirmado por la persona), si lo hay.
function reclamoDeLaLlamada(l, reclamos) {
  if (!l) return null;
  // El servidor dice qué reclamo es de cada llamada; sin ese dato, el último creado desde que empezó.
  if ("reclamo_id" in l) return reclamos.find((r) => r.id === l.reclamo_id && vistos.has(r.id) && !pendientes.has(r.id)) || null;
  const desde = Date.parse(l.inicio) - 5000;
  const propios = reclamos.filter((r) => Date.parse(r.creado) >= desde && vistos.has(r.id) && !pendientes.has(r.id));
  return propios.length ? propios[propios.length - 1] : null;
}

function estadoTexto(l) {
  return l.estado === "sonando" ? "Entrando…" : l.estado === "en_curso" ? (l.prueba ? "En curso, prueba" : "En curso") : "Terminada";
}

function filaLlamada(id) {
  const fila = el("li", "llamada-fila");
  fila.dataset.llamada = id;
  const boton = el("button", "boton crear-ficha", "Crear ficha");
  boton.type = "button";
  boton.hidden = true;
  boton.addEventListener("click", () => abrirVentana(id, true));
  fila.append(el("span", "punto"), el("b", "que"), el("span", "reloj"), boton);
  document.getElementById("llamadas").append(fila);
  return fila;
}

// La ventana se arrastra por su barra.
function arrastrable(v) {
  const barra = v.querySelector(".ventana-barra");
  barra.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const caja = v.getBoundingClientRect();
    const dx = e.clientX - caja.left, dy = e.clientY - caja.top;
    barra.setPointerCapture(e.pointerId);
    const mover = (m) => {
      v.style.left = Math.max(0, Math.min(innerWidth - caja.width, m.clientX - dx)) + "px";
      v.style.top = Math.max(0, Math.min(innerHeight - 40, m.clientY - dy)) + "px";
      v.style.right = v.style.bottom = "auto";
    };
    barra.addEventListener("pointermove", mover);
    barra.addEventListener("pointerup", () => barra.removeEventListener("pointermove", mover), { once: true });
  });
}

// Abre (o trae al frente) la ficha de una llamada. Con «rellenar», escribe de una lo ya anotado.
function abrirVentana(id, rellenar) {
  const c = llamadas.get(id);
  if (!c) return;
  if (!c.ventana) {
    const v = document.getElementById("plantilla-ficha").content.firstElementChild.cloneNode(true);
    v.dataset.llamada = id;
    v.style.setProperty("--n", String(document.querySelectorAll(".ventana").length % 6));
    v.querySelector("[data-cerrar]").addEventListener("click", () => { v.hidden = true; });
    v.addEventListener("pointerdown", () => { v.style.zIndex = String(++enfrente); });
    arrastrable(v);
    document.getElementById("ventanas").append(v);
    c.ventana = v;
    if (rellenar) for (const campo of Object.keys(c.notas)) {
      const caja = v.querySelector('[data-nota="' + campo + '"]');
      if (caja) caja.textContent = c.notas[campo];
    }
    pintarVentana(c);
    relojLlamada();
  }
  c.ventana.hidden = false;
  c.ventana.style.zIndex = String(++enfrente);
  const boton = c.fila.querySelector(".crear-ficha");
  boton.hidden = false;
  boton.textContent = "Ver ficha";
}

function pintarVentana(c) {
  const v = c.ventana, l = c.datos;
  const chip = v.querySelector(".estado-ficha");
  chip.className = "chip estado-ficha " + (c.confirmado ? "ok" : "alerta");
  chip.textContent = c.confirmado ? "Confirmada, " + c.confirmado.id : "Borrador" + (l.notasFallaron ? ", sin IA de notas" : "");
  v.querySelector(".ficha").classList.toggle("borrador", !c.confirmado);
  const t = v.querySelector(".transcripcion");
  if (l.mensajes.length > c.mensajes) {
    if (!c.mensajes) t.replaceChildren();
    for (const m of l.mensajes.slice(c.mensajes)) {
      const b = el("div", "burbuja " + m.fuente);
      b.append(el("small", null, m.fuente === "ai" ? "Asistente" : "Residente"), el("span", null, m.texto));
      t.append(b);
    }
    c.mensajes = l.mensajes.length;
    t.scrollTop = t.scrollHeight;
  } else if (!l.mensajes.length && !t.children.length) t.append(el("p", "vacio", "Esperando que alguien hable…"));
}

function actualizarLlamadas(lista, reclamos, esPrimera) {
  const vivas = new Set(lista.map((l) => l.id));
  for (const [id, c] of llamadas) {
    if (vivas.has(id)) continue;
    c.fila.remove();
    if (c.ventana) c.ventana.remove();
    llamadas.delete(id);
  }
  for (const l of lista) {
    let c = llamadas.get(l.id);
    if (!c) {
      c = { datos: l, fila: filaLlamada(l.id), ventana: null, mensajes: 0, notas: {}, confirmado: null };
      llamadas.set(l.id, c);
    }
    c.datos = l;
    // Cuando la llamada termina, su ficha se cierra sola a los 4 s. «Ver ficha» la vuelve a abrir.
    // Atención: solo la ficha de una llamada que se vio en curso. Una abierta a mano después queda abierta.
    if (l.estado === "terminada" && c.enVivo && c.ventana && !c.ventana.hidden) {
      const v = c.ventana;
      setTimeout(() => { v.hidden = true; }, 4000);
    }
    c.enVivo = l.estado !== "terminada";
    c.fila.className = "llamada-fila " + l.estado;
    c.fila.querySelector(".que").textContent = estadoTexto(l);
    c.confirmado = reclamoDeLaLlamada(l, reclamos || []);
    // Lo que la persona confirmó manda sobre lo que la IA entendió de la transcripción.
    const notas = Object.assign({}, l.notas);
    if (c.confirmado) {
      const r = c.confirmado;
      notas.cliente = r.nombre_cliente;
      notas.proyecto = r.proyecto;
      notas.unidad = r.unidad;
      notas.urgencia = r.urgencia;
      if (!notas.problema) notas.problema = r.descripcion.slice(0, 140);
      if (!notas.revisado && r.diagnostico) notas.revisado = r.diagnostico.slice(0, 140);
    }
    if (c.ventana) pintarVentana(c);
    for (const campo of Object.keys(notas)) {
      const valor = notas[campo];
      if (!valor || c.notas[campo] === valor) continue;
      c.notas[campo] = valor;
      // Al abrir la página, lo ya anotado no se vuelve a escribir con el cursor.
      if (esPrimera) continue;
      const evento = { campo: campo, valor: valor, llamada: l.id };
      cola = cola.then(() => anotar(evento)).catch((e) => console.error("nota", e));
    }
    if (esPrimera && Object.keys(c.notas).length) c.fila.querySelector(".crear-ficha").hidden = false;
    if (esPrimera && Object.keys(c.notas).length) c.fila.querySelector(".crear-ficha").textContent = "Ver ficha";
  }
  document.getElementById("sin-llamadas").hidden = lista.length > 0;
  const enCurso = lista.filter((l) => l.estado === "en_curso");
  llamadaEnVivo = enCurso.length ? enCurso[enCurso.length - 1] : null;
  document.getElementById("en-vivo").className = "en-vivo" + (llamadaEnVivo ? " en_curso" : "");
  relojLlamada();
  const agente = document.getElementById("agente");
  if (!llamadaEnVivo && !pendientes.size && agente.classList.contains("activo") && document.getElementById("estado-agente").textContent === "En llamada…") {
    estadoAgente(ESPERANDO, false);
  }
}

// El agente aprieta «Crear ficha» con la primera nota de una llamada y después escribe cada dato,
// como alguien tomando notas. Con varias llamadas a la vez, la cola las recorre una tras otra.
async function anotar(evento) {
  const c = llamadas.get(evento.llamada);
  // Si ya hay un valor más nuevo para este campo, ese lo escribe su propio turno.
  if (!c || c.notas[evento.campo] !== evento.valor) return;
  if (!c.ventana) {
    const boton = c.fila.querySelector(".crear-ficha");
    boton.hidden = false;
    estadoAgente("Creando la ficha…", true);
    await mostrarCursor();
    const b = boton.getBoundingClientRect();
    if (b.top < 80 || b.bottom > innerHeight) {
      boton.scrollIntoView({ block: "center", behavior: "smooth" });
      await esperar(450);
    }
    await irA(boton, 520);
    await clic(boton);
    abrirVentana(evento.llamada, false);
    await esperar(250);
  }
  const caja = c.ventana.querySelector('[data-nota="' + evento.campo + '"]');
  if (!caja || caja.textContent === evento.valor) return;
  // Si la cerraron, se anota sin mostrarla de nuevo.
  if (c.ventana.hidden) { caja.textContent = evento.valor; return; }
  c.ventana.style.zIndex = String(++enfrente);
  estadoAgente("Anotando " + caja.dataset.etiqueta.toLowerCase() + "…", true);
  await mostrarCursor();
  await irA(caja, 520);
  await clic(caja);
  if (caja.textContent) {
    caja.classList.add("seleccion");
    await esperar(220);
    caja.classList.remove("seleccion");
    caja.textContent = "";
  }
  await tipear(caja, evento.valor);
  if (!pendientes.size) {
    estadoAgente(llamadaEnVivo ? "En llamada…" : ESPERANDO, !!llamadaEnVivo);
    guardarCursor();
  }
}

// ---- Un evento: el cursor lo crea ----

async function animar(evento) {
  const buscar = () => document.querySelector('[data-id="' + evento.id + '"]');
  if (!buscar()) { pendientes.delete(evento.id); return; }
  estadoAgente(evento.texto + "…", true);
  if (evento.tecnicoId) personaActiva(evento.tecnicoId, true);
  await mostrarCursor();

  const anclaDe = () => {
    if (evento.tipo === "reclamo") return document.getElementById("nuevo-reclamo");
    if (evento.tipo === "contacto") return document.getElementById("nuevo-contacto");
    const d = buscar();
    return d ? d.closest("td") : null;
  };
  let ancla = anclaDe();
  ancla.scrollIntoView({ block: "center", behavior: "smooth" });
  await esperar(500);
  ancla = anclaDe() || ancla;
  await irA(ancla, 750);
  ancla.classList.add("encima");
  await clic(ancla);

  const titulos = { reclamo: "Nuevo reclamo", visita: "Nueva visita técnica", contacto: "Pedir que un técnico llame" };
  const f = abrirForm(titulos[evento.tipo], evento.campos, ancla);
  await esperar(200);
  for (let i = 0; i < f.cajas.length; i++) {
    const sel = f.selectores[i];
    const objetivo = evento.campos[i][2];
    if (sel && objetivo) {
      for (const [fila, clave] of [[sel.dias, objetivo.dia], [sel.horas, String(objetivo.hora)]]) {
        const chip = fila.querySelector('[data-clave="' + clave + '"]');
        if (!chip) continue;
        await irA(chip, 360);
        await clic(chip);
        chip.classList.add("elegido");
        await esperar(160);
      }
    }
    await irA(f.cajas[i], 280);
    await clic();
    await tipear(f.cajas[i], evento.campos[i][1]);
  }
  await irA(f.guardar, 380);
  await clic(f.guardar);
  form.classList.remove("abierto");
  ancla.classList.remove("encima");

  pendientes.delete(evento.id);
  const destino = buscar();
  if (destino) {
    destino.classList.remove("pendiente");
    destino.classList.add("nueva");
  }
  if (evento.tipo === "visita" || evento.tipo === "contacto") {
    actualizarCargas(evento.tecnicoId);
    setTimeout(() => personaActiva(evento.tecnicoId, false), 1200);
    const linea = document.querySelector('[data-visita-de="' + evento.reclamoId + '"]');
    if (linea && linea.dataset.final) linea.textContent = linea.dataset.final;
  }
  await esperar(600);
  if (!pendientes.size) {
    estadoAgente(llamadaEnVivo ? "En llamada…" : ESPERANDO, !!llamadaEnVivo);
    guardarCursor();
  }
}

// ---- El agente llama al técnico ----

function iniciales(nombre) {
  return nombre.split(" ").map((p) => p[0] || "").join("").slice(0, 2);
}

const FINALES = ["aceptada", "rechazada", "no_puede", "sin_respuesta"];

function pintarTel(c) {
  const caja = document.getElementById("tel");
  const tec = equipoPorId[c.tecnico_id] || { nombre: c.tecnico, color: "" };
  const final = FINALES.includes(c.estado);
  caja.hidden = false;
  caja.className = "tel" + (c.estado === "sonando" ? " sonando" : "") + (final ? (c.estado === "aceptada" ? " bien" : " mal") : "");
  // Un minuto después de terminada queda solo el resultado: la ficha vuelve a estar a la vista.
  caja.classList.toggle("vieja", final && Date.now() - desfase - Date.parse(c.resuelta || c.creado) > 60000);
  const avatar = document.getElementById("tel-avatar");
  avatar.textContent = iniciales(tec.nombre);
  avatar.style.setProperty("--color", tec.color || "var(--acento)");
  document.getElementById("tel-nombre").textContent = tec.nombre;
  const hora = diaHora(c.inicio);
  const textos = {
    sonando: "Sonando…",
    en_curso: "En llamada, confirmando " + hora.dia + " a las " + hora.hora + ":00",
    aceptada: "Confirmó: va el " + hora.dia + " a las " + hora.hora + ":00",
    no_puede: "A esa hora no puede",
    rechazada: "Rechazó la llamada",
    sin_respuesta: "No contestó",
  };
  document.getElementById("tel-estado").textContent = textos[c.estado] || c.estado;
  const dichas = c.dialogo || [];
  const firma = c.id + c.estado + (c.respuesta || "") + dichas.length;
  if (firma !== telFirma) {
    telFirma = firma;
    const dialogo = document.getElementById("tel-dialogo");
    dialogo.replaceChildren();
    const burbuja = (fuente, texto) => {
      const b = el("div", "burbuja " + (fuente === "ai" ? "ai" : "tecnico"));
      b.append(el("small", null, fuente === "ai" ? "Asistente" : tec.nombre.split(" ")[0]), el("span", null, texto));
      dialogo.append(b);
    };
    // Con voz real se ve la conversación tal cual; si no, la pregunta y la respuesta.
    if (dichas.length) for (const d of dichas.slice(-4)) burbuja(d.fuente, d.texto);
    else {
      if (c.contestada) burbuja("ai", c.pregunta);
      if (c.respuesta) burbuja("tecnico", c.respuesta);
    }
  }
  for (const b of document.querySelectorAll("[data-llamar]")) b.classList.toggle("sonando", b.dataset.llamar === c.tecnico_id && !final);
  personaActiva(c.tecnico_id, !final);
  const estadoActual = document.getElementById("estado-agente").textContent;
  if (final && !pendientes.size && /^(Llamando a|Confirmando la hora)/.test(estadoActual)) {
    estadoAgente(llamadaEnVivo ? "En llamada…" : ESPERANDO, !!llamadaEnVivo);
  }
  if (!final) estadoAgente(c.estado === "sonando" ? "Llamando a " + tec.nombre.split(" ")[0] + " para confirmar la hora…" : "Confirmando la hora con " + tec.nombre.split(" ")[0] + "…", true);
  relojTel();
}

function relojTel() {
  const c = telActual;
  const reloj = document.getElementById("tel-reloj");
  if (!c || !telListas.has(c.id) || !c.contestada) { reloj.textContent = ""; return; }
  const fin = c.resuelta ? Date.parse(c.resuelta) : Date.now() - desfase;
  reloj.textContent = mmss(fin - Date.parse(c.contestada));
}

// El cursor va a la fila del técnico y aprieta el teléfono; recién ahí aparece la llamada.
async function llamarTecnico(c) {
  const boton = document.querySelector('[data-llamar="' + c.tecnico_id + '"]');
  estadoAgente("Llamando a " + c.tecnico.split(" ")[0] + " para confirmar la hora…", true);
  personaActiva(c.tecnico_id, true);
  if (boton) {
    await mostrarCursor();
    const b = boton.getBoundingClientRect();
    if (b.top < 80 || b.bottom > innerHeight) { boton.scrollIntoView({ block: "center", behavior: "smooth" }); await esperar(450); }
    await irA(boton, 650);
    boton.classList.add("encima");
    await clic(boton);
    boton.classList.remove("encima");
  }
  telListas.add(c.id);
  if (telActual && telActual.id === c.id) pintarTel(telActual);
  await esperar(500);
  if (!pendientes.size) guardarCursor();
}

// La llamada al técnico ya resuelta deja de mostrarse a los 10 minutos.
// Motivo: una llamada vieja de otra prueba no es parte de la llamada en curso.
const TEL_VIGENTE_MS = 600000;
function actualizarTel(consultas, esPrimera) {
  const c = (consultas || []).at(-1);
  const vieja = c && c.resuelta && Date.now() - desfase - Date.parse(c.resuelta) > TEL_VIGENTE_MS;
  if (!c || vieja) { telActual = null; document.getElementById("tel").hidden = true; return; }
  telActual = c;
  if (!telVistas.has(c.id)) {
    telVistas.add(c.id);
    const reciente = Date.now() - desfase - Date.parse(c.creado) < 120000;
    if (esPrimera || !reciente) telListas.add(c.id);
    else cola = cola.then(() => llamarTecnico(c)).catch((e) => { console.error("tel", e); telListas.add(c.id); });
  }
  if (telListas.has(c.id)) pintarTel(c);
}

async function cargar() {
  let datos;
  try {
    const r = await fetch("/api/agenda", { cache: "no-store" });
    if (!r.ok) return false;
    datos = await r.json();
  } catch { return false; }
  desfase = Date.now() - Date.parse(datos.ahora);
  const esPrimera = primera;
  const nueva = JSON.stringify([datos.reclamos, datos.visitas, datos.contactos, datos.derivaciones, datos.calendario.map((d) => d.dia)]);
  if (nueva !== firma) {
    firma = nueva;
    const nuevos = pintar(datos);
    primera = false;
    for (const evento of nuevos) cola = cola.then(() => animar(evento)).catch((e) => { console.error("animación", e); pendientes.delete(evento.id); });
  }
  actualizarLlamadas(datos.llamadas || (datos.llamada ? [datos.llamada] : []), datos.reclamos, esPrimera);
  actualizarTel(datos.consultas, esPrimera);
}

document.getElementById("reiniciar").addEventListener("click", async () => {
  if (!confirm("¿Borrar todos los reclamos, visitas y contactos del demo?")) return;
  await fetch("/api/reiniciar", { method: "POST" });
  vistos.clear();
  pendientes.clear();
  for (const c of llamadas.values()) { c.fila.remove(); if (c.ventana) c.ventana.remove(); }
  llamadas.clear();
  telVistas.clear();
  telListas.clear();
  telActual = null;
  telFirma = "";
  document.getElementById("tel").hidden = true;
  firma = "";
  primera = true;
  estadoAgente(ESPERANDO, false);
  cargar();
});

repetirConReconexion(cargar, 1000);
setInterval(() => { relojLlamada(); relojTel(); }, 500);
`;
