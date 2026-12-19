import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { ErrorApi } from '../../web/compartido/api.ts';
import { Cola } from '../../web/inspeccion/cola.ts';
import type { Pendiente } from '../../web/inspeccion/copia.ts';
import { type Archivo, type Fila, Guardado } from '../../web/inspeccion/guardado.ts';
import { clave } from '../apoyo/visita.ts';

const JPEG: Archivo = { bytes: new Uint8Array([1, 2, 3]).buffer, tipo: 'image/jpeg' };
const abiertos: Guardado[] = [];
let n = 0;

afterEach(() => {
  for (const g of abiertos.splice(0)) g.cerrar();
});

const nota = (texto: string): Pendiente => ({
  clase: 'operacion',
  clave: clave(),
  ms: 0,
  cuando: '2026-12-19T15:00:00.000Z',
  operacion: { tipo: 'nota', texto, hallazgo: null },
});
const cuadro = (ms: number) => ({ clase: 'cuadro', ms, cambio: 0 }) as const;
const nombre = (f: Fila) =>
  f.clase === 'operacion' && f.operacion.tipo === 'nota'
    ? f.operacion.texto
    : f.clase === 'cuadro'
      ? `cuadro ${f.ms}`
      : f.clase;

/** Una cola contra un servidor de mentira que se puede cortar. */
async function armar(base = `cola-${++n}`) {
  const guardado = await Guardado.abrir(base);
  abiertos.push(guardado);
  const s = {
    guardado,
    llegaron: [] as string[],
    rechazos: [] as string[],
    sinAcceso: null as string | null,
    falla: null as ((f: Fila) => ErrorApi | null) | null,
    cola: null as unknown as Cola,
    /** Espera a que no quede nada moviéndose. */
    calma: async (hasta: () => boolean = () => s.cola.porSubir() === 0) => {
      for (let i = 0; i < 400 && !hasta(); i++) await new Promise((r) => setTimeout(r, 2));
      expect(hasta(), 'la cola no terminó').toBe(true);
    },
  };
  s.cola = new Cola({
    guardado,
    inspeccion: 'INS-0001',
    espera: 2,
    alCambiar: () => {},
    alRechazar: (f, motivo) => s.rechazos.push(`${nombre(f)}: ${motivo}`),
    alPerderAcceso: (motivo) => {
      s.sinAcceso = motivo;
    },
    subir: async (f, archivo) => {
      await Promise.resolve();
      const error = s.falla?.(f);
      if (error) throw error;
      if (f.clase === 'cuadro') expect(archivo?.bytes.byteLength).toBe(3);
      s.llegaron.push(nombre(f));
    },
  });
  await s.cola.cargar();
  return s;
}

const sinRed = () => new ErrorApi('No hay conexión con el servidor', 0);

describe('la cola del celular', () => {
  test('sin señal guarda todo, y al volver sube lo del inspector en orden', async () => {
    const s = await armar();
    s.falla = sinRed;
    for (const texto of ['uno', 'dos', 'tres']) await s.cola.agregar(nota(texto));
    expect(s.cola.pendientes).toHaveLength(3);
    expect(s.llegaron).toEqual([]);
    s.falla = null;
    s.cola.despertar();
    await s.calma();
    expect(s.llegaron).toEqual(['uno', 'dos', 'tres']);
    // Siguen a la vista hasta que el servidor las muestre en su estado.
    expect(s.cola.pendientes).toHaveLength(3);
    await s.cola.reflejar(Object.fromEntries(s.cola.pendientes.map((p) => [p.clave, null])));
    expect(s.cola.filas).toEqual([]);
    expect(await s.guardado.cola('INS-0001')).toEqual([]);
  });

  test('sigue donde quedó después de cerrar la pestaña', async () => {
    const base = `cola-${++n}`;
    const antes = await armar(base);
    antes.falla = sinRed;
    await antes.cola.agregar(nota('antes de cerrar'));
    await antes.cola.agregar(cuadro(1000), JPEG);
    antes.cola.detener();
    const despues = await armar(base);
    expect(despues.cola.porSubir()).toBe(2);
    despues.cola.despertar();
    await despues.calma();
    expect(despues.llegaron.sort()).toEqual(['antes de cerrar', 'cuadro 1000']);
  });

  test('el cuadro más nuevo sube primero, y el video espera a lo urgente', async () => {
    const s = await armar();
    // Detenida mientras se llena: uno que ya fuera en camino llegaría antes que el más nuevo.
    s.cola.detener();
    await s.cola.agregar({ clase: 'tramo', desde: 0, hasta: 20_000 }, { ...JPEG, tipo: 'video/webm' });
    for (const ms of [1000, 2000, 3000]) await s.cola.agregar(cuadro(ms), JPEG);
    await s.cola.agregar(nota('marcó un punto'));
    s.cola.despertar();
    await s.calma();
    expect(s.llegaron.filter((x) => x.startsWith('cuadro'))).toEqual(['cuadro 3000', 'cuadro 2000', 'cuadro 1000']);
    expect(s.llegaron.indexOf('tramo')).toBeGreaterThan(s.llegaron.indexOf('marcó un punto'));
  });

  test('lo que el servidor no acepta sale de la cola y no traba lo demás', async () => {
    const s = await armar();
    s.falla = (f) => (nombre(f) === 'mala' ? new ErrorApi('Ese punto ya tiene HAL-0001', 409) : null);
    for (const texto of ['mala', 'buena']) await s.cola.agregar(nota(texto));
    await s.calma();
    expect(s.rechazos).toEqual(['mala: Ese punto ya tiene HAL-0001']);
    expect(s.llegaron).toEqual(['buena']);
  });

  test('si el servidor falla siempre con lo mismo, deja de insistir', async () => {
    const s = await armar();
    let veces = 0;
    s.falla = (f) => (nombre(f) === 'rota' && ++veces ? new ErrorApi('Algo falló en el servidor', 500) : null);
    for (const texto of ['rota', 'buena']) await s.cola.agregar(nota(texto));
    await s.calma(() => s.llegaron.length === 1);
    expect(veces).toBe(4);
    expect(s.rechazos).toHaveLength(1);
  });

  test('si le quitan el acceso, se detiene sin perder nada', async () => {
    const s = await armar();
    s.falla = () => new ErrorApi('Ya no tienes acceso', 401);
    await s.cola.agregar(nota('uno'));
    await s.calma(() => s.sinAcceso !== null);
    expect(s.sinAcceso).toBe('Ya no tienes acceso');
    expect(await s.guardado.cola('INS-0001')).toHaveLength(1);
    s.falla = null;
    s.cola.despertar();
    await s.calma();
    expect(s.llegaron).toEqual(['uno']);
  });
});
