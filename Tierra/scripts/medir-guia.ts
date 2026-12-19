/**
 * Corre una visita escrita con el modelo de verdad y mide cuánto tarda el Guía en empezar a hablar,
 * si usa la herramienta que corresponde y cuánto cuesta. Gasta saldo de Anthropic: centavos.
 *
 *   npm run medir:guia
 *   npm run medir:guia -- --modelo claude-sonnet-5-5 --foto mancha.jpg
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { crearArnes } from '../src/agentes/arnes.ts';
import { iniciarVisita, anotarCuadro, irA, msDeSesion } from '../src/casos/visita.ts';
import { programarInspeccion } from '../src/casos/inspecciones.ts';
import { operar } from '../src/casos/operaciones.ts';
import { contestar } from '../src/casos/turno.ts';
import { MODELOS, mundoDePrueba } from '../test/apoyo/mundo.ts';
import { lecturas } from '../test/apoyo/visita.ts';
import { ajuste, clave } from './apoyo.mjs';

const { values } = parseArgs({ options: { modelo: { type: 'string' }, foto: { type: 'string' } } });
const modelo = values.modelo ?? ajuste('MODELO_GUIA');

const m = mundoDePrueba();
const { almacen, puertos, tiempo } = m;
puertos.arnes = crearArnes({
  almacen,
  clave: clave('ANTHROPIC_API_KEY', 'A4'),
  modelos: { ...MODELOS, guia: modelo },
});
const quien = 'inspector';
const { id } = programarInspeccion(
  puertos,
  { unidad: 'casa-12', modo: 'guiada', inspector: { nombre: 'Medición' }, programadaPara: null },
  quien,
);
iniciarVisita(puertos, id, quien);

const punto = (base: string, elemento: string) =>
  almacen.buscar('plan', { inspeccion: id, punto: base, elemento })[0]!.id;

interface Caso {
  dice: string;
  /** Herramientas aceptables. Vacío: ninguna. */
  espera: string[];
  antes?: () => void | Promise<void>;
}

const casos: Caso[] = [
  { dice: '(empieza la visita)', espera: [] },
  { dice: 'ya, el sello está entero, sin grietas', espera: ['registrar_resultado'] },
  { dice: 'abre y cierra bien, el seguro también', espera: ['registrar_resultado'] },
  { dice: '¿y qué tengo que mirar en el vidrio?', espera: [] },
  { dice: 'vamos al baño primero mejor', espera: ['reordenar_plan'] },
  { dice: 'oye, el marco de la puerta se ve medio chueco', espera: ['pedir_medicion'] },
  {
    dice: '(medición lista)',
    espera: ['proponer_hallazgo'],
    antes: () => {
      const sobre = { clave: 'medida-01', ms: msDeSesion(puertos, almacen.exigir('inspecciones', id)), cuando: tiempo.reloj().toISOString() };
      operar(puertos, id, sobre, { tipo: 'medicion', puntoPlan: punto('PR-01', 'puerta-bano'), lecturas: lecturas(6.1), giro: 178 }, quien);
    },
  },
  { dice: 'sí, regístralo', espera: ['confirmar_hallazgo'] },
  { dice: 'el lavamanos gotea por abajo, por el sifón', espera: ['proponer_hallazgo'] },
  { dice: 'no, espera, era agua que había quedado, ya está seco', espera: ['confirmar_hallazgo'] },
  { dice: 'todo lo demás del baño está bien', espera: ['registrar_resultado'] },
  { dice: 'ya, terminemos', espera: ['cerrar_visita'] },
];
if (values.foto) {
  const bytes = readFileSync(values.foto);
  casos.splice(8, 0, {
    dice: 'mira, acá abajo en el muro, ¿qué ves?',
    espera: ['proponer_hallazgo', ''],
    antes: async () => {
      irA(puertos, id, { puntoPlan: punto('PR-09', 'muros-bano') }, quien);
      const ms = msDeSesion(puertos, almacen.exigir('inspecciones', id));
      const donde = `los-boldos/${id}/cuadros/${ms}.jpg`;
      await puertos.archivos.guardar(donde, new Uint8Array(bytes), 'image/jpeg');
      anotarCuadro(puertos, id, { ms, clave: donde, cambio: 1 });
    },
  });
}

console.log(`\nModelo: ${modelo}\n`);
const esperas: number[] = [];
let costo = 0;
let aciertos = 0;
for (const [n, caso] of casos.entries()) {
  tiempo.avanzar(9000);
  await caso.antes?.();
  const partida = performance.now();
  let primera = 0;
  const r = await contestar(
    puertos,
    id,
    { texto: caso.dice, conversacion: 'medicion', clave: `medir-${n}` },
    quien,
    () => {
      primera ||= performance.now() - partida;
    },
  );
  const turno = almacen.exigir('turnos', r.turno);
  const decision = turno.decision ? almacen.exigir('decisiones', turno.decision) : null;
  const usadas = decision?.herramientas.filter((h) => !h.error).map((h) => h.nombre) ?? [];
  const bien = !r.fallo && (caso.espera.length === 0 ? usadas.length === 0 : caso.espera.some((h) => h === '' || usadas.includes(h)));
  aciertos += Number(bien);
  esperas.push(primera);
  costo += decision?.costoModelo ?? 0;
  console.log(`${bien ? '✓' : '✗'} ${String(Math.round(primera)).padStart(5)} ms  ${caso.dice}`);
  console.log(`            → ${r.texto}`);
  console.log(`            ${usadas.join(', ') || 'sin herramientas'}${decision?.error ? ` · ${decision.error}` : ''}`);
}
const orden = esperas.toSorted((a, b) => a - b);
const en = (q: number) => Math.round(orden[Math.min(orden.length - 1, Math.floor(orden.length * q))]!);
console.log(`\nPrimera palabra: mediana ${en(0.5)} ms, nueve de cada diez bajo ${en(0.9)} ms (la meta es 3.000 con la voz incluida).`);
console.log(`Herramienta correcta: ${aciertos} de ${casos.length}. Costo: US$ ${costo.toFixed(4)}.\n`);
