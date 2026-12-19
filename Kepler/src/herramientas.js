// Herramientas del agente. Son las mismas en modo LLM y en modo guion.
// Cada una devuelve { datos, resumen, detalle? }: `datos` vuelve al agente, `resumen` va a la
// bitácora y `detalle` a la traza del caso.
//
// A propósito NO existe una herramienta para comunicar la reprogramación ni para cambiar
// el programa: eso lo ejecuta el sistema solo cuando el administrador aprueba (ver aprobar()).

import { estado, contacto, nombreDe, registrar, notificar } from './estado.js';
import { programar as programarObra, cambios, llegadasDe, holguras, verificarPlan, REGLAS_PLAN } from './motor.js';
import { difHabiles, legible, rango } from './fechas.js';
import { contactar, simularProveedor, simularDisponibilidad, simularAcuse, alRespuestaTardia, CANALES } from './canales.js';
import { leerDisponibilidad, leerAcuse, leerConModelo, necesitaAclarar, repregunta } from './interprete.js';
import { programar, alVencer } from './reloj.js';
import { cfg } from './config.js';

export const pesos = (n) => '$' + Math.round(n).toLocaleString('es-CL');
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const dias = (n) => plural(n, 'día hábil', 'días hábiles');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const via = (r) => (r.canal ? CANALES[r.canal].nombre : 'ningún canal');
const escalado = (r) => (r.intentos.length > 1 ? ` (tras intentar por ${r.intentos.slice(0, -1).map((i) => CANALES[i.canal].nombre).join(' y ')})` : '');

function orden(id) {
  const oc = estado.ordenes.find((o) => o.id === id);
  if (!oc) throw new Error(`No existe la orden de compra "${id}". Órdenes: ${estado.ordenes.map((o) => o.id).join(', ')}`);
  return oc;
}
const hito = () => estado.actividades.find((a) => a.tipo === 'hito');
const pasada = (caso) => `p${caso.pasada ?? 1}`; // las consultas de un reanálisis no reutilizan las del anterior
const usaModelo = (caso) => caso.modo === 'llm' && !estado.fallas.modelo_caido;

/** Traza de una llamada al modelo hecha por un agente auxiliar (intérprete, normalizador). */
export const pasoModelo = (caso) => (p) => {
  caso.pasos.push({ n: caso.pasos.length + 1, ...p });
  notificar();
};

/** Aviso al administrador: siempre queda en la bitácora y, si tiene contacto configurado, se le envía. */
export function avisarAdministrador(caso, asunto, texto) {
  registrar('sistema', `Aviso al administrador: ${asunto}`, texto, caso?.id ?? null, { etapa: 'E7' });
  const correo = cfg.env('HOLGURA_ADMIN_CORREO');
  const telefono = cfg.env('HOLGURA_ADMIN_TELEFONO');
  if (!correo && !telefono) return;
  const admin = { id: 'admin', tipo: 'interno', nombre: estado.obra.administrador, correo, telefono, canales: [telefono && 'whatsapp', correo && 'correo'].filter(Boolean) };
  contactar(caso?.id ?? null, admin, `${estado.obra.nombre} · ${asunto}. ${texto}`, { tipo: 'aviso_admin', esperar: false }).catch(() => {});
}

// Una respuesta que llega después del plazo no se pierde: queda como riesgo en la propuesta.
alRespuestaTardia((q, c) => {
  const caso = estado.casos.find((x) => x.id === q.caso);
  if (!caso || !['analizando', 'pendiente_aprobacion'].includes(caso.estado)) return;
  const nota = `${c?.nombre ?? q.contacto}: respondió después del plazo ("${q.respuesta_tardia.texto.slice(0, 160)}"). Vuelve a analizar el caso para considerar su respuesta.`;
  advertir(caso, nota);
  if (caso.propuesta && !caso.propuesta.riesgos.includes(nota)) caso.propuesta.riesgos.push(nota);
  avisarAdministrador(caso, 'respuesta fuera de plazo', nota);
});

// Si la propuesta lleva horas sin decisión, se le recuerda al administrador (una vez).
alVencer('recordar_aprobacion', ({ caso: id, creada }) => {
  const caso = estado.casos.find((x) => x.id === id);
  if (caso?.estado === 'pendiente_aprobacion' && caso.propuesta?.creada === creada) avisarAdministrador(caso, 'propuesta sin decidir', `La propuesta del caso ${caso.id} sigue esperando tu decisión.`);
});

/**
 * Lee una respuesta de disponibilidad: primero por reglas; si no alcanza y hay modelo, con el
 * agente intérprete. Las contrapartes simuladas traen además su agenda estructurada, que se
 * usa solo para medir si la lectura fue correcta.
 */
async function leerRespuesta(caso, r, { pregunta, desde, hasta }) {
  let lectura = leerDisponibilidad(r.respuesta.texto, { hoy: estado.hoy, desde });
  if (necesitaAclarar(lectura) && usaModelo(caso)) {
    try {
      const m = await leerConModelo('disponibilidad', { pregunta, texto: r.respuesta.texto, hoy: estado.hoy, desde, hasta }, { alPaso: pasoModelo(caso) });
      if (m.entendido && m.confianza > lectura.confianza) lectura = m;
      else if (m.repregunta) lectura = { ...lectura, repregunta: m.repregunta };
    } catch (e) {
      registrar('sistema', 'El intérprete no estuvo disponible', `${e.message} Se sigue con la lectura por reglas.`, caso.id, { etapa: 'E5' });
    }
  }
  if (r.respuesta.bloqueos) lectura.coincide_con_agenda = lectura.entendido && JSON.stringify(lectura.bloqueos) === JSON.stringify(ordenar(r.respuesta.bloqueos));
  return lectura;
}
function ordenar(bloqueos) {
  const out = [];
  for (const b of [...bloqueos].sort((a, z) => (a.desde < z.desde ? -1 : 1))) {
    const u = out.at(-1);
    if (u && b.desde <= u.hasta) u.hasta = b.hasta > u.hasta ? b.hasta : u.hasta;
    else out.push({ desde: b.desde, hasta: b.hasta });
  }
  return out;
}
const advertir = (caso, texto) => {
  if (!caso.advertencias.includes(texto)) caso.advertencias.push(texto);
};

/** Huella de los datos sobre los que se calculó una propuesta: si cambian, la propuesta caduca. */
export const huella = () => `${estado.version_programa}|${JSON.stringify(llegadasDe(estado.ordenes))}`;

function evaluar(caso, llegadasOc, costo) {
  const oc = orden(caso.oc);
  const llegadas = llegadasDe(estado.ordenes);
  for (const [lote, fecha] of Object.entries(llegadasOc)) llegadas[`${oc.id}:${lote}`] = fecha;
  const { plan } = programarObra({ actividades: estado.actividades, llegadas, bloqueos: caso.bloqueos, hoy: estado.hoy });
  const faltas = verificarPlan({ actividades: estado.actividades, plan, llegadas, bloqueos: caso.bloqueos });
  if (faltas.length) throw new Error(`El motor produjo un plan inválido y se descartó: ${faltas.join('; ')}`);
  const movidas = cambios(estado.actividades, plan);
  const h = hito();
  const atraso = h ? Math.max(0, difHabiles(h.contractual, plan[h.id].fin)) : 0;
  const multa = atraso * estado.obra.multa_uf_dia * estado.obra.uf_referencial;
  const subs = [...new Set(movidas.map((c) => c.sub).filter(Boolean))];
  return {
    llegadas: llegadasOc,
    costo,
    plan,
    cambios: movidas,
    subcontratistas: subs,
    sin_consultar: subs.filter((s) => !caso.consultados.includes(s)),
    sin_confirmar: subs.filter((s) => caso.sin_respuesta.includes(s)),
    hito: h
      ? { nombre: h.nombre, vigente: h.fin, contractual: h.contractual, nueva: plan[h.id].fin, atraso_dias: atraso, corrimiento_dias: difHabiles(h.fin, plan[h.id].fin) }
      : null,
    multa_estimada: multa,
    costo_total: costo + multa,
    // Con qué datos y reglas se calculó: permite reconstruir el cálculo en una auditoría.
    calculo: {
      version_programa: estado.version_programa,
      hoy: estado.hoy,
      parametros: { multa_uf_dia: estado.obra.multa_uf_dia, uf_referencial: estado.obra.uf_referencial },
      bloqueos_usados: Object.keys(caso.bloqueos).length,
      verificacion: { reglas: REGLAS_PLAN.length, faltas: 0 },
    },
  };
}

const resumenCambios = (lista) =>
  lista.map((c) => ({
    id: c.id,
    actividad: c.nombre,
    subcontratista: c.sub ? nombreDe(c.sub) : null,
    subcontratista_id: c.sub,
    antes: c.antes,
    despues: c.despues,
    dias_corrimiento: c.dias_corrimiento,
  }));

/** Lectura del sistema de compras, con reintentos. Si no responde, se usa la última copia y se avisa. */
async function leerOrdenes(caso) {
  for (let n = 0; n < 3; n++) {
    if (!estado.fallas.erp_caido) {
      estado.erp_ultima_lectura = new Date().toISOString();
      return { reintentos: n, vigente: true };
    }
    await espera(120 * 2 ** n);
  }
  const hace = Math.max(1, Math.round((Date.now() - Date.parse(estado.erp_ultima_lectura)) / 60000));
  advertir(caso, `El sistema de compras no respondió tras 3 intentos. Se usó la última copia, de hace ${hace} min: confirma las fechas antes de aprobar.`);
  registrar('sistema', 'El sistema de compras no respondió', `Tres intentos fallidos. El agente sigue con la copia de hace ${hace} min.`, caso.id);
  return { reintentos: 3, vigente: false };
}

export const IMPLEMENTACION = {
  async revisar_ordenes_compra(caso) {
    const lectura = await leerOrdenes(caso);
    const filas = holguras(estado.ordenes, estado.actividades).map((f) => ({
      ...f,
      material: orden(f.oc).material,
      proveedor: nombreDe(orden(f.oc).proveedor),
      atrasada: f.atraso_dias > 0,
      critica: f.holgura_dias < 0,
    }));
    const criticas = filas.filter((f) => f.critica);
    const atrasadas = filas.filter((f) => f.atrasada && !f.critica);
    const partes = [];
    if (criticas.length)
      partes.push(`${[...new Set(criticas.map((f) => f.oc))].join(', ')} llega ${dias(-Math.min(...criticas.map((f) => f.holgura_dias)))} después de lo que necesita el programa`);
    if (atrasadas.length) partes.push(`con atraso pero dentro de la holgura: ${[...new Set(atrasadas.map((f) => f.oc))].join(', ')}`);
    const r = partes.join('; ');
    return {
      datos: { hoy: estado.hoy, datos_vigentes: lectura.vigente, lotes: filas },
      resumen: (r ? r[0].toUpperCase() + r.slice(1) + '.' : 'Todas las órdenes llegan a tiempo.') + (lectura.vigente ? '' : ' Datos de la última copia: el sistema de compras no respondió.'),
      detalle: lectura,
    };
  },

  async analizar_impacto(caso, { oc_id }) {
    const oc = orden(oc_id);
    caso.oc = oc.id;
    const ev = evaluar(caso, Object.fromEntries(oc.lotes.map((l) => [l.id, l.eta])), 0);
    caso.impacto = ev;
    const preliminar = ev.sin_consultar.length > 0;
    const datos = {
      oc: oc.id,
      material: oc.material,
      nota: preliminar
        ? 'Cascada preliminar: asume que los subcontratistas están disponibles en las nuevas fechas. Falta confirmarlo.'
        : 'Cascada calculada con la disponibilidad ya informada por los subcontratistas.',
      actividades_que_usan_el_material: estado.actividades.filter((a) => a.material?.oc === oc.id).map((a) => a.id),
      actividades_afectadas: resumenCambios(ev.cambios),
      subcontratistas_afectados: ev.subcontratistas.map((s) => ({ id: s, nombre: nombreDe(s) })),
      hito: ev.hito,
      multa_estimada: ev.multa_estimada,
    };
    const n = ev.cambios.filter((c) => c.tipo !== 'hito').length;
    const resumen = ev.cambios.length
      ? `${plural(n, 'actividad afectada', 'actividades afectadas')} de ${plural(ev.subcontratistas.length, 'subcontratista', 'subcontratistas')}.${ev.hito ? ` El hito pasaría del ${legible(ev.hito.vigente)} al ${legible(ev.hito.nueva)}${ev.hito.atraso_dias ? ` (${dias(ev.hito.atraso_dias)} sobre la fecha contractual)` : ' (dentro de la fecha contractual)'}${preliminar ? ', si todos tuvieran disponibilidad' : ''}.` : ''}`
      : 'El atraso no mueve ninguna actividad: lo absorbe la holgura del programa.';
    const registro = { oc: oc.id, llegadas: ev.llegadas, actividades_afectadas: ev.cambios.length, subcontratistas: ev.subcontratistas, corrimiento_maximo_dias: Math.max(0, ...ev.cambios.map((c) => c.dias_corrimiento)), hito: ev.hito, multa_estimada: ev.multa_estimada, preliminar, ...ev.calculo };
    return { datos, resumen, registro };
  },

  async consultar_proveedor(caso, { oc_id, pregunta }) {
    const oc = orden(oc_id);
    const prov = contacto(oc.proveedor);
    const clave = `${pasada(caso)}:prov:${oc.id}`;
    let r = await contactar(caso.id, prov, pregunta, { tipo: 'consulta', clave, simular: () => simularProveedor(oc.id) });
    if (r.estado !== 'respondida') {
      caso.opciones_proveedor = [];
      advertir(caso, `${prov.nombre} no respondió la consulta por alternativas. Conviene llamarlo: podría haber una entrega parcial o exprés que no se evaluó.`);
      return {
        datos: { proveedor: prov.nombre, respondio: false, opciones: [] },
        resumen: `${prov.nombre} no respondió por ${prov.canales.map((c) => CANALES[c].nombre).join(', ')}. Se sigue solo con la fecha informada.`,
        detalle: { intentos: r.intentos },
      };
    }
    // Una respuesta real llega en texto libre: la lee el intérprete y, si falta un dato, repregunta.
    let opciones = r.respuesta.opciones ?? null;
    let metodo = opciones ? 'simulado' : null;
    const problemas = [];
    for (let vuelta = 1; !opciones && usaModelo(caso) && vuelta <= cfg.maxVueltas; vuelta++) {
      let m;
      try {
        m = await leerConModelo('alternativas', { pregunta, texto: r.respuesta.texto, hoy: estado.hoy, lotes: oc.lotes }, { alPaso: pasoModelo(caso) });
      } catch (e) {
        registrar('sistema', 'El intérprete no estuvo disponible', e.message, caso.id, { etapa: 'E5' });
        break;
      }
      problemas.push(...m.problemas);
      if (m.confianza >= cfg.confianzaMinima || !m.repregunta || vuelta === cfg.maxVueltas) {
        if (m.confianza >= cfg.confianzaMinima) {
          opciones = m.opciones;
          metodo = 'agente';
        }
        break;
      }
      const r2 = await contactar(caso.id, prov, m.repregunta, { tipo: 'aclaracion', clave: `${clave}:v${vuelta + 1}`, canales: [r.canal] });
      if (r2.estado !== 'respondida') break;
      r = r2;
    }
    caso.opciones_proveedor = opciones ?? [];
    if (!opciones) advertir(caso, `La respuesta de ${prov.nombre} no pudo leerse como alternativas con fecha y costo. Revísala en Mensajes.`);
    if (metodo === 'agente') advertir(caso, `Las alternativas de ${prov.nombre} las leyó el agente desde un mensaje en texto libre. Revísalas en Mensajes antes de aceptar un costo.`);
    for (const p of new Set(problemas)) advertir(caso, `${prov.nombre} mencionó: ${p}`);
    const ops = caso.opciones_proveedor;
    return {
      registro: { consulta: r.consulta, canal: r.canal, alternativas: ops.length, lectura: metodo ?? 'no_leida' },
      datos: { proveedor: prov.nombre, respondio: true, canal: r.canal, respuesta: r.respuesta.texto, opciones: ops },
      resumen:
        (ops.length
          ? `${prov.nombre} ofrece ${plural(ops.length, 'alternativa', 'alternativas')}: ${ops.map((o) => `${o.nombre}${o.costo ? ` (${pesos(o.costo)})` : ' (sin costo)'}`).join('; ')}.`
          : `${prov.nombre} no ofrece alternativas.`) + ` Respondió por ${via(r)}${escalado(r)}.`,
      detalle: { intentos: r.intentos },
    };
  },

  async consultar_disponibilidad(caso, { subcontratista_id, desde, hasta, mensaje: texto }) {
    const sub = contacto(subcontratista_id);
    if (!sub || sub.tipo !== 'subcontratista') {
      throw new Error(`"${subcontratista_id}" no es un subcontratista. Usa uno de: ${estado.contactos.filter((c) => c.tipo === 'subcontratista').map((c) => c.id).join(', ')}`);
    }
    if (!/^\d{4}-\d\d-\d\d$/.test(desde) || !/^\d{4}-\d\d-\d\d$/.test(hasta) || desde > hasta) {
      throw new Error('Rango inválido: usa fechas AAAA-MM-DD con "desde" anterior o igual a "hasta".');
    }
    // Si a este subcontratista ya se le preguntó por un período que cubre este, vale esa respuesta.
    const previa = (caso.periodos ??= []).find((p) => p.pasada === pasada(caso) && p.sub === sub.id && p.desde <= desde && p.hasta >= hasta);
    const clave = previa?.clave ?? `${pasada(caso)}:disp:${sub.id}:${desde}:${hasta}`;
    if (!previa) caso.periodos.push({ pasada: pasada(caso), sub: sub.id, desde, hasta, clave });
    const r = await contactar(caso.id, sub, texto, { tipo: 'consulta', clave, simular: () => simularDisponibilidad(sub.id, desde, hasta) });
    if (!caso.consultados.includes(sub.id)) caso.consultados.push(sub.id);
    const pendiente = (motivo) => {
      if (!caso.sin_respuesta.includes(sub.id)) caso.sin_respuesta.push(sub.id);
      advertir(caso, `${sub.nombre}: ${motivo} Sus fechas en la propuesta son un supuesto. Llámalo al ${sub.telefono} antes de aprobar.`);
    };

    if (r.estado !== 'respondida') {
      pendiente(`no respondió por ${sub.canales.map((c) => CANALES[c].nombre).join(', ')}.`);
      avisarAdministrador(caso, 'subcontratista sin respuesta', `${sub.nombre} no respondió por ningún canal. Teléfono: ${sub.telefono}.`);
      return {
        registro: { consulta: r.consulta, respondio: false, canales: r.intentos.map((i) => i.canal) },
        datos: { subcontratista: sub.nombre, respondio: false, nota: 'Sin respuesta en ningún canal. El motor lo supone disponible y la propuesta lo marcará como riesgo.' },
        resumen: `${sub.nombre} no respondió por ningún canal. Queda como riesgo para el administrador.`,
        detalle: { intentos: r.intentos },
      };
    }

    // Conversación: si la respuesta no alcanza para decidir, se repregunta por el mismo canal.
    let lectura = await leerRespuesta(caso, r, { pregunta: texto, desde, hasta });
    let ultimoTexto = r.respuesta.texto;
    const condiciones = new Set(lectura.condiciones);
    const problemas = new Set(lectura.problemas);
    let vueltas = 1;
    while (necesitaAclarar(lectura) && vueltas < cfg.maxVueltas) {
      const otra = repregunta(lectura);
      const r2 = await contactar(caso.id, sub, otra, { tipo: 'aclaracion', clave: `${clave}:v${vueltas + 1}`, canales: [r.canal], simular: () => simularDisponibilidad(sub.id, desde, hasta, { aclaracion: true }) });
      vueltas++;
      if (r2.estado !== 'respondida') break;
      ultimoTexto = r2.respuesta.texto;
      const l2 = await leerRespuesta(caso, r2, { pregunta: otra, desde, hasta });
      for (const c of l2.condiciones) condiciones.add(c);
      for (const p of l2.problemas) problemas.add(p);
      if (l2.entendido || !lectura.entendido) lectura = l2; // la aclaración manda, salvo que no se entienda
    }
    (caso.lecturas ??= {})[sub.id] = { metodo: lectura.metodo, confianza: lectura.confianza, vueltas, entendido: lectura.entendido, condiciones: [...condiciones], coincide_con_agenda: lectura.coincide_con_agenda ?? null };
    const registro = { consulta: r.consulta, canal: r.canal, respondio: true, ...caso.lecturas[sub.id], no_disponible: lectura.bloqueos };
    const dijo = vueltas > 1 ? ` Tras ${plural(vueltas, 'mensaje', 'mensajes')} de ida y vuelta.` : '';

    if (!lectura.entendido) {
      pendiente('respondió, pero no se pudieron leer fechas en su mensaje.');
      return {
        registro,
        datos: {
          subcontratista: sub.nombre,
          respondio: true,
          respuesta: ultimoTexto,
          requiere_interpretacion: true,
          nota: 'No se pudieron leer fechas, ni siquiera tras repreguntar. Si el texto las indica con claridad, regístralas con registrar_bloqueos.',
        },
        resumen: `${sub.nombre} respondió por ${via(r)}, pero su mensaje no se pudo leer como fechas.${dijo}`,
        detalle: { intentos: r.intentos, vueltas },
      };
    }
    caso.bloqueos[sub.id] = lectura.bloqueos;
    caso.sin_respuesta = caso.sin_respuesta.filter((s) => s !== sub.id);
    // Un "sí, pero…" nunca se toma como un sí: la condición llega al administrador.
    if (necesitaAclarar(lectura)) pendiente(`respondió con una condición que no quedó aclarada (${[...condiciones].join(', ') || 'respuesta poco clara'}).`);
    else if (condiciones.size) advertir(caso, `${sub.nombre}: mencionó una condición (${[...condiciones].join(', ')}). Confírmala antes de aprobar.`);
    for (const p of problemas) advertir(caso, `${sub.nombre}: mencionó un problema: ${p}`);
    if (lectura.metodo === 'agente') advertir(caso, `Las fechas de ${sub.nombre} las interpretó el agente desde un mensaje en texto libre. Revísalas en Mensajes.`);
    const bloqueos = lectura.bloqueos;
    return {
      registro,
      datos: { subcontratista: sub.nombre, respondio: true, canal: r.canal, respuesta: ultimoTexto, no_disponible: bloqueos, condiciones: [...condiciones], problemas: [...problemas] },
      resumen:
        (bloqueos.length ? `${sub.nombre} no puede del ${bloqueos.map((b) => rango(b.desde, b.hasta)).join(' ni del ')}.` : `${sub.nombre} tiene disponibilidad en todo el período.`) +
        ` Respondió por ${via(r)}${escalado(r)}.${dijo}${condiciones.size ? ` Condición: ${[...condiciones].join(', ')}.` : ''}`,
      detalle: { intentos: r.intentos, vueltas },
    };
  },

  async registrar_bloqueos(caso, { subcontratista_id, no_disponible }) {
    const sub = contacto(subcontratista_id);
    if (!sub || !caso.consultados.includes(sub.id)) throw new Error('Solo se registran fechas de un subcontratista que ya respondió una consulta.');
    for (const b of no_disponible) if (!(b.desde <= b.hasta)) throw new Error('Cada período necesita "desde" anterior o igual a "hasta".');
    caso.bloqueos[sub.id] = no_disponible.map(({ desde, hasta }) => ({ desde, hasta }));
    caso.sin_respuesta = caso.sin_respuesta.filter((s) => s !== sub.id);
    caso.advertencias = caso.advertencias.filter((a) => !a.startsWith(`${sub.nombre}:`));
    advertir(caso, `Las fechas de ${sub.nombre} las interpretó el agente desde un mensaje en texto libre. Revísalas en Mensajes.`);
    (caso.lecturas ??= {})[sub.id] = { ...(caso.lecturas[sub.id] ?? {}), metodo: 'agente', entendido: true };
    return { registro: { subcontratista: sub.id, no_disponible, metodo: 'agente' }, datos: { registrado: true }, resumen: `Registró ${plural(no_disponible.length, 'período', 'períodos')} sin disponibilidad de ${sub.nombre}, leídos de su mensaje.` };
  },

  async simular_escenario(caso, { opcion_id }) {
    const oc = orden(caso.oc);
    let base;
    if (opcion_id === 'sin_gestion') {
      base = { id: 'sin_gestion', nombre: 'Esperar la nueva fecha', descripcion: 'Aceptar la fecha informada por el proveedor y correr el programa.', llegadas: Object.fromEntries(oc.lotes.map((l) => [l.id, l.eta])), costo: 0 };
    } else {
      base = caso.opciones_proveedor.find((o) => o.id === opcion_id);
      if (!base) {
        throw new Error(`No existe la opción "${opcion_id}". Opciones: sin_gestion${caso.opciones_proveedor.map((o) => ', ' + o.id).join('')}. Las alternativas del proveedor aparecen después de consultar_proveedor.`);
      }
    }
    const ev = evaluar(caso, base.llegadas, base.costo);
    const esc = { id: base.id, nombre: base.nombre, descripcion: base.descripcion, ...ev };
    caso.escenarios[esc.id] = esc;
    return {
      registro: { escenario: esc.id, llegadas: esc.llegadas, costo_directo: esc.costo, multa_estimada: esc.multa_estimada, costo_total: esc.costo_total, hito: esc.hito, actividades_que_cambian: esc.cambios.length, sin_consultar: esc.sin_consultar, sin_confirmar: esc.sin_confirmar, ...esc.calculo },
      datos: {
        escenario: esc.id,
        nombre: esc.nombre,
        llegadas: esc.llegadas,
        costo_directo: esc.costo,
        hito: esc.hito,
        multa_estimada: esc.multa_estimada,
        costo_total_estimado: esc.costo_total,
        actividades_que_cambian: resumenCambios(esc.cambios),
        subcontratistas_sin_consultar: esc.sin_consultar,
        subcontratistas_sin_respuesta: esc.sin_confirmar,
      },
      resumen: `${esc.nombre}: ${esc.hito ? `hito el ${legible(esc.hito.nueva)}${esc.hito.atraso_dias ? `, ${dias(esc.hito.atraso_dias)} de atraso contractual (multa estimada ${pesos(esc.multa_estimada)})` : ', dentro de la fecha contractual'}` : `${plural(esc.cambios.length, 'actividad se mueve', 'actividades se mueven')}`}${esc.costo ? `; costo directo ${pesos(esc.costo)}` : ''}. Plan verificado contra las reglas del programa.`,
    };
  },

  async proponer_reprogramacion(caso, { escenario_id, justificacion, mensajes = [] }) {
    const esc = caso.escenarios[escenario_id];
    if (!esc) throw new Error(`El escenario "${escenario_id}" no ha sido simulado. Simulados: ${Object.keys(caso.escenarios).join(', ') || 'ninguno'}.`);
    if (esc.sin_consultar.length) throw new Error(`Falta consultar la disponibilidad de: ${esc.sin_consultar.join(', ')}. Consúltalos y vuelve a simular antes de proponer.`);
    caso.propuesta = construirPropuesta(caso, esc, justificacion, mensajes, 'agente');
    caso.recomendacion = structuredClone(caso.propuesta);

    // Con qué se compara la decisión: el escenario de menor costo total que calcula el motor.
    const lista = Object.values(caso.escenarios);
    const referencia = lista.reduce((a, b) => (b.costo_total < a.costo_total ? b : a));
    caso.evaluacion = {
      referencia: referencia.id,
      elegido: esc.id,
      coincide: esc.costo_total === referencia.costo_total,
      sobrecosto: esc.costo_total - referencia.costo_total,
      escenarios_comparados: lista.length,
      ahorro_vs_no_gestionar: (caso.escenarios.sin_gestion?.costo_total ?? esc.costo_total) - esc.costo_total,
    };
    caso.estado = 'pendiente_aprobacion';
    avisarAdministrador(caso, 'propuesta lista', `Hay una propuesta de reprogramación esperando tu decisión: "${esc.nombre}"${caso.propuesta.riesgos.length ? `, con ${plural(caso.propuesta.riesgos.length, 'riesgo', 'riesgos')} por revisar` : ''}.`);
    if (cfg.plazosReales) programar('recordar_aprobacion', Date.now() + 4 * 3600000, { caso: caso.id, creada: caso.propuesta.creada });
    return {
      registro: { ...caso.evaluacion, riesgos: caso.propuesta.riesgos.length, destinatarios: caso.propuesta.mensajes.map((m) => m.contacto) },
      datos: { estado: 'pendiente_aprobacion', nota: 'La propuesta quedó a la espera del administrador de obra. Nada se ha comunicado.' },
      resumen: `Propone "${esc.nombre}"${caso.evaluacion.coincide ? '' : ` (no es la de menor costo total: ${pesos(caso.evaluacion.sobrecosto)} sobre "${referencia.nombre}")`}. Queda a la espera del administrador; nada se ha comunicado.`,
    };
  },

  async cerrar_sin_accion(caso, { motivo }) {
    // El cierre lo decide una regla, no quien lo pide: solo se cierra si el motor confirma que nada se mueve.
    if (!caso.impacto) throw new Error('Analiza el impacto con analizar_impacto antes de cerrar el caso.');
    if (caso.impacto.cambios.length) throw new Error(`El atraso mueve ${plural(caso.impacto.cambios.length, 'actividad', 'actividades')}: no se puede cerrar sin acción. Consulta, simula y propón una reprogramación.`);
    const lotes = holguras(estado.ordenes, estado.actividades).filter((l) => l.oc === caso.oc);
    caso.estado = 'sin_accion';
    caso.cierre = motivo;
    return { registro: { regla: 'sin_actividades_afectadas', actividades_afectadas: 0, holgura_minima_dias: lotes.length ? Math.min(...lotes.map((l) => l.holgura_dias)) : null }, datos: { estado: 'sin_accion' }, resumen: motivo };
  },
};

/** Arma la propuesta: las fechas de cada mensaje salen siempre del motor, no del texto libre. */
export function construirPropuesta(caso, esc, justificacion, textos, autor) {
  const oc = orden(caso.oc);
  const textoDe = (id) => textos.find((t) => t.contacto_id === id)?.texto?.trim();
  const mensajes = [];

  const lotes = oc.lotes.map((l) => `${l.descripcion}: entrega el ${legible(esc.llegadas[l.id])}`);
  mensajes.push({
    contacto: oc.proveedor,
    texto:
      textoDe(oc.proveedor) ??
      (esc.id === 'sin_gestion'
        ? `Tomamos nota de la nueva fecha de la ${oc.id}. Por favor confirmar el despacho y avisar de inmediato cualquier cambio.`
        : `Confirmamos la alternativa "${esc.nombre}" para la ${oc.id}.${esc.costo ? ` Aceptamos el cargo de ${pesos(esc.costo)} + IVA.` : ''} Por favor confirmar el despacho en estas fechas.`),
    detalle: lotes,
  });

  for (const sub of esc.subcontratistas) {
    mensajes.push({
      contacto: sub,
      texto:
        textoDe(sub) ??
        `Hola. Por un atraso en la entrega de ${oc.material.toLowerCase()} tuvimos que reprogramar trabajos en ${estado.obra.nombre}. Estas son tus nuevas fechas; por favor confirma.`,
      detalle: esc.cambios.filter((c) => c.sub === sub).map((c) => `${c.nombre}: ${rango(c.despues.inicio, c.despues.fin)} (antes ${rango(c.antes.inicio, c.antes.fin)})`),
    });
  }

  if (contacto('int_obra')) {
    mensajes.push({
      contacto: 'int_obra',
      texto: textoDe('int_obra') ?? `Reprogramación aprobada por el atraso de la ${oc.id} (${oc.material.toLowerCase()}). Actualicen el plan semanal y la recepción en bodega.`,
      detalle: [
        ...lotes,
        ...(esc.hito ? [`${esc.hito.nombre}: ${legible(esc.hito.nueva)} (contractual ${legible(esc.hito.contractual)})`] : []),
        `Se mueven ${plural(esc.cambios.filter((c) => c.tipo !== 'hito').length, 'actividad', 'actividades')} de ${plural(esc.subcontratistas.length, 'subcontratista', 'subcontratistas')}.`,
      ],
    });
  }

  // Un riesgo por subcontratista sin respuesta solo importa si este escenario lo mueve.
  const ajenos = caso.sin_respuesta.filter((s) => !esc.subcontratistas.includes(s)).map(nombreDe);
  const riesgos = [...(caso.advertencias_entrada ?? []), ...caso.advertencias.filter((a) => !ajenos.some((n) => a.startsWith(`${n}:`)))];
  return { escenario: esc.id, justificacion, autor, creada: new Date().toISOString(), huella: huella(), riesgos, mensajes };
}

async function despachar(caso, m) {
  const c = contacto(m.contacto);
  const cuerpo = [m.texto, ...m.detalle.map((d) => '• ' + d)].join('\n');
  if (!m.enviando) {
    m.envios = (m.envios ?? 0) + 1;
    m.enviando = true; // si el servicio se reinicia a mitad del envío, se retoma el mismo, no se duplica
  }
  const r = await contactar(caso.id, c, cuerpo, { tipo: 'reprogramacion', clave: `${pasada(caso)}:repro:${c.id}:${m.envios}`, simular: () => simularAcuse(c) });
  m.enviando = false;
  // Un acuse no es una confirmación: si el destinatario dice que no puede, queda como objeción.
  const acepta = r.estado === 'respondida' ? leerAcuse(r.respuesta.texto) : null;
  m.entrega = {
    estado: r.estado === 'respondida' ? (acepta === false ? 'objetado' : 'confirmado') : r.estado === 'sin_respuesta' ? 'sin_acuse' : 'fallido',
    canal: r.canal,
    intentos: r.intentos.length,
    consulta: r.consulta,
    ...(r.estado === 'respondida' ? { acuse: r.respuesta.texto.slice(0, 300), acuse_claro: acepta !== null } : {}),
  };
  if (acepta === false) {
    registrar(c.nombre, 'Objetó las nuevas fechas', `"${r.respuesta.texto.slice(0, 300)}"`, caso.id, { etapa: 'E8', datos: { consulta: r.consulta } });
    avisarAdministrador(caso, 'objeción a la reprogramación', `${c.nombre} respondió que no puede en las fechas comunicadas. Teléfono: ${c.telefono}.`);
  }
  notificar();
}

async function comunicar(caso, pendientes) {
  await Promise.all(pendientes.map((m) => despachar(caso, m)));
  const por = (e) => caso.propuesta.mensajes.filter((m) => m.entrega?.estado === e);
  const fallidos = por('fallido');
  const sinAcuse = por('sin_acuse');
  const objetados = por('objetado');
  registrar(
    'sistema',
    fallidos.length ? 'Comunicó la reprogramación con fallas' : 'Comunicó la reprogramación',
    `${plural(por('confirmado').length, 'destinatario confirmó', 'destinatarios confirmaron')} recepción` +
      (objetados.length ? `; OBJETARON las fechas: ${objetados.map((m) => nombreDe(m.contacto)).join(', ')}` : '') +
      (sinAcuse.length ? `; sin acuse: ${sinAcuse.map((m) => nombreDe(m.contacto)).join(', ')}` : '') +
      (fallidos.length ? `; NO entregado a: ${fallidos.map((m) => nombreDe(m.contacto)).join(', ')}. Queda pendiente de reenvío` : '') +
      '.',
    caso.id,
    { etapa: 'E8', datos: { version_programa: estado.version_programa, entregas: Object.fromEntries(caso.propuesta.mensajes.map((m) => [m.contacto, m.entrega?.estado ?? 'pendiente'])) } },
  );
  caso.estado = 'aprobado';
  caso.resuelto = new Date().toISOString();
  notificar();
}

/** Tras un reinicio a mitad de la comunicación: avisa solo a quienes faltaban. */
export function retomarComunicacion(caso) {
  return comunicar(caso, caso.propuesta.mensajes.filter((m) => !m.entrega || m.enviando));
}

/** Lo único que comunica y cambia el programa. Solo se llama desde la acción del administrador. */
export function aprobar(caso, ediciones = [], quien = estado.obra.administrador) {
  if (caso.estado !== 'pendiente_aprobacion') throw new Error('El caso no tiene una propuesta pendiente.');
  const esc = caso.escenarios[caso.propuesta.escenario];
  const oc = orden(caso.oc);
  const admin = quien;

  // La propuesta se calculó sobre un programa y unas fechas. Si cambiaron, ya no vale.
  if (caso.propuesta.huella !== huella()) {
    caso.estado = 'obsoleta';
    caso.cierre = 'El programa o las fechas de las órdenes de compra cambiaron después de calcular esta propuesta. No se comunicó nada: hay que volver a analizar.';
    registrar('sistema', 'Propuesta obsoleta', caso.cierre, caso.id);
    throw new Error(caso.cierre);
  }
  const llegadas = llegadasDe(estado.ordenes);
  for (const [lote, fecha] of Object.entries(esc.llegadas)) llegadas[`${oc.id}:${lote}`] = fecha;
  const faltas = verificarPlan({ actividades: estado.actividades, plan: esc.plan, llegadas, bloqueos: caso.bloqueos });
  if (faltas.length) throw new Error(`El plan ya no cumple las reglas del programa (${faltas[0]}). Vuelve a analizar el caso.`);

  let editados = 0;
  for (const m of caso.propuesta.mensajes) {
    const nuevo = ediciones.find((e) => e.contacto === m.contacto)?.texto?.trim();
    if (nuevo && nuevo !== m.texto) {
      m.texto_original ??= m.texto; // lo que redactó el agente no se pierde al editar
      m.texto = nuevo;
      m.editado = true;
      editados++;
    }
  }
  caso.decision = {
    resultado: caso.propuesta.autor !== 'agente' ? 'cambio_alternativa' : editados ? 'aprobada_con_ediciones' : 'aprobada_sin_cambios',
    ms_espera: Date.now() - Date.parse(caso.propuesta.creada),
    quien: admin,
  };
  registrar(admin, 'Aprobó la reprogramación', `"${esc.nombre}"${editados ? `, con ${plural(editados, 'mensaje editado', 'mensajes editados')}` : ''}${caso.propuesta.riesgos.length ? `. Aceptó ${plural(caso.propuesta.riesgos.length, 'riesgo señalado', 'riesgos señalados')}` : ''}.`, caso.id, { etapa: 'E7', datos: { ...caso.decision, escenario: esc.id, costo_directo: esc.costo, editados, riesgos_aceptados: caso.propuesta.riesgos.length } });

  for (const a of estado.actividades) {
    a.inicio = esc.plan[a.id].inicio;
    a.fin = esc.plan[a.id].fin;
  }
  for (const l of oc.lotes) l.eta = esc.llegadas[l.id];
  estado.version_programa++;
  registrar('sistema', `Publicó el programa versión ${estado.version_programa}`, `${plural(esc.cambios.length, 'fecha actualizada', 'fechas actualizadas')}. Plan verificado antes de publicar.`, caso.id, { etapa: 'E8', datos: { version_programa: estado.version_programa, fechas_actualizadas: esc.cambios.length, verificacion: { reglas: REGLAS_PLAN.length, faltas: 0 } } });

  caso.estado = 'comunicando';
  notificar();
  return comunicar(caso, caso.propuesta.mensajes);
}

/** Reenvía solo lo que no se entregó: nadie recibe dos veces el mismo mensaje. */
export function reenviar(caso, quien = estado.obra.administrador) {
  const fallidos = caso.propuesta?.mensajes.filter((m) => m.entrega?.estado === 'fallido') ?? [];
  if (caso.estado !== 'aprobado' || !fallidos.length) throw new Error('No hay mensajes pendientes de reenvío.');
  registrar(quien, 'Pidió reenviar', `${plural(fallidos.length, 'mensaje no entregado', 'mensajes no entregados')}.`, caso.id);
  caso.estado = 'comunicando';
  return comunicar(caso, fallidos);
}

export const MOTIVOS_RECHAZO = { costo: 'El costo no es aceptable', fechas: 'Las fechas no sirven', datos: 'Los datos están desactualizados o son incorrectos', negociar: 'Prefiere negociar directamente', otro: 'Otro motivo' };

export function rechazar(caso, motivo, quien = estado.obra.administrador, categoria = 'otro') {
  if (caso.estado !== 'pendiente_aprobacion') throw new Error('El caso no tiene una propuesta pendiente.');
  caso.estado = 'rechazado';
  caso.cierre = motivo || 'Sin motivo indicado.';
  caso.resuelto = new Date().toISOString();
  caso.decision = { resultado: 'rechazada', ms_espera: Date.now() - Date.parse(caso.propuesta.creada), quien, categoria: categoria in MOTIVOS_RECHAZO ? categoria : 'otro' };
  registrar(quien, 'Rechazó la propuesta', `${caso.cierre} No se comunicó nada y el programa no cambió.`, caso.id, { etapa: 'E7', datos: caso.decision });
}

export function elegirAlternativa(caso, escenarioId, quien = estado.obra.administrador) {
  if (caso.estado !== 'pendiente_aprobacion') throw new Error('El caso no tiene una propuesta pendiente.');
  const esc = caso.escenarios[escenarioId];
  if (!esc) throw new Error('Ese escenario no fue simulado.');
  const rec = caso.recomendacion;
  caso.propuesta =
    rec?.escenario === esc.id
      ? structuredClone(rec)
      : construirPropuesta(caso, esc, `El administrador pidió preparar esta alternativa.${rec ? ` El agente recomendaba "${caso.escenarios[rec.escenario].nombre}".` : ''}`, [], 'administrador');
  registrar(quien, 'Cambió la alternativa', `Pidió preparar "${esc.nombre}".`, caso.id);
}

// Definiciones para el modelo (modo LLM).
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const txt = (description) => ({ type: 'string', description });

export const DEFINICIONES = [
  {
    name: 'revisar_ordenes_compra',
    description:
      'Lista los lotes de material crítico con su fecha comprometida, su fecha de llegada vigente, la fecha en que el programa los necesita y la holgura en días hábiles (negativa = llega tarde para el programa). Indica si los datos son vigentes o de la última copia.',
    input_schema: obj({}),
  },
  {
    name: 'analizar_impacto',
    description: 'Calcula con el motor de programación qué actividades, subcontratistas e hitos se mueven por el atraso de una orden de compra, usando la disponibilidad de subcontratistas conocida hasta ahora.',
    input_schema: obj({ oc_id: txt('Orden de compra, por ejemplo "OC-1042".') }),
  },
  {
    name: 'consultar_proveedor',
    description:
      'Envía una consulta al proveedor de la orden de compra por su canal preferido (escala a otros canales si no responde) y devuelve las alternativas de entrega que ofrece y sus costos. Es una consulta: no compromete a la constructora. Puede volver sin respuesta.',
    input_schema: obj({ oc_id: txt('Orden de compra.'), pregunta: txt('Mensaje breve y cordial para el proveedor, en español de Chile.') }),
  },
  {
    name: 'consultar_disponibilidad',
    description:
      'Pregunta a un subcontratista en qué fechas de un período NO tiene cuadrilla disponible. Prueba WhatsApp, correo y llamada, en ese orden, hasta obtener respuesta. La respuesta queda registrada y las simulaciones siguientes la respetan. Puedes consultar a varios subcontratistas a la vez. Si nadie responde, el subcontratista queda como riesgo y puedes seguir.',
    input_schema: obj({
      subcontratista_id: txt('Identificador del subcontratista, por ejemplo "sub_tabiques".'),
      desde: txt('Inicio del período, AAAA-MM-DD.'),
      hasta: txt('Fin del período, AAAA-MM-DD. Cubre con margen todas las fechas posibles de los escenarios.'),
      mensaje: txt('Mensaje breve para el subcontratista explicando el motivo y el período consultado. Debe servir igual leído en voz alta en una llamada.'),
    }),
  },
  {
    name: 'registrar_bloqueos',
    description: 'Registra los períodos sin disponibilidad de un subcontratista cuando su respuesta llegó en texto libre y consultar_disponibilidad indicó requiere_interpretacion. Úsala solo si el texto es inequívoco.',
    input_schema: obj({
      subcontratista_id: txt('Identificador del subcontratista.'),
      no_disponible: { type: 'array', description: 'Períodos sin disponibilidad. Lista vacía si está disponible todo el período.', items: obj({ desde: txt('AAAA-MM-DD'), hasta: txt('AAAA-MM-DD') }) },
    }),
  },
  {
    name: 'simular_escenario',
    description:
      'Simula con el motor un escenario de reprogramación y devuelve fechas nuevas por actividad, fecha del hito, atraso contractual, multa estimada y costo directo. Usa "sin_gestion" para aceptar la fecha del proveedor, o el id de una alternativa devuelta por consultar_proveedor. Vuelve a simular si después recibes nueva información de disponibilidad.',
    input_schema: obj({ opcion_id: txt('"sin_gestion" o el id de una alternativa del proveedor.') }),
  },
  {
    name: 'proponer_reprogramacion',
    description:
      'Deja una propuesta a la espera de la aprobación del administrador de obra. No comunica nada. Requiere un escenario simulado con todos sus subcontratistas consultados. Las fechas de cada mensaje las agrega el sistema desde el motor: escribe solo el texto introductorio.',
    input_schema: obj(
      {
        escenario_id: txt('Escenario simulado que recomiendas.'),
        justificacion: txt('Por qué recomiendas este escenario frente a los otros, en 2 a 4 frases para el administrador de obra. Incluye costos y riesgos, y nombra a quien no haya respondido.'),
        mensajes: {
          type: 'array',
          description: 'Borradores para el proveedor, cada subcontratista afectado y el equipo de obra ("int_obra"). Si omites alguno, el sistema usa una plantilla.',
          items: obj({ contacto_id: txt('Identificador del destinatario.'), texto: txt('Texto introductorio, sin fechas de actividades.') }),
        },
      },
      ['escenario_id', 'justificacion', 'mensajes'],
    ),
  },
  {
    name: 'cerrar_sin_accion',
    description: 'Cierra el caso cuando el atraso no afecta el programa. Registra el motivo en la bitácora.',
    input_schema: obj({ motivo: txt('Motivo en una o dos frases.') }),
  },
].map((t) => ({ ...t, strict: true }));
