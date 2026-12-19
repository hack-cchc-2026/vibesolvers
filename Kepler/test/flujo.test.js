// Flujo completo del agente en modo guion, sin red ni credenciales.
process.env.HOLGURA_MODO = 'guion';
process.env.HOLGURA_PASO_MS = '0';
process.env.HOLGURA_ESPERA_MS = '15';
process.env.HOLGURA_RESPUESTA_MS = '0';
process.env.HOLGURA_PERSISTENCIA = '0';

import test from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../src/estado.js');
const { recibirCorreo, reanalizar } = await import('../src/agente.js');
const { aprobar, rechazar, elegirAlternativa, reenviar, IMPLEMENTACION } = await import('../src/herramientas.js');
const { ESCENARIOS } = await import('../src/datos.js');
const { resumenControl } = await import('../src/control.js');

const correo = (k) => ({ de: ESCENARIOS[k].de, asunto: ESCENARIOS[k].asunto, texto: ESCENARIOS[k].aviso });
const analizar = async (k) => {
  const caso = recibirCorreo(correo(k));
  await caso.trabajo;
  return caso;
};
const salientes = (tipo) => E.estado.mensajes.filter((m) => m.direccion === 'saliente' && m.tipo === tipo);
const destinatarios = () => [...new Set(salientes('reprogramacion').map((m) => m.contacto))];

test('atraso de ventanas: propone, y solo comunica cuando el administrador aprueba', async () => {
  E.reiniciar();
  const caso = await analizar('ventanas');
  assert.equal(caso.estado, 'pendiente_aprobacion');
  assert.equal(caso.propuesta.escenario, 'parcial_expres');
  assert.deepEqual(Object.keys(caso.escenarios).sort(), ['parcial', 'parcial_expres', 'sin_gestion']);
  assert.equal(caso.escenarios.sin_gestion.hito.atraso_dias, 23);
  assert.deepEqual(caso.propuesta.riesgos, []);
  assert.equal(caso.evaluacion.coincide, true);
  assert.equal(caso.evaluacion.ahorro_vs_no_gestionar, 17200000);

  // Antes de aprobar: solo consultas, programa intacto.
  assert.equal(salientes('reprogramacion').length, 0);
  assert.equal(E.estado.version_programa, 1);
  assert.equal(E.estado.actividades.find((a) => a.id === 'V1').inicio, '2027-01-08');

  await aprobar(caso, [{ contacto: 'sub_tabiques', texto: 'Texto editado por el administrador.' }]);
  assert.equal(caso.estado, 'aprobado');
  assert.equal(caso.decision.resultado, 'aprobada_con_ediciones');
  assert.equal(E.estado.version_programa, 2);
  assert.equal(E.estado.actividades.find((a) => a.tipo === 'hito').fin, '2027-02-09');
  assert.equal(destinatarios().length, 8);
  assert.ok(caso.propuesta.mensajes.every((m) => m.entrega.estado === 'confirmado'));
  assert.ok(salientes('reprogramacion').some((m) => m.texto.startsWith('Texto editado por el administrador.')));
});

test('la traza registra cada paso con duración, entrada y salida', async () => {
  E.reiniciar();
  const caso = await analizar('ventanas');
  const herramientas = caso.pasos.filter((p) => p.tipo === 'herramienta');
  assert.equal(herramientas.length, 13);
  assert.ok(herramientas.every((p) => typeof p.ms === 'number' && p.entrada && p.salida && p.resumen));
  const m = resumenControl().por_caso[caso.id];
  assert.equal(m.consultas, 7);
  assert.equal(m.respondidas, 7);
  assert.equal(m.escaladas, 0);
  assert.ok(m.ms_agente > 0);
});

test('atraso menor de cocinas: cierra sin molestar a nadie', async () => {
  E.reiniciar();
  const caso = await analizar('cocinas');
  assert.equal(caso.estado, 'sin_accion');
  assert.equal(E.estado.mensajes.filter((m) => m.direccion === 'saliente').length, 0);
});

test('rechazo y cambio de alternativa no comunican nada', async () => {
  E.reiniciar();
  const caso = await analizar('ventanas');
  elegirAlternativa(caso, 'parcial');
  assert.equal(caso.propuesta.autor, 'administrador');
  elegirAlternativa(caso, 'parcial_expres');
  assert.equal(caso.propuesta.autor, 'agente'); // vuelve la recomendación original
  rechazar(caso, 'Prefiero negociar el cargo exprés.');
  assert.equal(caso.estado, 'rechazado');
  assert.equal(salientes('reprogramacion').length, 0);
  assert.equal(E.estado.version_programa, 1);
  assert.throws(() => aprobar(caso));
});

test('con el agente en pausa, el aviso se registra pero nadie actúa', async () => {
  E.reiniciar();
  E.estado.pausado = true;
  const caso = recibirCorreo(correo('ventanas'));
  assert.equal(caso.estado, 'detenido');
  assert.equal(caso.pasos.length, 0);
  E.estado.pausado = false;
  reanalizar(caso);
  await caso.trabajo;
  assert.equal(caso.estado, 'pendiente_aprobacion');
});

// ---------- Fallas ----------

test('WhatsApp caído: escala a correo y resuelve igual', async () => {
  E.reiniciar();
  E.estado.fallas.whatsapp_caido = true;
  const caso = await analizar('ventanas');
  assert.equal(caso.estado, 'pendiente_aprobacion');
  assert.equal(caso.propuesta.escenario, 'parcial_expres');
  const m = resumenControl().por_caso[caso.id];
  assert.equal(m.escaladas, 6);
  assert.equal(m.por_canal.whatsapp.fallos, 6);
  assert.equal(m.respondidas, 7);
});

test('subcontratista que solo contesta el teléfono: se llega a él por llamada', async () => {
  E.reiniciar();
  E.estado.fallas.sub_no_responde_whatsapp = true;
  const caso = await analizar('ventanas');
  const paso = caso.pasos.find((p) => p.titulo.includes('Tabiques Maipo'));
  assert.deepEqual(paso.detalle.intentos.map((i) => [i.canal, i.resultado]), [['whatsapp', 'sin_respuesta'], ['correo', 'sin_respuesta'], ['llamada', 'respondido']]);
  assert.deepEqual(caso.propuesta.riesgos, []);
  assert.equal(caso.escenarios.sin_gestion.hito.atraso_dias, 23);
});

test('subcontratista que no contesta nada: propone igual y lo declara como riesgo', async () => {
  E.reiniciar();
  E.estado.fallas.sub_no_responde = true;
  const caso = await analizar('ventanas');
  assert.equal(caso.estado, 'pendiente_aprobacion');
  assert.equal(caso.propuesta.riesgos.length, 1);
  assert.match(caso.propuesta.riesgos[0], /^Tabiques Maipo: no respondió/);
  await aprobar(caso);
  assert.equal(caso.propuesta.mensajes.find((m) => m.contacto === 'sub_tabiques').entrega.estado, 'sin_acuse');
});

test('sistema de compras caído: sigue con la última copia y lo advierte', async () => {
  E.reiniciar();
  E.estado.fallas.erp_caido = true;
  const caso = await analizar('ventanas');
  assert.equal(caso.estado, 'pendiente_aprobacion');
  assert.match(caso.propuesta.riesgos[0], /sistema de compras no respondió/);
});

test('correo ilegible o con fecha pasada: sube a una persona, el agente no adivina', () => {
  E.reiniciar();
  const a = recibirCorreo({ asunto: 'Aviso', texto: 'Tendremos un atraso en su pedido.' });
  assert.equal(a.estado, 'revision_humana');
  const b = recibirCorreo({ asunto: 'OC-1042', texto: 'La OC-1042 llegará el 2 de enero de 2027.' });
  assert.equal(b.estado, 'revision_humana');
  assert.equal(E.estado.ordenes[0].lotes[0].eta, '2027-01-07'); // nada cambió
});

test('el mismo aviso dos veces no abre dos casos', async () => {
  E.reiniciar();
  const caso = await analizar('ventanas');
  const otro = recibirCorreo(correo('ventanas'));
  assert.equal(otro.id, caso.id);
  assert.equal(E.estado.casos.length, 1);
});

test('un aviso nuevo deja obsoleta la propuesta pendiente y no se puede aprobar', async () => {
  E.reiniciar();
  const viejo = await analizar('ventanas');
  const nuevo = recibirCorreo({ asunto: 'Atraso OC-1042', texto: 'Corrección: la OC-1042 llegará el 28 de enero de 2027.' });
  await nuevo.trabajo;
  assert.equal(viejo.estado, 'obsoleta');
  assert.throws(() => aprobar(viejo));
  assert.equal(nuevo.estado, 'pendiente_aprobacion');
  assert.equal(E.estado.version_programa, 1);
});

test('si los datos cambian después de proponer, la aprobación se rechaza', async () => {
  E.reiniciar();
  const caso = await analizar('ventanas');
  E.estado.ordenes[1].lotes[0].eta = '2027-02-20'; // otra orden cambió por fuera
  assert.throws(() => aprobar(caso), /cambiaron después/);
  assert.equal(caso.estado, 'obsoleta');
  assert.equal(salientes('reprogramacion').length, 0);
});

test('si el envío falla, reenviar entrega solo a quien faltó', async () => {
  E.reiniciar();
  const caso = await analizar('ventanas');
  const interno = E.contacto('int_obra');
  interno.canales = ['whatsapp'];
  E.estado.fallas.whatsapp_caido = true;
  await aprobar(caso);
  assert.equal(caso.propuesta.mensajes.find((m) => m.contacto === 'int_obra').entrega.estado, 'fallido');
  const antes = salientes('reprogramacion').length;
  E.estado.fallas.whatsapp_caido = false;
  await reenviar(caso);
  assert.equal(salientes('reprogramacion').length, antes + 1);
  assert.ok(caso.propuesta.mensajes.every((m) => m.entrega.estado === 'confirmado'));
});

test('el agente no tiene herramientas para comunicar la reprogramación ni cambiar el programa', () => {
  assert.deepEqual(Object.keys(IMPLEMENTACION).sort(), [
    'analizar_impacto', 'cerrar_sin_accion', 'consultar_disponibilidad', 'consultar_proveedor',
    'proponer_reprogramacion', 'registrar_bloqueos', 'revisar_ordenes_compra', 'simular_escenario',
  ]);
});
