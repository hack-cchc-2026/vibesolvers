// Motor de programación determinista.
// El modelo de lenguaje nunca calcula fechas: pide simulaciones a este motor.
//
// Reglas:
//  - Una actividad parte después de que terminan sus predecesoras.
//  - Si necesita un material, parte desde el día hábil siguiente a su llegada.
//  - Un subcontratista tiene una cuadrilla en esta obra: no traslapa actividades
//    ni trabaja en fechas que informó como bloqueadas.
//  - Nada se adelanta respecto del programa vigente: solo se mueve lo necesario.

import { alinear, sumarHabiles, siguienteHabil, difHabiles, maxFecha, esHabil } from './fechas.js';

const claveLote = (m) => `${m.oc}:${m.lote}`;

function primerHueco(ocupado, desde, dur) {
  let inicio = alinear(desde);
  for (;;) {
    const fin = sumarHabiles(inicio, dur - 1);
    const choques = ocupado.filter((o) => o.desde <= fin && o.hasta >= inicio);
    if (!choques.length) return { inicio, fin };
    inicio = siguienteHabil(maxFecha(...choques.map((o) => o.hasta)));
  }
}

/**
 * @param actividades programa vigente (cada una con inicio/fin actuales)
 * @param llegadas    { "OC:lote": fecha de llegada }
 * @param bloqueos    { subId: [{desde, hasta}] } indisponibilidad informada
 * @returns { plan: { actId: {inicio, fin} } }
 */
export function programar({ actividades, llegadas, bloqueos = {}, hoy }) {
  const plan = {};
  const ocupado = {};
  const ocupar = (sub, desde, hasta) => (ocupado[sub] ??= []).push({ desde, hasta });

  for (const [sub, lista] of Object.entries(bloqueos)) {
    for (const b of lista) ocupar(sub, b.desde, b.hasta);
  }

  const orden = actividades
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.inicio < y.a.inicio ? -1 : x.a.inicio > y.a.inicio ? 1 : x.i - y.i))
    .map((x) => x.a);

  // Lo terminado o en curso no se toca.
  for (const a of orden) {
    if (a.estado !== 'pendiente') {
      plan[a.id] = { inicio: a.inicio, fin: a.fin };
      if (a.sub) ocupar(a.sub, a.inicio, a.fin);
    }
  }

  for (const a of orden) {
    if (plan[a.id]) continue;
    const finPreds = a.preds.map((p) => {
      if (!plan[p]) throw new Error(`Programa inconsistente: ${a.id} depende de ${p}, que va después`);
      return plan[p].fin;
    });

    if (a.tipo === 'hito') {
      const fecha = finPreds.length ? maxFecha(...finPreds) : a.inicio;
      plan[a.id] = { inicio: fecha, fin: fecha };
      continue;
    }

    let desde = maxFecha(a.inicio, hoy);
    for (const f of finPreds) desde = maxFecha(desde, siguienteHabil(f));
    if (a.material) {
      const llegada = llegadas[claveLote(a.material)];
      if (!llegada) throw new Error(`Sin fecha de llegada para ${claveLote(a.material)}`);
      desde = maxFecha(desde, siguienteHabil(llegada));
    }
    const hueco = primerHueco(ocupado[a.sub] ?? [], desde, a.dur);
    plan[a.id] = hueco;
    ocupar(a.sub, hueco.inicio, hueco.fin);
  }
  return { plan };
}

/** Actividades cuyas fechas cambian entre el programa vigente y un plan. */
export function cambios(actividades, plan) {
  return actividades
    .filter((a) => plan[a.id].inicio !== a.inicio || plan[a.id].fin !== a.fin)
    .map((a) => ({
      id: a.id,
      nombre: a.nombre,
      tipo: a.tipo ?? 'actividad',
      sub: a.sub ?? null,
      antes: { inicio: a.inicio, fin: a.fin },
      despues: plan[a.id],
      dias_corrimiento: difHabiles(a.fin, plan[a.id].fin),
    }));
}

/** Llegadas vigentes según las órdenes de compra. */
export function llegadasDe(ordenes) {
  const out = {};
  for (const oc of ordenes) for (const l of oc.lotes) out[`${oc.id}:${l.id}`] = l.eta;
  return out;
}

/** Holgura de cada lote: días hábiles entre su llegada y el último día en que sirve. */
export function holguras(ordenes, actividades) {
  const filas = [];
  for (const oc of ordenes) {
    for (const l of oc.lotes) {
      const usan = actividades.filter(
        (a) => a.material && a.material.oc === oc.id && a.material.lote === l.id && a.estado === 'pendiente',
      );
      if (!usan.length) continue;
      const primerUso = usan.map((a) => a.inicio).sort()[0];
      const requerida = sumarHabiles(primerUso, -1);
      filas.push({
        oc: oc.id,
        lote: l.id,
        descripcion: l.descripcion,
        comprometida: l.comprometida,
        eta: l.eta,
        requerida,
        primer_uso: primerUso,
        actividades: usan.map((a) => a.id),
        holgura_dias: difHabiles(l.eta, requerida),
        atraso_dias: difHabiles(l.comprometida, l.eta),
      });
    }
  }
  return filas;
}

// Reglas que revisa el verificador. La lista queda en la traza de cada plan aceptado.
export const REGLAS_PLAN = [
  'Toda actividad tiene fechas',
  'Ningún hito queda antes del fin de sus predecesoras',
  'Inicio y fin caen en día hábil',
  'La duración coincide con la del programa',
  'No se mueve un trabajo terminado o en curso',
  'Nada se adelanta respecto del programa vigente',
  'Cada actividad parte después de que terminan sus predecesoras',
  'Cada actividad parte después de que llega su material',
  'Ninguna actividad cae en fechas en que el subcontratista no puede',
  'Una misma cuadrilla no tiene dos trabajos a la vez',
];

/**
 * Verificación independiente de un plan: revisa cada regla por separado, sin reutilizar
 * el algoritmo que lo generó. Devuelve la lista de infracciones (vacía = plan válido).
 */
export function verificarPlan({ actividades, plan, llegadas, bloqueos = {} }) {
  const faltas = [];
  const porSub = {};
  for (const a of actividades) {
    const p = plan[a.id];
    if (!p) {
      faltas.push(`${a.id}: sin fechas`);
      continue;
    }
    if (a.tipo === 'hito') {
      for (const pre of a.preds) if (plan[pre].fin > p.fin) faltas.push(`${a.id}: el hito queda antes de que termine ${pre}`);
      continue;
    }
    if (!esHabil(p.inicio) || !esHabil(p.fin)) faltas.push(`${a.id}: cae en día no hábil`);
    if (difHabiles(p.inicio, p.fin) !== a.dur - 1) faltas.push(`${a.id}: la duración no coincide`);
    if (a.estado !== 'pendiente') {
      if (p.inicio !== a.inicio || p.fin !== a.fin) faltas.push(`${a.id}: se movió un trabajo ya iniciado`);
    } else {
      if (p.inicio < a.inicio) faltas.push(`${a.id}: se adelantó respecto del programa vigente`);
      for (const pre of a.preds) if (plan[pre].fin >= p.inicio) faltas.push(`${a.id}: parte antes de que termine ${pre}`);
      if (a.material) {
        const llegada = llegadas[claveLote(a.material)];
        if (!llegada || llegada >= p.inicio) faltas.push(`${a.id}: parte antes de que llegue el material`);
      }
      for (const b of bloqueos[a.sub] ?? []) {
        if (b.desde <= p.fin && b.hasta >= p.inicio) faltas.push(`${a.id}: cae en fechas en que el subcontratista no puede`);
      }
    }
    (porSub[a.sub] ??= []).push({ id: a.id, ...p });
  }
  for (const lista of Object.values(porSub)) {
    lista.sort((x, y) => (x.inicio < y.inicio ? -1 : 1));
    for (let i = 1; i < lista.length; i++) {
      if (lista[i].inicio <= lista[i - 1].fin) faltas.push(`${lista[i].id}: se traslapa con ${lista[i - 1].id} (misma cuadrilla)`);
    }
  }
  return faltas;
}
