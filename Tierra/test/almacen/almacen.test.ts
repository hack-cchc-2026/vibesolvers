import { describe, expect, test, vi } from 'vitest';
import { Almacen, NoExiste, NOMBRES_TABLAS, reconstruir } from '../../src/almacen/almacen.ts';
import { leerRango } from '../../src/almacen/archivos.ts';
import { Directorio } from '../../src/almacen/directorio.ts';
import { cancelar, correrTareas, programar, proximaTarea, rescatarTareas } from '../../src/almacen/tareas.ts';
import { sembrar } from '../../src/datos/semilla.ts';
import { archivosEnMemoria } from '../apoyo/archivos.ts';
import { relojDePrueba } from '../apoyo/reloj.ts';
import { sqlDeNode } from '../apoyo/sqlite.ts';

function nuevo() {
  const tiempo = relojDePrueba();
  const sql = sqlDeNode();
  return { tiempo, sql, almacen: new Almacen(sql, tiempo.reloj) };
}

describe('almacén', () => {
  test('la demo se carga una sola vez', () => {
    const { almacen } = nuevo();
    expect(sembrar(almacen)).toBe(true);
    expect(sembrar(almacen)).toBe(false);
    expect(almacen.contar('puntos')).toBe(25);
    expect(almacen.leer('proyecto', 'los-boldos')?.uf.valor).toBeGreaterThan(0);
  });

  test('las tablas se rehacen desde los eventos', () => {
    const { almacen } = nuevo();
    sembrar(almacen);
    almacen.cambiar('unidades', 'casa-12', { entregaEl: '2027-02-01' }, 'PER-01', 'cambiar entrega');
    almacen.guardar('personas', { id: 'PER-01', correo: 'a@ejemplo.test', nombre: 'Ana', rol: 'inspector' }, 'sistema', 'crear');
    almacen.guardar('personas', { id: 'PER-02', correo: 'b@ejemplo.test', nombre: 'Beto', rol: 'auditor' }, 'sistema', 'crear');
    almacen.borrar('personas', 'PER-02', 'PER-01', 'quitar');
    const rehechas = reconstruir(almacen.eventos());
    for (const tabla of NOMBRES_TABLAS) {
      const filas = Object.fromEntries(almacen.buscar(tabla).map((f) => [f.id, f]));
      expect(Object.fromEntries(rehechas.get(tabla) ?? []), tabla).toEqual(filas);
    }
  });

  test('cada cambio guarda quién, antes y después; lo que no cambia no deja evento', () => {
    const { almacen } = nuevo();
    sembrar(almacen);
    const n = almacen.eventos().length;
    almacen.cambiar('unidades', 'casa-12', { entregaEl: '2027-02-01' }, 'PER-01', 'cambiar entrega');
    almacen.cambiar('unidades', 'casa-12', { entregaEl: '2027-02-01' }, 'PER-01', 'cambiar entrega');
    const nuevos = almacen.eventos({ desde: n });
    expect(nuevos).toHaveLength(1);
    expect(nuevos[0]).toMatchObject({
      quien: 'PER-01',
      que: 'cambiar entrega',
      antes: { entregaEl: '2027-01-08' },
      despues: { entregaEl: '2027-02-01' },
    });
    expect(almacen.eventos({ tabla: 'unidades', id: 'casa-12' })).toHaveLength(2);
  });

  test('busca por campos, listas, nulos y booleanos, en orden', () => {
    const { almacen } = nuevo();
    sembrar(almacen);
    expect(almacen.buscar('puntos', { metodo: 'medicion' }).every((p) => p.medicion)).toBe(true);
    expect(almacen.buscar('puntos', { bloqueaEntrega: true }).every((p) => p.bloqueaEntrega)).toBe(true);
    expect(almacen.buscar('unidades', { apta: null })).toHaveLength(3);
    expect(almacen.buscar('unidades', { id: ['casa-12', 'casa-03'] }, { orden: 'id' }).map((u) => u.id)).toEqual(['casa-03', 'casa-12']);
    expect(almacen.buscar('unidades', { id: [] })).toEqual([]);
    expect(almacen.buscar('unidades', {}, { orden: 'entregaEl', descendente: true, limite: 1 })[0]!.id).toBe('casa-03');
    expect(almacen.uno('unidades', { nombre: 'Casa 99' })).toBeNull();
    expect(almacen.leer('unidades', 'no')).toBeNull();
    expect(() => almacen.exigir('unidades', 'no')).toThrow(NoExiste);
  });

  test('una transacción que falla no deja filas, eventos ni avisos', () => {
    const { almacen } = nuevo();
    sembrar(almacen);
    const avisar = vi.fn();
    almacen.observar(avisar);
    const n = almacen.eventos().length;
    expect(() =>
      almacen.transaccion(() => {
        almacen.cambiar('unidades', 'casa-12', { entregaEl: null }, 'PER-01', 'x');
        almacen.transaccion(() => almacen.cambiar('unidades', 'casa-07', { entregaEl: null }, 'PER-01', 'x'));
        throw new Error('se arrepintió');
      }),
    ).toThrow('se arrepintió');
    expect(almacen.leer('unidades', 'casa-07')!.entregaEl).toBe('2027-01-05');
    expect(almacen.eventos()).toHaveLength(n);
    expect(avisar).not.toHaveBeenCalled();
  });

  test('avisa de cada cambio recién cuando quedó guardado', () => {
    const { almacen } = nuevo();
    sembrar(almacen);
    const vistos: string[] = [];
    const dejar = almacen.observar((e) => vistos.push(`${e.id}:${almacen.leer('unidades', e.id)!.entregaEl}`));
    almacen.transaccion(() => {
      almacen.cambiar('unidades', 'casa-12', { entregaEl: '2027-03-01' }, 'x', 'x');
      almacen.cambiar('unidades', 'casa-12', { entregaEl: '2027-03-02' }, 'x', 'x');
      expect(vistos).toEqual([]);
    });
    expect(vistos).toEqual(['casa-12:2027-03-02', 'casa-12:2027-03-02']);
    dejar();
    almacen.cambiar('unidades', 'casa-12', { entregaEl: null }, 'x', 'x');
    expect(vistos).toHaveLength(2);
  });

  test('los identificadores son correlativos por tipo', () => {
    const { almacen } = nuevo();
    expect([almacen.siguienteId('HAL'), almacen.siguienteId('HAL'), almacen.siguienteId('INS')]).toEqual(['HAL-0001', 'HAL-0002', 'INS-0001']);
  });

  test('una operación repetida devuelve lo mismo y no se hace dos veces', () => {
    const { almacen } = nuevo();
    const hacer = () => almacen.unaVez('celular-1:7', () => ({ id: almacen.siguienteId('HAL') }));
    expect(hacer()).toEqual({ id: 'HAL-0001' });
    expect(hacer()).toEqual({ id: 'HAL-0001' });
    expect(almacen.siguienteId('HAL')).toBe('HAL-0002');
    // Si falló, se puede reintentar.
    expect(() => almacen.unaVez('otra', () => { throw new Error('no'); })).toThrow();
    expect(almacen.unaVez('otra', () => 'ahora sí')).toBe('ahora sí');
  });

  test('sobrevive a un reinicio y se puede vaciar', () => {
    const { almacen, sql } = nuevo();
    sembrar(almacen);
    almacen.siguienteId('HAL');
    const reabierto = new Almacen(sql);
    expect(reabierto.contar('unidades')).toBe(3);
    expect(reabierto.siguienteId('HAL')).toBe('HAL-0002');
    reabierto.vaciar();
    expect(reabierto.contar('unidades')).toBe(0);
    expect(reabierto.eventos()).toEqual([]);
    expect(sembrar(reabierto)).toBe(true);
    // Un celular puede tener guardado el HAL-0002 de antes.
    expect(reabierto.siguienteId('HAL')).toBe('HAL-0003');
  });
});

describe('tareas programadas', () => {
  test('corre lo vencido, una vez, y deja lo demás', async () => {
    const { almacen, tiempo } = nuevo();
    const hechas: unknown[] = [];
    const manejadores = { insistir: (d: Record<string, unknown>) => void hechas.push(d.envio) };
    programar(almacen, 'insistir', 'ENV-0001', new Date('2026-12-21T14:00:00Z'), { envio: 'ENV-0001' });
    programar(almacen, 'insistir', 'ENV-0002', new Date('2026-12-21T16:00:00Z'), { envio: 'ENV-0002' });
    expect(proximaTarea(almacen)?.toISOString()).toBe('2026-12-21T14:00:00.000Z');
    expect(await correrTareas(almacen, manejadores, () => {})).toBe(0);
    tiempo.poner('2026-12-21T14:00:00Z');
    expect(await correrTareas(almacen, manejadores, () => {})).toBe(1);
    expect(await correrTareas(almacen, manejadores, () => {})).toBe(0);
    expect(hechas).toEqual(['ENV-0001']);
    expect(proximaTarea(almacen)?.toISOString()).toBe('2026-12-21T16:00:00.000Z');
  });

  test('reprogramar con la misma clave corre la fecha; cancelar la saca', async () => {
    const { almacen, tiempo } = nuevo();
    programar(almacen, 'insistir', 'E', new Date('2026-12-21T14:00:00Z'));
    programar(almacen, 'insistir', 'E', new Date('2026-12-21T18:00:00Z'));
    expect(almacen.contar('tareas')).toBe(1);
    tiempo.poner('2026-12-21T15:00:00Z');
    expect(await correrTareas(almacen, {}, () => {})).toBe(0);
    cancelar(almacen, 'insistir', 'E');
    expect(proximaTarea(almacen)).toBeNull();
  });

  test('si falla, reintenta cada vez más tarde y al final avisa', async () => {
    const { almacen, tiempo } = nuevo();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fallar = vi.fn();
    let veces = 0;
    const manejadores = { leer: () => { veces++; throw new Error('sin red'); } };
    programar(almacen, 'leer', 'M', almacen.ahora());
    for (let i = 0; i < 10; i++) {
      await correrTareas(almacen, manejadores, fallar);
      tiempo.avanzar(200_000);
    }
    expect(veces).toBe(4);
    expect(fallar).toHaveBeenCalledTimes(1);
    expect(fallar.mock.calls[0]![1]).toBe('sin red');
    expect(almacen.leer('tareas', 'leer:M')).toMatchObject({ estado: 'fallida', error: 'sin red' });
    vi.restoreAllMocks();
  });

  test('un trabajo por lotes se vuelve a programar a sí mismo', async () => {
    const { almacen } = nuevo();
    const lotes: number[] = [];
    const manejadores = {
      revisar: (d: Record<string, unknown>) => {
        const n = d.lote as number;
        lotes.push(n);
        if (n < 3) programar(almacen, 'revisar', 'INS-0001', almacen.ahora(), { lote: n + 1 });
      },
    };
    programar(almacen, 'revisar', 'INS-0001', almacen.ahora(), { lote: 1 });
    while (await correrTareas(almacen, manejadores, () => {}));
    expect(lotes).toEqual([1, 2, 3]);
    expect(almacen.leer('tareas', 'revisar:INS-0001')?.estado).toBe('hecha');
  });

  test('lo que vence mientras corre un trabajo largo no espera a que termine', async () => {
    const { almacen, tiempo } = nuevo();
    const orden: string[] = [];
    const manejadores = {
      revisar: async () => {
        orden.push('empieza el video');
        programar(almacen, 'leer', 'M', almacen.ahora());
        await vi.waitFor(() => expect(orden).toContain('lee la respuesta'), { timeout: 5000 });
        orden.push('termina el video');
      },
      leer: () => void orden.push('lee la respuesta'),
    };
    programar(almacen, 'revisar', 'INS-0001', tiempo.reloj());
    expect(await correrTareas(almacen, manejadores, () => {})).toBe(2);
    expect(orden).toEqual(['empieza el video', 'lee la respuesta', 'termina el video']);
  });

  test('el avance que guarda una tarea sobrevive a su fallo', async () => {
    const { almacen, tiempo } = nuevo();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const recibidos: unknown[] = [];
    const manejadores = {
      revisar: (datos: Record<string, unknown>) => {
        recibidos.push(datos);
        almacen.cambiar('tareas', 'revisar:INS-0001', { datos: { revisados: [0] } }, 'x', 'x');
        if (recibidos.length === 1) throw new Error('se cortó');
      },
    };
    programar(almacen, 'revisar', 'INS-0001', almacen.ahora());
    await correrTareas(almacen, manejadores, () => {});
    tiempo.avanzar(10_000);
    await correrTareas(almacen, manejadores, () => {});
    expect(recibidos).toEqual([{}, { revisados: [0] }]);
    expect(almacen.leer('tareas', 'revisar:INS-0001')).toMatchObject({ estado: 'hecha', datos: { revisados: [0] } });
    vi.restoreAllMocks();
  });

  test('lo que quedó a medias por un reinicio se retoma', async () => {
    const { almacen } = nuevo();
    programar(almacen, 'leer', 'M', almacen.ahora());
    almacen.cambiar('tareas', 'leer:M', { estado: 'corriendo', intentos: 1 }, 'x', 'x');
    rescatarTareas(almacen);
    const hecho = vi.fn();
    await correrTareas(almacen, { leer: hecho }, () => {});
    expect(hecho).toHaveBeenCalledTimes(1);
  });
});

describe('archivos por rangos', () => {
  test.each([
    [null, 100, null],
    ['bytes=0-', 100, { desde: 0, hasta: 99 }],
    ['bytes=10-19', 100, { desde: 10, hasta: 19 }],
    ['bytes=90-500', 100, { desde: 90, hasta: 99 }],
    ['bytes=-5', 100, { desde: 95, hasta: 99 }],
    ['bytes=100-', 100, 'fuera'],
    ['bytes=20-10', 100, 'fuera'],
    ['bytes=-0', 100, 'fuera'],
    ['bytes=1-2,5-6', 100, null],
    ['cualquiera', 100, null],
  ])('%s', (cabecera, total, esperado) => {
    expect(leerRango(cabecera, total)).toEqual(esperado);
  });

  test('responde 206 con la parte pedida y 416 si no existe', async () => {
    const archivos = archivosEnMemoria();
    await archivos.guardar('v', 'abcdefghij', 'video/webm');
    const parte = (await archivos.servir('v', 'bytes=2-4'))!;
    expect(parte.status).toBe(206);
    expect(parte.headers.get('content-range')).toBe('bytes 2-4/10');
    expect(await parte.text()).toBe('cde');
    expect((await archivos.servir('v', 'bytes=50-'))!.status).toBe(416);
    const todo = (await archivos.servir('v', null))!;
    expect(todo.status).toBe(200);
    expect(todo.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await archivos.servir('otra', null)).toBeNull();
  });
});

describe('directorio', () => {
  test('de una dirección a su proyecto, aunque la comparta más de una contraparte', () => {
    const d = new Directorio(sqlDeNode());
    d.anotarContraparte('p1', 'CON-01', ['a@ejemplo.test', '+56911111111']);
    d.anotarContraparte('p1', 'CON-02', ['a@ejemplo.test']);
    expect(d.destinosDe('a@ejemplo.test')).toEqual([
      { proyecto: 'p1', contraparte: 'CON-01' },
      { proyecto: 'p1', contraparte: 'CON-02' },
    ]);
    d.anotarContraparte('p1', 'CON-01', ['nuevo@ejemplo.test']);
    expect(d.destinosDe('+56911111111')).toEqual([]);
    expect(d.destinosDe('a@ejemplo.test')).toHaveLength(1);
  });

  test('un código de caso es de un solo proyecto', () => {
    const d = new Directorio(sqlDeNode());
    expect(d.anotarCodigo('T-7KQ2M', 'p1')).toBe(true);
    expect(d.anotarCodigo('T-7KQ2M', 'p2')).toBe(false);
    expect(d.proyectoDeCodigo('T-7KQ2M')).toBe('p1');
    expect(d.proyectoDeCodigo('T-ZZZZZ')).toBeNull();
  });

  test('personas y enlaces de un solo uso', () => {
    const tiempo = relojDePrueba();
    const d = new Directorio(sqlDeNode(), tiempo.reloj);
    d.anotarPersonas('p1', ['a@ejemplo.test', 'b@ejemplo.test']);
    d.anotarPersonas('p1', ['b@ejemplo.test']);
    d.anotarPersonas('p2', ['b@ejemplo.test']);
    expect(d.proyectosDe('a@ejemplo.test')).toEqual([]);
    expect(d.proyectosDe('b@ejemplo.test')).toEqual(['p1', 'p2']);
    expect(d.usar('enlace-1', '2026-12-21T14:00:00Z')).toBe(true);
    expect(d.usar('enlace-1', '2026-12-21T14:00:00Z')).toBe(false);
  });
});
