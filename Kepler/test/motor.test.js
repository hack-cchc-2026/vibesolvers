import test from 'node:test';
import assert from 'node:assert/strict';
import { programar, cambios, llegadasDe, holguras } from '../src/motor.js';
import { ACTIVIDADES, ORDENES, HOY } from '../src/datos.js';
import { sumarHabiles, difHabiles, alinear } from '../src/fechas.js';

const BLOQUEOS = {
  sub_cristales: [{ desde: '2027-01-25', hasta: '2027-01-29' }],
  sub_tabiques: [{ desde: '2027-02-08', hasta: '2027-02-19' }],
  sub_montajes: [{ desde: '2027-02-10', hasta: '2027-02-12' }],
};
const base = llegadasDe(ORDENES);
const correr = (llegadas, bloqueos = BLOQUEOS) =>
  programar({ actividades: ACTIVIDADES, llegadas: { ...base, ...llegadas }, bloqueos, hoy: HOY }).plan;

test('días hábiles', () => {
  assert.equal(sumarHabiles('2027-01-08', 1), '2027-01-11');
  assert.equal(sumarHabiles('2027-01-11', -1), '2027-01-08');
  assert.equal(alinear('2027-01-09'), '2027-01-11');
  assert.equal(difHabiles('2027-02-12', '2027-03-17'), 23);
  assert.equal(difHabiles('2027-02-12', '2027-02-09'), -3);
});

test('el motor reproduce la línea base sin cambios', () => {
  const plan = correr({});
  assert.deepEqual(cambios(ACTIVIDADES, plan), []);
});

test('sin gestión: el hito se va a marzo por la disponibilidad de subcontratistas', () => {
  const plan = correr({ 'OC-1042:L1': '2027-01-21', 'OC-1042:L2': '2027-01-21' });
  assert.deepEqual(plan.V1, { inicio: '2027-02-01', fin: '2027-02-03' });
  assert.deepEqual(plan.T1, { inicio: '2027-02-22', fin: '2027-02-25' });
  assert.equal(plan.H1.fin, '2027-03-17');
});

test('entrega parcial sola no alcanza', () => {
  const plan = correr({ 'OC-1042:L1': '2027-01-08', 'OC-1042:L2': '2027-01-21' });
  assert.deepEqual(plan.V1, { inicio: '2027-01-11', fin: '2027-01-13' });
  assert.equal(plan.H1.fin, '2027-03-11');
});

test('parcial con despacho exprés salva el hito contractual', () => {
  const plan = correr({ 'OC-1042:L1': '2027-01-08', 'OC-1042:L2': '2027-01-15' });
  assert.deepEqual(plan.V2, { inicio: '2027-01-18', fin: '2027-01-20' });
  assert.deepEqual(plan.T2, { inicio: '2027-01-21', fin: '2027-01-26' });
  assert.deepEqual(plan.B1, { inicio: '2027-01-27', fin: '2027-02-01' });
  assert.equal(plan.H1.fin, '2027-02-09');
  assert.deepEqual(plan.B3, { inicio: '2027-01-06', fin: '2027-01-08' }); // lo no afectado no se mueve
});

test('atraso menor de cocinas: lo absorbe la holgura', () => {
  const plan = correr({ 'OC-1050:L1': '2027-01-27' });
  assert.deepEqual(cambios(ACTIVIDADES, plan), []);
  const h = holguras(ORDENES, ACTIVIDADES).find((x) => x.oc === 'OC-1050');
  assert.equal(h.holgura_dias, 3);
});
