const $ = (s) => document.querySelector(s);
const uf = (v, d = 1) => v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
const ufFina = (v) => uf(v, v < 10 ? 2 : 0);
const ufCaso = (v) => uf(v, v < 10 ? 1 : 0);
const pesos = (v) => '$' + (Math.round(v / 1000) * 1000).toLocaleString('es-CL');
const sinTilde = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fechaLarga = (f) => new Date(f + 'T12:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });

// Crea un elemento; los textos entran como texto, nunca como HTML
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v != null) e.setAttribute(k, v);
  }
  e.append(...hijos.filter((h) => h != null));
  return e;
}

const CONCEPTO = {
  'Daño material': { color: 'var(--material)', detalle: 'reparar lo dañado' },
  'Daño moral': { color: 'var(--moral)', detalle: 'por la angustia y las molestias' },
  'Total sin desglose': { color: 'var(--total)', detalle: 'la fuente no separa' },
};
const IVA = 0.19;
const ESCALA = [0, 5.5]; // potencias de 10 en UF: de 1 a unos 300.000
const posicion = (v) => ((Math.log10(v) - ESCALA[0]) / (ESCALA[1] - ESCALA[0])) * 100;

iniciar().catch((e) => {
  $('#error').hidden = false;
  $('#error').textContent = 'No se pudieron cargar los datos. Abre la página con "python servir.py", no con doble clic. (' + e.message + ')';
});

async function iniciar() {
  const leer = async (n) => {
    const r = await fetch(`datos/${n}.json`);
    if (!r.ok) throw new Error(`falta datos/${n}.json`);
    return r.json();
  };
  const [meta, precios, catalogo, casos, fuentes] = await Promise.all(['meta', 'precios', 'catalogo', 'casos', 'fuentes'].map(leer));
  comparacion(meta, catalogo);
  estimador(meta, precios, catalogo);
  juicios(casos);
  tablaPrecios(precios, catalogo);
  pie(meta, precios, casos, fuentes);
}

const directo = (falla, precio) => falla.partidas.reduce((s, p) => s + p.cantidad * precio(p), 0);

function mediana(v) {
  const o = [...v].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

function comparacion(meta, catalogo) {
  const costos = catalogo.map((f) => directo(f, (p) => p.mediana_uf));
  const { material_vivienda: mat, moral_persona: moral } = meta.resumen;
  const dato = (titulo, v, bajo, dec) => el('div', {}, el('p', {}, titulo), el('strong', {}, `${uf(v, dec)} UF`), el('small', {}, `≈ ${pesos(v * meta.uf)}`), el('small', {}, bajo));
  $('#comparacion').append(
    dato('Reparar una falla típica', mediana(costos), `Mediana de ${costos.length} fallas, de ${uf(Math.min(...costos))} a ${uf(Math.max(...costos))} UF. Costo directo, sin visita, gastos ni IVA.`, 1),
    dato('Daño material en juicio, por vivienda', mat.mediana, `Mediana de ${mat.n} casos, de ${ufCaso(mat.min)} a ${ufCaso(mat.max)} UF. Suelen reunir varias fallas o daños graves.`, 0),
    dato('Daño moral en juicio, por persona', moral.mediana, `Mediana de ${moral.n} casos, de ${ufCaso(moral.min)} a ${ufCaso(moral.max)} UF. Se suma al daño material.`, 0),
  );
}

function llenarRegiones(select, regiones) {
  for (const r of regiones) select.append(el('option', { value: r.region }, r.region));
  select.value = 'Metropolitana';
}

function estimador(meta, precios, catalogo) {
  const region = $('#region'), zona = $('#zona');
  const cantidades = { 'fisura-yeso': 2, 'ceramica-piso': 1 };
  llenarRegiones(region, precios.regiones);

  const filas = catalogo.map((f) => {
    const celda = el('td', { class: 'n', 'data-t': 'Costo directo (UF)' });
    const lista = el('ul');
    const entrada = el('input', {
      type: 'number', min: 0, step: 1, value: cantidades[f.id] || 0, 'aria-label': `Cantidad: ${f.nombre}`,
      oninput: (e) => { cantidades[f.id] = Math.max(0, Number(e.target.value) || 0); calcular(); },
    });
    const regiones = precios.regiones.map((r) => r.region).filter((r) => f.partidas.every((p) => p.precios[r]));
    const porRegion = regiones.map((r) => directo(f, (p) => p.precios[r]));
    const fila = el('tr', {},
      el('td', {}, f.nombre, el('details', {}, el('summary', {}, `${f.especialidad}: ver partidas`), lista, f.nota && el('small', {}, f.nota))),
      el('td', { 'data-t': 'Garantía' }, `${f.garantia_anios} años`), celda,
      el('td', { class: 'n', 'data-t': 'Entre regiones (UF)' }, `${ufFina(Math.min(...porRegion))} a ${ufFina(Math.max(...porRegion))}`), el('td', { class: 'n', 'data-t': 'Cantidad' }, entrada));
    $('#fallas tbody').append(fila);
    return { f, celda, lista, fila };
  });

  function cambiarRegion() {
    const r = precios.regiones.find((x) => x.region === region.value);
    const recargos = r.recargos_zona.length ? r.recargos_zona : [0];
    zona.replaceChildren(...recargos.map((z, i) => el('option', { value: z }, recargos.length === 1 ? 'Única' : `Zona ${i + 1} (+${uf(z * 100, 0)}%)`)));
    const vieja = r.anio < new Date(meta.generado).getFullYear();
    $('#aviso-region').hidden = !vieja;
    $('#aviso-region').textContent = `La última tabla publicada para ${r.region} es de ${r.anio}.`;
    calcular();
  }

  function calcular() {
    const factor = 1 + Number(zona.value);
    let suma = 0, estimadas = 0;
    const oficios = new Set();
    for (const { f, celda, lista, fila } of filas) {
      let faltan = false;
      const precio = (p) => { const v = p.precios[region.value]; if (v == null) faltan = true; return (v ?? p.mediana_uf) * factor; };
      const costo = directo(f, precio);
      celda.textContent = ufFina(costo) + (faltan ? ' *' : '');
      lista.replaceChildren(...f.partidas.map((p) => el('li', {}, `${p.descripcion}: ${p.cantidad} ${p.unidad} × ${ufFina(precio(p))} UF${p.precios[region.value] == null ? ' (mediana nacional, la región no lo publica)' : ''}`)));
      const n = cantidades[f.id] || 0;
      fila.classList.toggle('activa', n > 0);
      if (n) { suma += n * costo; f.especialidad.split(' y ').forEach((o) => oficios.add(o.toLowerCase())); if (faltan) estimadas++; }
    }
    const visitas = oficios.size * Math.max(0, Number($('#visita').value) || 0);
    const pct = Math.max(0, Number($('#ggu').value) || 0) / 100;
    const gastos = (suma + visitas) * pct, neto = suma + visitas + gastos, total = neto * (1 + IVA);
    const linea = (t, v, c = '') => [el('dt', { class: c }, t), el('dd', { class: c }, `${uf(v, 2)} UF`)];
    $('#total').replaceChildren(
      el('dl', {}, ...linea('Costo directo', suma), ...linea(`Visitas (${oficios.size})`, visitas), ...linea(`Gastos y utilidad (${uf(pct * 100, 0)}%)`, gastos), ...linea('IVA (19%)', neto * IVA), ...linea('Total', total, 'final')),
      el('p', {}, `≈ ${pesos(total * meta.uf)} con la UF del ${fechaLarga(meta.fecha_uf)}.`),
      el('p', {}, 'Cuenta una visita por oficio. Las 1,6 UF por visita y las cantidades de cada partida son supuestos del equipo, no datos de una fuente.'),
      estimadas ? el('p', {}, '* Usa la mediana nacional porque la región no publica alguna partida.') : '');
  }
  region.addEventListener('change', cambiarRegion);
  for (const s of ['#zona', '#visita', '#ggu']) $(s).addEventListener('input', calcular);
  cambiarRegion();
}

function juicios(casos) {
  for (const d of [...new Set(casos.map((c) => c.defecto))].sort()) $('#defecto').append(el('option', { value: d }, d));
  $('#leyenda').append(...Object.entries(CONCEPTO).map(([n, c]) => el('li', {}, el('i', { style: `background:${c.color}` }), `${n}: ${c.detalle}`)));
  for (const p of [0, 1, 2, 3, 4, 5]) $('#eje').append(el('span', { style: `left:${posicion(10 ** p)}%` }, (10 ** p).toLocaleString('es-CL') + (p ? '' : ' UF')));

  const globo = $('#globo');
  const mostrar = (m) => (e) => {
    const r = e.target.getBoundingClientRect();
    globo.replaceChildren(el('strong', {}, `${ufCaso(m.uf)} UF`), `${m.concepto} por ${m.por}. `, m.n > 1 ? `Mediana de ${m.n}, de ${ufCaso(m.min_uf)} a ${ufCaso(m.max_uf)} UF.` : `En la fuente: ${m.literal}.`);
    globo.hidden = false;
    globo.style.left = Math.min(innerWidth - globo.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - globo.offsetWidth / 2)) + 'px';
    globo.style.top = (r.top > globo.offsetHeight + 8 ? r.top - globo.offsetHeight - 4 : r.bottom + 4) + 'px';
  };
  const ocultar = () => { globo.hidden = true; };
  addEventListener('scroll', ocultar, { passive: true });

  function pintar() {
    const vis = casos.filter((c) => (!$('#tipo').value || c.tipo === $('#tipo').value) && (!$('#defecto').value || c.defecto === $('#defecto').value));
    $('#sin-casos').hidden = vis.length > 0;
    $('#casos tbody').replaceChildren(...vis.map((c) => {
      const pista = el('span', { class: 'pista' });
      for (const m of c.montos) {
        // Los puntos que caerían encima de otro se separan en vertical
        const juntos = c.montos.filter((o) => Math.abs(posicion(o.uf) - posicion(m.uf)) < 4);
        const alto = juntos.length > 1 ? `height:13px;margin-top:${(juntos.indexOf(m) - (juntos.length - 1) / 2) * 13}px;` : '';
        const color = `--c:${CONCEPTO[m.concepto].color};`;
        if (m.n > 1) pista.append(el('span', { class: 'rango', style: `${color}left:${posicion(m.min_uf)}%;width:${posicion(m.max_uf) - posicion(m.min_uf)}%` }));
        pista.append(el('button', { type: 'button', class: 'marca', style: `${color}${alto}left:${posicion(m.uf)}%`, 'aria-label': `${m.concepto}, ${ufCaso(m.uf)} UF por ${m.por}`, onmouseenter: mostrar(m), onfocus: mostrar(m), onmouseleave: ocultar, onblur: ocultar }));
      }
      const donde = [c.tribunal, c.rol && `rol ${c.rol}`, c.comuna].filter(Boolean).join(', ');
      return el('tr', {},
        el('td', {}, el('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.titulo), el('small', {}, `${fechaLarga(c.fecha)}. ${donde}.`), c.nota && el('small', {}, c.nota)),
        el('td', { class: 'pista-col' }, c.montos.length ? pista : el('small', {}, c.resultado === 'Rechazo' ? 'Demanda rechazada' : 'Condena sin monto fijado')),
        el('td', { class: 'n' }, ...c.montos.map((m) => el('div', {}, ufCaso(m.uf), el('small', {}, `${m.concepto.replace(' sin desglose', '').toLowerCase()}, ${m.por}`)))));
    }));
  }
  $('#tipo').addEventListener('change', pintar);
  $('#defecto').addEventListener('change', pintar);
  pintar();
}

function tablaPrecios({ regiones, partidas: todas }, catalogo) {
  // Primero lo que usa el estimador; al final el kit de emergencia (A 01)
  const usadas = new Set(catalogo.flatMap((f) => f.partidas.map((p) => p.codigo)));
  const orden = (p) => (usadas.has(p.codigo) ? 0 : p.codigo.startsWith('A 01') ? 2 : 1);
  const partidas = [...todas].sort((a, b) => orden(a) - orden(b));
  const region = $('#region2');
  let limite = 25;
  llenarRegiones(region, regiones);
  $('#precios-bajada').textContent = `${partidas.length} partidas que aparecen en al menos 5 regiones. Incluyen material y mano de obra; no incluyen gastos generales, utilidad ni IVA, según las resoluciones de Antofagasta y Aysén.`;
  const indice = partidas.map((p) => sinTilde(`${p.descripcion} ${p.seccion}`));
  function pintar() {
    const palabras = sinTilde($('#buscar').value).split(/\s+/).filter(Boolean);
    const vis = partidas.filter((_, i) => palabras.every((w) => indice[i].includes(w)));
    $('#col-region').textContent = `${region.value} (UF)`;
    $('#partidas tbody').replaceChildren(...vis.slice(0, limite).map((p) => el('tr', {},
      el('td', {}, p.descripcion, el('small', {}, `${p.codigo}. ${p.regiones} regiones.${p.nombres_distintos ? ' El nombre varía entre regiones.' : ''}`)),
      el('td', { 'data-t': 'Unidad' }, p.unidad), ...[[region.value, p.precios[region.value]], ['Mediana', p.mediana_uf], ['Mínimo', p.min_uf], ['Máximo', p.max_uf]].map(([t, v]) => el('td', { class: 'n', 'data-t': `${t} (UF)` }, v == null ? 'sin dato' : uf(v, 3))))));
    $('#conteo').textContent = vis.length ? `${Math.min(limite, vis.length)} de ${vis.length}` : 'Ninguna partida coincide. Prueba con otra palabra.';
    $('#mas').hidden = vis.length <= limite;
  }
  $('#buscar').addEventListener('input', () => { limite = 25; pintar(); });
  region.addEventListener('change', pintar);
  $('#mas').addEventListener('click', () => { limite += 50; pintar(); });
  pintar();
}

function pie(meta, { regiones }, casos, fuentes) {
  $('#tabla-fuentes tbody').append(...fuentes.map((f) => el('tr', {},
    el('td', {}, f.url ? el('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.nombre) : f.nombre), el('td', {}, f.dato), el('td', {}, f.estado), el('td', {}, f.motivo))));
  const q = meta.calidad, viejas = regiones.filter((r) => r.anio < 2026).map((r) => `${r.region} (${r.anio})`);
  const montos = casos.reduce((s, c) => s + c.montos.reduce((t, m) => t + m.n, 0), 0);
  $('#depuracion').append(...[
    `Se leyeron ${q.filas_leidas.toLocaleString('es-CL')} filas de ${regiones.length} planillas regionales y se unificaron los formatos de número.`,
    `Se quitaron ${q.repetidas} filas repetidas dentro de una misma región.`,
    `Se separaron ${q.atipicos.length} precios que se alejan más de 5 veces de la mediana nacional.`,
    `Quedaron fuera ${q.menos_de_5_regiones.toLocaleString('es-CL')} partidas publicadas por menos de 5 regiones.`,
    `No hay tabla 2026 para ${viejas.join(', ')}: se usa la última publicada.`,
    `Cada uno de los ${montos} montos de juicios se comparó con el texto de la fuente. No se publican nombres de demandantes ni de empresas.`,
    `Datos generados el ${fechaLarga(meta.generado.slice(0, 10))}.`,
  ].map((t) => el('li', {}, t)));
}
