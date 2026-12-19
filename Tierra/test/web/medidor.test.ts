import { describe, expect, test } from 'vitest';
import {
  giroEntre,
  type Lectura,
  medirPorInversion,
  tomarLectura,
  vieneRedondeado,
} from '../../src/dominio/medicion.ts';
import type { TipoMedicion } from '../../src/dominio/tipos.ts';
import { Medidor } from '../../web/inspeccion/medidor.ts';
import { muestraDe, type Pose } from '../apoyo/celular.ts';

function lectura(pose: Pose): Lectura {
  const muestras = Array.from({ length: 60 }, (_, i) => muestraDe(i, pose));
  return tomarLectura(muestras.map((m) => m.gravedad), pose.tipo, muestras[0]!.redondeo) as Lectura;
}

describe('con los ángulos que entrega Chrome, redondeados a una décima de grado', () => {
  test.each(['plomo', 'nivel'] as const)('%s: el valor real queda siempre dentro del margen', (tipo) => {
    for (let real = 0; real <= 12; real += 0.25) {
      for (const torcido of [-0.4, 0.03, 0.26]) {
        for (const cabeceo of [0, 4, 8, 15]) {
          const pose = { tipo, mmPorMetro: real, torcido, cabeceo };
          const m = medirPorInversion(lectura({ ...pose, vuelta: 0 }), lectura({ ...pose, vuelta: 180 }));
          if ('error' in m) throw new Error(`no midió ${real}`);
          expect(
            Math.abs(m.valor - real),
            `${real} torcido ${torcido}, cabeceo ${cabeceo}: dio ${m.valor} ± ${m.margen}`,
          ).toBeLessThanOrEqual(m.margen);
          expect(m.margen).toBeLessThan(1.5);
          // Con la pantalla un poco inclinada, en plomo el redondeo casi no pesa.
          if (tipo === 'plomo' && cabeceo >= 8 && real <= 6) expect(m.margen).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('el acelerómetro redondeado no alcanza: un marco de 4 mm por metro parece derecho', () => {
    const muestras = Array.from({ length: 60 }, () => ({ x: 0, y: 9.8, z: 0 }));
    expect(vieneRedondeado(muestras)).toBe(true);
    expect(tomarLectura(muestras, 'plomo')).toMatchObject({ desvio: 0 });
    expect(vieneRedondeado([...muestras, { x: 0.0392, y: 9.81, z: 0 }])).toBe(false);
  });

  test('sabe cuánto giró la pantalla', () => {
    const rumbo = (vuelta: number) => muestraDe(0, { tipo: 'plomo', mmPorMetro: 3, vuelta }).rumbo!;
    expect(giroEntre(rumbo(0), rumbo(180))).toBeCloseTo(180, 0);
    expect(giroEntre(rumbo(0), rumbo(90))).toBeCloseTo(90, 0);
    expect(giroEntre(170, -170)).toBe(20);
  });
});

/** Hace lo que haría una persona: lo acerca, lo apoya, da la vuelta y lo apoya de nuevo. */
function medirComoPersona(tipo: TipoMedicion, mmPorMetro: number, { gira = true, rumbo = true } = {}) {
  const medidor = new Medidor(tipo);
  const pasos: string[] = [];
  let t = 0;
  const durante = (ms: number, pose: (i: number) => Partial<Pose>) => {
    for (let i = 0; i < ms / 16; i++, t += 16) {
      const m = muestraDe(t, { tipo, mmPorMetro, vuelta: 0, torcido: 0.2, ...pose(i) });
      if (medidor.recibir(rumbo ? m : { ...m, rumbo: null })) pasos.push(medidor.estado.paso);
    }
  };
  const mano = (i: number) => ({ temblor: 0.6 * Math.sin(i * 0.9) });
  durante(2000, mano);
  const enLaMano = pasos.length;
  durante(2000, () => ({}));
  if (gira) durante(1600, (i) => ({ ...mano(i), vuelta: Math.min(180, i * 1.8) }));
  const final = gira ? 180 : 0;
  durante(700, (i) => ({ ...mano(i), vuelta: final }));
  if (!rumbo) medidor.yaGiro();
  durante(2000, () => ({ vuelta: final }));
  return { medidor, pasos, enLaMano };
}

describe('el recorrido de una medición', () => {
  test.each(['plomo', 'nivel'] as const)('%s: mide sin tocar la pantalla', (tipo) => {
    const { medidor, pasos, enLaMano } = medirComoPersona(tipo, 6);
    expect(enLaMano).toBe(0);
    expect(pasos).toEqual(['girar', 'segunda', 'lista']);
    const { lecturas, giro } = medidor.estado;
    expect(giro).toBeGreaterThan(170);
    const m = medirPorInversion(lecturas[0]!, lecturas[1]!);
    if ('error' in m) throw new Error('debía medir');
    expect(Math.abs(m.valor - 6)).toBeLessThanOrEqual(m.margen);
  });

  test('si no da la vuelta, no avanza', () => {
    const { medidor } = medirComoPersona('plomo', 6, { gira: false });
    expect(medidor.estado).toMatchObject({ paso: 'girar', lecturas: [expect.anything()] });
  });

  test('si el celular no sabe cuánto giró, la persona avisa', () => {
    const { medidor } = medirComoPersona('plomo', 6, { rumbo: false });
    expect(medidor.estado).toMatchObject({ paso: 'lista', giro: null });
  });

  test('dice por qué no toma la lectura', () => {
    const medidor = new Medidor('nivel');
    for (let t = 0; t < 600; t += 16) medidor.recibir(muestraDe(t, { tipo: 'plomo', mmPorMetro: 0.5, vuelta: 0 }));
    expect(medidor.estado).toMatchObject({ aviso: 'mal_apoyado', quieto: 0, ahora: null });
    expect(medidor.tomar()).toBe(false);
  });
});
