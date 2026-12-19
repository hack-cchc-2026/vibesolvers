// Vigilancia continua (etapa E0) y seguimiento de lo ocurrido en obra (etapa E9).
//
// E0: el sistema no espera a que el proveedor avise. Una vez al día revisa la holgura de cada
//     lote crítico y, a los proveedores con entrega próxima, les pide confirmar la fecha. Si
//     responden con otra fecha, eso entra como un aviso y abre un caso.
// E9: cuando el material llega, se registra la fecha real. La diferencia con lo informado
//     dice qué tan confiables son las fechas de cada proveedor.

import { estado, registrar, contacto, nombreDe, notificar } from './estado.js';
import { holguras } from './motor.js';
import { difHabiles, legible } from './fechas.js';
import { contactar } from './canales.js';
import { adaptar, normalizarPorReglas } from './normalizador.js';
import { recibirAviso, contextoEntrada } from './agente.js';
import { avisarAdministrador } from './herramientas.js';
import { programar, cancelar, alVencer } from './reloj.js';
import { cfg } from './config.js';

const ABIERTOS = ['analizando', 'pendiente_aprobacion', 'comunicando'];
const DIAS_AVISO = () => Number(cfg.env('HOLGURA_DIAS_CONFIRMACION') || 5); // días hábiles antes de la entrega

/** Fecha de hoy en Chile, AAAA-MM-DD. */
const hoyReal = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());

/** Próximas 08:00 de Chile, en ms. */
function proximaRevision(desde = Date.now()) {
  for (let t = Math.ceil(desde / 60000) * 60000 + 60000; ; t += 60000) {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(t));
    if (p === '08:00') return t;
  }
}

async function confirmarFecha(oc, lote) {
  const prov = contacto(oc.proveedor);
  const pregunta = `Hola. Tenemos programada la entrega de la ${oc.id} (${lote.descripcion.toLowerCase()}) para el ${legible(lote.eta)}. ¿Se mantiene esa fecha? Si cambió, indíquenos la nueva fecha de entrega.`;
  const r = await contactar(null, prov, pregunta, {
    tipo: 'confirmacion',
    clave: `conf:${oc.id}:${lote.id}:${lote.eta}`, // una vez por fecha: no se insiste todos los días
    simular: () => ({ texto: `Confirmamos la entrega de la ${oc.id} para el ${legible(lote.eta)}.` }),
  });
  if (r.estado !== 'respondida') {
    registrar('sistema', 'Fecha sin confirmar', `${prov.nombre} no confirmó la entrega de la ${oc.id} (${lote.descripcion.toLowerCase()}) del ${legible(lote.eta)}.`, null, { etapa: 'E0', datos: { oc: oc.id, lote: lote.id, eta: lote.eta } });
    avisarAdministrador(null, 'entrega sin confirmar', `${prov.nombre} no confirmó la entrega de la ${oc.id} del ${legible(lote.eta)}. Teléfono: ${prov.telefono}.`);
    return 'sin_respuesta';
  }
  // La respuesta se lee igual que cualquier aviso: si trae otra fecha, abre un caso.
  const evento = normalizarPorReglas(adaptar({ formato: 'correo', cuerpo: { de: prov.correo, asunto: `Confirmación ${oc.id}`, texto: `${oc.id} ${lote.descripcion}. ${r.respuesta.texto}` } }), contextoEntrada());
  const fecha = evento.datos?.fecha;
  if (evento.clase === 'aviso_atraso' && fecha && fecha !== lote.eta && !evento.requiere_revision) {
    evento.canal = r.canal;
    evento.texto = r.respuesta.texto;
    evento.datos.lotes = [lote.id];
    recibirAviso(evento);
    return 'cambio';
  }
  lote.confirmada = lote.eta;
  registrar(prov.nombre, 'Confirmó la fecha de entrega', `${oc.id} · ${lote.descripcion}: ${legible(lote.eta)}.`, null, { etapa: 'E0', datos: { oc: oc.id, lote: lote.id, eta: lote.eta, canal: r.canal } });
  notificar();
  return 'confirmada';
}

/** Revisión de las órdenes de compra. Devuelve un resumen; las confirmaciones siguen su curso. */
export function revisarOrdenes({ confirmar = true } = {}) {
  if (cfg.env('HOLGURA_FECHA') === 'real' && estado.hoy !== hoyReal()) estado.hoy = hoyReal();
  const filas = holguras(estado.ordenes, estado.actividades);
  const criticos = filas.filter((f) => f.holgura_dias < 0);
  const sinCaso = criticos.filter((f) => !estado.casos.some((c) => c.oc === f.oc && ABIERTOS.includes(c.estado)));
  const porConfirmar = [];
  for (const oc of estado.ordenes) {
    if (estado.casos.some((c) => c.oc === oc.id && ABIERTOS.includes(c.estado))) continue;
    for (const lote of oc.lotes) {
      if (lote.llegada_real || lote.confirmada === lote.eta || lote.eta < estado.hoy) continue;
      if (difHabiles(estado.hoy, lote.eta) <= DIAS_AVISO()) porConfirmar.push({ oc, lote });
    }
  }
  const resumen = { hoy: estado.hoy, lotes: filas.length, holgura_minima_dias: filas.length ? Math.min(...filas.map((f) => f.holgura_dias)) : null, criticos: criticos.map((f) => `${f.oc}:${f.lote}`), por_confirmar: porConfirmar.map((p) => `${p.oc.id}:${p.lote.id}`) };
  registrar('sistema', 'Revisión de órdenes de compra', `${filas.length} lotes revisados${criticos.length ? `; ${criticos.length} llegan después de lo que necesita el programa` : ''}${confirmar && porConfirmar.length ? `; se pide confirmar ${porConfirmar.length} entregas próximas` : ''}.`, null, { etapa: 'E0', datos: resumen });
  for (const f of sinCaso) avisarAdministrador(null, 'material fuera de plazo sin caso abierto', `El lote ${f.lote} de la ${f.oc} llega ${-f.holgura_dias} días hábiles después de lo que necesita el programa.`);
  if (confirmar && !estado.pausado) for (const p of porConfirmar) confirmarFecha(p.oc, p.lote).catch((e) => registrar('sistema', 'Error al confirmar una entrega', e.message, null, { etapa: 'E0' }));
  return resumen;
}

alVencer('revision_diaria', () => {
  programar('revision_diaria', proximaRevision(), {});
  revisarOrdenes();
});

/** Deja programada la revisión diaria (08:00 de Chile). Se activa con HOLGURA_VIGILANCIA=1. */
export function iniciarVigilancia() {
  if (cfg.env('HOLGURA_VIGILANCIA') !== '1') {
    cancelar((t) => t.tipo === 'revision_diaria');
    return false;
  }
  if (!estado.tareas.some((t) => t.tipo === 'revision_diaria')) programar('revision_diaria', proximaRevision(), {});
  return true;
}

/** E9: llegó el material. Se compara con lo comprometido y con la última fecha informada. */
export function registrarLlegada(ocId, loteId, fechaReal, quien = estado.obra.administrador) {
  const oc = estado.ordenes.find((o) => o.id === ocId);
  const lote = oc?.lotes.find((l) => l.id === loteId);
  if (!lote) throw new Error('No existe ese lote en esa orden de compra.');
  if (!/^\d{4}-\d\d-\d\d$/.test(String(fechaReal)) || Number.isNaN(Date.parse(fechaReal))) throw new Error('La fecha debe tener el formato AAAA-MM-DD.');
  lote.llegada_real = fechaReal;
  const datos = { oc: oc.id, lote: lote.id, proveedor: oc.proveedor, comprometida: lote.comprometida, informada: lote.eta, real: fechaReal, desvio_vs_informada_dias: difHabiles(lote.eta, fechaReal), desvio_vs_comprometida_dias: difHabiles(lote.comprometida, fechaReal) };
  registrar(quien, 'Registró la llegada de un material', `${oc.id} · ${lote.descripcion}: llegó el ${legible(fechaReal)} (${nombreDe(oc.proveedor)} había informado el ${legible(lote.eta)}).`, null, { etapa: 'E9', datos });
  notificar();
  return datos;
}

/** Qué tan exactas son las fechas que informa cada proveedor (a partir de las llegadas registradas). */
export function exactitudProveedores() {
  const out = {};
  for (const oc of estado.ordenes) {
    for (const l of oc.lotes) {
      if (!l.llegada_real) continue;
      const k = (out[oc.proveedor] ??= { llegadas: 0, a_tiempo: 0, desvio: 0 });
      const d = difHabiles(l.eta, l.llegada_real);
      k.llegadas++;
      if (d <= 0) k.a_tiempo++;
      k.desvio += Math.max(0, d);
    }
  }
  return Object.fromEntries(Object.entries(out).map(([id, k]) => [id, { nombre: nombreDe(id), llegadas: k.llegadas, a_tiempo: k.a_tiempo, desvio_medio_dias: k.desvio / k.llegadas }]));
}

export const RUTAS_VIGILANCIA = {
  'POST /api/vigilancia': () => revisarOrdenes(),
  'POST /api/llegadas': ({ cuerpo, quien }) => registrarLlegada(String(cuerpo?.oc ?? ''), String(cuerpo?.lote ?? ''), String(cuerpo?.fecha ?? ''), quien),
  'GET /api/proveedores/exactitud': () => exactitudProveedores(),
};
