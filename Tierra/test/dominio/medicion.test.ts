import { describe, expect, test } from 'vitest';
import {
  evaluarMedicion,
  type Lectura,
  medirPorInversion,
  tomarLectura,
} from '../../src/dominio/medicion.ts';
import type { TipoMedicion, Vector3 } from '../../src/dominio/tipos.ts';

const G = 9.81;

/**
 * Un celular con defectos: el sensor suma un error fijo en cada eje y está montado torcido respecto
 * de la carcasa. `vuelta` es la media vuelta sobre el eje vertical. `signo` imita a iOS, que
 * entrega la gravedad con el signo contrario a Android.
 */
function celular(opciones: {
  tipo: TipoMedicion;
  mmPorMetro: number;
  vuelta: boolean;
  error?: Vector3;
  torcidoMm?: number;
  ruido?: number;
  signo?: 1 | -1;
  muestras?: number;
}): Vector3[] {
  const { tipo, mmPorMetro, vuelta, error = { x: 0, y: 0, z: 0 }, signo = 1 } = opciones;
  const inclinacion = Math.atan(mmPorMetro / 1000) * (vuelta ? -1 : 1);
  const angulo = inclinacion + Math.atan((opciones.torcidoMm ?? 0) / 1000);
  const largo = G * Math.cos(angulo);
  const corto = G * Math.sin(angulo);
  return Array.from({ length: opciones.muestras ?? 60 }, (_, i) => {
    const temblor = (opciones.ruido ?? 0) * Math.sin(i * 1.7);
    const ideal = tipo === 'plomo' ? { x: corto, y: largo, z: 0 } : { x: largo, y: corto, z: 0 };
    return {
      x: signo * (ideal.x + temblor) + error.x,
      y: signo * (ideal.y + temblor) + error.y,
      z: signo * ideal.z + error.z,
    };
  });
}

function medir(o: Omit<Parameters<typeof celular>[0], 'vuelta'>) {
  const a = tomarLectura(celular({ ...o, vuelta: false }), o.tipo) as Lectura;
  const b = tomarLectura(celular({ ...o, vuelta: true }), o.tipo) as Lectura;
  return { a, b, m: medirPorInversion(a, b) };
}

describe('medición por inversión', () => {
  for (const tipo of ['plomo', 'nivel'] as const) {
    test(`${tipo}: cancela el error del sensor y el de alineación`, () => {
      const error = { x: 0.12, y: 0.09, z: -0.1 }; // unos 10 mm por metro de error propio
      const { a, m } = medir({ tipo, mmPorMetro: 6, error, torcidoMm: 5 });
      expect('error' in m).toBe(false);
      if ('error' in m) return;
      expect(m.valor).toBeCloseTo(6, 0);
      // Sin la segunda lectura, el resultado estaría muy equivocado.
      expect(Math.abs(a.desvio - 6)).toBeGreaterThan(10);
    });
  }

  test('da lo mismo en iOS y en Android, y para cualquiera de los dos lados', () => {
    for (const mmPorMetro of [6, -6]) {
      for (const signo of [1, -1] as const) {
        const { m } = medir({ tipo: 'plomo', mmPorMetro, signo, error: { x: 0.05, y: 0, z: 0 } });
        expect(m).toMatchObject({ valor: 6 });
      }
    }
  });

  test('girar de cabeza sobre el mismo canto no cancela el error en plomo (plan, I8)', () => {
    const error = { x: 0.12, y: 0, z: 0 };
    const derecho = tomarLectura(celular({ tipo: 'plomo', mmPorMetro: 6, vuelta: false, error }), 'plomo') as Lectura;
    // De cabeza, la gravedad cambia de signo en el largo, pero el ancho mide lo mismo.
    const deCabeza = tomarLectura(
      celular({ tipo: 'plomo', mmPorMetro: 6, vuelta: false, error }).map((g) => ({ ...g, y: -g.y })),
      'plomo',
    ) as Lectura;
    const promedio = (derecho.desvio + deCabeza.desvio) / 2;
    expect(Math.abs(promedio - 6)).toBeGreaterThan(10);
  });

  test('el temblor de la mano agranda el margen', () => {
    const quieto = medir({ tipo: 'plomo', mmPorMetro: 4 }).m;
    const temblando = medir({ tipo: 'plomo', mmPorMetro: 4, ruido: 0.02 }).m;
    if ('error' in quieto || 'error' in temblando) throw new Error('debían medir');
    expect(temblando.margen).toBeGreaterThan(quieto.margen);
  });

  test('rechaza lecturas que no sirven', () => {
    expect(tomarLectura(celular({ tipo: 'plomo', mmPorMetro: 2, vuelta: false, muestras: 5 }), 'plomo')).toEqual({ error: 'pocas_muestras' });
    expect(tomarLectura(celular({ tipo: 'plomo', mmPorMetro: 2, vuelta: false, ruido: 0.2 }), 'plomo')).toEqual({ error: 'se_movio' });
    // Parado cuando había que acostarlo.
    expect(tomarLectura(celular({ tipo: 'plomo', mmPorMetro: 2, vuelta: false }), 'nivel')).toEqual({ error: 'mal_apoyado' });
    expect(tomarLectura(Array.from({ length: 30 }, () => ({ x: 0, y: 0, z: 0 })), 'nivel')).toEqual({ error: 'mal_apoyado' });
  });

  test('avisa si no se dio la media vuelta', () => {
    const l = tomarLectura(celular({ tipo: 'plomo', mmPorMetro: 60, vuelta: false }), 'plomo') as Lectura;
    expect(medirPorInversion(l, l)).toEqual({ error: 'sin_media_vuelta' });
  });
});

describe('comparación con la tolerancia', () => {
  const t = { maximo: 3, fuente: 'prueba' };
  test.each([
    [1.5, 0.8, 'dentro'],
    [2.2, 0.8, 'dentro'], // justo en el borde: 3,0 no supera 3
    [2.3, 0.8, 'no_concluyente'],
    [3.8, 0.8, 'no_concluyente'],
    [3.9, 0.8, 'fuera'],
    [6.1, 0.8, 'fuera'],
  ] as const)('%f ± %f queda %s', (valor, margen, esperado) => {
    expect(evaluarMedicion(valor, margen, t).resultado).toBe(esperado);
  });

  test('sin tolerancia no decide la regla', () => {
    expect(evaluarMedicion(9, 1, null).resultado).toBe('sin_tolerancia');
  });

  test('el texto lleva coma decimal y el límite', () => {
    expect(evaluarMedicion(6.1, 0.8, t).texto).toBe('6,1 mm por metro (± 0,8); el máximo es 3: fuera');
  });
});
