// Control del agente: cuánto tarda, cuánto cuesta, cómo decide y contra qué se compara.
// Todo se deriva de la traza de cada caso y de la bitácora; nada se declara a mano.

import { estado, verificarCadena } from './estado.js';

// Tarifas de referencia en USD. Son estimaciones para dimensionar, no una cotización:
// WhatsApp utility en Chile ~0,023 por mensaje (fuente de terceros); Twilio Voice a móviles
// chilenos 0,0746 por minuto (tarifario de Twilio); correo sin costo marginal.
export const TARIFAS = { whatsapp: 0.023, llamada: 0.0746, correo: 0 };

const suma = (xs) => xs.reduce((a, b) => a + b, 0);
const media = (xs) => (xs.length ? suma(xs) / xs.length : null);

export function metricasCaso(c) {
  const pasos = c.pasos ?? [];
  const consultas = pasos.filter((p) => p.herramienta?.startsWith('consultar_') && !p.error);
  const intentos = consultas.flatMap((p) => p.detalle?.intentos ?? []);
  const salientes = estado.mensajes.filter((m) => m.caso === c.id && m.direccion === 'saliente');
  const modelo = pasos.filter((p) => p.tipo === 'modelo');
  const porCanal = {};
  for (const i of intentos) {
    const k = (porCanal[i.canal] ??= { intentos: 0, respondidos: 0, fallos: 0 });
    k.intentos++;
    if (i.resultado === 'respondido') k.respondidos++;
    if (i.resultado === 'fallo_envio') k.fallos++;
  }
  return {
    ms_agente: c.ms_agente ?? null,
    pasos: pasos.filter((p) => p.tipo === 'herramienta').length,
    errores_herramienta: pasos.filter((p) => p.error).length,
    consultas: consultas.length,
    respondidas: consultas.filter((p) => p.detalle?.intentos?.at(-1)?.resultado === 'respondido').length,
    escaladas: consultas.filter((p) => (p.detalle?.intentos?.length ?? 0) > 1).length,
    sin_respuesta: c.sin_respuesta?.length ?? 0,
    por_canal: porCanal,
    mensajes_enviados: salientes.length,
    llamadas_modelo: modelo.length,
    tokens_entrada: suma(modelo.map((p) => p.tokens_entrada ?? 0)),
    tokens_salida: suma(modelo.map((p) => p.tokens_salida ?? 0)),
    costo_modelo_usd: suma(modelo.map((p) => p.costo_usd ?? 0)),
    costo_canales_usd: suma(salientes.map((m) => TARIFAS[m.canal] ?? 0)),
    ...conversacion(c),
    incidentes: estado.bitacora.filter((b) => b.caso === c.id && b.actor === 'sistema' && /Falló|no respondió|no estuvo disponible|obsoleta|detenido|Error/i.test(b.accion)).length,
  };
}

const pct = (n, d) => (d ? Math.round((n / d) * 100) : null);

/** Lo que se conversó con terceros en un caso: cuánto tardaron, cuántas vueltas y cómo se leyó. */
function conversacion(c) {
  const qs = estado.consultas.filter((q) => q.caso === c.id);
  const preguntas = qs.filter((q) => q.tipo === 'consulta');
  const tiempos = qs.filter((q) => q.respuesta?.recibida).map((q) => Date.parse(q.respuesta.recibida) - Date.parse(q.creada));
  const lecturas = Object.values(c.lecturas ?? {});
  const medidas = lecturas.filter((l) => l.coincide_con_agenda != null);
  const esc = c.propuesta && c.escenarios?.[c.propuesta.escenario];
  const sinGestion = c.escenarios?.sin_gestion;
  const entregas = (c.propuesta?.mensajes ?? []).map((m) => m.entrega?.estado).filter(Boolean);
  return {
    conversaciones: preguntas.length,
    aclaraciones: qs.filter((q) => q.tipo === 'aclaracion').length,
    ms_respuesta_medio: media(tiempos),
    lecturas: lecturas.length,
    lecturas_sin_repregunta: lecturas.filter((l) => l.vueltas === 1 && l.entendido).length,
    lecturas_por_agente: lecturas.filter((l) => l.metodo === 'agente').length,
    lecturas_medidas: medidas.length,
    lecturas_correctas: medidas.filter((l) => l.coincide_con_agenda).length,
    ms_aviso_a_propuesta: c.propuesta ? Date.parse(c.propuesta.creada) - Date.parse(c.analisis_desde ?? c.creado) : null,
    ms_decision: c.decision?.ms_espera ?? null,
    dias_evitados: esc && sinGestion?.hito && esc.hito ? Math.max(0, sinGestion.hito.atraso_dias - esc.hito.atraso_dias) : null,
    multa_evitada: esc && sinGestion ? Math.max(0, sinGestion.multa_estimada - esc.multa_estimada) : null,
    entregas: entregas.reduce((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {}),
    pasadas: c.pasada ?? 1,
  };
}

/** Cómo responde cada contacto a lo largo de todos los casos. */
function porContacto() {
  const out = {};
  for (const q of estado.consultas) {
    if (q.tipo !== 'consulta' && q.tipo !== 'aclaracion') continue;
    const k = (out[q.contacto] ??= { consultas: 0, respondidas: 0, tardias: 0, ms: [], canales: {} });
    k.consultas++;
    if (q.respuesta_tardia) k.tardias++;
    if (q.estado !== 'respondida') continue;
    k.respondidas++;
    if (q.respuesta?.recibida) k.ms.push(Date.parse(q.respuesta.recibida) - Date.parse(q.creada));
    k.canales[q.respuesta.canal] = (k.canales[q.respuesta.canal] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).map(([id, k]) => [id, { consultas: k.consultas, respondidas: k.respondidas, tasa: pct(k.respondidas, k.consultas), tardias: k.tardias, ms_respuesta_medio: media(k.ms), canales: k.canales }]));
}

/** Lo que llegó de afuera y qué se hizo con ello. */
function entradas() {
  const es = estado.entradas ?? [];
  const cuenta = (f) => es.reduce((o, e) => ((o[f(e)] = (o[f(e)] ?? 0) + 1), o), {});
  const solas = es.filter((e) => ['caso', 'respuesta', 'repetida', 'no_entregado'].includes(e.resultado)).length;
  return {
    total: es.length,
    por_clase: cuenta((e) => e.clase),
    por_formato: cuenta((e) => e.formato),
    por_resultado: cuenta((e) => e.resultado),
    sin_intervencion: pct(solas, es.length),
    con_agente: es.filter((e) => e.agente).length,
    remitente_no_verificado: es.filter((e) => e.clase === 'aviso_atraso' && !e.remitente?.verificado).length,
    confianza_media: media(es.map((e) => e.confianza ?? 0)),
  };
}

/** Uso de cada agente del arnés: llamadas al modelo, tokens y costo. */
function usoAgentes() {
  const out = {};
  const sumar = (nombre, u) => {
    const k = (out[nombre] ??= { llamadas: 0, tokens_entrada: 0, tokens_salida: 0, costo_usd: 0 });
    k.llamadas += u.llamadas ?? 1;
    k.tokens_entrada += u.tokens_entrada ?? 0;
    k.tokens_salida += u.tokens_salida ?? 0;
    k.costo_usd += u.costo_usd ?? 0;
  };
  for (const c of estado.casos) for (const p of c.pasos ?? []) if (p.tipo === 'modelo') sumar(p.agente ?? 'coordinador', p);
  for (const e of estado.entradas ?? []) if (e.agente) sumar(e.agente.agente, e.agente.uso);
  return out;
}

export function resumenControl() {
  const casos = estado.casos.map((c) => ({ c, m: metricasCaso(c) }));
  const conDecision = casos.filter((x) => x.c.evaluacion);
  const humanas = casos.map((x) => x.c.decision?.resultado).filter(Boolean);
  const cuenta = (xs) => xs.reduce((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {});
  const canales = {};
  for (const { m } of casos) {
    for (const [k, v] of Object.entries(m.por_canal)) {
      const t = (canales[k] ??= { intentos: 0, respondidos: 0, fallos: 0 });
      t.intentos += v.intentos;
      t.respondidos += v.respondidos;
      t.fallos += v.fallos;
    }
  }
  const terminados = casos.filter((x) => x.m.ms_agente != null && !['analizando'].includes(x.c.estado));
  return {
    casos: casos.length,
    por_estado: cuenta(casos.map((x) => x.c.estado)),
    ms_medio: media(terminados.map((x) => x.m.ms_agente)),
    ms_maximo: terminados.length ? Math.max(...terminados.map((x) => x.m.ms_agente)) : null,
    costo_medio_usd: media(terminados.map((x) => x.m.costo_modelo_usd + x.m.costo_canales_usd)),
    costo_total_usd: suma(casos.map((x) => x.m.costo_modelo_usd + x.m.costo_canales_usd)),
    decisiones_evaluadas: conDecision.length,
    coinciden_con_referencia: conDecision.filter((x) => x.c.evaluacion.coincide).length,
    ahorro_estimado: suma(casos.filter((x) => ['aprobado', 'comunicando'].includes(x.c.estado)).map((x) => Math.max(0, (x.c.escenarios.sin_gestion?.costo_total ?? 0) - (x.c.escenarios[x.c.propuesta.escenario]?.costo_total ?? 0)))),
    decisiones_humanas: cuenta(humanas),
    canales,
    incidentes: suma(casos.map((x) => x.m.incidentes)),
    respaldos_guion: casos.filter((x) => x.c.respaldo).length,
    // Indicadores del proceso (PROCESO.md, sección 5)
    proceso: {
      dias_evitados: suma(casos.filter((x) => x.c.estado === 'aprobado').map((x) => x.m.dias_evitados ?? 0)),
      multa_evitada: suma(casos.filter((x) => x.c.estado === 'aprobado').map((x) => x.m.multa_evitada ?? 0)),
      ms_aviso_a_propuesta: media(casos.map((x) => x.m.ms_aviso_a_propuesta).filter((v) => v != null)),
      ms_decision: media(casos.map((x) => x.m.ms_decision).filter((v) => v != null)),
      lecturas: suma(casos.map((x) => x.m.lecturas)),
      lecturas_sin_repregunta: suma(casos.map((x) => x.m.lecturas_sin_repregunta)),
      lecturas_medidas: suma(casos.map((x) => x.m.lecturas_medidas)),
      lecturas_correctas: suma(casos.map((x) => x.m.lecturas_correctas)),
      aclaraciones: suma(casos.map((x) => x.m.aclaraciones)),
      rechazos_por_motivo: cuenta(casos.map((x) => x.c.decision?.categoria).filter(Boolean)),
      entregas: casos.reduce((o, x) => (Object.entries(x.m.entregas).forEach(([k, v]) => (o[k] = (o[k] ?? 0) + v)), o), {}),
      consultas_abiertas: estado.consultas.filter((q) => q.estado === 'abierta').length,
      tareas_programadas: estado.tareas?.length ?? 0,
    },
    por_contacto: porContacto(),
    entradas: entradas(),
    agentes: usoAgentes(),
    bitacora: { filas: estado.cadena?.n ?? estado.bitacora.length, integra: verificarCadena().ok },
    por_caso: Object.fromEntries(casos.map((x) => [x.c.id, x.m])),
    tarifas: TARIFAS,
  };
}
