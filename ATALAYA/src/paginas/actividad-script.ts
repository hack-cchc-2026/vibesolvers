// La actividad de los agentes en la sala de demostración (/): quién actuó, qué regla lo decidió,
// qué herramienta usó y cuánto tardó, agrupado por reacción; lo que espera a una persona; el
// esquema del edificio con las unidades del incidente; y el resumen final. Todo sale de la traza y
// del estado real que le pasa inicio-script.ts.
//
// Va como texto dentro de una plantilla, así que no usa comillas invertidas ni ${} propios.

export const SCRIPT_ACTIVIDAD = `
function crear(tag, atributos, ...hijos) {
  const e = document.createElement(tag);
  for (const k of Object.keys(atributos || {})) if (atributos[k] !== "") e.setAttribute(k, atributos[k]);
  e.append(...hijos.filter((h) => h !== null && h !== undefined));
  return e;
}
function svg(tag, atributos, ...hijos) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k of Object.keys(atributos || {})) e.setAttribute(k, atributos[k]);
  e.append(...hijos);
  return e;
}
const enChile = (opciones) => new Intl.DateTimeFormat("es-CL", Object.assign({ timeZone: "America/Santiago" }, opciones));
const HORA = enChile({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const DIA_HORA = enChile({ weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);

// --- Quién actuó ----------------------------------------------------------------------------

const QUIEN = {
  agente_ia: ["ia", "Agente IA"],
  regla: ["regla", "Regla"],
  sistema: ["sistema", "Sistema"],
  cliente: ["persona", "Residente"],
  tecnico: ["persona", "Técnico"],
  subcontratista: ["persona", "Subcontratista"],
  supervisor: ["persona", "Supervisión"],
  constructora: ["persona", "Constructora"],
  administracion: ["persona", "Administración"],
  ejecutivo: ["persona", "Ejecutivo"],
};
const TIPOS_QUIEN = [["ia", "IA"], ["regla", "Reglas"], ["persona", "Personas"], ["sistema", "Sistema"]];
const quien = (actor) => QUIEN[actor] || ["sistema", actor];

/**
 * Los eventos seguidos que el sistema encadenó a partir de un mismo hecho. El evento de una
 * herramienta se guarda cuando termina: aquí va en el momento en que empezó (hora menos duración),
 * junto con los datos que traía, y después lo que ocurrió mientras corría.
 */
function reacciones(eventos) {
  const porId = new Map(eventos.map((e) => [e.id, e]));
  const inicio = (e) => {
    if (e.tipo === "dato_extraido" && porId.has(e.disparado_por)) return inicio(porId.get(e.disparado_por));
    return new Date(e.hora).getTime() - ((e.intento && e.intento.duracion_ms) || 0);
  };
  const grupos = [];
  let ultimo = 0;
  for (const e of [...eventos].sort((a, b) => inicio(a) - inicio(b))) {
    const t = inicio(e);
    if (!grupos.length || t - ultimo > 1500) grupos.push({ inicio: t, fin: t, eventos: [] });
    const g = grupos.at(-1);
    g.eventos.push(e);
    g.fin = ultimo = Math.max(g.fin, new Date(e.hora).getTime());
  }
  return grupos;
}

function duracionTexto(ms) {
  if (ms < 1000) return "en " + Math.max(1, ms) + " ms";
  return "en " + plural(Math.round(ms / 1000), "segundo", "segundos");
}

/** Los fundamentos que la persona dejó abiertos: se conservan al actualizar la lista. */
const abiertos = new Set();

function filaActividad(e) {
  const q = quien(e.actor);
  const li = crear("li", { class: "acto " + q[0] });
  li.append(crear("span", { class: "acto-quien" }, q[1]));
  const cuerpo = crear("div", {}, crear("p", {}, e.resumen));
  if (e.regla) {
    const d = crear("details", { class: "acto-regla" }, crear("summary", {}, "Por qué"), crear("p", {}, e.regla.texto), crear("p", {}, "Regla ", crear("code", {}, e.regla.id)));
    d.open = abiertos.has(e.id);
    d.addEventListener("toggle", () => (d.open ? abiertos.add(e.id) : abiertos.delete(e.id)));
    cuerpo.append(d);
  }
  if (e.intento) {
    const i = e.intento;
    const partes = [crear("code", {}, i.tool), i.duracion_ms === null ? " sin medir" : " " + i.duracion_ms.toLocaleString("es-CL") + " ms"];
    if (i.resultado === "error") partes.push(crear("b", { class: "error" }, " falló"));
    cuerpo.append(crear("p", { class: "acto-uso" }, "Herramienta ", ...partes));
  }
  li.append(cuerpo);
  return li;
}

/** Lo que está detenido hasta que actúe una persona. */
function esperas(estado) {
  const lista = [];
  for (const i of estado.inc.incidentes) {
    for (const c of i.contactos) if (c.estado === "propuesto") lista.push("Un ejecutivo debe aprobar el aviso preventivo al " + c.unidad);
    const sinAcuse = i.alertas.filter((a) => !a.acuse);
    if (sinAcuse.length && !i.alertas.some((a) => a.acuse)) lista.push("Falta el acuse de recibo de " + sinAcuse.map((a) => a.nombre).join(" o "));
  }
  for (const s of estado.inc.solicitudes) {
    if (s.estado === "enviada") lista.push("La constructora debe responder la solicitud " + s.id);
    if (s.estado === "antecedentes_pedidos") lista.push("Postventa debe completar los antecedentes de " + s.id);
  }
  const enCurso = (estado.agenda.consultas || []).find((c) => c.estado === "sonando" || c.estado === "en_curso");
  if (enCurso) lista.push("Llamando a " + enCurso.tecnico + " para confirmar la hora");
  return lista;
}

const TAREAS = { preventiva_clima: "Administración", acuse_emergencia: "Automático", revisar_solicitud: "Automático" };

const CONTROL = { reconducir: "Reconduce", derivar: "Ofrece una persona", finalizar: "Cierra la llamada" };
const CASO_LIMITE = { manipulacion: "Intento de manipulación", emergencia: "Emergencia pasado el tope" };

/** Lo que el guardián resolvió en cada conversación de prueba (de /api/conversaciones). */
function decisionesGuardian(estado) {
  const sesiones = estado.conversaciones.guardia.sesiones.filter((s) => s.decisiones.length);
  if (!sesiones.length) return [crear("p", { class: "gris" }, "Sin actividad todavía. Empieza con el primer paso.")];
  return sesiones.map((s) => {
    const caso = CASO_LIMITE[(/^demo-([a-z]+)/.exec(s.id) || [])[1]] || s.id;
    const filas = s.decisiones.map((d) => {
      const titulo = d.excepcion ? "Deja pasar" : d.bloqueada ? "Bloquea" : CONTROL[d.accion] || d.accion;
      return crear("li", { class: "acto " + (d.excepcion ? "persona" : "regla") },
        crear("span", { class: "acto-quien" }, titulo),
        crear("p", {}, d.excepcion || d.motivo),
        crear("p", { class: "acto-uso" }, "Herramienta ", crear("code", {}, d.tool.replace("/tools/", "")), ". Van " + d.valor + " y el tope es " + d.tope + "."),
      );
    });
    const fin = s.cierre ? [crear("li", { class: "acto sistema" }, crear("span", { class: "acto-quien" }, "Cierra la llamada"), crear("p", {}, "El reclamo sigue abierto."))] : [];
    return crear("section", {}, crear("h3", {}, caso), crear("ol", {}, ...filas, ...fin));
  });
}

let filtroActividad = "";
function pintarActividad(nodo, esc, estado, previo) {
  const cabeza = crear("header", {}, crear("h2", {}, "Actividad de los agentes"));
  if (esc.id === "uso") {
    nodo.replaceChildren(cabeza, crear("p", { class: "gris" }, "Este escenario es una consulta al manual: la búsqueda es por palabras y con puntaje, sin IA, y no abre un reclamo. Por eso no deja eventos."));
    return;
  }
  if (!estado || previo) {
    nodo.replaceChildren(cabeza, crear("p", { class: "gris" }, "Aquí aparece cada paso que da el sistema: quién actuó, con qué regla y con qué herramienta."));
    return;
  }
  if (esc.id === "limites") {
    nodo.replaceChildren(crear("h2", {}, "Decisiones del guardián"), crear("p", { class: "gris" }, "Revisa cada acción del agente en el servidor, antes de que se ejecute."), crear("div", { class: "reacciones" }, ...decisionesGuardian(estado)));
    return;
  }
  const hijos = [cabeza];
  const cuenta = { ia: 0, regla: 0, persona: 0, sistema: 0 };
  for (const e of estado.eventos) cuenta[quien(e.actor)[0]]++;
  const total = estado.eventos.length;
  if (total) {
    const barra = crear("div", { class: "reparto", "aria-hidden": "true" });
    const leyenda = crear("div", { class: "leyenda", role: "group", "aria-label": "Filtrar por quién actuó" });
    for (const [id, nombre] of TIPOS_QUIEN) {
      if (!cuenta[id]) continue;
      barra.append(crear("i", { class: id, style: "flex:" + cuenta[id] }));
      const b = crear("button", { type: "button", class: id, "aria-pressed": String(filtroActividad === id) }, nombre, crear("b", {}, String(cuenta[id])));
      b.addEventListener("click", () => {
        filtroActividad = filtroActividad === id ? "" : id;
        pintarActividad(nodo, esc, estado, previo);
      });
      leyenda.append(b);
    }
    hijos.push(barra, leyenda);
  }
  const espera = esperas(estado);
  if (espera.length) hijos.push(crear("div", { class: "esperando", role: "status" }, crear("h3", {}, "Espera a una persona"), crear("ul", {}, ...espera.map((t) => crear("li", {}, t)))));
  const pendientes = estado.inc.tareas.filter((t) => t.estado === "pendiente" && TAREAS[t.tipo]);
  if (pendientes.length)
    hijos.push(crear("div", { class: "programado" }, crear("h3", {}, "Quedó programado"), crear("ul", {}, ...pendientes.slice(-4).map((t) => crear("li", {}, t.siguiente_paso.replace(/\\.?$/, "."), crear("span", { class: "gris" }, " Vence el " + DIA_HORA.format(new Date(t.vence)) + "."))))));
  if (!total && !pendientes.length) hijos.push(crear("p", { class: "gris" }, "Sin actividad todavía. Empieza con el primer paso."));
  const antes = new Set([...nodo.querySelectorAll("[data-evento]")].map((x) => x.dataset.evento));
  const lista = crear("div", { class: "reacciones" });
  let demora = 0;
  for (const g of reacciones(estado.eventos).reverse()) {
    const visibles = filtroActividad ? g.eventos.filter((e) => quien(e.actor)[0] === filtroActividad) : g.eventos;
    if (!visibles.length) continue;
    const ol = crear("ol", {}, ...visibles.map((e) => {
      const li = filaActividad(e);
      li.dataset.evento = e.id;
      if (!antes.has(e.id) && !filtroActividad) {
        li.classList.add("nuevo");
        li.style.animationDelay = Math.min(demora++, 14) * 90 + "ms";
      }
      return li;
    }));
    lista.append(crear("section", {}, crear("h3", {}, crear("time", {}, HORA.format(new Date(g.inicio))), " ", plural(g.eventos.length, "paso", "pasos") + (g.eventos.length > 1 ? " " + duracionTexto(g.fin - g.inicio) : "")), ol));
  }
  hijos.push(lista);
  nodo.replaceChildren(...hijos);
}

// --- El edificio ----------------------------------------------------------------------------

/** Qué se sabe de cada unidad, con los datos del incidente y del plano de conexiones. */
function estadoUnidad(unidad, inc, conexion, noContactar, unidades) {
  if (unidades.includes(unidad)) return inc.tipo === "gas" ? "emergencia" : "reporta";
  const c = inc.contactos.find((x) => x.unidad === unidad);
  if (c) return c.estado === "propuesto" ? "propuesto" : c.estado === "descartado" ? "comparte" : "avisado";
  if (conexion && conexion.unidades.includes(unidad)) return noContactar.includes(unidad) ? "excluido" : "comparte";
  return "normal";
}
const LEYENDA_EDIFICIO = {
  reporta: "Reportó daño",
  emergencia: "Emergencia",
  propuesto: "Aviso por aprobar",
  avisado: "Aviso enviado",
  excluido: "Pidió no ser contactado",
  comparte: "Comparte la instalación",
};

function pintarEdificio(nodo, esc, estado, sala) {
  const def = esc.incidente;
  const inc = def && estado && estado.inc.incidentes.filter((i) => i.tipo === def.tipo && i.proyecto.includes("Mirador")).at(-1);
  nodo.hidden = !def;
  if (!def) return;
  const conexion = inc && sala.conexiones.find((c) => c.id === inc.conexion_id);
  const [abajo, arriba] = def.pisos;
  const ancho = 280, alto = 34, x0 = 14, w = (ancho - 2 * x0) / def.finales.length;
  const filas = arriba - abajo + 1;
  const dibujo = svg("svg", { viewBox: "0 0 " + ancho + " " + (filas * alto + 26), role: "img", "aria-label": inc ? "Pisos " + abajo + " a " + arriba + " del edificio Mirador Ñuñoa, torre " + (inc.torre || "") : "Edificio Mirador Ñuñoa" });
  dibujo.append(svg("circle", { class: "sol", cx: 244, cy: 12, r: 9 }));
  const vistos = new Set();
  for (let f = 0; f < filas; f++) {
    const piso = arriba - f;
    const y = 24 + f * alto;
    dibujo.append(svg("rect", { class: "losa", x: 4, y: y + alto - 7, width: ancho - 8, height: 6 }));
    def.finales.forEach((final, c) => {
      const unidad = piso + final;
      const como = inc ? estadoUnidad(unidad, inc, conexion, sala.noContactar, inc.unidades) : "normal";
      if (como !== "normal") vistos.add(como);
      const x = x0 + c * w;
      dibujo.append(svg("rect", { class: "ventana " + como, x: x + 3, y: y + 2, width: w - 6, height: alto - 11, rx: 2 }));
      const t = svg("text", { class: "numero " + como, x: x + w / 2, y: y + alto / 2 + 1, "text-anchor": "middle" });
      t.textContent = unidad;
      dibujo.append(t);
      if (como === "excluido") dibujo.append(svg("line", { class: "tacha", x1: x + 7, y1: y + alto - 13, x2: x + w - 7, y2: y + 6 }));
    });
  }
  if (conexion) {
    const c = def.finales.findIndex((f) => conexion.unidades[0].endsWith(f));
    const x = x0 + (c + 1) * w - 1;
    dibujo.append(svg("line", { class: "montante", x1: x, x2: x, y1: 22, y2: filas * alto + 22 }));
  }
  const pie = crear("ul", { class: "edificio-leyenda" }, ...Object.keys(LEYENDA_EDIFICIO).filter((k) => vistos.has(k)).map((k) => crear("li", { class: k }, LEYENDA_EDIFICIO[k])));
  const donde = "Edificio Mirador Ñuñoa" + (inc && inc.torre ? ", torre " + inc.torre : "") + ". ";
  nodo.replaceChildren(dibujo, pie, crear("p", { class: "gris" }, donde + (inc ? inc.evidencia[0] + "." : "El incidente se dibuja aquí cuando se abre.")));
}

// --- El resumen final -----------------------------------------------------------------------

function resumenFinal(esc, estado, reclamo) {
  if (!estado) return [];
  const datos = [];
  const visita = estado.agenda.visitas.at(-1);
  const personas = estado.eventos.filter((e) => quien(e.actor)[0] === "persona");
  const reglas = new Set(estado.eventos.filter((e) => e.regla).map((e) => e.regla.id));
  const usos = estado.eventos.filter((e) => e.intento);
  if (estado.inc.incidentes.length) datos.push(["Incidentes", estado.inc.incidentes.map((i) => i.id + " (" + i.unidades.join(" y ") + ")").join(", ")]);
  if (estado.inc.solicitudes.length) datos.push(["Solicitudes a la constructora", estado.inc.solicitudes.map((s) => s.id + ", " + plural(s.reclamos.length, "reclamo", "reclamos")).join("; ")]);
  if (visita) {
    const t = estado.agenda.equipo.find((x) => x.id === visita.tecnico_id);
    datos.push(["Visita confirmada", DIA_HORA.format(new Date(visita.inicio)) + (t ? ", " + t.nombre : "")]);
  }
  const alertas = estado.inc.incidentes.flatMap((i) => i.alertas);
  if (alertas.length) {
    const acusadas = alertas.filter((a) => a.acuse);
    datos.push(["Alertas de emergencia", plural(alertas.length, "enviada", "enviadas") + ", " + (acusadas.length ? "con acuse de " + acusadas.map((a) => a.nombre).join(" y ") : "sin acuse todavía")]);
  }
  datos.push(["Decisiones de personas", personas.length ? plural(personas.length, "decisión", "decisiones") + ": " + [...new Set(personas.map((e) => quien(e.actor)[1]))].join(", ") : "Ninguna registrada"]);
  datos.push(["Reglas aplicadas", plural(reglas.size, "regla distinta", "reglas distintas") + ", cada una con su fundamento"]);
  if (usos.length) datos.push(["Herramientas usadas", plural(usos.length, "vez", "veces") + ", " + usos.reduce((s, e) => s + (e.intento.duracion_ms || 0), 0).toLocaleString("es-CL") + " ms en total"]);
  const usd = estado.costo.total_usd;
  datos.push(["Costo registrado", usd > 0 ? "US$ " + usd.toLocaleString("es-CL", { maximumFractionDigits: 4 }) : "Sin consumo de voz ni de IA"]);
  const enlaces = crear("p", { class: "enlaces" });
  if (visita) enlaces.append(crear("a", { href: "/orden/" + visita.id, target: "_blank", rel: "noopener" }, "Ficha de la visita"));
  if (reclamo) {
    enlaces.append(crear("a", { href: "/traza?reclamo=" + encodeURIComponent(reclamo), target: "_blank", rel: "noopener" }, "Historial completo"));
    enlaces.append(crear("a", { href: "/api/traza?descargar=1&reclamo=" + encodeURIComponent(reclamo) }, "Descargar registro"));
  }
  return [crear("dl", { class: "resumen-final" }, ...datos.flatMap(([k, v]) => [crear("dt", {}, k), crear("dd", {}, v)])), enlaces];
}
`;
