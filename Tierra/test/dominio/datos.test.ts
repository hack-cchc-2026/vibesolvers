import { describe, expect, test } from 'vitest';
import { BASE_CONOCIMIENTO } from '../../src/datos/base-conocimiento.ts';
import { COSTOS_DEMO } from '../../src/datos/costos.ts';
import { PLANTA_A } from '../../src/datos/planta.ts';
import { CONTRAPARTES_DEMO, UNIDADES_DEMO } from '../../src/datos/proyecto.ts';
import { areaPoligono, recintoEn } from '../../src/dominio/geometria.ts';

const unicos = (ids: string[]) => new Set(ids).size === ids.length;

describe('datos de la demo', () => {
  test('no hay identificadores repetidos', () => {
    expect(unicos(BASE_CONOCIMIENTO.map((p) => p.id))).toBe(true);
    expect(unicos(COSTOS_DEMO.map((c) => c.id))).toBe(true);
    expect(unicos(PLANTA_A.recintos.map((r) => r.id))).toBe(true);
    expect(unicos(PLANTA_A.elementos.map((e) => e.id))).toBe(true);
  });

  test('cada elemento está dentro de su recinto, o a lo más en su muro', () => {
    for (const e of PLANTA_A.elementos) {
      const recinto = PLANTA_A.recintos.find((r) => r.id === e.recinto);
      expect(recinto, e.id).toBeDefined();
      const cerca = [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]].some(
        ([dx, dy]) => recintoEn({ ...PLANTA_A, recintos: [recinto!] }, { x: e.x + dx!, y: e.y + dy! }) !== null,
      );
      expect(cerca, `${e.id} cae fuera de ${e.recinto}`).toBe(true);
    }
  });

  test('los recintos no se montan unos sobre otros y caben en la planta', () => {
    const total = PLANTA_A.recintos.reduce((s, r) => s + areaPoligono(r.poligono), 0);
    expect(total).toBeLessThanOrEqual(PLANTA_A.anchoMm * PLANTA_A.altoMm);
    for (let x = 50; x < PLANTA_A.anchoMm; x += 200) {
      for (let y = 50; y < PLANTA_A.altoMm; y += 200) {
        const encima = PLANTA_A.recintos.filter((r) => recintoEn({ ...PLANTA_A, recintos: [r] }, { x, y }));
        expect(encima.length, `${x},${y}`).toBeLessThanOrEqual(1);
      }
    }
  });

  test('el recorrido pasa una vez por cada recinto', () => {
    expect([...PLANTA_A.recorrido].sort()).toEqual(PLANTA_A.recintos.map((r) => r.id).sort());
  });

  test('cada punto se puede revisar, tiene quién lo repare y cuánto cuesta', () => {
    const costos = new Map(COSTOS_DEMO.map((c) => [c.id, c]));
    for (const p of BASE_CONOCIMIENTO) {
      const aplica = PLANTA_A.elementos.some(
        (e) => p.elementos.includes(e.tipo) && (!p.recintos || p.recintos.includes(e.recinto)),
      );
      expect(aplica, `${p.id} no aplica a ningún elemento`).toBe(true);
      expect(CONTRAPARTES_DEMO.some((c) => c.partidas.includes(p.partida)), `${p.id} sin contraparte`).toBe(true);
      if (p.reparacion) expect(costos.has(p.reparacion), `${p.id} cita ${p.reparacion}`).toBe(true);
      expect(p.metodo === 'medicion', `${p.id}: método y medición no calzan`).toBe(p.medicion !== undefined);
      for (const s of p.siFalla ?? []) {
        expect(BASE_CONOCIMIENTO.some((x) => x.id === s.punto), `${p.id} agrega ${s.punto}`).toBe(true);
      }
    }
  });

  test('cada costo sale de las tablas, con su rango y su fuente', () => {
    expect(COSTOS_DEMO.length).toBeGreaterThanOrEqual(25);
    for (const c of COSTOS_DEMO) {
      expect(c.unitario, c.id).toBeGreaterThan(0);
      expect(c.minimo, c.id).toBeLessThanOrEqual(c.unitario);
      expect(c.maximo, c.id).toBeGreaterThanOrEqual(c.unitario);
      expect(c.cantidadTipica, c.id).toBeGreaterThan(0);
      expect(c.fuente.codigos.length, c.id).toBeGreaterThan(0);
      expect(CONTRAPARTES_DEMO.some((x) => x.partidas.includes(c.partida)), c.id).toBe(true);
    }
  });

  test('el repositorio es público: ninguna dirección real', () => {
    for (const c of CONTRAPARTES_DEMO) expect([c.correo, c.whatsapp]).toEqual([null, null]);
    expect(UNIDADES_DEMO.map((u) => u.id)).toContain('casa-12');
  });
});
