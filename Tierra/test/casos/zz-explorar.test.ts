import { test } from 'vitest';
import { enviado, HORA } from '../apoyo/caso.ts';

test('explorar', async () => {
  const v = await enviado({ incluirCostos: true });
  for (const m of v.primeros) console.log(`--- ${m.canal} a ${m.para}\nASUNTO ${m.asunto}\n${m.texto}\nadjuntos ${m.adjuntos.length} avisar ${m.avisarEn}`);
  console.log(v.almacen.buscar('envios'));
  console.log(v.mensajes().map((m) => [m.id, m.envio, m.canal, m.estado, m.motivo, m.redactadoPor, m.externo]));
  console.log(v.almacen.buscar('hallazgos').map((h) => [h.id, h.estado, h.contraparte, h.severidad, h.plazoObjetivo, h.recinto, h.partida, h.bloqueaEntrega]));
  console.log(v.almacen.buscar('tareas').map((t) => [t.id, t.estado, t.cuando]));
  console.log(v.avisos());
  v.enviados.splice(0);
  for (let i = 0; i < 8; i++) {
    await v.esperar(4 * HORA);
    console.log(v.tiempo.reloj().toISOString(), v.enviados.splice(0).map((m) => [m.canal, m.para, m.texto.slice(0, 60)]), v.avisos().map((a) => a.titulo));
  }
});
