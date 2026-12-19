import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Ficha, Informe } from '../../src/agentes/redactor.ts';
import type { Candidato } from '../../src/agentes/revisor.ts';
import { crearArnes } from '../../src/agentes/arnes.ts';
import { rescatarTareas } from '../../src/almacen/tareas.ts';
import { modeloDePrueba, type Paso, type Pedido } from '../apoyo/modelo.ts';
import { MODELOS } from '../apoyo/mundo.ts';
import { JPEG, lecturas, visitaDePrueba } from '../apoyo/visita.ts';

// ─── Los agentes, con respuestas escritas

const enTexto = (pedido: Pedido) => JSON.stringify(pedido.cuerpo);
const refs = (pedido: Pedido, tipo: string) => [
  ...new Set(JSON.stringify(pedido.cuerpo.messages).match(new RegExp(`(?<=\\[)${tipo}-[\\w-]+(?=\\])`, 'g')) ?? []),
];

interface Reparto {
  /** Qué ve el Revisor en cada tramo, contando desde 1. */
  revisor?(tramo: number, cuadros: string[], pedido: Pedido): Partial<Candidato>[] | Paso;
  ficha?(hallazgo: string, pedido: Pedido): Partial<Ficha> | Paso;
  informe?(pedido: Pedido): Partial<Informe> | Paso;
}

const esPaso = (x: object): x is Paso => 'estado' in x || 'negativa' in x;

/** Los pedidos llegan a la vez y en cualquier orden: cada uno se contesta según de quién es. */
function agentes(reparto: Reparto = {}) {
  const hechos = { tramos: [] as number[], fichas: [] as string[], informes: 0 };
  const contestar = (pedido: Pedido): Paso => {
    const todo = enTexto(pedido);
    if (todo.includes('Eres el Revisor')) {
      const tramo = Number(todo.match(/EL RECORRIDO, TRAMO (\d+) DE/)![1]);
      hechos.tramos.push(tramo);
      const cuadros = refs(pedido, 'CUA');
      const r = reparto.revisor?.(tramo, cuadros, pedido) ?? [];
      if (!Array.isArray(r)) return r;
      const comun = {
        fundamento: 'Se ve una mancha oscura arriba a la derecha.',
        citas: [cuadros[0]!, 'PR-09'],
        punto: 'PR-09',
        elemento: 'muros-dormitorio-1',
        titulo: 'Mancha de humedad en el muro',
        descripcion: 'Mancha oscura junto a la ventana.',
        partida: 'gasfiteria',
        severidad: 'grave',
        confianza: 'media',
      };
      return { json: { candidatos: r.map((c) => ({ ...comun, ...c })) } };
    }
    if (todo.includes('Escribe la ficha')) {
      const [hallazgo] = refs(pedido, 'HAL') as [string];
      hechos.fichas.push(hallazgo);
      const r = reparto.ficha?.(hallazgo, pedido) ?? {};
      if (esPaso(r)) return r;
      const comun = {
        fundamento: 'Se repara el paño completo.',
        citas: [hallazgo],
        descripcion: `Texto del Redactor para ${hallazgo}.`,
        justificacion: 'No cumple lo que pide la base.',
        reparacion: 'REP-02',
        cantidad: null,
        confianza: 'alta',
      };
      return { json: { ...comun, ...r } };
    }
    hechos.informes++;
    const r = reparto.informe?.(pedido) ?? {};
    if (esPaso(r)) return r;
    const comun = {
      fundamento: 'La humedad impide entregar.',
      citas: refs(pedido, 'INS'),
      resumen: 'Se revisó parte de la casa. Hay que partir por la humedad.',
      repetidos: [],
      confianza: 'alta',
    };
    return { json: { ...comun, ...r } };
  };
  const modelo = modeloDePrueba(...Array.from({ length: 200 }, () => contestar));
  return { modelo, hechos };
}

// ─── Una visita cerrada: dos hallazgos del inspector y un minuto y medio de video

const RAYADA = {
  tipo: 'hallazgo',
  elemento: 'puerta-bano',
  titulo: 'Hoja rayada',
  descripcion: 'raya larga abajo',
  partida: 'pintura',
  severidad: 'leve',
};

async function cerrada(modelo?: ReturnType<typeof modeloDePrueba>, cuadros = 23) {
  const v = await visitaDePrueba(modelo);
  await v.operar({ tipo: 'iniciar' });
  v.tiempo.avanzar(30_000);
  await v.operar({ ...RAYADA, puntoPlan: v.punto('PR-04', 'puerta-bano').id });
  const suelta = { ...RAYADA, puntoPlan: null, elemento: 'lavamanos', partida: 'gasfiteria', severidad: 'media' };
  await v.operar({ ...suelta, titulo: 'Llave suelta', descripcion: 'se mueve la llave' });
  for (let i = 0; i < cuadros; i++) {
    v.tiempo.avanzar(4000);
    await v.subirCuadro();
  }
  await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: 'Se acabó el tiempo' });
  await v.operar({ tipo: 'subido' });
  const hallazgos = () => v.almacen.buscar('hallazgos', { inspeccion: v.id });
  const expediente = () => v.almacen.uno('expedientes', { inspeccion: v.id });
  const tarea = () => v.almacen.exigir('tareas', `consolidar:${v.id}`);
  const estimacion = (hallazgo: string) => v.almacen.uno('estimaciones', { hallazgo });
  return { ...v, hallazgos, expediente, tarea, estimacion };
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe('cuándo se arma el expediente', () => {
  test('espera lo que falta por subir, pero no para siempre', async () => {
    const v = await visitaDePrueba();
    await v.operar({ tipo: 'iniciar' });
    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    const cuando = () => Date.parse(v.almacen.exigir('tareas', `consolidar:${v.id}`).cuando) - v.tiempo.reloj().getTime();
    expect(cuando()).toBe(600_000);
    await v.operar({ tipo: 'subido' });
    expect(cuando()).toBe(3000);
    expect(await v.esperar(3000)).toBe(1);
    // Avisar de nuevo, tarde, no lo rehace.
    await v.operar({ tipo: 'subido' });
    expect(await v.esperar(600_000)).toBe(0);
    expect(v.almacen.contar('expedientes', {})).toBe(1);
  });
});

describe('un expediente completo', () => {
  test('segunda pasada, fichas, costos y resumen, todo en la traza', async () => {
    const { modelo, hechos } = agentes({
      revisor: (tramo, cuadros) =>
        tramo === 1
          ? [{ citas: [cuadros[2]!, cuadros[1]!, 'PR-09'] }]
          : [
              // El mismo daño visto de nuevo, y uno que ya había registrado el inspector.
              { citas: [cuadros[0]!] },
              { citas: [cuadros[1]!], punto: 'PR-04', elemento: 'puerta-bano', titulo: 'Raya en la hoja', partida: 'pintura' },
            ],
      ficha: (h) =>
        h === 'HAL-0001' ? { reparacion: 'REP-04', cantidad: 1 } : h === 'HAL-0002' ? { reparacion: null, confianza: 'baja' } : { reparacion: 'REP-01', cantidad: 12.345 },
      informe: () => ({ repetidos: [{ hallazgo: 'HAL-0003', igual_a: 'HAL-0001', fundamento: 'Están en el mismo lugar.' }] }),
    });
    const v = await cerrada(modelo);
    await v.esperar(3000);

    expect(v.tarea()).toMatchObject({ estado: 'hecha', intentos: 1 });
    expect(v.almacen.exigir('inspecciones', v.id).estado).toBe('consolidada');
    expect(v.expediente()).toMatchObject({
      id: 'EXP-0001',
      unidad: 'casa-12',
      estado: 'en_revision',
      redactadoPor: 'agente',
      resumen: 'Se revisó parte de la casa. Hay que partir por la humedad.',
      observaciones: [],
      incluirCostos: false,
      aprobado: null,
    });

    // Lo que vio el Revisor: uno nuevo, por confirmar, con los cuadros de los dos tramos.
    const [rayada, llave, humedad, ...nada] = v.hallazgos();
    expect(nada).toEqual([]);
    expect(humedad).toMatchObject({
      id: 'HAL-0003',
      origen: 'segunda_pasada',
      estado: 'por_confirmar',
      recinto: 'dormitorio-1',
      punto: 'PR-09',
      bloqueaEntrega: true,
      contraparte: 'CON-01',
    });
    const respaldo = (id: string) => v.almacen.buscar('evidencias', { hallazgo: id }).map((e) => e.tipo);
    expect(respaldo('HAL-0003').filter((x) => x === 'cuadro')).toHaveLength(3);
    expect(respaldo('HAL-0003')).toContain('tramo');
    expect(humedad!.revisar).toEqual([
      'El cuadro se tomó en Estar comedor y el hallazgo quedó en Dormitorio 1',
      'Puede ser el mismo daño que HAL-0001: Están en el mismo lugar.',
    ]);
    // Lo que ya estaba gana respaldo y un aviso, y conserva lo que escribió el inspector.
    expect(rayada!.revisar).toEqual([expect.stringMatching(/^En el video también se ve: raya en la hoja, minuto \d+:\d\d$/)]);
    expect(rayada).toMatchObject({ descripcion: 'Texto del Redactor para HAL-0001.', redactadoPor: 'redactor' });
    expect(v.almacen.buscar('evidencias', { hallazgo: 'HAL-0001', tipo: 'nota' })).toMatchObject([{ ref: 'raya larga abajo' }]);

    // La cuenta la hace la regla, con la fila que eligió el agente.
    const unitario = v.almacen.exigir('costos', 'REP-01').unitario;
    expect(v.estimacion('HAL-0003')).toMatchObject({ estado: 'calculada', fila: 'REP-01', cantidad: 12.35, elegidaPor: 'agente', total: Math.round(12.35 * unitario) });
    expect(humedad).toMatchObject({ cantidad: 12.35, unidadCantidad: 'm2', origenCantidad: 'agente' });
    expect(v.estimacion('HAL-0002')).toMatchObject({ estado: 'sin_precio', fila: null, total: null });
    expect(llave!.revisar).toEqual(['El agente tiene dudas: Se repara el paño completo.']);

    // Dos tramos, tres fichas, un resumen. Nada se pidió dos veces y todo quedó en la traza.
    expect(hechos.tramos.sort()).toEqual([1, 2]);
    expect(hechos.fichas.sort()).toEqual(['HAL-0001', 'HAL-0002', 'HAL-0003']);
    expect(hechos.informes).toBe(1);
    const decisiones = v.almacen.buscar('decisiones');
    expect(decisiones).toHaveLength(6);
    expect(decisiones.every((d) => d.fin === 'ok' && d.caso.inspeccion === v.id && d.costoModelo > 0)).toBe(true);
    const suya = decisiones.find((d) => d.caso.hallazgo === 'HAL-0003')!;
    expect(suya).toMatchObject({ agente: 'redactor', conclusion: 'Se repara con REP-01, cantidad 12,35.' });
    expect(v.almacen.buscar('desenlaces', { hallazgo: 'HAL-0003' }).map((d) => [d.campo, d.propuesto, d.resultado])).toEqual([
      ['hallazgo', 'sí', 'pendiente'],
      ['elemento', 'muros-dormitorio-1', 'pendiente'],
      ['partida', 'gasfiteria', 'pendiente'],
      ['severidad', 'grave', 'pendiente'],
      ['descripcion', 'Texto del Redactor para HAL-0003.', 'pendiente'],
      ['reparacion', 'REP-01', 'pendiente'],
      ['cantidad', '12.35', 'pendiente'],
    ]);
  });

  test('cada agente recibe lo que necesita, y el Redactor no ve precios', async () => {
    const { modelo } = agentes({ revisor: (t) => (t === 1 ? [{}] : []) });
    const v = await cerrada(modelo, 12);
    await v.esperar(3000);
    const de = (texto: string) => modelo.pedidos.filter((x) => enTexto(x).includes(texto)).map((x) => x.cuerpo);
    const [revisor] = de('Eres el Revisor');
    const imagenes = (cuerpo: any) => cuerpo.messages.flatMap((m: any) => m.content).filter((b: any) => b.type === 'image').length;
    expect(imagenes(revisor)).toBe(12);
    expect(JSON.stringify(revisor)).toContain('LO QUE YA SE REGISTRÓ O SE DESCARTÓ');
    expect(JSON.stringify(revisor)).toContain('[HAL-0002] Llave suelta');
    for (const ficha of de('Escribe la ficha')) {
      const texto = JSON.stringify(ficha);
      expect(texto).toContain('[REP-01]');
      const { unitario, minimo, maximo } = v.almacen.exigir('costos', 'REP-01');
      for (const precio of [unitario, minimo, maximo]) expect(texto).not.toContain(String(precio));
      expect(texto).not.toMatch(/\$\s?\d/);
    }
    // El candidato no tiene foto: se le muestran los cuadros.
    const suya = de('Escribe la ficha').find((c) => JSON.stringify(c).includes('Lo propuso el Revisor'));
    expect(imagenes(suya)).toBe(1);
  });

  test('lo que el inspector descartó no vuelve a aparecer', async () => {
    const { modelo } = agentes({ revisor: () => [{ punto: 'PR-04', elemento: 'puerta-bano', partida: 'pintura' }, { citas: ['PR-09'] }] });
    const v = await cerrada(modelo, 3);
    v.almacen.cambiar('hallazgos', 'HAL-0001', { estado: 'descartado' }, 'x', 'descartar');
    await v.esperar(3000);
    // El segundo no citó ningún cuadro que lo muestre: tampoco cuenta.
    expect(v.hallazgos().map((h) => [h.id, h.estado])).toEqual([['HAL-0001', 'descartado'], ['HAL-0002', 'confirmado']]);
    expect(v.expediente()!.observaciones).toEqual([]);
  });

  test('una cantidad que no cabe en el recinto no se multiplica', async () => {
    const { modelo } = agentes({ ficha: () => ({ reparacion: 'REP-02', cantidad: 4000 }) });
    const v = await cerrada(modelo, 0);
    await v.esperar(3000);
    const tipica = v.almacen.exigir('costos', 'REP-02').cantidadTipica;
    expect(v.estimacion('HAL-0001')).toMatchObject({ cantidad: tipica, fila: 'REP-02' });
    expect(v.hallazgos()[0]).toMatchObject({ origenCantidad: 'tipica', revisar: ['El agente calculó 4.000 m², y eso no cabe en el recinto'] });
  });

  test('un resumen con montos no pasa: lo reemplaza la plantilla', async () => {
    const { modelo } = agentes({ informe: () => ({ resumen: 'Reparar todo cuesta $ 350.000.' }) });
    const v = await cerrada(modelo, 0);
    await v.esperar(3000);
    expect(v.expediente()).toMatchObject({ redactadoPor: 'plantilla' });
    expect(v.expediente()!.resumen).toMatch(/^Se revisaron 1 de los \d+ puntos de Casa 12\. Quedaron 2 hallazgos: 1 de severidad media y 1 de severidad leve\./);
  });
});

describe('si se interrumpe', () => {
  test('sigue desde donde iba, sin repetir lo hecho', async () => {
    let caido = true;
    const { modelo, hechos } = agentes({
      revisor: (tramo) => (tramo === 2 && caido ? { estado: 400, mensaje: 'se cortó' } : []),
      ficha: (h) => (h === 'HAL-0002' && caido ? { estado: 400, mensaje: 'se cortó' } : {}),
    });
    const v = await cerrada(modelo);
    await v.esperar(3000);
    expect(v.tarea()).toMatchObject({ estado: 'pendiente', intentos: 1, datos: { revisados: [0] } });
    expect(v.expediente()).toBeNull();
    // Mientras tanto ya hay un costo, con la reparación habitual de la base si el punto la tiene.
    expect(v.estimacion('HAL-0002')).toMatchObject({ estado: 'sin_precio' });

    // El servidor se reinicia justo cuando volvía a intentarlo.
    v.almacen.cambiar('tareas', v.tarea().id, { estado: 'corriendo', intentos: 2 }, 'x', 'x');
    rescatarTareas(v.almacen);
    caido = false;
    hechos.tramos.length = 0;
    hechos.fichas.length = 0;
    await v.esperar(10_000);
    expect(hechos).toMatchObject({ tramos: [2], fichas: ['HAL-0002'], informes: 1 });
    expect(v.tarea()).toMatchObject({ estado: 'hecha', intentos: 3 });
    expect(v.expediente()).toMatchObject({ observaciones: [], redactadoPor: 'agente' });
  });

  test('en el último intento sigue sin lo que no se pudo, y lo dice', async () => {
    const { modelo } = agentes({ revisor: (tramo) => (tramo === 1 ? { negativa: 'cyber' } : []) });
    const v = await cerrada(modelo);
    for (const espera of [3000, 10_000, 40_000]) {
      await v.esperar(espera);
      expect(v.expediente()).toBeNull();
    }
    await v.esperar(160_000);
    expect(v.expediente()).toMatchObject({
      redactadoPor: 'agente',
      observaciones: ['1 de 2 tramos del video quedaron sin la segunda pasada'],
    });
  });

  test('si no hay caso, le avisa a una persona, y rehacerlo cierra el aviso', async () => {
    const v = await cerrada(agentes().modelo, 0);
    const proyecto = v.almacen.exigir('proyecto', 'los-boldos');
    v.almacen.borrar('proyecto', 'los-boldos', 'x', 'x');
    for (const espera of [3000, 10_000, 40_000, 160_000]) await v.esperar(espera);
    const aviso = () => v.almacen.uno('avisos', { tipo: 'agente_fallo' })!;
    expect(v.tarea().estado).toBe('fallida');
    expect(aviso()).toMatchObject({ titulo: 'No se pudo armar el expediente de Casa 12', caso: { inspeccion: v.id }, resuelto: null });
    v.almacen.guardar('proyecto', proyecto, 'x', 'x');
    expect((await v.jefe.enProyecto('POST', `${v.aqui}/consolidar`)).status).toBe(204);
    await v.esperar(0);
    expect(v.expediente()).toMatchObject({ estado: 'en_revision' });
    expect(aviso().resuelto).toMatchObject({ como: 'El expediente quedó armado' });
  });
});

describe('sin agentes', () => {
  test('el expediente sale con las reglas, dice lo que falta y después se completa', async () => {
    const v = await cerrada();
    await v.esperar(3000);
    expect(v.expediente()).toMatchObject({
      redactadoPor: 'plantilla',
      observaciones: [
        expect.stringMatching(/clave.*\. Se armó solo con las reglas$/),
        'Nadie revisó el video para buscar fallas que no se registraron',
        '2 hallazgos quedaron con el texto de la visita y la reparación habitual de la base',
      ],
    });
    // La reparación habitual del punto, en su cantidad habitual.
    const fila = v.almacen.exigir('costos', 'REP-04');
    expect(v.estimacion('HAL-0001')).toMatchObject({ fila: 'REP-04', elegidaPor: 'base', cantidad: fila.cantidadTipica, estado: 'calculada' });
    expect(v.almacen.buscar('avisos').map((a) => [a.tipo, a.falta])).toEqual([['falta_acceso', 'A4']]);

    // El responsable corrige uno a mano. Cuando llega la clave, ese no se toca.
    v.almacen.cambiar('hallazgos', 'HAL-0002', { descripcion: 'La llave gira entera', redactadoPor: 'responsable' }, 'PER-1', 'corregir');
    const { modelo, hechos } = agentes({ revisor: (t) => (t === 1 ? [{}] : []) });
    (v.puertos as any).arnes = crearArnes({ almacen: v.almacen, clave: 'ya-hay', modelos: MODELOS, fetch: modelo.fetch });
    await v.jefe.enProyecto('POST', `${v.aqui}/consolidar`);
    await v.esperar(0);
    expect(hechos.fichas.sort()).toEqual(['HAL-0001', 'HAL-0003']);
    expect(v.almacen.exigir('hallazgos', 'HAL-0002').descripcion).toBe('La llave gira entera');
    expect(v.almacen.buscar('expedientes')).toMatchObject([{ id: 'EXP-0001', redactadoPor: 'agente', observaciones: [] }]);
  });

  test('una clave que no sirve corta de inmediato, sin insistir tramo por tramo', async () => {
    const modelo = modeloDePrueba(...Array.from({ length: 50 }, () => ({ estado: 401, mensaje: 'invalid x-api-key' })));
    const v = await cerrada(modelo);
    await v.esperar(3000);
    expect(v.expediente()!.observaciones[0]).toMatch(/Se armó solo con las reglas$/);
    expect(modelo.pedidos.length).toBeLessThanOrEqual(4);
    expect(v.almacen.buscar('avisos').map((a) => a.falta)).toEqual(['A4']);
  });
});

describe('quién puede rehacerlo', () => {
  test('solo quien gestiona, con la visita cerrada y el expediente sin aprobar', async () => {
    const v = await visitaDePrueba();
    const rehacer = (quien = v.jefe) => quien.enProyecto('POST', `${v.aqui}/consolidar`);
    expect((await rehacer()).status).toBe(409);
    await v.operar({ tipo: 'iniciar' });
    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    expect((await rehacer(v.celular)).status).toBe(403);
    await v.esperar(600_000);
    v.almacen.cambiar('expedientes', 'EXP-0001', { estado: 'aprobado' }, 'x', 'x');
    expect((await rehacer()).status).toBe(409);
  });
});

describe('lo que costó la voz', () => {
  test('se pide un minuto después y se reparte entre los turnos del agente', async () => {
    const modelo = modeloDePrueba({ texto: 'Hola.' }, { texto: 'Sigamos.' });
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const { decir } = await v.conversar();
    await decir('hola');
    await decir('¿y ahora?');
    // Los turnos guardan el identificador del servicio, que llega en una cabecera.
    for (const t of v.almacen.buscar('turnos')) v.almacen.cambiar('turnos', t.id, { conversacion: 'conv_1' }, 'x', 'x');
    const cuentas = [{ status: 'processing', metadata: {} }, { status: 'done', metadata: { cost_fiat: 0.09 } }];
    const cuenta = vi.spyOn(v.puertos.voz, 'cuenta').mockImplementation(async () => {
      const { metadata } = cuentas.shift() as { metadata: { cost_fiat?: number } };
      if (metadata.cost_fiat === undefined) throw new Error('todavía no');
      return metadata.cost_fiat;
    });
    modelo.agregar(...Array.from({ length: 5 }, () => ({ estado: 400 })));
    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    await v.esperar(600_000);
    await v.esperar(60_000);
    await v.esperar(10_000);
    expect(cuenta).toHaveBeenCalledTimes(2);
    const turnos = v.almacen.buscar('decisiones', { agente: 'guia' });
    expect(turnos.map((d) => d.costoServicios)).toEqual([0.045, 0.045]);
  });
});

describe('mediciones en la ficha', () => {
  test('el Redactor recibe el número, la tolerancia y la foto marcada', async () => {
    const { modelo } = agentes();
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const marco = v.punto('PR-01', 'puerta-bano');
    await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: lecturas(7) });
    await v.operar({ ...RAYADA, puntoPlan: marco.id, titulo: 'Marco fuera de plomo', partida: 'puertas' });
    const foto = await v.celular.enProyecto('PUT', `${v.aqui}/capturas/foto-000001?ms=100&ancho=4000&alto=3000&hallazgo=HAL-0001`, JPEG, { 'content-type': 'image/jpeg' });
    const { id: captura } = (await foto.json()) as { id: string };
    const caja = (x: number, y: number, ancho: number, alto: number) => [{ x, y }, { x: x + ancho, y }, { x: x + ancho, y: y + alto }, { x, y: y + alto }];
    await v.operar({ tipo: 'marca', captura, marca: caja(2000, 1500, 1000, 750), tarjeta: caja(10, 10, 400, 252.2) });
    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    await v.esperar(600_000);
    const ficha = modelo.pedidos.map(enTexto).find((x) => x.includes('Escribe la ficha'))!;
    expect(ficha).toContain('7 mm por metro');
    expect(ficha).toContain('fuera');
    expect(ficha).toContain('El inspector marcó el daño en esa foto, entre 50 y 75 % del ancho y entre 50 y 75 % del alto.');
    expect(ficha).toContain('Medidas de Baño');
  });
});
