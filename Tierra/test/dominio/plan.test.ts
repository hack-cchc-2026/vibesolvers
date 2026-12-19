import { describe, expect, test } from 'vitest';
import { BASE_CONOCIMIENTO } from '../../src/datos/base-conocimiento.ts';
import { PLANTA_A } from '../../src/datos/planta.ts';
import { CONTRAPARTES_DEMO } from '../../src/datos/proyecto.ts';
import { areaPoligono, areaRealM2, centroide, recintoEn, recintosContiguos, TARJETA } from '../../src/dominio/geometria.ts';
import {
  armarPlan,
  cobertura,
  recintoNombrado,
  restoConforme,
  siguientePunto,
  verificacionesPorHallazgo,
} from '../../src/dominio/plan.ts';
import { calcularRiesgo, SIN_ANTECEDENTES } from '../../src/dominio/riesgo.ts';
import type { PuntoPlan } from '../../src/dominio/tipos.ts';

const plan = () =>
  armarPlan({
    inspeccion: 'INS-0001',
    planta: PLANTA_A,
    base: BASE_CONOCIMIENTO,
    contrapartes: CONTRAPARTES_DEMO,
    antecedentes: SIN_ANTECEDENTES,
  });
const punto = (id: string) => BASE_CONOCIMIENTO.find((p) => p.id === id)!;
const recorrido = PLANTA_A.recorrido;

describe('geometría', () => {
  test('superficie y centro de un recinto en L', () => {
    const estar = PLANTA_A.recintos.find((r) => r.id === 'estar')!;
    expect(areaPoligono(estar.poligono) / 1e6).toBeCloseTo(20.4, 1);
    expect(centroide(estar.poligono).x).toBeGreaterThan(2000);
    expect(centroide([{ x: 1, y: 1 }])).toEqual({ x: 1, y: 1 });
  });

  test('un punto cae en su recinto, y fuera de la casa en ninguno', () => {
    expect(recintoEn(PLANTA_A, { x: 4000, y: 1500 })?.id).toBe('bano');
    expect(recintoEn(PLANTA_A, { x: 1000, y: 3500 })?.id).toBe('estar');
    expect(recintoEn(PLANTA_A, { x: 5000, y: 3500 })?.id).toBe('pasillo');
    expect(recintoEn(PLANTA_A, { x: 20000, y: 1 })).toBeNull();
  });

  test('los contiguos salen de los muros compartidos', () => {
    expect(recintosContiguos(PLANTA_A, 'bano').sort()).toEqual(['dormitorio-1', 'dormitorio-2', 'pasillo']);
    expect(recintosContiguos(PLANTA_A, 'cocina').sort()).toEqual(['estar', 'pasillo']);
    expect(recintosContiguos(PLANTA_A, 'no-existe')).toEqual([]);
  });

  test('mide con la tarjeta aunque la foto esté tomada de lado', () => {
    // Proyección en perspectiva de un plano en milímetros a píxeles.
    const foto = (x: number, y: number) => {
      const w = 1 + 0.0004 * x + 0.0007 * y;
      return { x: (300 + 2.1 * x + 0.3 * y) / w, y: (200 + 0.2 * x + 1.9 * y) / w };
    };
    const tarjeta = [foto(0, 0), foto(TARJETA.ancho, 0), foto(TARJETA.ancho, TARJETA.alto), foto(0, TARJETA.alto)];
    const marca = [foto(150, 40), foto(450, 40), foto(450, 240), foto(150, 240)]; // 300 × 200 mm
    expect(areaRealM2(marca, tarjeta)).toBeCloseTo(0.06, 4);
    // El orden en que se tocan las esquinas no importa.
    expect(areaRealM2(marca, [tarjeta[2]!, tarjeta[0]!, tarjeta[3]!, tarjeta[1]!])).toBeCloseTo(0.06, 4);
  });

  test('no inventa una superficie sin tarjeta o con puntos que no sirven', () => {
    const cuadrado = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }];
    expect(areaRealM2(cuadrado, [])).toBeNull();
    expect(areaRealM2(cuadrado.slice(0, 2), [...cuadrado, { x: 0, y: 50 }])).toBeNull();
    const mismoLugar = Array.from({ length: 4 }, () => ({ x: 5, y: 5 }));
    expect(areaRealM2(cuadrado, mismoLugar)).toBeNull();
  });
});

describe('riesgo', () => {
  test('multiplica frecuencia, severidad y antecedentes, y explica la cuenta', () => {
    expect(calcularRiesgo(punto('PR-01'), SIN_ANTECEDENTES, 'CON-03')).toEqual({
      riesgo: 8,
      detalle: 'frecuencia 4 × severidad media (2)',
    });
    const conHistoria = { porPunto: { 'PR-01': 2 }, porContraparte: { 'CON-03': 2 } };
    const r = calcularRiesgo(punto('PR-01'), conHistoria, 'CON-03');
    expect(r.riesgo).toBe(12.8);
    expect(r.detalle).toContain('antecedentes 1,6');
  });

  test('los antecedentes no pasan del doble', () => {
    const mucho = { porPunto: { 'PR-01': 50 }, porContraparte: { 'CON-03': 50 } };
    expect(calcularRiesgo(punto('PR-01'), mucho, 'CON-03').riesgo).toBe(16);
  });
});

describe('plan', () => {
  test('cubre toda la casa y respeta los recintos de cada punto', () => {
    const p = plan();
    expect(new Set(p.map((x) => x.id)).size).toBe(p.length);
    expect([...new Set(p.map((x) => x.recinto))]).toEqual(recorrido);
    expect(p.filter((x) => x.punto === 'PR-16')).toHaveLength(1);
    expect(p.filter((x) => x.punto === 'PR-14').map((x) => x.recinto).sort()).toEqual(['bano', 'cocina']);
    expect(p.filter((x) => x.punto === 'PR-08')).toHaveLength(2);
  });

  test('dentro de un recinto parte por el elemento más riesgoso y no salta entre elementos', () => {
    const bano = plan().filter((p) => p.recinto === 'bano');
    expect(bano[0]!.riesgo).toBe(Math.max(...bano.map((p) => p.riesgo)));
    const elementos = bano.map((p) => p.elemento);
    const cambios = elementos.filter((e, i) => e !== elementos[i - 1]).length;
    expect(cambios).toBe(new Set(elementos).size);
  });

  test('los antecedentes del proyecto reordenan', () => {
    const conHistoria = armarPlan({
      inspeccion: 'INS-0002',
      planta: PLANTA_A,
      base: BASE_CONOCIMIENTO,
      contrapartes: CONTRAPARTES_DEMO,
      antecedentes: { porPunto: { 'PR-02': 4 }, porContraparte: {} },
    });
    expect(conHistoria[0]!.punto).toBe('PR-02');
    expect(plan()[0]!.punto).not.toBe('PR-02');
  });

  test('sigue en el recinto actual, deja lo aplazado para el final y termina', () => {
    const p = plan();
    expect(siguientePunto(p, recorrido, 'bano')!.recinto).toBe('bano');
    const primero = siguientePunto(p, recorrido, null)!;
    primero.aplazado = true;
    expect(siguientePunto(p, recorrido, null)!.id).not.toBe(primero.id);
    for (const x of p) if (x.id !== primero.id) x.estado = 'conforme';
    expect(siguientePunto(p, recorrido, 'cocina')!.id).toBe(primero.id);
    expect(cobertura(p, recorrido)).toMatchObject({ pendientes: 1, completa: false });
    primero.estado = 'no_revisado';
    expect(siguientePunto(p, recorrido, null)).toBeNull();
    expect(cobertura(p, recorrido)).toMatchObject({ pendientes: 0, completa: true, noRevisados: 1 });
  });

  test('«lo demás está bien» no toca lo que se mide', () => {
    const resto = restoConforme(plan(), 'estar', BASE_CONOCIMIENTO);
    expect(resto.length).toBeGreaterThan(3);
    expect(resto.some((p) => punto(p.punto!).metodo === 'medicion')).toBe(false);
  });
});

describe('verificaciones que agrega un hallazgo', () => {
  const humedadBano = { hallazgo: 'HAL-0001', punto: punto('PR-09'), recinto: 'bano' };

  test('una humedad adelanta la revisión de los recintos del otro lado del muro', () => {
    const { adelantar, agregar } = verificacionesPorHallazgo(humedadBano, plan(), PLANTA_A, BASE_CONOCIMIENTO);
    expect(agregar).toEqual([]);
    expect(adelantar.map((p) => p.recinto).sort()).toEqual(['dormitorio-1', 'dormitorio-2', 'pasillo']);
    expect(adelantar.every((p) => p.porHallazgo === 'HAL-0001')).toBe(true);
  });

  test('lo adelantado sale antes que el resto de su recinto', () => {
    const p = plan();
    const { adelantar } = verificacionesPorHallazgo(humedadBano, p, PLANTA_A, BASE_CONOCIMIENTO);
    const conCambios = p.map((x) => adelantar.find((a) => a.id === x.id) ?? x);
    expect(siguientePunto(conCambios, recorrido, 'pasillo')!.punto).toBe('PR-09');
  });

  test('si ya se había dado por conforme, se vuelve a pedir una sola vez', () => {
    const p = plan().map((x): PuntoPlan => (x.recinto === 'pasillo' ? { ...x, estado: 'conforme' } : x));
    const { agregar } = verificacionesPorHallazgo(humedadBano, p, PLANTA_A, BASE_CONOCIMIENTO);
    expect(agregar).toHaveLength(1);
    expect(agregar[0]).toMatchObject({ recinto: 'pasillo', punto: 'PR-09', estado: 'pendiente' });
    const otraVez = verificacionesPorHallazgo(humedadBano, [...p, ...agregar], PLANTA_A, BASE_CONOCIMIENTO);
    expect(otraVez.agregar).toEqual([]);
  });
});

describe('recinto que nombra el inspector', () => {
  test.each([
    ['vuelve al baño', 'bano'],
    ['vamos al living', 'estar'],
    ['estoy en la pieza chica', 'dormitorio-2'],
    ['pasemos al DORMITORIO PRINCIPAL', 'dormitorio-1'],
    ['dormitorio 2', 'dormitorio-2'],
    ['la puerta roza', null],
    ['necesito bañarme', null],
  ])('«%s»', (dicho, esperado) => {
    expect(recintoNombrado(dicho, PLANTA_A)).toBe(esperado);
  });
});
