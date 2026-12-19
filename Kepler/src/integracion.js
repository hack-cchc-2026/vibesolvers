// Entrada y salida de datos con las herramientas que la empresa ya usa.
//
//   Programa de obra  -> XML de MS Project ("Guardar como XML", formato MSPDI) o CSV de Excel.
//   Órdenes de compra -> CSV exportado desde iConstruye o el ERP.
//   Contactos         -> CSV con teléfono, correo y orden de canales.
//   Aviso de atraso   -> el correo del proveedor, tal como llega.
//   Salida            -> el programa reprogramado vuelve como CSV o XML de MS Project.

import { difHabiles, alinear, sumarHabiles } from './fechas.js';
import { programar, llegadasDe } from './motor.js';

const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12, ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };
const p2 = (n) => String(n).padStart(2, '0');
const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function armar(a, m, d) {
  const iso = `${a}-${p2(m)}-${p2(d)}`;
  const f = new Date(iso + 'T00:00:00Z');
  return f.getUTCMonth() + 1 === Number(m) && f.getUTCDate() === Number(d) ? iso : null;
}

/** Fechas mencionadas en un texto, con su posición. Sin año, se asume el de `hoy` (o el siguiente si ya pasó). */
export function fechasEn(texto, hoy) {
  const t = sinTildes(texto.toLowerCase());
  const out = [];
  const anio = (m, d, a) => {
    if (a) return Number(a);
    const y = Number(hoy.slice(0, 4));
    return armar(y, m, d) && armar(y, m, d) < hoy ? y + 1 : y;
  };
  for (const x of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) out.push({ i: x.index, fecha: armar(x[1], x[2], x[3]) });
  for (const x of t.matchAll(/(?<![\d/-])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?(?![\d/-])/g)) out.push({ i: x.index, fecha: armar(anio(x[2], x[1], x[3]), x[2], x[1]) });
  for (const x of t.matchAll(/\b(\d{1,2})\s+(?:de\s+)?([a-z]{3,10})(?:\s+(?:de|del)\s+(\d{4}))?/g)) {
    const m = MESES[x[2]];
    if (m) out.push({ i: x.index, fecha: armar(anio(m, x[1], x[3]), m, x[1]) });
  }
  return out.filter((f) => f.fecha).sort((a, b) => a.i - b.i);
}

export const leerFecha = (texto, hoy) => fechasEn(String(texto ?? ''), hoy)[0]?.fecha ?? null;

/** Lee el correo de un proveedor: qué orden de compra se atrasa y cuál es la nueva fecha. */
export function leerCorreoProveedor({ asunto = '', texto = '' }, ordenes, hoy) {
  const todo = `${asunto}\n${texto}`;
  const plano = sinTildes(todo.toLowerCase());
  const oc = ordenes.find((o) => {
    const num = o.id.replace(/\D/g, '');
    return plano.includes(o.id.toLowerCase()) || (num && new RegExp(`\\b(oc|orden(?: de compra)?)\\W{0,3}(n\\W{0,2})?${num}\\b`).test(plano));
  });
  if (!oc) return { error: 'No se reconoció ninguna orden de compra vigente en el correo.' };
  const fechas = fechasEn(todo, hoy);
  if (!fechas.length) return { error: `El correo menciona la ${oc.id}, pero no se encontró una fecha.` };
  const clave = plano.search(/nueva fecha|se entregar|llegar[a ]|reprogramad|nueva entrega|fecha de entrega|despachar/);
  const fecha = (clave >= 0 && fechas.find((f) => f.i > clave)?.fecha) || fechas.map((f) => f.fecha).sort().at(-1);
  return { oc: oc.id, fecha };
}

export const plano = (t) => sinTildes(String(t ?? '').toLowerCase());

/** Rangos "del 12 al 20 de enero" mencionados en un texto, con su posición en el texto sin tildes. */
export function rangosEn(texto, hoy) {
  const t = plano(texto);
  const out = [];
  for (const x of t.matchAll(/(?:del?|desde el)\s+(?:[a-z]{3}\s+)?(\d{1,2})(?:\s+(?:de\s+)?([a-z]{3,10}))?\s+(?:al|hasta el)\s+(?:[a-z]{3}\s+)?(\d{1,2})\s+(?:de\s+)?([a-z]{3,10})/g)) {
    const mf = MESES[x[4]];
    const mi = MESES[x[2]] ?? mf;
    if (!mf) continue;
    const hasta = fechasEn(`${x[3]} de ${x[4]}`, hoy)[0]?.fecha;
    const desde = hasta && armar(mi > mf ? Number(hasta.slice(0, 4)) - 1 : hasta.slice(0, 4), mi, x[1]);
    if (desde && hasta && desde <= hasta) out.push({ desde, hasta, i: x.index, f: x.index + x[0].length });
  }
  return out;
}

/**
 * Lee una respuesta de disponibilidad en texto libre (solo rangos y sí/no).
 * La lectura completa, con días sueltos, condiciones y confianza, está en src/interprete.js.
 * @returns períodos sin disponibilidad, [] si está disponible, o null si no se entiende.
 */
export function leerBloqueos(texto, hoy) {
  const t = plano(texto).trim();
  if (t === '1') return []; // llamada: "marque 1 si tiene disponibilidad en todo el período"
  const bloqueos = rangosEn(texto, hoy).map(({ desde, hasta }) => ({ desde, hasta }));
  if (bloqueos.length) return bloqueos;
  if (/\bno\b|imposible|complicad|ocupad/.test(t)) return null; // dice que no, pero sin fechas legibles
  if (/\bsi\b|disponib|confirm|sin problema|podemos|\bok\b|de acuerdo|dale/.test(t)) return [];
  return null;
}

// ---------- CSV ----------

export function leerCsv(texto) {
  const limpio = String(texto).replace(/^\uFEFF/, '');
  const sep = (limpio.split('\n')[0].match(/;/g)?.length ?? 0) > (limpio.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas = [];
  let campo = '';
  let fila = [];
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some((x) => x.trim())) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x.trim())) filas.push(fila);
  if (filas.length < 2) throw new Error('El archivo no tiene filas de datos.');
  const cab = filas[0].map((h) => sinTildes(h.trim().toLowerCase()).replace(/\s+/g, '_'));
  return filas.slice(1).map((f, n) => ({ _linea: n + 2, ...Object.fromEntries(cab.map((h, i) => [h, (f[i] ?? '').trim()])) }));
}

const celda = (v) => (/[",;\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
const aCsv = (cab, filas) => '\uFEFF' + [cab, ...filas].map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n';
const lista = (v) => String(v ?? '').split(/[\s|]+/).filter(Boolean);

export const programaCsv = (e) =>
  aCsv(
    ['id', 'nombre', 'subcontratista', 'inicio', 'fin', 'predecesoras', 'estado', 'tipo', 'contractual'],
    e.actividades.map((a) => [a.id, a.nombre, a.sub ?? '', a.inicio, a.fin, a.preds.join(' '), a.estado, a.tipo ?? 'actividad', a.contractual ?? '']),
  );

export const ordenesCsv = (e) =>
  aCsv(
    ['oc', 'material', 'proveedor', 'lote', 'descripcion', 'fecha_comprometida', 'fecha_entrega', 'actividades'],
    e.ordenes.flatMap((o) =>
      o.lotes.map((l) => [o.id, o.material, o.proveedor, l.id, l.descripcion, l.comprometida, l.eta, e.actividades.filter((a) => a.material?.oc === o.id && a.material.lote === l.id).map((a) => a.id).join(' ')]),
    ),
  );

export const contactosCsv = (e) =>
  aCsv(['id', 'tipo', 'nombre', 'rubro', 'telefono', 'correo', 'canales'], e.contactos.map((c) => [c.id, c.tipo, c.nombre, c.rubro, c.telefono, c.correo, c.canales.join(' ')]));

// ---------- XML de MS Project (MSPDI) ----------

const etiqueta = (bloque, nombre) => bloque.match(new RegExp(`<${nombre}>([\\s\\S]*?)</${nombre}>`))?.[1]?.trim() ?? '';
const bloques = (xml, nombre) => xml.match(new RegExp(`<${nombre}>[\\s\\S]*?</${nombre}>`, 'g')) ?? [];
const deXml = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const aXml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Convierte un XML de MS Project en filas de programa (mismo formato que el CSV). */
export function leerMsProject(xml) {
  if (!/<Project[\s>]/.test(xml) || !/<Tasks>/.test(xml)) throw new Error('El archivo no parece un XML de MS Project (falta <Project> o <Tasks>).');
  const recursos = Object.fromEntries(bloques(etiqueta(xml, 'Resources'), 'Resource').map((r) => [etiqueta(r, 'UID'), deXml(etiqueta(r, 'Name'))]));
  const asignado = {};
  for (const a of bloques(etiqueta(xml, 'Assignments'), 'Assignment')) {
    const nombre = recursos[etiqueta(a, 'ResourceUID')];
    if (nombre) asignado[etiqueta(a, 'TaskUID')] ??= nombre;
  }
  return bloques(etiqueta(xml, 'Tasks'), 'Task')
    .filter((t) => etiqueta(t, 'UID') !== '0' && etiqueta(t, 'Summary') !== '1' && etiqueta(t, 'Name'))
    .map((t, n) => {
      const uid = etiqueta(t, 'UID');
      const avance = Number(etiqueta(t, 'PercentComplete') || 0);
      const esHito = etiqueta(t, 'Milestone') === '1';
      return {
        _linea: n + 1,
        id: uid,
        nombre: deXml(etiqueta(t, 'Name')),
        subcontratista: asignado[uid] ?? '',
        inicio: etiqueta(t, 'Start').slice(0, 10),
        fin: etiqueta(t, 'Finish').slice(0, 10),
        predecesoras: bloques(t, 'PredecessorLink').map((p) => etiqueta(p, 'PredecessorUID')).join(' '),
        estado: avance >= 100 ? 'terminada' : avance > 0 ? 'en_curso' : 'pendiente',
        tipo: esHito ? 'hito' : 'actividad',
        contractual: etiqueta(t, 'Deadline').slice(0, 10),
      };
    });
}

/** Programa vigente como XML de MS Project, para abrirlo de vuelta en Project. */
export function programaMsProject(e) {
  const subs = [...new Set(e.actividades.map((a) => a.sub).filter(Boolean))];
  const uid = Object.fromEntries(e.actividades.map((a, i) => [a.id, i + 1]));
  const nombre = (id) => e.contactos.find((c) => c.id === id)?.nombre ?? id;
  const tareas = e.actividades.map(
    (a) => `<Task><UID>${uid[a.id]}</UID><ID>${uid[a.id]}</ID><Name>${aXml(a.nombre)}</Name><Start>${a.inicio}T08:00:00</Start><Finish>${a.fin}T18:00:00</Finish>` +
      `<Milestone>${a.tipo === 'hito' ? 1 : 0}</Milestone><Summary>0</Summary><PercentComplete>${a.estado === 'terminada' ? 100 : a.estado === 'en_curso' ? 50 : 0}</PercentComplete>` +
      (a.contractual ? `<Deadline>${a.contractual}T18:00:00</Deadline>` : '') +
      a.preds.map((p) => `<PredecessorLink><PredecessorUID>${uid[p]}</PredecessorUID><Type>1</Type></PredecessorLink>`).join('') + `</Task>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Project xmlns="http://schemas.microsoft.com/project"><Name>${aXml(e.obra.nombre)}</Name>\n<Tasks>\n${tareas.join('\n')}\n</Tasks>\n<Resources>\n${subs
    .map((s, i) => `<Resource><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${aXml(nombre(s))}</Name></Resource>`)
    .join('\n')}\n</Resources>\n<Assignments>\n${e.actividades
    .filter((a) => a.sub)
    .map((a, i) => `<Assignment><UID>${i + 1}</UID><TaskUID>${uid[a.id]}</TaskUID><ResourceUID>${subs.indexOf(a.sub) + 1}</ResourceUID></Assignment>`)
    .join('\n')}\n</Assignments>\n</Project>\n`;
}

// ---------- Carga de los datos de una obra ----------

const slug = (t) => sinTildes(String(t).toLowerCase()).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const CANALES_VALIDOS = ['whatsapp', 'correo', 'llamada'];

/**
 * Arma los datos de una obra a partir de los archivos de la empresa. Valida todo antes de
 * aceptar: un programa inconsistente se rechaza con el motivo y la línea.
 */
export function cargarObra({ programa, ordenes, contactos, nombre, hoy }) {
  const errores = [];
  const fallo = (archivo, fila, texto) => errores.push(`${archivo}${fila?._linea ? `, línea ${fila._linea}` : ''}: ${texto}`);
  const ref = alinear(hoy ?? new Date().toISOString().slice(0, 10));

  const cts = leerCsv(contactos).map((f) => {
    const canales = lista(f.canales || 'whatsapp correo llamada').map((c) => c.toLowerCase());
    if (!f.nombre) fallo('Contactos', f, 'falta el nombre');
    if (!['proveedor', 'subcontratista', 'interno'].includes(f.tipo)) fallo('Contactos', f, `tipo "${f.tipo}" no válido (proveedor, subcontratista o interno)`);
    for (const c of canales) if (!CANALES_VALIDOS.includes(c)) fallo('Contactos', f, `canal "${c}" no válido`);
    if (canales.some((c) => c !== 'correo') && !f.telefono) fallo('Contactos', f, 'falta el teléfono para WhatsApp o llamada');
    if (canales.includes('correo') && !f.correo) fallo('Contactos', f, 'falta el correo');
    return { id: f.id || `${f.tipo.slice(0, 3)}_${slug(f.nombre)}`, tipo: f.tipo, nombre: f.nombre, rubro: f.rubro ?? '', telefono: f.telefono ?? '', correo: f.correo ?? '', canales };
  });
  const porNombre = (v) => cts.find((c) => c.id === v || slug(c.nombre) === slug(v));

  const filasProg = /^\s*</.test(programa) ? leerMsProject(programa) : leerCsv(programa);
  const actividades = filasProg.map((f) => {
    const inicio = leerFecha(f.inicio, '1900-01-01');
    const fin = leerFecha(f.fin, '1900-01-01');
    const tipo = f.tipo === 'hito' ? 'hito' : undefined;
    if (!f.id || !f.nombre) fallo('Programa', f, 'falta id o nombre');
    if (!inicio || !fin || inicio > fin) fallo('Programa', f, `fechas no válidas (${f.inicio} a ${f.fin})`);
    const sub = tipo ? null : porNombre(f.subcontratista);
    if (!tipo && !sub) fallo('Programa', f, `el subcontratista "${f.subcontratista}" no está en Contactos`);
    const contractual = tipo ? leerFecha(f.contractual, '1900-01-01') ?? fin : undefined;
    return {
      id: f.id, nombre: f.nombre, sub: sub?.id ?? null, inicio, fin, preds: lista(f.predecesoras),
      dur: tipo ? 0 : inicio && fin ? difHabiles(inicio, fin) + 1 : 1,
      estado: ['terminada', 'en_curso'].includes(f.estado) ? f.estado : 'pendiente',
      ...(tipo ? { tipo, contractual } : {}),
    };
  });
  const ids = new Set(actividades.map((a) => a.id));
  if (ids.size !== actividades.length) fallo('Programa', null, 'hay identificadores de actividad repetidos');
  for (const a of actividades) for (const p of a.preds) if (!ids.has(p)) fallo('Programa', null, `"${a.id}" depende de "${p}", que no existe`);

  const ocs = [];
  for (const f of leerCsv(ordenes)) {
    const comprometida = leerFecha(f.fecha_comprometida, '1900-01-01');
    const eta = leerFecha(f.fecha_entrega || f.fecha_comprometida, '1900-01-01');
    const prov = porNombre(f.proveedor);
    if (!f.oc) fallo('Órdenes de compra', f, 'falta el número de orden');
    if (!comprometida) fallo('Órdenes de compra', f, `fecha comprometida no válida (${f.fecha_comprometida})`);
    if (!prov) fallo('Órdenes de compra', f, `el proveedor "${f.proveedor}" no está en Contactos`);
    const lote = f.lote || 'L1';
    let oc = ocs.find((o) => o.id === f.oc);
    if (!oc) ocs.push((oc = { id: f.oc, material: f.material, critico: true, proveedor: prov?.id, lotes: [] }));
    oc.lotes.push({ id: lote, descripcion: f.descripcion || f.material, comprometida, eta });
    for (const id of lista(f.actividades)) {
      const a = actividades.find((x) => x.id === id);
      if (!a) fallo('Órdenes de compra', f, `la actividad "${id}" no existe en el programa`);
      else a.material = { oc: f.oc, lote };
    }
  }

  if (!errores.length) {
    try {
      programar({ actividades, llegadas: llegadasDe(ocs), hoy: ref });
    } catch (e) {
      errores.push(`Programa: ${e.message}`);
    }
  }
  if (errores.length) {
    const e = new Error(`No se cargaron los datos. ${errores.length === 1 ? 'Hay un problema' : `Hay ${errores.length} problemas`}:\n• ${errores.slice(0, 12).join('\n• ')}`);
    e.errores = errores;
    throw e;
  }
  return {
    hoy: ref,
    origen: `Archivos de la empresa (${/^\s*</.test(programa) ? 'XML de MS Project' : 'CSV'}), cargados el ${new Date().toLocaleDateString('es-CL')}`,
    obra: { nombre: nombre || 'Obra importada', constructora: '', descripcion: `${actividades.length} actividades · ${ocs.length} órdenes de compra`, administrador: 'Administrador de obra', uf_referencial: 40000, multa_uf_dia: 20 },
    contactos: cts,
    ordenes: ocs,
    actividades,
  };
}

export const ventanaConsulta = (hoy) => sumarHabiles(hoy, 60);
