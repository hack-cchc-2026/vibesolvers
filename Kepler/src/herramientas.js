// Herramientas del agente. Son las mismas en modo LLM y en modo guion.
// Cada una devuelve { datos, resumen, detalle? }: `datos` vuelve al agente, `resumen` va a la
// bitácora y `detalle` a la traza del caso.
//
// A propósito NO existe una herramienta para comunicar la reprogramación ni para cambiar
// el programa: eso lo ejecuta el sistema solo cuando el administrador aprueba (ver aprobar()).

import { estado, contacto, nombreDe, registrar, notificar } from './estado.js';
import { programar, cambios, llegadasDe, holguras, verificarPlan } from './motor.js';
import { difHabiles, legible, rango } from './fechas.js';
import { contactar, simularProveedor, simularDisponibilidad, simularAcuse, CANALES } from './canales.js';
import { leerBloqueos } from './integracion.js';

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
const advertir = (caso, texto) => {
  if (!caso.advertencias.includes(texto)) caso.advertencias.push(texto);
};

/** Huella de los datos sobre los que se calculó una propuesta: si cambian, la propuesta caduca. */
export const huella = () => `${estado.version_programa}|${JSON.stringify(llegadasDe(estado.ordenes))}`;

function evaluar(caso, llegadasOc, costo) {
  const oc = orden(caso.oc);
  const llegadas = llegadasDe(estado.ordenes);
  for (const [lote, fecha] of Object.entries(llegadasOc)) llegadas[`${oc.id}:${lote}`] = fecha;
  const { plan } = programar({ actividades: estado.actividades, llegadas, bloqueos: caso.bloqueos, hoy: estado.hoy });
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
    return { datos, resumen };
  },

  async consultar_proveedor(caso, { oc_id, pregunta }) {
    const oc = orden(oc_id);
    const prov = contacto(oc.proveedor);
    const r = await contactar(caso.id, prov, pregunta, { tipo: 'consulta', simular: () => simularProveedor(oc.id) });
    if (r.estado !== 'respondida') {
      caso.opciones_proveedor = [];
      advertir(caso, `${prov.nombre} no respondió la consulta por alternativas. Conviene llamarlo: podría haber una entrega parcial o exprés que no se evaluó.`);
      return {
        datos: { proveedor: prov.nombre, respondio: false, opciones: [] },
        resumen: `${prov.nombre} no respondió por ${prov.canales.map((c) => CANALES[c].nombre).join(', ')}. Se sigue solo con la fecha informada.`,
        detalle: { intentos: r.intentos },
      };
    }
    caso.opciones_proveedor = r.respuesta.opciones ?? [];
    if (!r.respuesta.opciones) advertir(caso, `La respuesta de ${prov.nombre} no pudo leerse como alternativas con fecha y costo. Revísala en Mensajes.`);
    const ops = caso.opciones_proveedor;
    return {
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
    const r = await contactar(caso.id, sub, texto, { tipo: 'consulta', simular: () => simularDisponibilidad(sub.id, desde, hasta) });
    if (!caso.consultados.includes(sub.id)) caso.consultados.push(sub.id);
    const pendiente = (motivo) => {
      if (!caso.sin_respuesta.includes(sub.id)) caso.sin_respuesta.push(sub.id);
      advertir(caso, `${sub.nombre}: ${motivo} Sus fechas en la propuesta son un supuesto. Llámalo al ${sub.telefono} antes de aprobar.`);
    };

    if (r.estado !== 'respondida') {
      pendiente(`no respondió por ${sub.canales.map((c) => CANALES[c].nombre).join(', ')}.`);
      return {
        datos: { subcontratista: sub.nombre, respondio: false, nota: 'Sin respuesta en ningún canal. El motor lo supone disponible y la propuesta lo marcará como riesgo.' },
        resumen: `${sub.nombre} no respondió por ningún canal. Queda como riesgo para el administrador.`,
        detalle: { intentos: r.intentos },
      };
    }

    const bloqueos = r.respuesta.bloqueos ?? leerBloqueos(r.respuesta.texto, estado.hoy);
    if (!bloqueos) {
      pendiente('respondió, pero no se pudieron leer fechas en su mensaje.');
      return {
        datos: {
          subcontratista: sub.nombre,
          respondio: true,
          respuesta: r.respuesta.texto,
          requiere_interpretacion: true,
          nota: 'No se pudieron leer fechas. Si el texto las indica con claridad, regístralas con registrar_bloqueos.',
        },
        resumen: `${sub.nombre} respondió por ${via(r)}, pero su mensaje no se pudo leer como fechas.`,
        detalle: { intentos: r.intentos },
      };
    }
    caso.bloqueos[sub.id] = bloqueos;
    caso.sin_respuesta = caso.sin_respuesta.filter((s) => s !== sub.id);
    return {
      datos: { subcontratista: sub.nombre, respondio: true, canal: r.canal, respuesta: r.respuesta.texto, no_disponible: bloqueos },
      resumen:
        (bloqueos.length ? `${sub.nombre} no puede del ${bloqueos.map((b) => rango(b.desde, b.hasta)).join(' ni del ')}.` : `${sub.nombre} tiene disponibilidad en todo el período.`) +
        ` Respondió por ${via(r)}${escalado(r)}.`,
      detalle: { intentos: r.intentos },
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
    return { datos: { registrado: true }, resumen: `Registró ${plural(no_disponible.length, 'período', 'períodos')} sin disponibilidad de ${sub.nombre}, leídos de su mensaje.` };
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
    return {
      datos: { estado: 'pendiente_aprobacion', nota: 'La propuesta quedó a la espera del administrador de obra. Nada se ha comunicado.' },
      resumen: `Propone "${esc.nombre}"${caso.evaluacion.coincide ? '' : ` (no es la de menor costo total: ${pesos(caso.evaluacion.sobrecosto)} sobre "${referencia.nombre}")`}. Queda a la espera del administrador; nada se ha comunicado.`,
    };
  },

  async cerrar_sin_accion(caso, { motivo }) {
    caso.estado = 'sin_accion';
    caso.cierre = motivo;
    return { datos: { estado: 'sin_accion' }, resumen: motivo };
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
  const riesgos = caso.advertencias.filter((a) => !ajenos.some((n) => a.startsWith(`${n}:`)));
  return { escenario: esc.id, justificacion, autor, creada: new Date().toISOString(), huella: huella(), riesgos, mensajes };
}

async function despachar(caso, m) {
  const c = contacto(m.contacto);
  const cuerpo = [m.texto, ...m.detalle.map((d) => '• ' + d)].join('\n');
  const r = await contactar(caso.id, c, cuerpo, { tipo: 'reprogramacion', simular: () => simularAcuse(c) });
  m.entrega = {
    estado: r.estado === 'respondida' ? 'confirmado' : r.estado === 'sin_respuesta' ? 'sin_acuse' : 'fallido',
    canal: r.canal,
    intentos: r.intentos.length,
  };
  notificar();
}

async function comunicar(caso, pendientes) {
  await Promise.all(pendientes.map((m) => despachar(caso, m)));
  const por = (e) => caso.propuesta.mensajes.filter((m) => m.entrega?.estado === e);
  const fallidos = por('fallido');
  const sinAcuse = por('sin_acuse');
  registrar(
    'sistema',
    fallidos.length ? 'Comunicó la reprogramación con fallas' : 'Comunicó la reprogramación',
    `${plural(por('confirmado').length, 'destinatario confirmó', 'destinatarios confirmaron')} recepción` +
      (sinAcuse.length ? `; sin acuse: ${sinAcuse.map((m) => nombreDe(m.contacto)).join(', ')}` : '') +
      (fallidos.length ? `; NO entregado a: ${fallidos.map((m) => nombreDe(m.contacto)).join(', ')}. Queda pendiente de reenvío` : '') +
      '.',
    caso.id,
  );
  caso.estado = 'aprobado';
  caso.resuelto = new Date().toISOString();
  notificar();
}

/** Lo único que comunica y cambia el programa. Solo se llama desde la acción del administrador. */
export function aprobar(caso, ediciones = []) {
  if (caso.estado !== 'pendiente_aprobacion') throw new Error('El caso no tiene una propuesta pendiente.');
  const esc = caso.escenarios[caso.propuesta.escenario];
  const oc = orden(caso.oc);
  const admin = estado.obra.administrador;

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
      m.texto = nuevo;
      m.editado = true;
      editados++;
    }
  }
  caso.decision = {
    resultado: caso.propuesta.autor !== 'agente' ? 'cambio_alternativa' : editados ? 'aprobada_con_ediciones' : 'aprobada_sin_cambios',
    ms_espera: Date.now() - Date.parse(caso.propuesta.creada),
  };
  registrar(admin, 'Aprobó la reprogramación', `"${esc.nombre}"${editados ? `, con ${plural(editados, 'mensaje editado', 'mensajes editados')}` : ''}${caso.propuesta.riesgos.length ? `. Aceptó ${plural(caso.propuesta.riesgos.length, 'riesgo señalado', 'riesgos señalados')}` : ''}.`, caso.id);

  for (const a of estado.actividades) {
    a.inicio = esc.plan[a.id].inicio;
    a.fin = esc.plan[a.id].fin;
  }
  for (const l of oc.lotes) l.eta = esc.llegadas[l.id];
  estado.version_programa++;
  registrar('sistema', `Publicó el programa versión ${estado.version_programa}`, `${plural(esc.cambios.length, 'fecha actualizada', 'fechas actualizadas')}. Plan verificado antes de publicar.`, caso.id);

  caso.estado = 'comunicando';
  notificar();
  return comunicar(caso, caso.propuesta.mensajes);
}

/** Reenvía solo lo que no se entregó: nadie recibe dos veces el mismo mensaje. */
export function reenviar(caso) {
  const fallidos = caso.propuesta?.mensajes.filter((m) => m.entrega?.estado === 'fallido') ?? [];
  if (caso.estado !== 'aprobado' || !fallidos.length) throw new Error('No hay mensajes pendientes de reenvío.');
  registrar(estado.obra.administrador, 'Pidió reenviar', `${plural(fallidos.length, 'mensaje no entregado', 'mensajes no entregados')}.`, caso.id);
  caso.estado = 'comunicando';
  return comunicar(caso, fallidos);
}

export function rechazar(caso, motivo) {
  if (caso.estado !== 'pendiente_aprobacion') throw new Error('El caso no tiene una propuesta pendiente.');
  caso.estado = 'rechazado';
  caso.cierre = motivo || 'Sin motivo indicado.';
  caso.resuelto = new Date().toISOString();
  caso.decision = { resultado: 'rechazada', ms_espera: Date.now() - Date.parse(caso.propuesta.creada) };
  registrar(estado.obra.administrador, 'Rechazó la propuesta', `${caso.cierre} No se comunicó nada y el programa no cambió.`, caso.id);
}

export function elegirAlternativa(caso, escenarioId) {
  if (caso.estado !== 'pendiente_aprobacion') throw new Error('El caso no tiene una propuesta pendiente.');
  const esc = caso.escenarios[escenarioId];
  if (!esc) throw new Error('Ese escenario no fue simulado.');
  const rec = caso.recomendacion;
  caso.propuesta =
    rec?.escenario === esc.id
      ? structuredClone(rec)
      : construirPropuesta(caso, esc, `El administrador pidió preparar esta alternativa.${rec ? ` El agente recomendaba "${caso.escenarios[rec.escenario].nombre}".` : ''}`, [], 'administrador');
  registrar(estado.obra.administrador, 'Cambió la alternativa', `Pidió preparar "${esc.nombre}".`, caso.id);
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
