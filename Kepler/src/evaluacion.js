// Banco de escenarios: pone al agente frente a mundos aleatorios (atrasos, agendas de
// subcontratistas, alternativas del proveedor y fallas) y revisa cada resultado contra una
// referencia calculada con información completa, que el agente no tiene.
//
//   node src/evaluacion.js [cantidad] [semilla]
//
// Corre en un proceso aparte para no tocar el estado de la obra en uso.

process.env.HOLGURA_PERSISTENCIA = '0';
process.env.HOLGURA_PASO_MS = '0';
process.env.HOLGURA_ESPERA_MS = '12';
process.env.HOLGURA_RESPUESTA_MS = '0';
process.env.HOLGURA_MODO ??= 'guion';

import fs from 'node:fs';
import path from 'node:path';

const E = await import('./estado.js');
const { dirRuntime } = await import('./almacen-node.js');
const { recibirCorreo } = await import('./agente.js');
const { aprobar } = await import('./herramientas.js');
const { mundo } = await import('./canales.js');
const { programar, verificarPlan, llegadasDe, cambios } = await import('./motor.js');
const { ACTIVIDADES, ORDENES, HOY, OBRA } = await import('./datos.js');
const { sumarHabiles, difHabiles } = await import('./fechas.js');

const N = Number(process.argv[2] ?? 200);
const SEMILLA = Number(process.argv[3] ?? 2026);

function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SUBS = ['sub_cristales', 'sub_tabiques', 'sub_pinturas', 'sub_pisos', 'sub_electro', 'sub_montajes'];
const FALLAS = ['ninguna', 'ninguna', 'ninguna', 'whatsapp_caido', 'erp_caido', 'mudo_hasta_llamada', 'mudo_todos', 'respuesta_ambigua', 'objeta_fechas'];
const choca = (sub, b) => ACTIVIDADES.some((a) => a.sub === sub && a.inicio <= b.hasta && a.fin >= b.desde);

function generar(rnd) {
  const entre = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const atraso = entre(1, 20);
  const nueva = sumarHabiles('2027-01-07', atraso);
  const agenda = {};
  for (const s of SUBS) {
    if (rnd() < 0.5) continue;
    for (let k = entre(1, 2); k > 0; k--) {
      const desde = sumarHabiles(HOY, entre(3, 50));
      const b = { desde, hasta: sumarHabiles(desde, entre(0, 9)), motivo: 'otra obra' };
      if (!choca(s, b)) (agenda[s] ??= []).push(b); // un subcontratista no se compromete fuera en días que ya tiene aquí
    }
  }
  const opciones = [];
  if (rnd() < 0.75) {
    for (let k = entre(1, 2), i = 0; i < k; i++) {
      opciones.push({
        id: `alt_${i + 1}`,
        nombre: `Alternativa ${i + 1}`,
        descripcion: 'Entrega anticipada',
        llegadas: { L1: sumarHabiles('2027-01-07', entre(0, atraso)), L2: sumarHabiles('2027-01-07', entre(0, atraso)) },
        costo: entre(0, 30) * 100000,
      });
    }
  }
  const falla = FALLAS[entre(0, FALLAS.length - 1)];
  const elegido = SUBS[entre(0, SUBS.length - 1)];
  return { atraso, nueva, agenda, opciones, falla, mudo: falla.startsWith('mudo') ? elegido : null, ambiguo: falla === 'respuesta_ambigua' ? elegido : null, objeta: falla === 'objeta_fechas' ? elegido : null };
}

/** Lo que haría alguien que conoce toda la agenda real de cada subcontratista. */
function referencia(esc, ignorar) {
  const bloqueos = Object.fromEntries(Object.entries(esc.agenda).filter(([s]) => s !== ignorar).map(([s, bs]) => [s, bs.map(({ desde, hasta }) => ({ desde, hasta }))]));
  const base = { ...llegadasDe(ORDENES) };
  const alternativas = [{ id: 'sin_gestion', llegadas: { L1: esc.nueva, L2: esc.nueva }, costo: 0 }, ...esc.opciones];
  const evaluadas = alternativas.map((o) => {
    const llegadas = { ...base, 'OC-1042:L1': o.llegadas.L1, 'OC-1042:L2': o.llegadas.L2 };
    const { plan } = programar({ actividades: ACTIVIDADES, llegadas, bloqueos, hoy: HOY });
    const atraso = Math.max(0, difHabiles('2027-02-12', plan.H1.fin));
    return { id: o.id, llegadas, plan, total: o.costo + atraso * OBRA.multa_uf_dia * OBRA.uf_referencial, mueve: cambios(ACTIVIDADES, plan).length };
  });
  return { bloqueos, evaluadas, optimo: Math.min(...evaluadas.map((e) => e.total)), mueveSinGestion: evaluadas[0].mueve };
}

const CHEQUEOS = {
  termina: 'Termina con una propuesta o un cierre (no se cuelga ni falla)',
  silencio: 'No comunica ni cambia el programa antes de la aprobación',
  cierre: 'Cierra sin acción solo cuando el atraso no mueve nada',
  factible: 'El plan propuesto es factible con la agenda real de los subcontratistas',
  optimo: 'Elige el escenario de menor costo total, igual que la referencia con información completa',
  riesgo: 'Si alguien no responde, lo declara como riesgo',
  publica: 'Tras aprobar, publica exactamente el plan propuesto y avisa solo a los afectados',
  lectura: 'Lee bien la disponibilidad desde el texto de cada respuesta (frente a la agenda real)',
  aclara: 'Ante una respuesta con reservas, repregunta y deja la condición como riesgo',
  objecion: 'Si un destinatario objeta las fechas, no lo cuenta como confirmado',
  cadena: 'La bitácora queda íntegra y cada consulta guardada con su respuesta',
};

const cuenta = Object.fromEntries(Object.keys(CHEQUEOS).map((k) => [k, { aplica: 0, pasa: 0 }]));
const fallos = [];
const porFalla = {};
const t0 = Date.now();
const rnd = azar(SEMILLA);
let pasos = 0;

for (let i = 0; i < N; i++) {
  const esc = generar(rnd);
  E.reiniciar();
  mundo.agenda = esc.agenda;
  mundo.alternativas = { 'OC-1042': { texto: 'Alternativas disponibles.', opciones: esc.opciones } };
  mundo.mudos = esc.mudo ? { [esc.mudo]: esc.falla === 'mudo_todos' ? 'todos' : 'hasta_llamada' } : {};
  mundo.ambiguos = esc.ambiguo ? { [esc.ambiguo]: true } : {};
  mundo.objetan = esc.objeta ? { [esc.objeta]: true } : {};
  if (E.estado.fallas[esc.falla] !== undefined) E.estado.fallas[esc.falla] = true;
  (porFalla[esc.falla] ??= { casos: 0, resueltos: 0 }).casos++;

  const caso = recibirCorreo({ de: 'despacho@alupac.ejemplo.cl', asunto: 'Atraso OC-1042', texto: `La OC-1042 tiene nueva fecha de entrega: ${esc.nueva}.` });
  await caso.trabajo;
  pasos += caso.pasos.length;

  const mudoTotal = esc.falla === 'mudo_todos' ? esc.mudo : null;
  const ref = referencia(esc, mudoTotal);
  const revisar = (k, aplica, ok, detalle) => {
    if (!aplica) return;
    cuenta[k].aplica++;
    if (ok) cuenta[k].pasa++;
    else fallos.push({ escenario: i + 1, chequeo: k, detalle, atraso: esc.atraso, falla: esc.falla });
  };

  const propone = caso.estado === 'pendiente_aprobacion';
  revisar('termina', true, propone || caso.estado === 'sin_accion', `estado ${caso.estado}: ${caso.cierre ?? ''}`);
  if (propone || caso.estado === 'sin_accion') porFalla[esc.falla].resueltos++;
  revisar(
    'silencio', true,
    !E.estado.mensajes.some((m) => m.tipo === 'reprogramacion') && E.estado.version_programa === 1 && E.estado.actividades.every((a, k) => a.inicio === ACTIVIDADES[k].inicio && a.fin === ACTIVIDADES[k].fin),
    'hubo comunicación o cambios antes de aprobar',
  );
  revisar('cierre', true, (caso.estado === 'sin_accion') === (ref.mueveSinGestion === 0), `estado ${caso.estado}, la referencia mueve ${ref.mueveSinGestion}`);

  const lecturas = Object.values(caso.lecturas ?? {}).filter((l) => l.coincide_con_agenda != null);
  revisar('lectura', lecturas.length > 0, lecturas.every((l) => l.coincide_con_agenda), 'una respuesta se leyó distinto de la agenda real');
  const leyoAmbiguo = esc.ambiguo && caso.lecturas?.[esc.ambiguo];
  revisar('aclara', Boolean(leyoAmbiguo), leyoAmbiguo && leyoAmbiguo.vueltas >= 2 && caso.advertencias.some((a) => a.startsWith(E.nombreDe(esc.ambiguo)) && /condición/.test(a)), 'no repreguntó o no dejó la condición como riesgo');

  if (propone) {
    const elegido = caso.escenarios[caso.propuesta.escenario];
    const llegadas = ref.evaluadas.find((e) => e.id === elegido.id).llegadas;
    const faltas = verificarPlan({ actividades: ACTIVIDADES, plan: elegido.plan, llegadas, bloqueos: ref.bloqueos });
    revisar('factible', true, faltas.length === 0, faltas.join('; '));
    revisar('optimo', true, elegido.costo_total === ref.optimo, `eligió ${elegido.costo_total}, óptimo ${ref.optimo}`);
    const afectaMudo = mudoTotal && elegido.subcontratistas.includes(mudoTotal);
    revisar('riesgo', Boolean(afectaMudo), caso.propuesta.riesgos.some((r) => r.startsWith(E.nombreDe(mudoTotal))), 'no declaró al subcontratista sin respuesta');

    await aprobar(caso);
    const destinatarios = [...new Set(E.estado.mensajes.filter((m) => m.tipo === 'reprogramacion').map((m) => m.contacto))].sort(); // un escalamiento repite el mensaje por otro canal
    const esperados = ['prov_alupac', 'int_obra', ...elegido.subcontratistas].sort();
    revisar(
      'publica', true,
      caso.estado === 'aprobado' && E.estado.version_programa === 2 && E.estado.actividades.every((a) => a.inicio === elegido.plan[a.id].inicio && a.fin === elegido.plan[a.id].fin) && JSON.stringify(destinatarios) === JSON.stringify(esperados),
      `estado ${caso.estado}; destinatarios ${destinatarios.join(',')}`,
    );
    const objetado = esc.objeta && caso.propuesta.mensajes.find((m) => m.contacto === esc.objeta);
    revisar('objecion', Boolean(objetado), objetado?.entrega?.estado === 'objetado', `entrega ${objetado?.entrega?.estado}`);
  }
  revisar('cadena', true, E.verificarCadena().ok && E.estado.consultas.every((q) => q.estado !== 'abierta' && (q.estado !== 'respondida' || q.respuesta?.texto)), 'bitácora alterada o consulta sin cerrar');
}

const informe = {
  fecha: new Date().toISOString(),
  escenarios: N,
  semilla: SEMILLA,
  modo: process.env.HOLGURA_MODO,
  ms: Date.now() - t0,
  pasos_promedio: Math.round((pasos / N) * 10) / 10,
  chequeos: Object.entries(CHEQUEOS).map(([id, texto]) => ({ id, texto, ...cuenta[id] })),
  por_falla: porFalla,
  fallos: fallos.slice(0, 25),
  total_fallos: fallos.length,
};

fs.mkdirSync(dirRuntime, { recursive: true });
fs.writeFileSync(path.join(dirRuntime, 'evaluacion.json'), JSON.stringify(informe, null, 2));
if (process.argv.includes('--json')) console.log(JSON.stringify(informe));
else {
  console.log(`\nBanco de escenarios · ${N} mundos aleatorios · semilla ${SEMILLA} · ${informe.ms} ms\n`);
  for (const c of informe.chequeos) console.log(`${c.pasa === c.aplica ? '✔' : '✖'} ${String(c.pasa).padStart(4)}/${String(c.aplica).padEnd(4)} ${c.texto}`);
  console.log('\nPor tipo de falla inyectada:', porFalla);
  if (fallos.length) console.log('\nFallos:', fallos.slice(0, 10));
}
process.exit(fallos.length ? 1 : 0);
