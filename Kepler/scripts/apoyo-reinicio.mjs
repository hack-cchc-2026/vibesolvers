// Apoyo de test/robustez.test.js: simula un reinicio del servicio a mitad de un caso.
//   node scripts/apoyo-reinicio.mjs iniciar <dir>   arranca un caso y "se cae" con consultas abiertas
//   node scripts/apoyo-reinicio.mjs retomar <dir>   arranca de nuevo, retoma y termina
process.env.HOLGURA_MODO = 'guion';
process.env.HOLGURA_PASO_MS = '0';
process.env.HOLGURA_ESPERA_MS = '250';
process.env.HOLGURA_RESPUESTA_MS = '120';

const [fase, dir] = process.argv.slice(2);
const E = await import('../src/estado.js');
const { almacenNode } = await import('../src/almacen-node.js');
const { recibirCorreo, reanudarCasos } = await import('../src/agente.js');
const { tic } = await import('../src/reloj.js');
const { ESCENARIOS } = await import('../src/datos.js');

E.usarAlmacen(almacenNode(dir));
if (fase === 'iniciar') {
  recibirCorreo({ de: ESCENARIOS.ventanas.de, asunto: ESCENARIOS.ventanas.asunto, texto: ESCENARIOS.ventanas.aviso });
  await new Promise((r) => setTimeout(r, 60)); // las consultas ya salieron y nadie ha respondido
  await E.vaciar();
  console.log(JSON.stringify({ estado: E.estado.casos[0].estado, abiertas: E.estado.consultas.filter((q) => q.estado === 'abierta').length }));
  process.exit(0); // caída: se pierden los temporizadores y quien esperaba las respuestas
}
await E.recuperar();
reanudarCasos();
await tic();
const caso = E.estado.casos[0];
await caso.trabajo;
const consultas = E.estado.mensajes.filter((m) => m.direccion === 'saliente' && m.tipo === 'consulta');
const porContactoYCanal = {};
for (const m of consultas) porContactoYCanal[`${m.contacto}:${m.canal}`] = (porContactoYCanal[`${m.contacto}:${m.canal}`] ?? 0) + 1;
console.log(JSON.stringify({ estado: caso.estado, escenario: caso.propuesta?.escenario, repetidas: Object.values(porContactoYCanal).filter((n) => n > 1).length, cadena: E.verificarCadena().ok }));
process.exit(0);
