process.env.HOLGURA_PERSISTENCIA = '0';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargarObra, programaCsv, ordenesCsv, contactosCsv, programaMsProject, leerCorreoProveedor, leerBloqueos, leerCsv } from '../src/integracion.js';
import { nuevoEstado } from '../src/estado.js';
import { ACTIVIDADES, ORDENES, HOY } from '../src/datos.js';

const base = nuevoEstado();
const mismas = (acts) => acts.map((a) => [a.nombre, a.inicio, a.fin, a.dur, a.estado, a.preds.length, a.material?.oc ?? null]);

test('ida y vuelta por CSV: lo exportado se vuelve a cargar igual', () => {
  const d = cargarObra({ programa: programaCsv(base), ordenes: ordenesCsv(base), contactos: contactosCsv(base), hoy: HOY });
  assert.deepEqual(mismas(d.actividades), mismas(ACTIVIDADES));
  assert.deepEqual(d.ordenes.map((o) => [o.id, o.lotes.length]), ORDENES.map((o) => [o.id, o.lotes.length]));
  assert.equal(d.contactos.length, base.contactos.length);
});

test('programa desde XML de MS Project', () => {
  const xml = programaMsProject(base);
  // En Project las actividades se identifican por UID: las órdenes de compra las referencian así.
  const uid = Object.fromEntries(ACTIVIDADES.map((a, i) => [a.id, String(i + 1)]));
  const ordenes = ordenesCsv(base).replace(/,(V1|V2|C1 C2)\r/g, (_, ids) => ',' + ids.split(' ').map((x) => uid[x]).join(' ') + '\r');
  const d = cargarObra({ programa: xml, ordenes, contactos: contactosCsv(base), hoy: HOY });
  assert.deepEqual(mismas(d.actividades), mismas(ACTIVIDADES));
  assert.equal(d.actividades.find((a) => a.tipo === 'hito').contractual, '2027-02-12');
  assert.match(d.origen, /MS Project/);
});

test('un archivo con problemas se rechaza con el motivo y la línea', () => {
  const malo = programaCsv(base).replace('sub_tabiques', 'sub_inexistente').replace('2027-01-13,2027-01-15', '2027-01-15,2027-01-13');
  assert.throws(
    () => cargarObra({ programa: malo, ordenes: ordenesCsv(base), contactos: contactosCsv(base), hoy: HOY }),
    (e) => e.errores.length === 2 && /línea \d+: fechas no válidas/.test(e.message) && /no está en Contactos/.test(e.message),
  );
});

test('CSV de Excel en español: punto y coma, comillas y BOM', () => {
  const filas = leerCsv('\uFEFFOC;Material;Fecha Comprometida\r\nOC-1;"Fierro; 12 mm";07/01/2027\r\n');
  assert.deepEqual(filas[0], { _linea: 2, oc: 'OC-1', material: 'Fierro; 12 mm', fecha_comprometida: '07/01/2027' });
});

test('lee el correo del proveedor', () => {
  assert.deepEqual(leerCorreoProveedor({ texto: 'La orden de compra N° 1050 llegará el 27/01' }, ORDENES, HOY), { oc: 'OC-1050', fecha: '2027-01-27' });
  assert.deepEqual(leerCorreoProveedor({ asunto: 'OC-1042', texto: 'No saldrá el 7 de enero. Nueva fecha de entrega: 21 de enero.' }, ORDENES, HOY), { oc: 'OC-1042', fecha: '2027-01-21' });
  assert.ok(leerCorreoProveedor({ texto: 'Su pedido se atrasa.' }, ORDENES, HOY).error);
});

test('lee respuestas de disponibilidad en texto libre, y no adivina', () => {
  assert.deepEqual(leerBloqueos('No podemos del 25 al 29 de enero, estamos en otra obra', HOY), [{ desde: '2027-01-25', hasta: '2027-01-29' }]);
  assert.deepEqual(leerBloqueos('Sí, tenemos gente disponible', HOY), []);
  assert.deepEqual(leerBloqueos('1', HOY), []); // dígito marcado en la llamada
  assert.equal(leerBloqueos('Uf, está complicado ese mes', HOY), null);
  assert.equal(leerBloqueos('Te llamo más tarde', HOY), null);
});
