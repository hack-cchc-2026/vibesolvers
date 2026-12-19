import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { TrazaExportada } from '../../src/casos/exportar-traza.ts';
import type { AccesoVisto, DecisionAbierta, DecisionEnLista, PasoTraza, ResumenTraza } from '../../src/casos/traza.ts';
import { resultadoDe } from '../../src/casos/traza.ts';
import { agentes, cerrada } from '../apoyo/expediente.ts';

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

/** Un expediente armado por los agentes, con una corrección y un descarte del responsable. */
async function corregido() {
  const { modelo } = agentes({
    revisor: (tramo) => (tramo === 1 ? [{}] : []),
    ficha: () => ({ reparacion: 'REP-02', cantidad: 2, descripcion: '=SUMA(A1) y "comillas"; punto y coma' }),
  });
  const v = await cerrada(modelo);
  await v.esperar(3000);
  const pedir = (metodo: string, camino: string, datos?: unknown) => v.jefe.enProyecto(metodo, camino, datos);
  const leer = async <T>(camino: string) => {
    const r = await pedir('GET', camino);
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    return (await r.json()) as T;
  };
  await pedir('PATCH', '/hallazgos/HAL-0003', { partida: 'pintura' });
  await pedir('POST', '/hallazgos/HAL-0002/decision', { accion: 'descartar', motivo: 'Ya la apretaron' });
  return { ...v, pedir, leer };
}

test('de varias cosas propuestas pesa más la que se corrigió', () => {
  const de = (...r: Parameters<typeof resultadoDe>[0][number]['resultado'][]) => resultadoDe(r.map((resultado) => ({ resultado })));
  expect(de()).toBeNull();
  expect(de('confirmado', 'confirmado')).toBe('confirmado');
  expect(de('confirmado', 'pendiente')).toBe('pendiente');
  expect(de('pendiente', 'corregido', 'confirmado')).toBe('corregido');
  expect(de('corregido', 'descartado')).toBe('descartado');
});

describe('la historia de un hallazgo', () => {
  test('intercala lo que decidió cada agente con lo que hizo cada persona', async () => {
    const v = await corregido();
    const pasos = await v.leer<PasoTraza[]>('/hallazgos/HAL-0003/traza');
    expect(pasos.map((p) => p.cuando)).toEqual(pasos.map((p) => p.cuando).sort());
    const decisiones = pasos.flatMap((p) => (p.tipo === 'decision' ? [p] : []));
    expect(decisiones.map((p) => p.decision.agente)).toEqual(expect.arrayContaining(['revisor', 'redactor']));
    // Lo que propuso el Revisor se corrigió en un campo, y eso es lo que se ve.
    const revisor = decisiones.find((p) => p.decision.agente === 'revisor')!;
    expect(revisor.decision.resultado).toBe('corregido');
    expect(revisor.desenlaces.every((d) => d.hallazgo === 'HAL-0003')).toBe(true);
    const cambios = pasos.flatMap((p) => (p.tipo === 'cambio' ? [p] : []));
    expect(cambios[0]).toMatchObject({ que: 'registrar', quien: { nombre: 'Revisor', clase: 'agente' } });
    const correccion = cambios.find((p) => p.que === 'corregir' && p.quien.clase === 'persona')!;
    expect(correccion.quien).toMatchObject({ id: 'PER-responsable', nombre: 'responsable' });
    expect(correccion.cambios).toEqual(
      expect.arrayContaining([
        { campo: 'partida', antes: 'gasfiteria', despues: 'pintura' },
        { campo: 'contraparte', antes: 'CON-01', despues: 'CON-02' },
      ]),
    );
    expect(correccion.cambios.some((c) => c.campo === 'actualizado')).toBe(false);
    expect(cambios.some((p) => p.tabla === 'estimaciones')).toBe(true);
  });

  test('uno que no existe da 404', async () => {
    const v = await cerrada();
    expect((await v.jefe.enProyecto('GET', '/hallazgos/HAL-9999/traza')).status).toBe(404);
  });
});

describe('las decisiones', () => {
  test('se filtran por agente, unidad y resultado, las últimas primero', async () => {
    const v = await corregido();
    const todas = await v.leer<DecisionEnLista[]>('/traza/decisiones');
    expect(todas.map((d) => d.id)).toEqual(todas.map((d) => d.id).sort().reverse());
    expect(todas).toHaveLength(6);
    const del = await v.leer<DecisionEnLista[]>('/traza/decisiones?agente=revisor&unidad=casa-12');
    expect(del.map((d) => d.agente)).toEqual(['revisor', 'revisor']);
    expect((await v.leer<DecisionEnLista[]>('/traza/decisiones?resultado=corregido')).map((d) => d.agente)).toEqual(['revisor']);
    expect(await v.leer('/traza/decisiones?unidad=casa-07')).toEqual([]);
    expect(await v.leer('/traza/decisiones?limite=1')).toHaveLength(1);
    expect((await v.pedir('GET', '/traza/decisiones?agente=otro')).status).toBe(400);
  });

  test('abierta, muestra cada dato que leyó y si lo citó', async () => {
    const v = await corregido();
    const [d] = await v.leer<DecisionEnLista[]>('/traza/decisiones?resultado=corregido');
    const { decision, fuentes, desenlaces } = await v.leer<DecisionAbierta>(`/traza/decisiones/${d!.id}`);
    expect(decision.citas.length).toBeGreaterThan(0);
    const cuadro = fuentes.find((f) => f.tipo === 'cuadro' && f.citada)!;
    expect(cuadro.clave).toMatch(/^los-boldos\/INS-0001\/cuadros\//);
    const base = fuentes.find((f) => f.ref === 'PR-09')!;
    expect(base).toMatchObject({ tipo: 'punto', citada: true, texto: expect.stringContaining('Manchas') });
    expect(desenlaces.find((x) => x.campo === 'partida')).toMatchObject({ resultado: 'corregido', de: { nombre: 'responsable', clase: 'persona' } });
  });

  test('resumen: cuánto tarda y cuesta cada agente, y qué se le corrige', async () => {
    const v = await corregido();
    const r = await v.leer<ResumenTraza>('/traza/resumen');
    expect(r.decisiones).toBe(6);
    expect(r.costo).toBeGreaterThan(0);
    expect(r.pasos.map((p) => [p.agente, p.decisiones])).toEqual([['revisor', 2], ['redactor', 3], ['redactor', 1]]);
    expect(r.pasos[0]!.paso).toBe('segunda pasada');
    expect(r.campos.find((c) => c.agente === 'revisor' && c.campo === 'partida')).toMatchObject({ corregido: 1, confirmado: 0 });
    expect(r.puntos).toContainEqual(expect.objectContaining({ punto: 'PR-09', hallazgos: 1, descartados: 0 }));
  });
});

describe('sacarla del sistema', () => {
  test('en JSON, con el antes y el después, sin datos de personas', async () => {
    const v = await corregido();
    const r = await v.pedir('GET', '/traza/exportar?formato=json&unidad=casa-12');
    expect(r.headers.get('content-disposition')).toMatch(/^attachment; filename="traza-casa-12-\d{4}-\d\d-\d\d\.json"$/);
    const traza = (await r.json()) as TrazaExportada;
    expect(traza).toMatchObject({ version: 1, proyecto: 'Condominio Los Boldos', unidad: 'casa-12' });
    expect(traza.decisiones).toHaveLength(6);
    const tablas = new Set(traza.eventos.map((e) => e.tabla));
    for (const tabla of ['inspecciones', 'hallazgos', 'evidencias', 'estimaciones', 'decisiones', 'desenlaces', 'expedientes']) expect(tablas).toContain(tabla);
    for (const tabla of ['personas', 'enlaces', 'accesos', 'puntos', 'contrapartes']) expect(tablas).not.toContain(tabla);
    expect(JSON.stringify(traza)).not.toContain('@ejemplo.test');
    expect(traza.eventos.some((e) => e.tabla === 'hallazgos' && e.que === 'corregir')).toBe(true);
    expect((await v.pedir('GET', '/traza/exportar?formato=json&unidad=casa-99')).status).toBe(404);
  });

  test('en tabla, sin que la planilla ejecute lo que escribió un agente', async () => {
    const v = await corregido();
    const { decisiones } = await import('../../src/casos/exportar-traza.ts').then((x) => x.exportarTraza(v.puertos, null));
    v.almacen.cambiar('decisiones', decisiones[0]!.id, { conclusion: '=HYPERLINK("http://malo")' }, 'x', 'x');
    const r = await v.pedir('GET', '/traza/exportar?formato=csv');
    expect(r.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    const crudo = new Uint8Array(await r.arrayBuffer());
    expect([...crudo.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const filas = new TextDecoder().decode(crudo).trim().split('\r\n');
    expect(filas).toHaveLength(7);
    expect(filas[0]).toMatch(/^Decisión;Cuándo;Agente;/);
    expect(filas[1]).toContain(`"'=HYPERLINK(""http://malo"")"`);
    expect(filas.join('\n')).toContain('partida: gasfiteria → pintura');
  });
});

test('quién abrió qué', async () => {
  const v = await corregido();
  await v.leer('/unidades/casa-12');
  const accesos = await v.leer<AccesoVisto[]>('/traza/accesos');
  expect(accesos[0]).toMatchObject({ quien: { nombre: 'responsable' }, rol: 'responsable', recurso: '/unidades/casa-12' });
  // Una persona que salió del proyecto sigue teniendo nombre.
  v.almacen.borrar('personas', 'PER-responsable', 'x', 'quitar');
  const auditor = await v.entrar('auditor');
  const despues = (await (await auditor.enProyecto('GET', '/traza/accesos')).json()) as AccesoVisto[];
  expect(despues.find((a) => a.recurso === '/unidades/casa-12')!.quien).toMatchObject({ nombre: 'responsable', clase: 'persona' });
});
