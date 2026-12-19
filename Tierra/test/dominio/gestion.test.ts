import { describe, expect, test } from 'vitest';
import { comoResponden, confirmados, costosPorPartida, fallasRepetidas, llegaALaEntrega, puntosRepetidos } from '../../src/dominio/gestion.ts';
import { habilesEntre } from '../../src/dominio/tiempo.ts';
import type { Contraparte, Estimacion, Hallazgo, PuntoRevision } from '../../src/dominio/tipos.ts';

let n = 0;
const hallazgo = (de: Partial<Hallazgo> = {}) =>
  ({
    id: `HAL-${++n}`,
    unidad: 'casa-12',
    punto: 'PR-04',
    partida: 'pintura',
    severidad: 'leve',
    contraparte: 'CON-02',
    estado: 'confirmado',
    bloqueaEntrega: false,
    reincidencias: 0,
    ...de,
  }) as Hallazgo;

test('solo cuenta lo que alguien confirmó', () => {
  const lista = [hallazgo(), hallazgo({ estado: 'propuesto' }), hallazgo({ estado: 'por_confirmar' }), hallazgo({ estado: 'descartado' }), hallazgo({ estado: 'cerrado' })];
  expect(confirmados(lista).map((h) => h.estado)).toEqual(['confirmado', 'cerrado']);
});

test('qué falla más y de quién es', () => {
  const lista = [
    hallazgo({ unidad: 'casa-12' }),
    hallazgo({ unidad: 'casa-07', severidad: 'grave' }),
    hallazgo({ partida: 'puertas', contraparte: 'CON-03' }),
  ];
  expect(fallasRepetidas(lista)).toEqual([
    { partida: 'pintura', contraparte: 'CON-02', hallazgos: 2, unidades: 2, graves: 1 },
    { partida: 'puertas', contraparte: 'CON-03', hallazgos: 1, unidades: 1, graves: 0 },
  ]);
  const base = [{ id: 'PR-04', titulo: 'Hojas de puerta' }] as PuntoRevision[];
  expect(puntosRepetidos(lista, base)).toEqual([{ punto: 'PR-04', titulo: 'Hojas de puerta', hallazgos: 3, unidades: 2 }]);
  expect(puntosRepetidos([lista[0]!], base)).toEqual([]);
});

describe('cómo responde cada contraparte', () => {
  const contrapartes = [{ id: 'CON-02', nombre: 'Terminaciones' }, { id: 'CON-03', nombre: 'Carpintería' }] as Contraparte[];

  test('los días se cuentan hábiles, desde que se le envió', () => {
    const [a, b, c] = [hallazgo({ reincidencias: 1 }), hallazgo(), hallazgo()];
    const r = comoResponden({
      contrapartes,
      hallazgos: [a, b, c],
      movimientos: [
        { hallazgo: a.id, que: 'enviar', cuando: '2026-12-18T15:00:00Z' },
        { hallazgo: b.id, que: 'enviar', cuando: '2026-12-21T15:00:00Z' },
        // De viernes a martes son dos días hábiles.
        { hallazgo: a.id, que: 'informar_reparacion', cuando: '2026-12-22T15:00:00Z' },
        { hallazgo: a.id, que: 'informar_reparacion', cuando: '2026-12-30T15:00:00Z' },
      ],
      compromisos: [{ contraparte: 'CON-02', estado: 'atrasado' }, { contraparte: 'CON-02', estado: 'vigente' }],
    });
    expect(r).toEqual([
      { contraparte: 'CON-02', nombre: 'Terminaciones', enviados: 2, reparados: 1, dias: 2, atrasados: 1, reincidencias: 1 },
      { contraparte: 'CON-03', nombre: 'Carpintería', enviados: 0, reparados: 0, dias: null, atrasados: 0, reincidencias: 0 },
    ]);
  });

  test('días hábiles entre dos días, sin fines de semana ni feriados', () => {
    expect(habilesEntre('2026-12-21', '2026-12-21')).toBe(0);
    expect(habilesEntre('2026-12-18', '2026-12-21')).toBe(1);
    expect(habilesEntre('2026-12-24', '2026-12-28')).toBe(1);
  });
});

test('costos por partida: lo estimado, lo que no tiene precio y lo que costó de verdad', () => {
  const [a, b, c] = [hallazgo(), hallazgo(), hallazgo({ partida: 'puertas' })];
  const e = (h: Hallazgo, de: Partial<Estimacion>) => ({ hallazgo: h.id, estado: 'calculada', total: null, costoReal: null, ...de }) as Estimacion;
  expect(costosPorPartida([a, b, c], [e(a, { total: 30_000, costoReal: 42_000 }), e(b, { total: 10_000 }), e(c, { estado: 'sin_precio' })])).toEqual([
    { partida: 'pintura', hallazgos: 2, estimado: 40_000, sinPrecio: 0, conocidos: { hallazgos: 1, estimado: 30_000, real: 42_000 } },
    { partida: 'puertas', hallazgos: 1, estimado: 0, sinPrecio: 1, conocidos: null },
  ]);
});

describe('si llega a su entrega', () => {
  const unidad = { id: 'casa-12', nombre: 'Casa 12', entregaEl: '2027-01-08', apta: null };
  const hoy = '2026-12-21';
  const grave = hallazgo({ bloqueaEntrega: true });
  const fecha = (dia: string, estado: 'vigente' | 'reemplazado' = 'vigente') => ({ hallazgo: grave.id, fecha: dia, estado });

  test.each([
    ['apta', { ...unidad, apta: { por: 'x', cuando: 'x', nota: '' } }, [grave], [], true, 'Ya está apta'],
    ['nada la detiene', unidad, [hallazgo()], [], true, 'Nada bloquea la entrega'],
    ['sin fecha de reparación', unidad, [grave], [], null, '1 hallazgo que bloquea no tiene fecha de reparación'],
    ['a tiempo', unidad, [grave], [fecha('2027-01-05')], true, 'Todo lo que bloquea tiene fecha a tiempo'],
    ['tarde', unidad, [grave], [fecha('2027-01-12')], false, 'Hay reparaciones que bloquean comprometidas hasta el martes 12 de enero'],
    ['una fecha reemplazada no cuenta', unidad, [grave], [fecha('2027-01-12', 'reemplazado')], null, '1 hallazgo que bloquea no tiene fecha de reparación'],
  ] as const)('%s', (_, u, hallazgos, compromisos, llega, motivo) => {
    expect(llegaALaEntrega(u, [...hallazgos], [...compromisos], hoy, true)).toMatchObject({ llega, motivo });
  });

  test('la fecha ya pasó', () => {
    expect(llegaALaEntrega(unidad, [], [], '2027-01-09', true)).toMatchObject({ llega: false });
  });

  test('sin inspeccionar no se sabe, y sin fecha de entrega no hay nada que decir', () => {
    expect(llegaALaEntrega(unidad, [], [], hoy, false)).toMatchObject({ llega: null });
    expect(llegaALaEntrega({ ...unidad, entregaEl: null }, [], [], hoy, true)).toBeNull();
  });
});
