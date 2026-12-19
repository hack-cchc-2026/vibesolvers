// Script del navegador de la sala de demostración (/). Lleva el guion de cada escenario, muestra
// las páginas reales del sistema en uno o dos visores y, al lado, la actividad de los agentes
// leída de /api/traza, /api/incidentes y /api/agenda. No inventa actividad: cada paso se da por
// hecho cuando el estado del servidor lo muestra, también si la acción se hizo dentro del visor.
//
// Va como texto dentro de una plantilla, así que no usa comillas invertidas ni ${} propios.

import type { EscenarioDemo } from "./escenarios-demo.ts";
import { SCRIPT_ACTIVIDAD } from "./actividad-script.ts";

export interface DatosSala {
  escenarios: EscenarioDemo[];
  /** Las conexiones validadas (qué unidades comparten instalación), para el esquema del edificio. */
  conexiones: { id: string; unidades: string[] }[];
  /** Quién pidió no ser contactado, por conexión. */
  noContactar: string[];
}

export function scriptSala(datos: DatosSala): string {
  return `
const SALA = ${JSON.stringify(datos)};
${SCRIPT_ACTIVIDAD}
const $ = (id) => document.getElementById(id);
const CADA_MS = 2000;

let esc = null;      // el escenario en curso
let n = 0;           // el paso en pantalla
let estado = null;   // lo último que dijo el servidor
let ocupado = false; // hay una acción en camino
let errorPaso = "";
let previo = "";     // por qué no se puede empezar todavía: "datos", "modo" o ""
let reloj = null;
let firma = "";
let auto = false;
let relojAuto = null;

// --- Estado del servidor --------------------------------------------------------------------

async function leer(ruta) {
  const r = await fetch(ruta, { cache: "no-store" });
  if (!r.ok) {
    const e = new Error(r.status === 401 || r.status === 403 ? "Tu cuenta no puede ver la demostración completa." : "El servidor respondió con un error.");
    e.definitivo = r.status === 401 || r.status === 403;
    throw e;
  }
  return r.json();
}

async function actualizar() {
  const id = esc && esc.id;
  const [inc, agenda, primera] = await Promise.all([leer("/api/incidentes"), leer("/api/agenda"), leer("/api/traza")]);
  const otras = primera.reclamos.filter((r) => r !== primera.reclamo_id).slice(-5);
  const trazas = [primera].concat(await Promise.all(otras.map((r) => leer("/api/traza?reclamo=" + encodeURIComponent(r)))));
  const conversaciones = id === "limites" ? await leer("/api/conversaciones") : null;
  if (!esc || esc.id !== id) return;
  const eventos = new Map();
  for (const t of trazas) for (const e of t.eventos) eventos.set(e.id, e);
  estado = {
    inc, agenda, conversaciones,
    reclamos: primera.reclamos,
    costo: primera.costos_total,
    eventos: [...eventos.values()].sort((a, b) => a.hora.localeCompare(b.hora) || Number(a.id.slice(4)) - Number(b.id.slice(4))),
  };
}

async function ciclo() {
  clearTimeout(reloj);
  if (!esc) return;
  if (!document.hidden) {
    try {
      await actualizar();
      conexion("");
      pintar();
    } catch (e) {
      conexion(e.definitivo ? e.message : "Sin conexión con el servidor. Reintentando.");
      if (e.definitivo) return;
    }
  }
  reloj = setTimeout(ciclo, CADA_MS);
}

function conexion(texto) {
  $("sala-conexion").textContent = texto;
  $("sala-conexion").hidden = !texto;
}

// --- Qué significa que un paso esté hecho ---------------------------------------------------

function incidentes(tipo, proyecto) {
  return estado.inc.incidentes.filter((i) => i.tipo === tipo && (!proyecto || i.proyecto.includes(proyecto)));
}
function filtracion() {
  return incidentes("filtracion", "Mirador").at(-1);
}
function solicitudActual() {
  const i = filtracion();
  const lista = estado.inc.solicitudes;
  return (i && lista.find((s) => s.id === i.solicitud_id)) || lista.at(-1);
}
function visitaActual() {
  return estado.agenda.visitas.at(-1);
}
function sesionDe(clave) {
  const g = estado.conversaciones;
  return g && g.guardia.sesiones.find((s) => s.id.startsWith("demo-" + clave));
}
const LISTO = {
  filtracion_abierta: () => !!filtracion(),
  contacto_enviado: () => !!filtracion() && filtracion().contactos.some((c) => c.estado === "enviado" || c.estado === "respondido"),
  dos_reclamos: () => !!filtracion() && filtracion().reclamos.length > 1,
  solicitud_aceptada: () => !!solicitudActual() && solicitudActual().estado === "aceptada",
  visita_agendada: () => !!visitaActual(),
  gas_alertado: () => incidentes("gas", "Mirador").length > 0,
  gas_con_acuse: () => incidentes("gas", "Mirador").some((i) => i.alertas.some((a) => a.acuse)),
  gas_bloqueado: () => incidentes("gas", "Parque").length > 0,
  // Si la pantalla cambia antes, la llamada se corta: se espera a que diga qué hora prefiere.
  hora_preferida: () => !!solicitudActual() && (!!solicitudActual().preferencia || solicitudActual().estado !== "enviada"),
  tareas_clima: () => estado.inc.tareas.some((t) => t.tipo === "preventiva_clima"),
  manipulacion_frenada: () => !!sesionDe("manipulacion"),
  emergencia_pasa: () => !!sesionDe("emergencia"),
};
function hecho(i) {
  const p = esc.pasos[i];
  return !!estado && (!p.listo || LISTO[p.listo]());
}

// --- Acciones -------------------------------------------------------------------------------

function cuerpoDe(a) {
  const cuerpo = Object.assign({}, a.cuerpo);
  if (a.completar === "contacto") {
    const c = filtracion() && filtracion().contactos.find((x) => x.estado === "propuesto");
    if (!c) throw new Error("No hay un aviso por aprobar. Registra primero el reporte del 1204.");
    cuerpo.id = c.id;
    cuerpo.version = c.version;
  }
  if (a.completar === "solicitud") {
    const s = solicitudActual();
    if (!s) throw new Error("Todavía no hay una solicitud para la constructora.");
    cuerpo.id = s.id;
  }
  if (a.completar === "alerta") {
    const alerta = incidentes("gas", "Mirador").flatMap((i) => i.alertas).find((x) => !x.acuse && x.rol === "administracion");
    if (!alerta) throw new Error("No hay una alerta por acusar. Registra primero el aviso del 706.");
    cuerpo.id = alerta.id;
  }
  if (a.completar === "reloj") cuerpo.reloj = new Date().toISOString();
  return cuerpo;
}

async function ejecutar() {
  const a = esc.pasos[n].accion;
  if (!a || ocupado) return;
  ocupado = true;
  errorPaso = "";
  pintar();
  try {
    const r = await fetch(a.api, {
      method: "POST",
      headers: { "content-type": "application/json", "x-actor": a.actor },
      body: JSON.stringify(cuerpoDe(a)),
    });
    const datos = await r.json();
    if (!datos.ok) throw new Error(datos.error || "No se pudo completar la acción.");
    await actualizar();
  } catch (e) {
    errorPaso = e.message;
    if (auto) ponerAuto(false);
  }
  ocupado = false;
  pintar();
  visores.forEach((v) => v.recargar());
}

async function reiniciar() {
  ocupado = true;
  pintar();
  try {
    const r = await fetch("/api/reiniciar", { method: "POST" });
    const datos = await r.json();
    if (!datos.ok) throw new Error(datos.error);
    previo = "";
    firma = "";
    await actualizar();
  } catch (e) {
    errorPaso = e.message;
  }
  ocupado = false;
  irA(0);
}

// --- Navegación -----------------------------------------------------------------------------

async function abrir(id) {
  const nuevo = SALA.escenarios.find((e) => e.id === id);
  if (!nuevo) return cerrar();
  esc = nuevo;
  n = 0;
  estado = null;
  errorPaso = "";
  firma = "";
  previo = "cargando";
  document.body.classList.add("en-sala");
  $("sala").hidden = false;
  $("sala").dataset.escenario = esc.id;
  $("sala-titulo").textContent = esc.titulo;
  window.scrollTo(0, 0);
  ponerAuto(false);
  visores.forEach((v) => v.olvidar());
  pintar();
  try {
    await actualizar();
    const conDatos = estado.agenda.reclamos.length || estado.inc.incidentes.length || estado.inc.tareas.length || estado.eventos.length;
    previo = estado.inc.gobernanza.modo !== "demo" && esc.id !== "uso" ? "modo" : conDatos && esc.id !== "uso" ? "datos" : "";
  } catch (e) {
    previo = esc.id === "uso" ? "" : "sin_acceso";
    errorPaso = e.message;
  }
  irA(0);
  reloj = setTimeout(ciclo, CADA_MS);
}

function cerrar() {
  clearTimeout(reloj);
  ponerAuto(false);
  esc = null;
  document.body.classList.remove("en-sala");
  $("sala").hidden = true;
  visores.forEach((v) => v.olvidar());
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

function irA(i) {
  if (!esc) return;
  n = Math.max(0, Math.min(esc.pasos.length - 1, i));
  errorPaso = previo === "sin_acceso" ? errorPaso : "";
  pintar();
  visores[0].ver(esc.pasos[n].perspectiva);
  if (visores[1].activo) visores[1].ver(esc.pasos[n].segunda || esc.pasos[n].perspectiva);
  $("sala-guion").scrollTop = 0;
}

function seguirHash() {
  const m = /^#demo\\/([a-z]+)$/.exec(location.hash);
  if (m) {
    if (!esc || esc.id !== m[1]) abrir(m[1]);
  } else if (esc) {
    cerrar();
    const destino = location.hash.length > 1 && $(location.hash.slice(1));
    if (destino) destino.scrollIntoView();
  }
}

// --- Avance automático ----------------------------------------------------------------------

function ponerAuto(activo) {
  auto = activo;
  clearTimeout(relojAuto);
  $("sala-auto").setAttribute("aria-pressed", String(auto));
  $("sala-auto").textContent = auto ? "Pausar" : "Avance automático";
  document.body.classList.toggle("en-auto", auto);
  if (auto) programar(1500);
}
function programar(ms) {
  clearTimeout(relojAuto);
  relojAuto = setTimeout(avanzarSolo, ms);
}
async function avanzarSolo() {
  if (!auto || !esc) return;
  if (previo) return programar(1000);
  const paso = esc.pasos[n];
  if (!hecho(n)) {
    if (paso.accion && !ocupado) {
      await ejecutar();
      return programar(9000);
    }
    return programar(1000);
  }
  if (n === esc.pasos.length - 1) return ponerAuto(false);
  irA(n + 1);
  programar(hecho(n) ? 8000 : 6000);
}

// --- Los visores: páginas reales del sistema ------------------------------------------------

/** Las páginas que se actualizan solas; las demás se recargan cuando cambia el estado. */
const EN_VIVO = /^\\/(agenda|llamada|tecnico|chat|traza|panel)/;

function crearVisor(nodo) {
  const pestanas = nodo.querySelector(".visor-pestanas");
  const marco = nodo.querySelector("iframe");
  const vacio = nodo.querySelector(".visor-vacio");
  const aparte = nodo.querySelector(".visor-aparte");
  let actual = null;
  let cargada = "";
  const visor = {
    activo: !nodo.hidden,
    nodo,
    url() {
      const p = actual && esc && esc.perspectivas.find((x) => x.id === actual);
      if (!p) return null;
      if (!p.url.includes("{reclamo}")) return p.url;
      const r = reclamoActual();
      return r ? p.url.replace("{reclamo}", encodeURIComponent(r)) : null;
    },
    ver(id) {
      if (!esc) return;
      actual = esc.perspectivas.some((p) => p.id === id) ? id : esc.perspectivas[0].id;
      visor.pintar();
    },
    pintar() {
      if (!esc || !actual) return;
      pestanas.replaceChildren(...esc.perspectivas.map((p) => {
        const b = crear("button", { type: "button", "aria-pressed": String(p.id === actual) }, p.nombre);
        b.addEventListener("click", () => visor.ver(p.id));
        return b;
      }));
      const url = visor.url();
      marco.hidden = !url;
      vacio.hidden = !!url;
      aparte.hidden = !url;
      if (!url) {
        cargada = "";
        marco.removeAttribute("src");
        return;
      }
      aparte.href = url;
      if (url !== cargada) {
        cargada = url;
        nodo.classList.add("cargando");
        marco.src = url;
        marco.title = esc.perspectivas.find((p) => p.id === actual).nombre;
      }
    },
    recargar() {
      const url = visor.url();
      if (!visor.activo || !url || url !== cargada || EN_VIVO.test(url)) return visor.pintar();
      try {
        const foco = marco.contentDocument.activeElement;
        if (foco && /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName)) return;
        marco.contentWindow.location.reload();
      } catch { marco.src = url; }
    },
    olvidar() {
      cargada = "";
      actual = null;
      marco.removeAttribute("src");
    },
  };
  marco.addEventListener("load", () => nodo.classList.remove("cargando"));
  return visor;
}
const visores = [crearVisor($("visor-1")), crearVisor($("visor-2"))];

function reclamoActual() {
  if (!estado) return null;
  const i = esc.id === "gas" ? incidentes("gas").at(-1) : filtracion();
  if (i) return i.reclamos[0];
  const r = estado.agenda.reclamos.at(-1);
  return r ? r.id : null;
}

// --- Pintar el guion ------------------------------------------------------------------------

function pintar() {
  if (!esc) return;
  const total = esc.pasos.length;
  $("sala-avance").textContent = "Paso " + (n + 1) + " de " + total;
  $("sala-pasos").replaceChildren(...esc.pasos.map((p, i) => {
    const b = crear("button", { type: "button", class: (estado && !previo && p.listo && hecho(i) ? "hecho" : i < n ? "hecho" : ""), "aria-label": "Paso " + (i + 1) + ": " + p.titulo, title: p.titulo });
    if (i === n) b.setAttribute("aria-current", "step");
    b.disabled = !!previo;
    b.addEventListener("click", () => irA(i));
    return crear("li", {}, b);
  }));
  pintarPaso();
  const nueva = estado ? JSON.stringify([estado.eventos.length, estado.inc.incidentes, estado.inc.solicitudes, estado.agenda.visitas, estado.inc.tareas.length, estado.conversaciones && estado.conversaciones.guardia.sesiones, (estado.agenda.consultas || []).map((c) => c.estado)]) : "";
  if (nueva !== firma) {
    const antes = firma;
    firma = nueva;
    pintarEdificio($("sala-edificio"), esc, estado, SALA);
    pintarActividad($("sala-actividad"), esc, estado, previo);
    if (antes) visores.forEach((v) => v.recargar());
    else visores.forEach((v) => v.pintar());
  }
}

function boton(texto, clase, alTocar) {
  const b = crear("button", { type: "button", class: clase }, texto);
  b.addEventListener("click", alTocar);
  return b;
}

let pintado = "";
function pintarPaso() {
  const p = esc.pasos[n];
  const listo = hecho(n) && !previo;
  const ultimo = n === esc.pasos.length - 1;
  const clave = JSON.stringify([esc.id, n, listo, ocupado, errorPaso, previo, ultimo ? firma : "", ultimo && estado ? estado.eventos.length : 0]);
  if (clave === pintado) return;
  pintado = clave;
  const caja = $("sala-paso");
  const mirar = $("sala-mirar");
  mirar.hidden = !!previo || !p.observa.length;
  mirar.replaceChildren(crear("h3", {}, "Qué mirar"), crear("ul", {}, ...p.observa.map((t) => crear("li", {}, t))));
  if (previo) return caja.replaceChildren(...avisoPrevio());
  const nodos = [crear("h2", {}, p.titulo), crear("p", { class: "relato" }, p.relato)];
  if (ultimo && p.observa.length === 0) nodos.push(...resumenFinal(esc, estado, reclamoActual()));
  if (p.accion) {
    const zona = crear("div", { class: "decide" });
    zona.append(crear("span", { class: "gris" }, (listo ? "Lo hizo: " : "Le toca a: ") + p.accion.quien));
    if (!listo) {
      const b = boton(p.accion.texto, "primario grande", ejecutar);
      b.disabled = ocupado;
      if (ocupado) b.setAttribute("aria-busy", "true");
      zona.append(b);
    }
    nodos.push(zona);
  }
  if (p.espera && !listo) nodos.push(crear("p", { class: "en-espera", role: "status" }, p.espera));
  if (p.listo && listo) nodos.push(crear("p", { class: "chip ok", role: "status" }, "Hecho y registrado"));
  if (errorPaso) nodos.push(crear("p", { class: "error", role: "alert" }, errorPaso));
  const pie = crear("div", { class: "paso-pie" });
  if (n > 0) pie.append(boton("Anterior", "", () => irA(n - 1)));
  if (!ultimo) {
    const sig = boton("Siguiente", listo ? "primario" : "", () => irA(n + 1));
    pie.append(sig);
  } else {
    pie.append(crear("a", { class: "boton primario", href: "#demo" }, "Elegir otro escenario"));
    pie.append(crear("a", { class: "boton", href: "/activacion" }, "Cómo implementarlo"));
  }
  nodos.push(pie);
  caja.replaceChildren(...nodos);
}

function avisoPrevio() {
  if (previo === "cargando") return [crear("p", { class: "en-espera", role: "status" }, "Preparando el escenario.")];
  if (previo === "sin_acceso") return [crear("h2", {}, "No se puede abrir la demostración"), crear("p", { class: "error" }, errorPaso)];
  if (previo === "modo")
    return [
      crear("h2", {}, "La demostración está deshabilitada"),
      crear("p", { class: "relato" }, "Este sistema está en modo " + (estado.inc.gobernanza.modo === "observacion" ? "observación" : estado.inc.gobernanza.modo) + ". Los escenarios solo corren en modo demo, para no mezclar casos inventados con datos reales."),
      crear("a", { class: "boton", href: "/gobernanza" }, "Revisar el modo"),
    ];
  const seguir = boton("Seguir con lo que hay", "", () => { previo = ""; irA(0); });
  const limpiar = boton("Reiniciar y empezar", "primario", reiniciar);
  seguir.disabled = limpiar.disabled = ocupado;
  if (ocupado) limpiar.setAttribute("aria-busy", "true");
  const nodos = [
    crear("h2", {}, "Hay casos de una demostración anterior"),
    crear("p", { class: "relato" }, "Para ver este escenario desde el principio conviene partir en blanco. Reiniciar borra los casos de prueba de todas las pantallas abiertas."),
    crear("div", { class: "paso-pie" }, limpiar, seguir),
  ];
  if (errorPaso) nodos.push(crear("p", { class: "error", role: "alert" }, errorPaso));
  return nodos;
}

// --- Controles ------------------------------------------------------------------------------

$("sala-auto").addEventListener("click", () => ponerAuto(!auto));
$("sala-dos").addEventListener("click", () => {
  const v = visores[1];
  v.activo = v.nodo.hidden;
  v.nodo.hidden = !v.activo;
  $("sala-dos").setAttribute("aria-pressed", String(v.activo));
  $("sala").classList.toggle("dos", v.activo);
  if (v.activo && esc) v.ver(esc.pasos[n].segunda || esc.pasos[n].perspectiva);
  else v.olvidar();
});
$("sala-pantalla").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
});
document.addEventListener("fullscreenchange", () => {
  const activa = !!document.fullscreenElement;
  document.documentElement.classList.toggle("presentando", activa);
  $("sala-pantalla").textContent = activa ? "Salir de pantalla completa" : "Pantalla completa";
});
for (const b of document.querySelectorAll("[data-vista-sala]")) {
  b.addEventListener("click", () => {
    $("sala").dataset.vista = b.dataset.vistaSala;
    for (const o of document.querySelectorAll("[data-vista-sala]")) o.setAttribute("aria-pressed", String(o === b));
  });
}
// Las flechas y el control remoto de presentaciones (RePág y AvPág) mueven el guion.
document.addEventListener("keydown", (ev) => {
  if (!esc || previo || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
  if (ev.key === "ArrowRight" || ev.key === "PageDown") {
    ev.preventDefault();
    if (esc.pasos[n].accion && !hecho(n)) ejecutar();
    else irA(n + 1);
  }
  if (ev.key === "ArrowLeft" || ev.key === "PageUp") {
    ev.preventDefault();
    irA(n - 1);
  }
});
window.addEventListener("hashchange", seguirHash);
seguirHash();
`;
}
