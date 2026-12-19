import { describe, expect, test } from 'vitest';
import { BASE_CONOCIMIENTO } from '../../src/datos/base-conocimiento.ts';
import { PLANTA_A } from '../../src/datos/planta.ts';
import { visitaQueToca } from '../../src/dominio/cierre.ts';
import { cobertura, restoConforme, siguientePunto } from '../../src/dominio/plan.ts';
import { indicacionDe, planReinspeccion, type Reparacion } from '../../src/dominio/reinspeccion.ts';
import type { EstadoHallazgo, Hallazgo, Medicion } from '../../src/dominio/tipos.ts';

const base = new Map(BASE_CONOCIMIENTO.map((p) => [p.id, p]));
const de = (metodo: string) => BASE_CONOCIMIENTO.find((p) => p.metodo === metodo)!;

const hallazgo = (id: string, recinto: string, mas: Partial<Hallazgo> = {}) =>
  ({
    id,
    recinto,
    elemento: null,
    punto: null,
    x: 10,
    y: 20,
    titulo: `Problema ${id}`,
    severidad: 'media',
    bloqueaEntrega: false,
    ...mas,
  }) as Hallazgo;

describe('qué se vuelve a mirar', () => {
  const [primero, segundo] = PLANTA_A.recorrido as [string, string];
  const plan = planReinspeccion('INS-0007', PLANTA_A, [
    hallazgo('HAL-0001', segundo),
    hallazgo('HAL-0002', primero),
    hallazgo('HAL-0003', primero, { severidad: 'grave', bloqueaEntrega: true, punto: 'PR-04', elemento: 'puerta-bano' }),
  ]);

  test('un punto por reparación, en el orden del recorrido y lo más grave primero', () => {
    expect(plan.map((p) => [p.id, p.reparacion, p.recinto])).toEqual([
      ['INS-0007-001', 'HAL-0003', primero],
      ['INS-0007-002', 'HAL-0002', primero],
      ['INS-0007-003', 'HAL-0001', segundo],
    ]);
    expect(plan[0]).toMatchObject({ punto: 'PR-04', elemento: 'puerta-bano', x: 10, y: 20, estado: 'pendiente' });
    expect(siguientePunto(plan, PLANTA_A.recorrido, null)?.reparacion).toBe('HAL-0003');
    expect(cobertura(plan, PLANTA_A.recorrido)).toMatchObject({ total: 3, pendientes: 3 });
  });

  test('«lo demás está bien» no alcanza a ninguna reparación', () => {
    expect(restoConforme(plan, primero, BASE_CONOCIMIENTO)).toEqual([]);
  });
});

describe('qué se pide en cada punto', () => {
  const pedir = (h: Partial<Hallazgo>, medicion: Medicion | null = null) => {
    const uno = hallazgo('HAL-0001', 'bano', h);
    const reparaciones = new Map<string, Reparacion>([[uno.id, { hallazgo: uno, medicion }]]);
    return indicacionDe({ punto: uno.punto, reparacion: uno.id }, base, reparaciones);
  };

  test('lo que pide la base, si no es una reparación', () => {
    const punto = de('vista');
    expect(indicacionDe({ punto: punto.id, reparacion: null }, base, new Map())).toBe(punto);
  });

  test('lo que se midió se mide de nuevo, y lo que se probó se prueba de nuevo', () => {
    const medido = de('medicion');
    const fuera = { resultado: 'fuera' } as Medicion;
    expect(pedir({ punto: medido.id }, fuera)).toEqual({
      titulo: 'Problema HAL-0001',
      instruccion: medido.instruccion,
      metodo: 'medicion',
      medicion: medido.medicion,
    });
    expect(pedir({ punto: de('prueba').id })).toMatchObject({ metodo: 'prueba', instruccion: de('prueba').instruccion });
  });

  test('un daño que no era de medida se mira, aunque el punto de la base se mida', () => {
    const indicacion = pedir({ punto: de('medicion').id });
    expect(indicacion.metodo).toBe('vista');
    expect(indicacion.medicion).toBeUndefined();
    expect(pedir({}).instruccion).toContain('cómo quedó');
  });
});

describe('qué visita toca', () => {
  const h = (estado: EstadoHallazgo) => ({ estado, bloqueaEntrega: false });
  const nueva = { unidad: { apta: null }, inspecciones: [], expedientes: [], hallazgos: [] };
  const revisada = {
    ...nueva,
    inspecciones: [{ id: 'INS-0001', estado: 'consolidada' as const }],
    expedientes: [{ estado: 'aprobado' as const }],
  };

  test('la primera es completa, y la reinspección espera a que avisen de una reparación', () => {
    expect(visitaQueToca(nueva)).toEqual({ tipo: 'inicial' });
    expect(visitaQueToca({ ...revisada, hallazgos: [h('enviado'), h('por_verificar')] })).toEqual({
      tipo: 'reinspeccion',
      listas: 1,
      faltan: 1,
    });
    expect(visitaQueToca({ ...revisada, hallazgos: [h('comprometido'), h('cerrado')] })).toEqual({
      tipo: null,
      motivo: 'todavía no tiene reparaciones listas para comprobar',
    });
    expect(visitaQueToca({ ...revisada, hallazgos: [h('cerrado'), h('descartado')] })).toEqual({ tipo: 'inicial' });
  });

  test('de a una visita, y con el expediente aprobado', () => {
    const otra = { ...revisada, inspecciones: [...revisada.inspecciones, { id: 'INS-0002', estado: 'programada' as const }] };
    expect(visitaQueToca(otra)).toEqual({ tipo: null, motivo: 'ya tiene la inspección INS-0002 sin terminar' });
    const sinAprobar = { ...revisada, expedientes: [{ estado: 'en_revision' as const }], hallazgos: [h('por_verificar')] };
    expect(visitaQueToca(sinAprobar)).toEqual({ tipo: null, motivo: 'tiene un expediente sin aprobar' });
    const apta = { por: 'PER-01', cuando: '2026-12-22T12:00:00.000Z', nota: '' };
    expect(visitaQueToca({ ...revisada, unidad: { apta } })).toEqual({ tipo: null, motivo: 'ya está apta' });
  });
});
