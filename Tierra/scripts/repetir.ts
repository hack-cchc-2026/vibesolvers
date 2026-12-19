/**
 * Baja una visita y la vuelve a correr contra un servidor, por el mismo camino que una en vivo.
 * Sirve para cargar un recorrido grabado con el sistema real y para comparar versiones del Guía.
 *
 *   npm run repetir -- bajar INS-0001 recorrido/ --correo yo@ejemplo.cl
 *   npm run repetir -- correr recorrido/ --unidad casa-07 --correo yo@ejemplo.cl --url https://…
 *
 * El correo tiene que ser de una persona responsable o administradora del proyecto. La sesión se
 * firma aquí con SECRETO_FIRMA, que tiene que ser el mismo del servidor.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { SESION } from '../src/acceso/cookies.ts';
import { firmar } from '../src/acceso/firmas.ts';
import type { EstadoVisita, Sesion } from '../src/casos/estado-visita.ts';
import { PROYECTO_DEMO } from '../src/datos/proyecto.ts';
import { clave, salir } from './apoyo.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: 'string', default: 'http://localhost:8787' },
    correo: { type: 'string', default: '' },
    unidad: { type: 'string', default: 'casa-07' },
    proyecto: { type: 'string', default: PROYECTO_DEMO.id },
  },
});
const [accion, ...resto] = positionals;
if (!values.correo || !['bajar', 'correr'].includes(accion ?? '')) {
  salir('Uso: npm run repetir -- bajar INS-0001 carpeta/ --correo …   |   npm run repetir -- correr carpeta/ --correo …');
}

const sesion = await firmar(
  clave('SECRETO_FIRMA', 'A1'),
  'sesion',
  { correo: values.correo.toLowerCase() },
  new Date(Date.now() + 3_600_000),
);
async function pedir(metodo: string, camino: string, cuerpo?: unknown, tipo = 'application/json'): Promise<Response> {
  const r = await fetch(`${values.url}/api/p/${values.proyecto}${camino}`, {
    method: metodo,
    headers: { cookie: `${SESION}=${sesion}`, origin: values.url, ...(cuerpo !== undefined && { 'content-type': tipo }) },
    ...(cuerpo !== undefined && {
      body: cuerpo instanceof Uint8Array ? (cuerpo as Uint8Array<ArrayBuffer>) : JSON.stringify(cuerpo),
    }),
  });
  if (!r.ok) throw new Error(`${metodo} ${camino} → ${r.status} ${await r.text()}`);
  return r;
}

async function bajar(id: string, carpeta: string) {
  const s = (await (await pedir('GET', `/inspecciones/${id}/sesion`)).json()) as Sesion;
  for (const { archivo } of [...s.cuadros, ...s.capturas]) {
    const destino = join(carpeta, archivo);
    mkdirSync(dirname(destino), { recursive: true });
    const r = await pedir('GET', `/inspecciones/${id}/archivos/${archivo}`);
    writeFileSync(destino, new Uint8Array(await r.arrayBuffer()));
  }
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, 'sesion.json'), JSON.stringify(s, null, 2));
  console.log(`${s.turnos.length} turnos, ${s.operaciones.length} operaciones y ${s.cuadros.length} cuadros en ${carpeta}`);
}

async function correr(carpeta: string) {
  const archivo = join(carpeta, 'sesion.json');
  if (!existsSync(archivo)) salir(`No encontré ${archivo}`);
  const s = JSON.parse(readFileSync(archivo, 'utf8')) as Sesion;
  const { id } = (await (
    await pedir('POST', '/inspecciones', { unidad: values.unidad, inspector: { nombre: 'Recorrido grabado' } })
  ).json()) as { id: string };
  const aqui = `/inspecciones/${id}`;

  const pasos = [
    ...s.operaciones.map((x) => ({ ms: x.ms, orden: 1, tipo: 'operacion' as const, x })),
    ...s.cuadros.map((x) => ({ ms: x.ms, orden: 0, tipo: 'cuadro' as const, x })),
    ...s.capturas.map((x) => ({ ms: x.ms, orden: 2, tipo: 'captura' as const, x })),
    ...s.turnos.map((x) => ({ ms: x.ms, orden: 3, tipo: 'turno' as const, x })),
  ].sort((a, b) => a.ms - b.ms || a.orden - b.orden);
  // Se declara empezada hace el tiempo que duró: así cada cosa conserva su segundo sin esperar.
  const inicio = Date.now() - (pasos.at(-1)?.ms ?? 0) - 60_000;
  const corrida = inicio.toString(36);

  /** Cambia «PR-01@puerta-bano» por el punto o el hallazgo de esta inspección. */
  async function nombrar(operacion: Record<string, unknown>) {
    if (!JSON.stringify(operacion).includes('@')) return operacion;
    const v = (await (await pedir('GET', aqui)).json()) as EstadoVisita;
    const punto = (nombre: string) => v.plan.find((x) => `${x.punto}@${x.elemento}` === nombre)?.id ?? null;
    const hallazgo = (nombre: string) =>
      v.hallazgos.find((h) => (nombre.startsWith('@') ? `@${h.elemento}` === nombre : h.puntoPlan === punto(nombre)))?.id;
    return Object.fromEntries(
      Object.entries(operacion).map(([k, valor]) =>
        typeof valor !== 'string' || !valor.includes('@')
          ? [k, valor]
          : [k, k === 'hallazgo' ? (hallazgo(valor) ?? null) : punto(valor)],
      ),
    );
  }

  for (const [n, paso] of pasos.entries()) {
    const reloj = `${Math.floor(paso.ms / 60_000)}:${String(Math.floor(paso.ms / 1000) % 60).padStart(2, '0')}`;
    const codigo = `rep-${corrida}-${String(n).padStart(5, '0')}`;
    try {
      if (paso.tipo === 'operacion') {
        const operacion = await nombrar(paso.x.operacion);
        const cuando = new Date(inicio + paso.ms).toISOString();
        const r = await pedir('POST', `${aqui}/operaciones`, { clave: codigo, ms: paso.ms, cuando, operacion });
        console.log(`${reloj}  ${((await r.json()) as { resumen: string }).resumen}`);
      } else if (paso.tipo === 'cuadro') {
        const foto = new Uint8Array(readFileSync(join(carpeta, paso.x.archivo)));
        await pedir('PUT', `${aqui}/cuadros/${paso.ms}?cambio=${paso.x.cambio}`, foto, 'image/jpeg');
      } else if (paso.tipo === 'captura') {
        const { punto, ancho, alto, archivo: donde } = paso.x;
        const de = (await nombrar({ punto: punto ?? '' })).punto;
        const foto = new Uint8Array(readFileSync(join(carpeta, donde)));
        const datos = new URLSearchParams({ ms: String(paso.ms), ancho: String(ancho), alto: String(alto), ...(de ? { punto: String(de) } : {}) });
        await pedir('PUT', `${aqui}/capturas/${codigo}?${datos}`, foto, 'image/jpeg');
        console.log(`${reloj}  foto`);
      } else {
        const r = await pedir('POST', `${aqui}/turno`, { texto: paso.x.texto, clave: codigo, ms: paso.ms });
        const fin = (await r.text()).split('\n\n').findLast((x) => x.includes('"fin":true'));
        const dijo = fin ? (JSON.parse(fin.slice(6)) as { texto: string; error?: string }) : null;
        console.log(`${reloj}  — ${paso.x.texto}\n      ${dijo?.error ?? dijo?.texto ?? '(sin respuesta)'}`);
      }
    } catch (e) {
      console.log(`${reloj}  ✗ ${(e as Error).message}`);
    }
  }
  console.log(`\nListo: ${id}`);
}

if (accion === 'bajar') await bajar(resto[0] ?? salir('Falta la inspección'), resto[1] ?? 'recorrido');
else await correr(resto[0] ?? 'recorrido');
