// Control del agente: cuánto tarda, cuánto cuesta, cómo decide y contra qué se compara.
// Todo se deriva de la traza de cada caso y de la bitácora; nada se declara a mano.

import { estado } from './estado.js';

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
    incidentes: estado.bitacora.filter((b) => b.caso === c.id && b.actor === 'sistema' && /Falló|no respondió|no estuvo disponible|obsoleta|detenido|Error/i.test(b.accion)).length,
  };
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
    por_caso: Object.fromEntries(casos.map((x) => [x.c.id, x.m])),
    tarifas: TARIFAS,
  };
}
