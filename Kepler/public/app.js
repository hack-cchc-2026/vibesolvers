// Interfaz del administrador de obra. Sin framework: pide el estado y vuelve a dibujar.

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-CL');
const usd = (n) => 'US$ ' + (n ?? 0).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: n && n < 1 ? 4 : 2 });
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const seg = (ms) => (ms == null ? '—' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 })} s`);

// ---- Fechas (días hábiles) ----
const DIA = 86400000;
const ms = (f) => Date.parse(f + 'T00:00:00Z');
const iso = (m) => new Date(m).toISOString().slice(0, 10);
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const legible = (f) => { const d = new Date(ms(f)); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };
const corta = (f) => { const d = new Date(ms(f)); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };
const rango = (a, b) => (a === b ? legible(a) : `${legible(a)} al ${legible(b)}`);
function habiles(desde, hasta) {
  const out = [];
  for (let m = ms(desde); m <= ms(hasta); m += DIA) {
    const d = new Date(m).getUTCDay();
    if (d !== 0 && d !== 6) out.push(iso(m));
  }
  return out;
}
const hora = (ts) => new Date(ts).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

// ---- Estado de la interfaz ----
let E = null;
let casoActivo = null;
let pestana = 'mensajes';
let vista = 'obra';
let pendiente = false;
const ediciones = {}; // `${caso}:${contacto}` -> texto editado por el administrador
const abiertos = new Set(); // <details> abiertos, para que no se cierren al redibujar
const nombre = (id) => E.contactos.find((c) => c.id === id)?.nombre ?? id;
const contacto = (id) => E.contactos.find((c) => c.id === id);
const canal = (k) => E.canales[k]?.nombre ?? k;

async function api(ruta, cuerpo) {
  try {
    const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo ?? {}) });
    const j = await r.json();
    if (r.status === 401) pedirSesion();
    if (!r.ok) return { error: j.error ?? 'No se pudo completar la acción.' };
    return j;
  } catch {
    return { error: 'No hay conexión con el servidor de Holgura.' };
  }
}
async function accion(ruta, cuerpo) {
  const r = await api(ruta, cuerpo);
  if (r.error) alert(r.error);
  return !r.error;
}

async function cargar() {
  ultimaCarga = Date.now();
  try {
    const r = await fetch('/api/estado');
    if (r.status === 401) return pedirSesion();
    if (!r.ok) return;
    E = await r.json();
  } catch {
    return; // el servidor se está reiniciando; el siguiente evento vuelve a cargar
  }
  if (!casoActivo || !E.casos.some((c) => c.id === casoActivo)) casoActivo = E.casos[0]?.id ?? null;
  // No redibujar mientras el administrador escribe: perdería el foco.
  if (document.activeElement?.matches('textarea, input[type=text]')) { pendiente = true; return; }
  dibujar();
}
document.addEventListener('focusout', () => { if (pendiente) { pendiente = false; setTimeout(dibujar, 0); } });
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.k; if (k) abiertos[e.target.open ? 'add' : 'delete'](k); }, true);
const det = (k) => `data-k="${k}" ${abiertos.has(k) ? 'open' : ''}`;

// ---- Dibujo ----
const ESTADOS = {
  analizando: ['Analizando', 'azul'],
  pendiente_aprobacion: ['Espera tu aprobación', 'ambar'],
  comunicando: ['Comunicando', 'azul'],
  aprobado: ['Aprobado y comunicado', 'verde'],
  rechazado: ['Rechazado', 'rojo'],
  sin_accion: ['Sin impacto', 'verde'],
  revision_humana: ['Requiere revisión', 'ambar'],
  obsoleta: ['Obsoleta', 'rojo'],
  interrumpido: ['Interrumpido', 'rojo'],
  detenido: ['Detenido', 'rojo'],
  error: ['Error', 'rojo'],
};
const chipEstado = (e) => `<span class="chip ${ESTADOS[e][1]}">${ESTADOS[e][0]}</span>`;
const DECISION = { aprobada_sin_cambios: 'Aprobada tal cual', aprobada_con_ediciones: 'Aprobada con ediciones', cambio_alternativa: 'Eligió otra alternativa', rechazada: 'Rechazada' };

function dibujar() {
  if (!E) return;
  $('#obra').textContent = [E.obra.nombre, E.obra.constructora].filter(Boolean).join(' · ');
  $('#fecha').innerHTML = `Fecha de obra <b>${legible(E.hoy)} ${E.hoy.slice(0, 4)}</b>`;
  $('#version').innerHTML = `Programa <b>v${E.version_programa}</b>`;
  $('#modo').className = 'chip ' + (E.modo === 'llm' ? 'azul' : '');
  $('#modo').textContent = (E.modo === 'llm' ? `Agente: ${E.modelo}` : 'Agente: guion (sin LLM)') + ` · canales ${E.canales_reales ? 'reales' : 'simulados'}`;
  $('#btn-pausa').textContent = E.pausado ? 'Reanudar agente' : 'Pausar agente';
  $('#btn-pausa').className = 'btn ' + (E.pausado ? 'alerta' : '');
  $('#aviso-pausa').hidden = !E.pausado;
  const activas = Object.entries(E.fallas).filter(([, v]) => v).map(([k]) => E.fallas_disponibles[k]);
  $('#aviso-fallas').hidden = !activas.length;
  $('#aviso-fallas').textContent = `Fallas provocadas para la demo: ${activas.join(' · ')}.`;
  dibujarSeguridad();
  document.querySelectorAll('#vistas button').forEach((b) => b.classList.toggle('activa', b.dataset.vista === vista));
  $('#vista-obra').hidden = vista !== 'obra';
  $('#vista-control').hidden = vista !== 'control';

  if (vista === 'control') return void ($('#vista-control').innerHTML = vistaControl());

  $('#materiales').innerHTML = E.holguras.map(lote).join('') || '<p class="vacio">Sin materiales pendientes.</p>';
  $('#ejemplos').innerHTML = E.correos_demo.map((c) => `<button class="btn ejemplo" data-ejemplo="${c.id}">Ejemplo: ${esc(c.titulo.toLowerCase())}</button>`).join('');
  $('#casos').innerHTML =
    E.casos
      .map(
        (c) => `<button class="caso-item ${c.id === casoActivo ? 'activo' : ''}" data-caso="${c.id}">
          <b>${esc(c.titulo)}</b>
          <span>${chipEstado(c.estado)} <small>${c.id} · ${hora(c.creado)}</small></span>
        </button>`,
      )
      .join('') || '<p class="vacio">Aún no hay casos. Entrega un correo de proveedor para ver trabajar al agente.</p>';

  const c = E.casos.find((x) => x.id === casoActivo);
  $('#centro').innerHTML = c ? vistaCaso(c) : vistaInicio();
  dibujarLateral();
}

function lote(l) {
  const oc = E.ordenes.find((o) => o.id === l.oc);
  const chip =
    l.holgura_dias < 0 ? `<span class="chip rojo">${l.holgura_dias} d</span>` : l.atraso_dias > 0 ? `<span class="chip ambar">+${l.holgura_dias} d</span>` : `<span class="chip verde">+${l.holgura_dias} d</span>`;
  const llegada = l.atraso_dias > 0 ? `<span class="tachado">${corta(l.comprometida)}</span> ${legible(l.eta)}` : legible(l.eta);
  return `<div class="lote">
    <div class="lote-top"><b>${esc(l.descripcion)}</b>${chip}</div>
    <div class="lote-sub">${esc(l.oc)} · ${esc(nombre(oc.proveedor))}</div>
    <div class="lote-sub">Llega ${llegada} · se necesita el ${legible(l.requerida)}</div>
  </div>`;
}

const elHito = () => E.actividades.find((a) => a.tipo === 'hito');

function vistaInicio() {
  const h = elHito();
  return `<div class="panel">
    <div class="cabecera"><div>
      <h1>Programa vigente</h1>
      <p>${esc(E.obra.descripcion)}.${h ? ` Hito contractual: ${legible(h.contractual)}.` : ''} <small>${esc(E.origen_datos)}.</small></p>
    </div><span class="chip verde">Sin casos abiertos</span></div>
    <div class="seccion">${gantt(null, h)}</div>
    <div class="seccion veredicto neutro">
      <h3>El agente está a la espera</h3>
      <p>Actúa cuando llega el correo de un proveedor avisando un atraso. A la izquierda hay dos ejemplos: el de ventanas afecta el programa; el de cocinas lo absorbe la holgura. También puedes escribir tu propio correo.</p>
    </div>
  </div>`;
}

function chipsIntentos(intentos) {
  if (!intentos?.length) return '';
  const R = { respondido: ['verde', 'respondió'], enviado: ['verde', 'enviado'], sin_respuesta: ['ambar', 'sin respuesta'], fallo_envio: ['rojo', 'falló el envío'] };
  return `<div class="intentos">${intentos.map((i) => `<span class="chip ${R[i.resultado]?.[0] ?? ''}">${canal(i.canal)}: ${R[i.resultado]?.[1] ?? i.resultado}</span>`).join('<span class="meta">→</span>')}</div>`;
}

function listaPasos(c) {
  return `<ol class="pasos">${c.pasos
    .map((p, i) => {
      const clase = p.error ? 'error' : p.tipo === 'modelo' ? 'modelo' : p.tipo === 'nota' ? 'nota' : '';
      const traza = p.entrada || p.salida ? `<details class="traza" ${det(`${c.id}:t${i}`)}><summary>Ver entrada y salida</summary><pre>${esc(`entrada: ${p.entrada ?? '—'}\n\nsalida: ${p.salida ?? p.resumen}`)}</pre></details>` : '';
      return `<li class="${clase}"><span class="punto">${p.tipo === 'nota' ? '·' : p.tipo === 'modelo' ? 'IA' : i + 1}</span>
        <div><b>${esc(p.titulo)}</b>${p.tipo !== 'nota' ? `<span class="meta">${seg(p.ms)}${p.costo_usd ? ` · ${usd(p.costo_usd)}` : ''}</span>` : ''}
        <p>${esc(p.resumen)}</p>${chipsIntentos(p.detalle?.intentos)}${traza}</div></li>`;
    })
    .join('')}</ol>`;
}

function vistaCaso(c) {
  const oc = E.ordenes.find((o) => o.id === c.oc);
  const trabajando = c.estado === 'analizando';
  const m = E.control.por_caso[c.id];
  const cuerpo = trabajando
    ? `<div class="seccion"><h2>Lo que va haciendo el agente</h2>${listaPasos(c)}<div class="pensando"><i></i> Trabajando…</div></div>`
    : resultado(c) +
      (c.pasos.length
        ? `<div class="seccion"><details class="plegable" ${det(`${c.id}:pasos`)}><summary>Traza: cómo llegó el agente a esto (${plural(m.pasos, 'paso', 'pasos')} en ${seg(m.ms_agente)}${m.escaladas ? `, ${plural(m.escaladas, 'consulta escalada', 'consultas escaladas')} de canal` : ''})</summary>${listaPasos(c)}</details></div>`
        : '');

  return `<div class="panel">
    <div class="cabecera"><div>
      <h1>${esc(c.titulo)}</h1>
      <p>${c.id}${oc ? ` · ${esc(oc.id)} ${esc(oc.material)} · ${esc(nombre(oc.proveedor))}` : ''}${c.respaldo ? ' · <b>resuelto por el guion de respaldo</b>' : ''}</p>
    </div>${chipEstado(c.estado)}</div>
    ${cuerpo}
  </div>`;
}

const REANALIZABLE = ['interrumpido', 'detenido', 'error', 'obsoleta'];

function resultado(c) {
  if (c.estado === 'sin_accion') return `<div class="seccion veredicto ok"><h3>No hay que reprogramar</h3><p>${esc(c.cierre)}</p></div>`;
  if (c.estado === 'revision_humana') {
    return `<div class="seccion veredicto"><h3>El agente no actuó: necesita que lo revises</h3><p>${esc(c.cierre)}</p></div>
      <div class="seccion"><h2>Correo recibido</h2><div class="burbuja entrante" style="max-width:none"><b>${esc(c.correo.asunto)}</b>\n${esc(c.correo.texto)}</div></div>`;
  }
  if (REANALIZABLE.includes(c.estado)) {
    const t = { error: 'El agente no pudo terminar', detenido: 'Agente detenido', interrumpido: 'Análisis interrumpido', obsoleta: 'Esta propuesta quedó obsoleta' }[c.estado];
    const vigente = c.estado !== 'obsoleta' || !E.casos.some((x) => x.oc === c.oc && x.creado > c.creado);
    return `<div class="seccion veredicto mal"><h3>${t}</h3><p>${esc(c.cierre)}</p>
      ${c.evento && vigente ? `<p style="margin-top:10px"><button class="btn primario" data-reanalizar="${c.id}">Volver a analizar</button></p>` : ''}</div>`;
  }

  const p = c.propuesta;
  const s = c.escenarios[p.escenario];
  const pend = c.estado === 'pendiente_aprobacion';
  const hecho = c.estado === 'aprobado' || c.estado === 'comunicando';
  const h = elHito();
  const movidas = s.cambios.filter((x) => x.tipo !== 'hito').length;
  const titulo = { pendiente_aprobacion: `Propuesta: ${s.nombre}`, comunicando: `Aprobada. Comunicando: ${s.nombre}`, aprobado: `Aprobada y comunicada: ${s.nombre}`, rechazado: `Propuesta rechazada: ${s.nombre}` }[c.estado];
  const clase = hecho ? 'ok' : c.estado === 'rechazado' ? 'mal' : '';
  const ev = c.evaluacion;

  const filas = Object.values(c.escenarios)
    .sort((a, b) => a.costo_total - b.costo_total)
    .map(
      (o) => `<tr class="${o.id === s.id ? 'elegida' : ''}">
        <td><b>${esc(o.nombre)}</b><small>${esc(o.descripcion)}</small></td>
        <td class="num">${o.hito ? `${legible(o.hito.nueva)}<small>${o.hito.atraso_dias ? `${plural(o.hito.atraso_dias, 'día hábil', 'días hábiles')} tarde` : 'en plazo'}</small>` : '—'}</td>
        <td class="der num">${o.costo ? pesos(o.costo) : '—'}</td>
        <td class="der num">${o.multa_estimada ? pesos(o.multa_estimada) : '—'}</td>
        <td class="der num"><b>${pesos(o.costo_total)}</b></td>
        <td class="der">${o.id === c.recomendacion?.escenario ? '<span class="chip azul">Recomendada</span> ' : ''}${o.id === s.id ? (p.autor === 'agente' ? '' : '<span class="chip ambar">Elegida por ti</span>') : pend ? `<button class="btn" data-alternativa="${o.id}">Preparar esta</button>` : ''}</td>
      </tr>`,
    )
    .join('');

  const ENTREGA = { confirmado: ['verde', 'Recibido y confirmado'], sin_acuse: ['ambar', 'Enviado, sin acuse'], fallido: ['rojo', 'No entregado'] };
  const borradores = p.mensajes
    .map((m) => {
      const k = `${c.id}:${m.contacto}`;
      const ct = contacto(m.contacto);
      const e = m.entrega;
      return `<article class="borrador">
        <header><b>${esc(ct.nombre)}</b><span class="chip">${ct.canales.map(canal).join(' → ')}${m.editado ? ' · editado' : ''}</span></header>
        <textarea data-borrador="${k}" ${pend ? '' : 'readonly'}>${esc(ediciones[k] ?? m.texto)}</textarea>
        <ul>${m.detalle.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        ${e ? `<p class="entrega"><span class="chip ${ENTREGA[e.estado][0]}">${ENTREGA[e.estado][1]}${e.canal ? ` · ${canal(e.canal)}` : ''}${e.intentos > 1 ? ` · ${e.intentos} canales` : ''}</span></p>` : '<p class="candado">Las fechas vienen del motor de programación y no se editan a mano.</p>'}
      </article>`;
    })
    .join('');

  const fallidos = p.mensajes.filter((m) => m.entrega?.estado === 'fallido').length;
  const acciones = pend
    ? `<div class="acciones">
        <button class="btn primario grande" data-aprobar="${c.id}">${p.riesgos.length ? 'Aprobar con estos riesgos y comunicar' : 'Aprobar y comunicar'}</button>
        <button class="btn peligro" data-rechazar="${c.id}">Rechazar</button>
        <span class="espacio"></span>
        ${c.modo === 'llm' ? `<input type="text" id="ajuste" placeholder="Pide un ajuste al agente…"><button class="btn" data-ajuste="${c.id}">Pedir ajuste</button>` : ''}
        <small>Hasta que apruebes no se envía ningún mensaje ni cambia el programa.${c.modo === 'llm' ? '' : ' Para otro plan, usa «Preparar esta» en la tabla de alternativas.'}</small>
      </div>`
    : fallidos && c.estado === 'aprobado'
      ? `<div class="acciones"><button class="btn primario" data-reenviar="${c.id}">Reenviar a ${plural(fallidos, 'destinatario pendiente', 'destinatarios pendientes')}</button><small>Solo se reenvía a quien no recibió: nadie recibe el mensaje dos veces.</small></div>`
      : '';

  return `<div class="seccion veredicto ${clase}">
      <h3>${esc(titulo)}</h3>
      <p>${esc(c.estado === 'rechazado' ? `Motivo: ${c.cierre}` : p.justificacion)}</p>
      <div class="kpis">
        <div class="kpi"><span>Hito con esta propuesta</span><b>${s.hito ? legible(s.hito.nueva) : '—'}</b><small>${s.hito ? (s.hito.atraso_dias ? `${plural(s.hito.atraso_dias, 'día hábil', 'días hábiles')} sobre el contractual` : `contractual ${corta(s.hito.contractual)}: en plazo`) : 'sin hito definido'}</small></div>
        <div class="kpi"><span>Costo directo</span><b>${s.costo ? pesos(s.costo) : 'Sin costo'}</b><small>${s.costo ? '+ IVA, lo cobra el proveedor' : '&nbsp;'}</small></div>
        <div class="kpi"><span>Multa evitada</span><b>${pesos(Math.max(0, (c.escenarios.sin_gestion?.multa_estimada ?? 0) - s.multa_estimada))}</b><small>frente a no gestionar</small></div>
        <div class="kpi"><span>Se mueven</span><b>${plural(movidas, 'actividad', 'actividades')}</b><small>de ${plural(s.subcontratistas.length, 'subcontratista', 'subcontratistas')}</small></div>
      </div>
      ${ev ? `<div class="referencia"><span class="chip ${ev.coincide ? 'verde' : 'rojo'}">${ev.coincide ? 'Coincide con la referencia' : 'Difiere de la referencia'}</span>
        Referencia: el menor costo total entre los ${ev.escenarios_comparados} escenarios que calculó el motor${ev.coincide ? '' : ` (el agente eligió uno ${pesos(ev.sobrecosto)} más caro)`}. Plan verificado contra precedencias, materiales, disponibilidad y traslapes.</div>` : ''}
    </div>
    ${p.riesgos.length ? `<div class="seccion riesgos"><h3>${plural(p.riesgos.length, 'riesgo', 'riesgos')} que debes conocer antes de aprobar</h3><ul>${p.riesgos.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
    <div class="seccion"><h2>Alternativas simuladas</h2>
      <table class="opciones"><thead><tr><th>Alternativa</th><th>Hito</th><th class="der">Costo directo</th><th class="der">Multa estimada</th><th class="der">Total</th><th></th></tr></thead>
      <tbody>${filas}</tbody></table>
      <p class="ayuda">Multa referencial: UF ${E.obra.multa_uf_dia} por día hábil de atraso, con UF a ${pesos(E.obra.uf_referencial)}.</p>
    </div>
    <div class="seccion"><h2>Programa: ${hecho ? 'antes y después' : 'vigente y propuesto'}</h2>${gantt(hecho ? { plan: s.plan, base: Object.fromEntries(s.cambios.map((x) => [x.id, x.antes])) } : { plan: s.plan }, h)}</div>
    <div class="seccion"><h2>${pend ? 'Mensajes que se enviarán si apruebas' : hecho ? 'Mensajes enviados' : 'Mensajes que no se enviaron'}</h2>
      <div class="borradores">${borradores}</div>
    </div>
    ${acciones}`;
}

/** Gantt. comp = { plan, base? }: barra gris = fechas anteriores, barra ámbar = fechas nuevas. */
function gantt(comp, hito) {
  const antes = (a) => comp?.base?.[a.id] ?? { inicio: a.inicio, fin: a.fin };
  const despues = (a) => comp?.plan?.[a.id] ?? { inicio: a.inicio, fin: a.fin };
  const fechas = E.actividades.flatMap((a) => [antes(a).inicio, antes(a).fin, despues(a).fin]);
  if (hito) fechas.push(hito.contractual);
  fechas.sort();
  const primero = fechas[0] < E.hoy ? fechas[0] : E.hoy;
  const lunes = iso(ms(primero) - ((new Date(ms(primero)).getUTCDay() + 6) % 7) * DIA);
  const dias = habiles(lunes, iso(ms(fechas.at(-1)) + 4 * DIA));
  const col = (f) => Math.max(0, dias.indexOf(f)) + 1;
  const ANCHO = 18;
  const NOMBRE = 250;
  const cols = `grid-template-columns:repeat(${dias.length},${ANCHO}px)`;
  const semanas = dias.map((d, i) => (i % 5 === 0 ? `<div class="g-sem" style="grid-column:${i + 1}/span 5">${corta(d)}</div>` : '')).join('');

  const filas = E.actividades
    .map((a) => {
      const x = antes(a);
      const y = despues(a);
      const cambia = x.inicio !== y.inicio || x.fin !== y.fin;
      let barras;
      if (a.tipo === 'hito') {
        barras =
          (cambia ? `<div class="barra-g hito base" style="grid-column:${col(x.fin)}" title="Antes: ${legible(x.fin)}"></div>` : '') +
          `<div class="barra-g hito ${y.fin > a.contractual ? 'tarde' : ''}" style="grid-column:${col(y.fin)}" title="${legible(y.fin)}"></div>`;
      } else if (cambia) {
        barras = `<div class="barra-g nueva" style="grid-column:${col(y.inicio)}/${col(y.fin) + 1}" title="Nuevo: ${rango(y.inicio, y.fin)}"></div>
          <div class="barra-g base" style="grid-column:${col(x.inicio)}/${col(x.fin) + 1}" title="Antes: ${rango(x.inicio, x.fin)}"></div>`;
      } else {
        barras = `<div class="barra-g ${a.estado !== 'pendiente' ? 'curso' : ''}" style="grid-column:${col(y.inicio)}/${col(y.fin) + 1}" title="${rango(y.inicio, y.fin)}"></div>`;
      }
      return `<div class="g-nombre ${cambia ? 'cambia' : ''}"><b>${esc(a.nombre)}</b><small>${a.sub ? esc(nombre(a.sub)) : `Contractual ${legible(a.contractual)}`}${cambia && a.tipo !== 'hito' ? ` · ${rango(y.inicio, y.fin)}` : ''}</small></div>
        <div class="g-pista" style="${cols}">${barras}</div>`;
    })
    .join('');

  return `<div class="gantt-caja"><div class="gantt" style="grid-template-columns:${NOMBRE}px max-content">
      <div class="g-nombre g-cab">Actividad</div><div class="g-pista g-cab-pista" style="${cols}">${semanas}</div>
      ${filas}
      ${hito ? `<div class="g-contractual" style="left:${NOMBRE + (col(hito.contractual) - 1) * ANCHO + ANCHO / 2}px" title="Fecha contractual del hito"></div>` : ''}
    </div></div>
    <div class="leyenda">
      <span><i style="background:#c9cfd8"></i>Sin cambios</span>
      ${comp ? '<span><i style="background:var(--ambar)"></i>Fechas nuevas</span><span><i style="background:#d5d9df;height:5px"></i>Fechas anteriores</span>' : ''}
      ${hito ? '<span><i style="background:none;border-left:2px dashed var(--rojo);width:2px;height:12px"></i>Hito contractual</span>' : ''}
    </div>`;
}

function dibujarLateral() {
  document.querySelectorAll('.pestanas button').forEach((b) => b.classList.toggle('activa', b.dataset.tab === pestana));
  const caja = $('#lateral');
  const abajo = caja.scrollHeight - caja.scrollTop - caja.clientHeight < 40;
  if (pestana === 'mensajes') {
    const lista = E.mensajes.filter((m) => !casoActivo || m.caso === casoActivo || !m.caso);
    const hilos = [...new Set(lista.map((m) => m.contacto))];
    const pie = (m) =>
      [hora(m.ts), m.canal ? canal(m.canal) : '', m.direccion === 'saliente' ? (m.tipo === 'reprogramacion' ? 'enviado tras tu aprobación' : 'consulta del agente') : m.tipo === 'aviso' ? 'aviso del proveedor' : m.simulado ? 'respuesta simulada' : 'respuesta']
        .filter(Boolean)
        .join(' · ');
    caja.innerHTML =
      hilos
        .map((id) => {
          const ct = contacto(id);
          return `<div class="hilo"><header><b>${esc(ct.nombre)}</b><small>${esc(ct.rubro)}</small></header>
          ${lista.filter((m) => m.contacto === id).map((m) => `<div class="burbuja ${m.direccion} ${m.tipo ?? ''}">${esc(m.texto)}<small>${pie(m)}</small></div>`).join('')}</div>`;
        })
        .join('') || '<p class="vacio">Aquí verás las consultas del agente y las respuestas de proveedores y subcontratistas, con el canal por el que viajó cada una.</p>';
  } else {
    caja.innerHTML =
      `<a class="descarga" href="/api/exportar/bitacora.json">Descargar bitácora completa (JSON)</a>` +
      [...E.bitacora]
        .reverse()
        .map(
          (b) => `<div class="registro"><header><span><span class="chip ${b.actor === 'agente' ? 'azul' : b.actor === E.obra.administrador ? 'ambar' : b.actor === 'sistema' ? '' : 'verde'}">${esc(b.actor)}</span> <b>${esc(b.accion)}</b></span><time>${hora(b.ts)}</time></header>
          <p>${esc(b.detalle)}${b.caso ? ` <small>(${b.caso})</small>` : ''}</p></div>`,
        )
        .join('');
  }
  if (pestana === 'mensajes' && abajo) caja.scrollTop = caja.scrollHeight;
}

// ---- Vista de control ----
const QUE_PASA_SI = [
  ['WhatsApp no entrega', 'Reintenta 3 veces con espera creciente y pasa al siguiente canal del contacto.', 'La consulta llega por correo o llamada. Queda el incidente en la bitácora.'],
  ['Alguien no contesta', 'Espera el plazo de cada canal (WhatsApp 2 h, correo 4 h) y termina llamando.', 'Si nadie contesta, la propuesta lo marca como riesgo, con el teléfono para llamar.'],
  ['La respuesta no se entiende', 'Repregunta por el mismo canal (hasta 3 mensajes). Si sigue sin entenderse, no adivina fechas.', 'Riesgo en la propuesta y el mensaje original en Mensajes.'],
  ['Responden «sí, pero…»', 'Una condición no se toma como un sí: se pide aclararla y queda anotada.', 'La condición aparece como riesgo antes de aprobar.'],
  ['Alguien responde después del plazo', 'La respuesta se une a su consulta aunque el caso ya tenga propuesta.', 'Riesgo «respondió después del plazo» y aviso para volver a analizar.'],
  ['El sistema de compras no responde', 'Tres reintentos; después usa la última copia leída.', 'Advertencia con la antigüedad de los datos.'],
  ['El modelo de lenguaje falla o se cuelga', 'Tope de 90 s y 2 reintentos por llamada; después el guion determinista rehace el análisis.', 'El caso indica que lo resolvió el respaldo.'],
  ['El agente se queda pegado', 'Tope de tiempo por caso: se detiene sin comunicar nada.', 'Botón «Volver a analizar».'],
  ['El servicio se reinicia a mitad de un caso', 'Las consultas y los plazos están guardados: al volver retoma el caso sin repetir preguntas.', 'Una línea «Caso retomado» en la bitácora.'],
  ['El aviso no se entiende o trae una fecha pasada', 'No actúa ni cambia fechas.', 'Caso «Requiere revisión» con el mensaje original.'],
  ['El aviso llega de un remitente no verificado', 'Lo analiza, pero lo marca (o lo deriva a revisión si se configura el modo estricto).', 'Riesgo «remitente no verificado» en la propuesta.'],
  ['Llega el mismo aviso dos veces', 'Lo reconoce y no abre un segundo caso.', 'Una línea en la bitácora.'],
  ['Cambia la fecha o el programa con una propuesta pendiente', 'La propuesta caduca: no se puede aprobar algo calculado con datos viejos.', 'Caso «Obsoleta»; el nuevo aviso se analiza solo.'],
  ['Un mensaje no se entrega al comunicar', 'Registra la entrega por destinatario.', 'Botón «Reenviar» que solo escribe a quien faltó.'],
  ['Un destinatario objeta las fechas comunicadas', 'Lee el acuse: un «no puedo» no cuenta como confirmación.', 'Entrega «Objetó las fechas» y aviso al administrador.'],
  ['El motor entrega un plan inválido', 'Un verificador independiente revisa cada plan antes de proponerlo y antes de publicarlo.', 'El plan se descarta y el caso queda en error, sin comunicar nada.'],
];

function vistaControl() {
  const k = E.control;
  const ev = E.evaluacion;
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
  const humanas = Object.entries(k.decisiones_humanas);
  const totalHum = humanas.reduce((n, [, v]) => n + v, 0);

  const filasCasos = E.casos
    .map((c) => {
      const m = k.por_caso[c.id];
      return `<tr>
        <td><a href="#" data-ir="${c.id}">${c.id}</a><br><small>${esc(c.titulo)}</small></td>
        <td>${chipEstado(c.estado)}<br><small>${c.modo === 'llm' ? 'Claude' : 'guion'}${c.respaldo ? ' (respaldo)' : ''}</small></td>
        <td class="der">${seg(m.ms_agente)}</td>
        <td class="der">${m.pasos}</td>
        <td class="der">${m.respondidas}/${m.consultas}${m.escaladas ? `<br><small>${m.escaladas} escaladas</small>` : ''}</td>
        <td class="der">${usd(m.costo_modelo_usd + m.costo_canales_usd)}${m.llamadas_modelo ? `<br><small>${(m.tokens_entrada + m.tokens_salida).toLocaleString('es-CL')} tokens</small>` : ''}</td>
        <td>${c.evaluacion ? `<span class="chip ${c.evaluacion.coincide ? 'verde' : 'rojo'}">${c.evaluacion.coincide ? 'Coincide' : 'Difiere'}</span>` : '—'}</td>
        <td>${c.decision ? DECISION[c.decision.resultado] : c.estado === 'pendiente_aprobacion' ? 'Pendiente' : '—'}</td>
        <td class="der">${m.incidentes || '—'}</td>
      </tr>`;
    })
    .join('');

  const filasCanales = Object.entries(k.canales)
    .map(([c, v]) => `<tr><td><b>${canal(c)}</b><br><small>${esc(E.canales[c].servicio)}</small></td><td class="der">${v.intentos}</td><td class="der">${v.respondidos} (${pct(v.respondidos, v.intentos)})</td><td class="der">${v.fallos}</td><td class="der">${usd(k.tarifas[c])}</td></tr>`)
    .join('');

  const banco = !ev
    ? '<p class="vacio">Aún no se ha corrido en esta sesión.</p>'
    : ev.corriendo
      ? `<div class="pensando"><i></i> Corriendo ${ev.escenarios} escenarios en un proceso aparte…</div>`
      : ev.error
        ? `<p class="vacio">No se pudo correr: ${esc(ev.error)}</p>`
        : `${ev.chequeos.map((c) => `<div class="chequeo"><span class="${c.pasa === c.aplica ? 'ok' : 'mal'}">${c.pasa === c.aplica ? '✓' : '✕'}</span><span class="num">${c.pasa}/${c.aplica}</span><span>${esc(c.texto)}</span></div>`).join('')}
          <p class="ayuda">${ev.escenarios} mundos aleatorios (semilla ${ev.semilla}) en ${seg(ev.ms)}. Fallas inyectadas: ${Object.entries(ev.por_falla).map(([f, v]) => `${f.replace(/_/g, ' ')} ${v.resueltos}/${v.casos}`).join(' · ')}.</p>`;

  const pr = k.proceso;
  const en = k.entradas;
  const hrs = (v) => (v == null ? '—' : v < 60000 ? seg(v) : v < 3600000 ? `${Math.round(v / 60000)} min` : `${(v / 3600000).toLocaleString('es-CL', { maximumFractionDigits: 1 })} h`);
  const RESULTADO = { caso: ['Abrió un caso', 'verde'], respuesta: ['Unida a su consulta', 'verde'], respuesta_tardia: ['Respuesta fuera de plazo', 'ambar'], repetida: ['Repetida', 'azul'], no_entregado: ['Envío no entregado', 'ambar'], no_solicitado: ['Sin consulta pendiente', 'ambar'], revision_humana: ['A revisión humana', 'rojo'], sin_clasificar: ['Sin clasificar', 'rojo'], error: ['Error', 'rojo'] };
  const CLASE = { aviso_atraso: 'Aviso de fecha', respuesta: 'Respuesta', no_entregado: 'No entregado', otro: 'Otro' };
  const filasAgentes = (E.agentes ?? [])
    .map((a) => {
      const u = k.agentes[a.agente];
      return `<tr><td><b>${esc(a.agente)}</b> <small>v${esc(a.version)} · ${esc(a.huella)}</small><br><small>${esc(a.descripcion)}</small></td>
        <td>${esc(a.modelo)}<br><small>esfuerzo ${esc(a.esfuerzo)}</small></td>
        <td><small>${a.herramientas.map(esc).join(', ')}</small></td>
        <td><small>${a.limites.vueltas} pasos · ${usd(a.limites.presupuesto_usd)} por ejecución</small></td>
        <td class="der">${u ? `${u.llamadas}<br><small>${usd(u.costo_usd)}</small>` : '—'}</td></tr>`;
    })
    .join('');
  const filasEntradas = [...(E.entradas ?? [])]
    .reverse()
    .slice(0, 12)
    .map((e) => {
      const r = RESULTADO[e.resultado] ?? [e.resultado ?? '—', 'azul'];
      const fallas = (e.validaciones ?? []).filter((v) => !v.ok);
      return `<tr><td><b>${esc(e.id)}</b><br><small>${esc(e.formato)} · ${esc(e.canal)}</small></td>
        <td>${esc(E.contactos.find((c) => c.id === e.remitente?.contacto_id)?.nombre ?? e.remitente?.crudo ?? '—')}<br><small>${e.remitente?.verificado ? 'remitente verificado' : 'remitente sin verificar'}</small></td>
        <td>${esc(CLASE[e.clase] ?? e.clase)}${e.datos?.oc ? `<br><small>${esc(e.datos.oc)}${e.datos.lotes ? ' · ' + esc(e.datos.lotes.join(', ')) : ''}${e.datos.fecha ? ' → ' + legible(e.datos.fecha) : ''}</small>` : ''}</td>
        <td class="der">${Math.round((e.confianza ?? 0) * 100)}%<br><small>${e.metodo === 'reglas' ? 'reglas' : 'reglas + agente'}</small></td>
        <td><span class="chip ${r[1]}">${r[0]}</span>${fallas.length ? `<br><small title="${esc(fallas.map((v) => v.detalle).join(' · '))}">${fallas.length} ${fallas.length === 1 ? 'validación fallida' : 'validaciones fallidas'}</small>` : ''}</td></tr>`;
    })
    .join('');
  const filasContactos = Object.entries(k.por_contacto)
    .map(([id, v]) => `<tr><td><b>${esc(E.contactos.find((c) => c.id === id)?.nombre ?? id)}</b></td><td class="der">${v.respondidas}/${v.consultas} (${v.tasa ?? 0}%)</td><td class="der">${hrs(v.ms_respuesta_medio)}</td><td>${Object.entries(v.canales).map(([c, n]) => `${canal(c)} ${n}`).join(' · ') || '—'}</td><td class="der">${v.tardias || '—'}</td></tr>`)
    .join('');

  return `
    <section class="panel ancho">
      <h2>Cómo está trabajando el agente</h2>
      <p class="ayuda">Todo sale de la traza de cada caso y de la bitácora. Origen de los datos: ${esc(E.origen_datos)}.</p>
      <div class="kpis">
        <div class="kpi"><span>Casos</span><b>${k.casos}</b><small>${Object.entries(k.por_estado).map(([e, n]) => `${n} ${ESTADOS[e][0].toLowerCase()}`).join(', ') || 'ninguno aún'}</small></div>
        <div class="kpi"><span>Tiempo de análisis</span><b>${seg(k.ms_medio)}</b><small>promedio · máximo ${seg(k.ms_maximo)}</small></div>
        <div class="kpi"><span>Costo por caso</span><b>${k.costo_medio_usd == null ? '—' : usd(k.costo_medio_usd)}</b><small>modelo + mensajes · total ${usd(k.costo_total_usd)}</small></div>
        <div class="kpi"><span>Decide igual que la referencia</span><b>${k.coinciden_con_referencia}/${k.decisiones_evaluadas}</b><small>menor costo total calculado por el motor</small></div>
        <div class="kpi"><span>Aprobadas sin cambios</span><b>${totalHum ? pct(k.decisiones_humanas.aprobada_sin_cambios ?? 0, totalHum) : '—'}</b><small>${humanas.map(([d, n]) => `${n} ${DECISION[d].toLowerCase()}`).join(', ') || 'sin decisiones aún'}</small></div>
        <div class="kpi"><span>Incidentes absorbidos</span><b>${k.incidentes}</b><small>${k.respaldos_guion ? `${k.respaldos_guion} resueltos por el respaldo · ` : ''}multa evitada ${pesos(k.ahorro_estimado)}</small></div>
      </div>
    </section>

    <section class="panel ancho">
      <h2>Casos</h2>
      ${E.casos.length ? `<table class="tabla"><thead><tr><th>Caso</th><th>Estado</th><th class="der">Tiempo</th><th class="der">Pasos</th><th class="der">Consultas respondidas</th><th class="der">Costo</th><th>Vs. referencia</th><th>Decisión humana</th><th class="der">Incidentes</th></tr></thead><tbody>${filasCasos}</tbody></table>` : '<p class="vacio">Aún no hay casos.</p>'}
      <div class="descargas"><a href="/api/exportar/trazas.json">Descargar trazas (JSON)</a><a href="/api/exportar/bitacora.json">Bitácora (JSON)</a><a href="/api/exportar/programa.xml">Programa vigente para MS Project (XML)</a><a href="/api/exportar/programa.csv">Programa vigente (CSV)</a></div>
    </section>

    <section class="panel ancho">
      <h2>Indicadores del proceso</h2>
      <p class="ayuda">Cada etapa deja sus valores en la bitácora (etapas E1 a E8). La definición de cada indicador está en PROCESO.md.</p>
      <div class="kpis">
        <div class="kpi"><span>Atraso de hito evitado</span><b>${pr.dias_evitados} d. háb.</b><small>multa evitada ${pesos(pr.multa_evitada)} en casos aprobados</small></div>
        <div class="kpi"><span>De aviso a propuesta</span><b>${hrs(pr.ms_aviso_a_propuesta)}</b><small>decisión del administrador: ${hrs(pr.ms_decision)}</small></div>
        <div class="kpi"><span>Entradas sin intervención</span><b>${en.sin_intervencion == null ? '—' : en.sin_intervencion + '%'}</b><small>${en.total} recibidas · ${en.por_resultado.revision_humana ?? 0} a revisión humana</small></div>
        <div class="kpi"><span>Respuestas leídas a la primera</span><b>${pr.lecturas ? pct(pr.lecturas_sin_repregunta, pr.lecturas) : '—'}</b><small>${pr.aclaraciones} repreguntas</small></div>
        <div class="kpi"><span>Lecturas correctas</span><b>${pr.lecturas_medidas ? pct(pr.lecturas_correctas, pr.lecturas_medidas) : '—'}</b><small>frente a la agenda real de las contrapartes simuladas</small></div>
        <div class="kpi"><span>Bitácora</span><b>${k.bitacora.integra ? 'Íntegra' : 'Alterada'}</b><small>${k.bitacora.filas} filas encadenadas · <a href="/api/bitacora/verificar" target="_blank">verificar</a></small></div>
      </div>
    </section>

    <section class="panel ancho">
      <h2>Agentes</h2>
      <p class="ayuda">Todos corren en el mismo arnés: solo usan sus herramientas, cada entrada se valida contra su esquema, hay tope de pasos y de gasto, y cada llamada queda en la traza con la versión del agente. Hoy el sistema trabaja en modo <b>${E.modo === 'llm' ? 'modelo (' + esc(E.modelo) + ')' : 'guion determinista (sin modelo)'}</b>.</p>
      <table class="tabla"><thead><tr><th>Agente</th><th>Modelo</th><th>Herramientas permitidas</th><th>Límites</th><th class="der">Llamadas</th></tr></thead><tbody>${filasAgentes}</tbody></table>
    </section>

    <section class="panel ancho">
      <h2>Entradas recibidas</h2>
      <p class="ayuda">Todo lo que llega (correo, WhatsApp, llamada, formulario) pasa por el normalizador y queda con la misma forma, con su confianza y sus validaciones. <a href="/telefono.html" target="_blank">Abrir el teléfono de prueba</a>.</p>
      ${filasEntradas ? `<table class="tabla"><thead><tr><th>Entrada</th><th>Remitente</th><th>Qué es</th><th class="der">Confianza</th><th>Qué se hizo</th></tr></thead><tbody>${filasEntradas}</tbody></table>` : '<p class="vacio">Aún no llega nada.</p>'}
    </section>

    <section class="panel">
      <h2>Cómo responde cada contacto</h2>
      ${filasContactos ? `<table class="tabla"><thead><tr><th>Contacto</th><th class="der">Respondió</th><th class="der">Tardó</th><th>Por dónde</th><th class="der">Fuera de plazo</th></tr></thead><tbody>${filasContactos}</tbody></table>` : '<p class="vacio">Aún no hay consultas.</p>'}
    </section>

    <section class="panel">
      <h2>Banco de escenarios</h2>
      <p class="ayuda">Pone al agente frente a mundos aleatorios (atrasos, agendas, alternativas y fallas) y compara cada resultado con una referencia que conoce toda la agenda real, cosa que el agente no sabe.</p>
      ${banco}
      <p style="margin-top:10px"><button class="btn" id="btn-banco" ${ev?.corriendo ? 'disabled' : ''}>Correr 100 escenarios</button></p>
    </section>

    <section class="panel">
      <h2>Provocar fallas</h2>
      <p class="ayuda">Activa una falla y entrega un correo en la vista Obra para ver cómo responde el sistema.</p>
      ${Object.entries(E.fallas_disponibles)
        .map(([f, texto]) => `<div class="falla"><span>${esc(texto)}${f === 'modelo_caido' && E.modo !== 'llm' ? ' <small>(solo aplica en modo LLM)</small>' : ''}</span><button class="interruptor ${E.fallas[f] ? 'on' : ''}" data-falla="${f}" aria-pressed="${E.fallas[f]}" aria-label="${esc(texto)}"></button></div>`)
        .join('')}
    </section>

    <section class="panel">
      <h2>Canales</h2>
      <p class="ayuda">Orden por contacto: se escala al siguiente si el envío falla o no hay respuesta. Tarifa de referencia por mensaje o minuto.</p>
      ${filasCanales ? `<table class="tabla"><thead><tr><th>Canal</th><th class="der">Intentos</th><th class="der">Respondidos</th><th class="der">Envíos fallidos</th><th class="der">Tarifa</th></tr></thead><tbody>${filasCanales}</tbody></table>` : '<p class="vacio">Aún no hay consultas.</p>'}
    </section>

    <section class="panel">
      <h2>Con qué se compara una decisión</h2>
      <table class="tabla"><tbody>
        <tr><td><b>Referencia calculada</b></td><td>El escenario de menor costo total (costo directo + multa) entre los simulados. Si el agente elige otro, se marca «Difiere» con el sobrecosto.</td></tr>
        <tr><td><b>Reglas del programa</b></td><td>Un verificador independiente revisa precedencias, llegada de materiales, disponibilidad y traslapes de cada plan.</td></tr>
        <tr><td><b>Decisión humana</b></td><td>Si el administrador aprueba tal cual, edita, elige otra alternativa o rechaza. Es la señal de si el agente decide como decidiría él.</td></tr>
        <tr><td><b>Banco de escenarios</b></td><td>Antes de usarlo en obra: el agente contra una referencia con información completa, en cientos de mundos.</td></tr>
      </tbody></table>
    </section>

    <section class="panel ancho">
      <h2>Qué pasa si algo falla</h2>
      <table class="tabla"><thead><tr><th>Si…</th><th>El sistema</th><th>El administrador ve</th></tr></thead>
      <tbody>${QUE_PASA_SI.map((f) => `<tr><td><b>${f[0]}</b></td><td>${f[1]}</td><td>${f[2]}</td></tr>`).join('')}</tbody></table>
    </section>`;
}

// ---- Sesión y seguridad ----
function dibujarSeguridad() {
  const s = E.seguridad ?? { modo: 'abierto', webhooks_protegidos: false, demo: true };
  const abierto = s.modo === 'abierto';
  $('#usuario').hidden = abierto;
  $('#usuario').innerHTML = abierto ? '' : `Sesión <b>${esc(s.usuario)}</b>`;
  $('#btn-salir').hidden = abierto;
  $('#btn-reiniciar').hidden = !s.demo;
  const avisos = [];
  if (abierto) avisos.push('Sin inicio de sesión: cualquiera que abra esta página puede aprobar propuestas. Configura Cloudflare Access o HOLGURA_ADMIN_CLAVE.');
  if (!s.webhooks_protegidos) avisos.push('Las entradas de correo y mensajes no exigen secreto (HOLGURA_WEBHOOK_SECRETO).');
  $('#aviso-seguridad').hidden = !avisos.length;
  $('#aviso-seguridad').textContent = avisos.join(' ');
}

async function pedirSesion() {
  const d = $('#sesion');
  if (d.open) return;
  let s = {};
  try {
    s = await (await fetch('/api/sesion')).json();
  } catch {
    // sin conexión: se muestra igual el formulario
  }
  if (s.modo === 'access') $('#sesion-ayuda').textContent = 'Esta página está protegida con Cloudflare Access. Recarga la página para volver a identificarte.';
  d.showModal();
}
$('#sesion').addEventListener('cancel', (e) => e.preventDefault()); // sin sesión no hay nada detrás

$('#form-sesion').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const r = await api('/api/sesion', { correo: f.correo.value, clave: f.clave.value });
  $('#errores-sesion').hidden = !r.error;
  $('#errores-sesion').textContent = r.error ?? '';
  if (r.error) return;
  f.reset();
  $('#sesion').close();
  conectar();
  cargar();
});

// ---- Actualización: SSE (Node) → WebSocket (Cloudflare) → sondeo ----
let ultimaCarga = 0;
let sondeo = false;
let fuente = null;
function conectar() {
  fuente?.close();
  let recibido = false;
  fuente = new EventSource('/api/eventos');
  fuente.onmessage = () => { recibido = true; sondeo = false; cargar(); };
  fuente.onerror = () => { if (!recibido) { fuente.close(); fuente = null; websocket(); } };
}
function websocket() {
  let abierto = false;
  try {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/eventos`);
    ws.onopen = () => { abierto = true; sondeo = false; };
    ws.onmessage = cargar;
    ws.onclose = () => { sondeo = true; if (abierto) setTimeout(websocket, 5000); };
  } catch {
    sondeo = true;
  }
}
// Respaldo: cada 4 s si no hay canal de eventos; cada 30 s de todos modos. Solo con la pestaña visible.
setInterval(() => {
  if (document.visibilityState === 'visible' && !$('#sesion').open && Date.now() - ultimaCarga > (sondeo ? 4000 : 30000)) cargar();
}, 2000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cargar(); });

// ---- Acciones ----
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.borrador;
  if (k) ediciones[k] = e.target.value;
});

$('#correo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (!f.texto.value.trim()) return alert('Escribe o pega el correo del proveedor.');
  if (await accion('/api/entrada/correo', { de: f.dataset.de ?? '', asunto: f.asunto.value, texto: f.texto.value })) {
    f.reset();
    casoActivo = null;
    pestana = 'mensajes';
    document.activeElement?.blur();
  }
  cargar();
});

$('#form-datos').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const leer = (i) => i.files[0].text();
  const caja = $('#errores-datos');
  const r = await api('/api/importar', { nombre: f.nombre.value, hoy: f.hoy.value || undefined, programa: await leer(f.programa), ordenes: await leer(f.ordenes), contactos: await leer(f.contactos) });
  caja.hidden = !r.error;
  caja.textContent = r.error ?? '';
  if (!r.error) {
    $('#datos').close();
    f.reset();
    casoActivo = null;
    cargar();
  }
});

document.addEventListener('click', async (e) => {
  const ir = e.target.closest('[data-ir]');
  if (ir) { e.preventDefault(); casoActivo = ir.dataset.ir; vista = 'obra'; return dibujar(); }
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.cerrar) return $('#' + d.cerrar).close();
  if (b.form) return; // los botones de formulario se manejan en su propio submit
  if (d.tab) { pestana = d.tab; return dibujarLateral(); }
  if (d.vista) { vista = d.vista; return dibujar(); }
  if (d.caso) { casoActivo = d.caso; return dibujar(); }
  if (d.cerrar) return $('#' + d.cerrar).close();
  if (d.ejemplo) {
    const c = E.correos_demo.find((x) => x.id === d.ejemplo);
    const f = $('#correo');
    f.asunto.value = c.asunto;
    f.texto.value = c.texto;
    f.dataset.de = c.de;
    return;
  }
  if (d.alternativa) {
    Object.keys(ediciones).filter((k) => k.startsWith(casoActivo + ':')).forEach((k) => delete ediciones[k]);
    await accion(`/api/casos/${casoActivo}/alternativa`, { escenario: d.alternativa });
  } else if (d.aprobar) {
    const mensajes = Object.entries(ediciones).filter(([k]) => k.startsWith(d.aprobar + ':')).map(([k, texto]) => ({ contacto: k.split(':')[1], texto }));
    await accion(`/api/casos/${d.aprobar}/aprobar`, { mensajes });
  } else if (d.rechazar) {
    const motivo = prompt('¿Por qué rechazas la propuesta? Queda en la bitácora.');
    if (motivo !== null) {
      const opciones = Object.keys(E.motivos_rechazo ?? { otro: '' });
      const categoria = (prompt(`Tipo de motivo (${opciones.join(', ')}):`, 'otro') ?? 'otro').trim().toLowerCase();
      await accion(`/api/casos/${d.rechazar}/rechazar`, { motivo, categoria: opciones.includes(categoria) ? categoria : 'otro' });
    }
  } else if (d.ajuste) {
    await accion(`/api/casos/${d.ajuste}/ajuste`, { texto: $('#ajuste').value });
  } else if (d.reanalizar) {
    await accion(`/api/casos/${d.reanalizar}/reanalizar`);
  } else if (d.reenviar) {
    await accion(`/api/casos/${d.reenviar}/reenviar`);
  } else if (d.falla) {
    await accion('/api/fallas', { clave: d.falla, activa: !E.fallas[d.falla] });
  } else if (b.id === 'btn-banco') {
    await accion('/api/evaluacion', { n: 100 });
  } else if (b.id === 'btn-pausa') {
    await accion('/api/pausa', { pausado: !E.pausado });
  } else if (b.id === 'btn-reiniciar') {
    if (confirm('¿Volver a los datos de demostración? Se borran los casos y los datos cargados.')) {
      Object.keys(ediciones).forEach((k) => delete ediciones[k]);
      await accion('/api/reiniciar');
    }
  } else if (b.id === 'btn-salir') {
    await fetch('/api/sesion', { method: 'DELETE' });
    if (E?.seguridad?.via === 'access') return void (location.href = '/cdn-cgi/access/logout');
    E = null;
    return pedirSesion();
  } else if (b.id === 'btn-ficha') {
    return $('#ficha').showModal();
  } else if (b.id === 'btn-datos') {
    $('#errores-datos').hidden = true;
    return $('#datos').showModal();
  } else return;
  cargar();
});

conectar();
cargar();
