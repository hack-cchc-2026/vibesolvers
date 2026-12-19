// Arnés de agentes, conversación con contrapartes, trazabilidad y recuperación ante reinicios.
process.env.HOLGURA_MODO = 'guion';
process.env.HOLGURA_PASO_MS = '0';
process.env.HOLGURA_ESPERA_MS = '15';
process.env.HOLGURA_RESPUESTA_MS = '0';
process.env.HOLGURA_PERSISTENCIA = '0';

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const E = await import('../src/estado.js');
const { recibirCorreo } = await import('../src/agente.js');
const { aprobar } = await import('../src/herramientas.js');
const { mundo, recibirRespuesta } = await import('../src/canales.js');
const { ESCENARIOS } = await import('../src/datos.js');
const { definirAgente, ejecutarAgente, extraer, validarEntrada, usarCliente, ErrorAgente, agentes } = await import('../src/harness.js');
const { leerDisponibilidad, leerAcuse, leerConModelo } = await import('../src/interprete.js');
const { finDePlazo, enHorario } = await import('../src/config.js');

const correo = (k) => ({ de: ESCENARIOS[k].de, asunto: ESCENARIOS[k].asunto, texto: ESCENARIOS[k].aviso });
const analizar = async (k) => {
  const caso = recibirCorreo(correo(k));
  await caso.trabajo;
  return caso;
};
const limpiarMundo = () => Object.assign(mundo, { mudos: {}, ambiguos: {}, objetan: {} });

// Cliente falso del modelo: responde con los turnos que se le entregan, en orden.
function clienteFalso(turnos) {
  let n = 0;
  const create = async (req) => {
    const t = turnos[Math.min(n++, turnos.length - 1)];
    if (t instanceof Error) throw t;
    const r = typeof t === 'function' ? t(req) : t;
    return { model: req.model, stop_reason: r.stop_reason ?? (r.usos?.length ? 'tool_use' : 'end_turn'), usage: { input_tokens: 100, output_tokens: 20 }, content: [...(r.texto ? [{ type: 'text', text: r.texto }] : []), ...(r.usos ?? []).map(([name, input], i) => ({ type: 'tool_use', id: `tu_${n}_${i}`, name, input }))] };
  };
  return { messages: { create }, beta: { messages: { create } }, llamadas: () => n };
}

// ---------- Arnés ----------

const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const PRUEBA = definirAgente({
  nombre: 'prueba', version: '0.0.1', descripcion: 'Agente de prueba', sistema: 'Prueba.',
  herramientas: [{ name: 'sumar', description: 'Suma', input_schema: obj({ a: { type: 'number' }, b: { type: 'number' } }) }, { name: 'cerrar', description: 'Cierra', input_schema: obj({ total: { type: 'number' } }) }],
  terminales: ['cerrar'],
});

test('arnés: valida las entradas, rechaza herramientas ajenas y cierra con la terminal', async () => {
  const ejecutadas = [];
  const cliente = clienteFalso([
    { usos: [['borrar_todo', {}], ['sumar', { a: 'dos', b: 3 }], ['sumar', { a: 2, b: 3, extra: 1 }]] },
    { usos: [['sumar', { a: 2, b: 3 }]] },
    { usos: [['cerrar', { total: 5 }]] },
  ]);
  const mensajes = [{ role: 'user', content: 'Suma 2 y 3.' }];
  const pasos = [];
  const r = await ejecutarAgente(PRUEBA, { mensajes, cliente, alPaso: (p) => pasos.push(p), ejecutar: async (n, e) => (ejecutadas.push(n), n === 'sumar' ? { total: e.a + e.b } : { ok: true }) });
  assert.equal(r.motivo, 'terminal');
  assert.deepEqual(ejecutadas, ['sumar', 'cerrar']); // lo inválido y lo no permitido nunca se ejecutó
  assert.equal(r.uso.entradas_invalidas, 2);
  const errores = mensajes[2].content.filter((x) => x.is_error);
  assert.equal(errores.length, 3);
  assert.match(errores[0].content, /no está permitida/);
  assert.equal(pasos.length, 3);
  assert.ok(pasos.every((p) => p.agente === 'prueba' && p.version === '0.0.1' && p.huella.length === 12 && p.costo_usd > 0));
});

test('arnés: una negativa o un agente que no cierra son fallas, no datos', async () => {
  await assert.rejects(ejecutarAgente(PRUEBA, { mensajes: [{ role: 'user', content: 'x' }], cliente: clienteFalso([{ stop_reason: 'refusal' }]), ejecutar: async () => ({}) }), (e) => e instanceof ErrorAgente && e.codigo === 'negativa');
  await assert.rejects(ejecutarAgente(PRUEBA, { mensajes: [{ role: 'user', content: 'x' }], cliente: clienteFalso([{ texto: 'Listo.' }]), ejecutar: async () => ({}) }), (e) => e.codigo === 'sin_cierre');
  await assert.rejects(ejecutarAgente(PRUEBA, { mensajes: [{ role: 'user', content: 'x' }], cliente: clienteFalso([{ usos: [['sumar', { a: 1 }]] }]), ejecutar: async () => ({}) }), (e) => e.codigo === 'errores');
});

test('arnés: retoma una conversación guardada sin volver a llamar al modelo por lo pendiente', async () => {
  const mensajes = [{ role: 'user', content: 'Suma.' }, { role: 'assistant', content: [{ type: 'tool_use', id: 'tu_previo', name: 'sumar', input: { a: 1, b: 1 } }] }];
  const cliente = clienteFalso([{ usos: [['cerrar', { total: 2 }]] }]);
  const r = await ejecutarAgente(PRUEBA, { mensajes, cliente, ejecutar: async () => ({ total: 2 }) });
  assert.equal(r.motivo, 'terminal');
  assert.equal(cliente.llamadas(), 1);
  assert.equal(mensajes[2].content[0].tool_use_id, 'tu_previo');
});

test('arnés: el validador de esquemas detecta tipos, faltantes y campos de más', () => {
  const e = obj({ fecha: { type: 'string', pattern: '^\\d{4}-\\d\\d-\\d\\d$' }, lotes: { type: 'array', items: { type: 'string', enum: ['L1', 'L2'] } } });
  assert.deepEqual(validarEntrada(e, { fecha: '2027-01-21', lotes: ['L1'] }), []);
  assert.equal(validarEntrada(e, { fecha: '21/01', lotes: ['L9'], x: 1 }).length, 3);
  assert.equal(validarEntrada(e, { lotes: [] }).length, 1);
  assert.ok(agentes().some((a) => a.agente === 'coordinador' && a.herramientas.length === 8));
});

// ---------- Lectura de respuestas ----------

test('lectura por reglas: rangos, días sueltos, "a partir de" y condiciones', () => {
  const o = { hoy: '2027-01-04', desde: '2027-01-04' };
  assert.deepEqual(leerDisponibilidad('No podemos del 8 al 19 de febrero ni el 25 de enero.', o).bloqueos, [{ desde: '2027-01-25', hasta: '2027-01-25' }, { desde: '2027-02-08', hasta: '2027-02-19' }]);
  assert.deepEqual(leerDisponibilidad('Podemos recién a partir del 21 de enero.', o).bloqueos, [{ desde: '2027-01-04', hasta: '2027-01-20' }]);
  assert.equal(leerDisponibilidad('Sí, sin problema, tenemos cuadrilla.', o).confianza, 0.9);
  const condicionada = leerDisponibilidad('Sí podemos, pero con media cuadrilla.', o);
  assert.equal(condicionada.entendido, true);
  assert.ok(condicionada.confianza < 0.8); // un "sí, pero" no es un sí
  assert.deepEqual(condicionada.condiciones, ['capacidad reducida', 'con reservas']);
  assert.equal(leerDisponibilidad('No, imposible esas semanas.', o).entendido, false);
  assert.equal(leerAcuse('Recibido, pero no podemos en esas fechas.'), false);
  assert.equal(leerAcuse('Recibido y confirmado.'), true);
  assert.equal(leerAcuse('Lo veo mañana.'), null);
});

test('intérprete con modelo: lo que devuelve se valida antes de usarse', async () => {
  const lotes = [{ id: 'L1', descripcion: 'Pisos 5 y 6', eta: '2027-01-21' }, { id: 'L2', descripcion: 'Pisos 7 y 8', eta: '2027-01-21' }];
  const lectura = (alternativas) => ({ usos: [['registrar_lectura', { disponibilidad: 'no_aplica', no_disponible: [], condiciones: [], problemas: ['Cobran bodegaje si se retira después del 20.'], alternativas, acepta: 'no_aplica', confianza: 0.9, repregunta: '', explicacion: 'Ofrece dos alternativas.' }]] });
  const buena = { nombre: 'Parcial', descripcion: 'Pisos 5 y 6 antes.', llegadas: [{ lote: 'L1', fecha: '2027-01-08' }, { lote: 'L2', fecha: '2027-01-21' }], costo: 0 };
  const mala = { nombre: 'Exprés', descripcion: 'Sin fecha del lote 2.', llegadas: [{ lote: 'L1', fecha: '2027-01-08' }, { lote: 'L9', fecha: 'pronto' }], costo: 1200000 };
  const r = await leerConModelo('alternativas', { pregunta: '¿Alternativas?', texto: 'Podemos…', hoy: '2027-01-04', lotes }, { cliente: clienteFalso([lectura([buena, mala])]) });
  assert.equal(r.opciones.length, 1);
  assert.deepEqual(r.opciones[0].llegadas, { L1: '2027-01-08', L2: '2027-01-21' });
  assert.equal(r.descartes.length, 1);
  assert.ok(r.confianza < 0.8); // hubo un descarte: no se acepta sin repreguntar
  assert.equal(r.ejecucion.agente, 'interprete');
});

// ---------- Conversación ----------

test('respuesta ambigua: repregunta, registra las fechas y deja la condición como riesgo', async () => {
  E.reiniciar();
  limpiarMundo();
  E.estado.fallas.sub_respuesta_ambigua = true;
  const caso = await analizar('ventanas');
  assert.equal(caso.estado, 'pendiente_aprobacion');
  const aclaraciones = E.estado.mensajes.filter((m) => m.tipo === 'aclaracion' && m.contacto === 'sub_tabiques');
  assert.equal(aclaraciones.length, 1);
  assert.match(aclaraciones[0].texto, /condición/);
  assert.equal(caso.lecturas.sub_tabiques.vueltas, 2);
  assert.deepEqual(caso.bloqueos.sub_tabiques, [{ desde: '2027-02-08', hasta: '2027-02-19' }]);
  assert.equal(caso.escenarios.sin_gestion.hito.atraso_dias, 23); // la agenda real quedó bien leída
  assert.ok(caso.propuesta.riesgos.some((r) => /^Tabiques Maipo: mencionó una condición/.test(r)));
});

test('quien objeta las fechas comunicadas no cuenta como confirmado', async () => {
  E.reiniciar();
  limpiarMundo();
  mundo.objetan.sub_pisos = true;
  const caso = await analizar('ventanas');
  await aprobar(caso, [], 'ana@constructora.cl');
  assert.equal(caso.propuesta.mensajes.find((m) => m.contacto === 'sub_pisos').entrega.estado, 'objetado');
  assert.ok(E.estado.bitacora.some((b) => b.accion === 'Objetó las nuevas fechas' && b.actor === 'Pisos Austral'));
  assert.equal(caso.decision.quien, 'ana@constructora.cl');
  limpiarMundo();
});

test('una respuesta fuera de plazo no se pierde: queda unida a su consulta y como riesgo', async () => {
  E.reiniciar();
  limpiarMundo();
  E.estado.fallas.sub_no_responde = true;
  const caso = await analizar('ventanas');
  const q = recibirRespuesta('sub_tabiques', { texto: 'Perdón la demora: no podemos del 8 al 19 de febrero.', canal: 'whatsapp' });
  assert.equal(q.estado, 'sin_respuesta');
  assert.match(q.respuesta_tardia.texto, /8 al 19/);
  assert.ok(caso.propuesta.riesgos.some((r) => /respondió después del plazo/.test(r)));
  assert.equal(recibirRespuesta('sub_sellos', { texto: 'Hola' }), null); // nadie le preguntó nada
});

test('cada consulta queda guardada con su pregunta, sus intentos y su respuesta', async () => {
  E.reiniciar();
  limpiarMundo();
  const caso = await analizar('ventanas');
  const qs = E.estado.consultas.filter((q) => q.caso === caso.id);
  assert.equal(qs.length, 7);
  assert.ok(qs.every((q) => q.estado === 'respondida' && q.respuesta.texto && q.intentos.at(-1).resultado === 'respondido' && q.clave.startsWith('p1:')));
  assert.ok(E.estado.mensajes.filter((m) => m.caso === caso.id).every((m) => m.tipo === 'aviso' || m.consulta));
  assert.equal(E.estado.tareas.filter((t) => t.tipo === 'consulta_vence').length, 0);
});

// ---------- Modo con modelo ----------

test('modo con modelo: el coordinador corre sobre el arnés; si el modelo falla, el guion no repite preguntas', async () => {
  E.reiniciar();
  limpiarMundo();
  process.env.HOLGURA_MODO = 'llm';
  const subs = ['sub_cristales', 'sub_tabiques', 'sub_pinturas', 'sub_pisos', 'sub_electro', 'sub_montajes'];
  const consulta = (id) => ['consultar_disponibilidad', { subcontratista_id: id, desde: '2027-01-04', hasta: '2027-03-29', mensaje: 'Consulta de disponibilidad. Aún no hay cambios.' }];
  try {
    usarCliente(clienteFalso([
      { usos: [['revisar_ordenes_compra', {}], ['analizar_impacto', { oc_id: 'OC-1042' }]] },
      { usos: [['cerrar_sin_accion', { motivo: 'No pasa nada.' }]] }, // el arnés deja pasar la llamada, la herramienta la rechaza
      { usos: [['consultar_proveedor', { oc_id: 'OC-1042', pregunta: '¿Alternativas?' }], ...subs.map(consulta)] },
      new Error('El modelo se cayó.'),
    ]));
    const caso = await analizar('ventanas');
    assert.equal(caso.estado, 'pendiente_aprobacion');
    assert.equal(caso.respaldo, true);
    assert.equal(caso.propuesta.escenario, 'parcial_expres');
    assert.ok(caso.pasos.some((p) => p.herramienta === 'cerrar_sin_accion' && p.error)); // el cierre lo decide una regla
    assert.equal(caso.pasos.filter((p) => p.tipo === 'modelo' && p.agente === 'coordinador').length, 3);
    assert.equal(E.estado.mensajes.filter((m) => m.direccion === 'saliente' && m.tipo === 'consulta').length, 7); // nadie recibió la pregunta dos veces
  } finally {
    process.env.HOLGURA_MODO = 'guion';
    usarCliente(null);
  }
});

// ---------- Trazabilidad ----------

test('la bitácora está encadenada: una fila alterada o quitada se detecta', async () => {
  E.reiniciar();
  limpiarMundo();
  const caso = await analizar('ventanas');
  assert.equal(E.verificarCadena().ok, true);
  const impacto = E.estado.bitacora.find((b) => b.caso === caso.id && b.etapa === 'E2' && b.datos?.actividades_afectadas);
  assert.equal(impacto.datos.verificacion.reglas, 10);
  assert.equal(impacto.datos.parametros.multa_uf_dia, 20);
  assert.ok(E.estado.bitacora.some((b) => b.etapa === 'E6' && b.datos?.costo_total === 1200000));
  const copia = structuredClone(E.estado.bitacora);
  copia[3].detalle = 'alterado';
  assert.equal(E.verificarCadena(copia).ok, false);
  const sinFila = E.estado.bitacora.filter((_, i) => i !== 4);
  assert.equal(E.verificarCadena(sinFila).ok, false);
});

test('los plazos solo corren dentro del horario de contacto', () => {
  const h = { desde: 8 * 60 + 30, hasta: 18 * 60 };
  const viernes1730 = Date.parse('2027-01-08T20:30:00Z'); // 17:30 en Chile (UTC-3 en enero)
  assert.equal(enHorario(viernes1730, h), true);
  assert.equal(new Date(finDePlazo(viernes1730, 2 * 3600000, h)).toISOString(), '2027-01-11T13:00:00.000Z'); // lunes 10:00
  assert.equal(finDePlazo(viernes1730, 1500, h), viernes1730 + 1500); // los plazos de demo no se tocan
});

// ---------- Reinicio ----------

test('si el servicio se cae a mitad de un caso, al volver lo retoma sin repetir preguntas', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'holgura-'));
  const correr = (fase) => JSON.parse(execFileSync(process.execPath, ['scripts/apoyo-reinicio.mjs', fase, dir], { env: { ...process.env, HOLGURA_PERSISTENCIA: '1' } }).toString().trim().split('\n').at(-1));
  try {
    const antes = correr('iniciar');
    assert.equal(antes.estado, 'analizando');
    assert.ok(antes.abiertas > 0);
    const despues = correr('retomar');
    assert.equal(despues.estado, 'pendiente_aprobacion');
    assert.equal(despues.escenario, 'parcial_expres');
    assert.equal(despues.repetidas, 0);
    assert.equal(despues.cadena, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- Entrada única ----------

const { recibirEntrada } = await import('../src/entrada.js');
const { revisarOrdenes, registrarLlegada, exactitudProveedores } = await import('../src/vigilancia.js');

test('entrada única: un correo crudo que nombra un lote mueve solo ese lote, y el repetido no abre otro caso', async () => {
  E.reiniciar();
  limpiarMundo();
  const mime = ['From: Despacho <despacho@alupac.ejemplo.cl>', 'Subject: Atraso OC-1042 pisos 7 y 8', 'Message-ID: <m1@alupac.ejemplo.cl>', 'Content-Type: text/plain; charset=utf-8', '', 'Estimados: las ventanas de los pisos 7 y 8 de la OC-1042 se entregaran el 21 de enero de 2027.', ''].join('\r\n');
  const r = await recibirEntrada({ formato: 'mime', cuerpo: mime, crudo: mime });
  assert.equal(r.resultado, 'caso');
  const caso = E.caso(r.caso);
  await caso.trabajo;
  assert.deepEqual(caso.lotes_informados, ['L2']);
  assert.deepEqual(E.estado.ordenes[0].lotes.map((l) => l.eta), ['2027-01-07', '2027-01-21']);
  assert.deepEqual(caso.propuesta.riesgos, []); // remitente autorizado para esa orden
  const otra = await recibirEntrada({ formato: 'mime', cuerpo: mime, crudo: mime });
  assert.equal(otra.resultado, 'repetida');
  assert.equal(E.estado.casos.length, 1);
  const fila = E.estado.bitacora.find((b) => b.etapa === 'E1' && b.datos?.fechas_anteriores);
  assert.deepEqual(fila.datos.fechas_anteriores, { L2: '2027-01-07' });
  assert.equal(E.estado.entradas.length, 2);
});

test('entrada única: un remitente no verificado queda como riesgo y, en modo estricto, va a revisión', async () => {
  E.reiniciar();
  limpiarMundo();
  const aviso = { de: 'alguien@gmail.com', asunto: 'Atraso OC-1042', texto: 'La OC-1042 tiene nueva fecha de entrega: 21 de enero de 2027.' };
  const r = await recibirEntrada({ formato: 'correo', cuerpo: aviso });
  const caso = E.caso(r.caso);
  await caso.trabajo;
  assert.equal(caso.estado, 'pendiente_aprobacion');
  assert.match(caso.propuesta.riesgos[0], /remitente no verificado/);

  E.reiniciar();
  process.env.HOLGURA_REMITENTE = 'estricto';
  try {
    const s = await recibirEntrada({ formato: 'correo', cuerpo: aviso });
    assert.equal(s.resultado, 'revision_humana');
    assert.equal(E.estado.ordenes[0].lotes[0].eta, '2027-01-07'); // no se movió ninguna fecha
  } finally {
    delete process.env.HOLGURA_REMITENTE;
  }
});

test('entrada única: la respuesta de un subcontratista por WhatsApp se une a su consulta abierta', async () => {
  E.reiniciar();
  limpiarMundo();
  process.env.HOLGURA_ESPERA_MS = '400';
  mundo.mudos = { sub_tabiques: 'todos' };
  try {
    const caso = recibirCorreo(correo('ventanas'));
    await new Promise((r) => setTimeout(r, 120));
    const r = await recibirEntrada({ formato: 'whatsapp', cuerpo: 'From=whatsapp%3A%2B56955550112&Body=No+podemos+del+8+al+19+de+febrero&MessageSid=SM1' });
    assert.equal(r.resultado, 'respuesta');
    assert.equal(r.contacto, 'sub_tabiques');
    await caso.trabajo;
    assert.deepEqual(caso.bloqueos.sub_tabiques, [{ desde: '2027-02-08', hasta: '2027-02-19' }]);
    assert.deepEqual(caso.propuesta.riesgos, []);
    const desconocido = await recibirEntrada({ formato: 'whatsapp', cuerpo: { From: 'whatsapp:+56911112222', Body: 'hola', MessageSid: 'SM2' } });
    assert.equal(desconocido.resultado, 'sin_clasificar');
  } finally {
    process.env.HOLGURA_ESPERA_MS = '15';
    limpiarMundo();
  }
});

test('vigilancia: pide confirmar las entregas próximas una sola vez y mide la exactitud del proveedor', async () => {
  E.reiniciar();
  limpiarMundo();
  assert.deepEqual(revisarOrdenes().por_confirmar, ['OC-1042:L1', 'OC-1042:L2']);
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(E.estado.ordenes[0].lotes.map((l) => l.confirmada), ['2027-01-07', '2027-01-07']);
  assert.deepEqual(revisarOrdenes().por_confirmar, []);
  assert.equal(E.estado.casos.length, 0); // confirmar no abre casos
  assert.equal(registrarLlegada('OC-1042', 'L1', '2027-01-11').desvio_vs_informada_dias, 2);
  assert.equal(exactitudProveedores().prov_alupac.desvio_medio_dias, 2);
  assert.throws(() => registrarLlegada('OC-1042', 'L9', '2027-01-11'));
});
