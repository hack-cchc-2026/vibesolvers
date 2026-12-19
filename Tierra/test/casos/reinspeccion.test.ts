import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Inicio } from '../../src/casos/inicio.ts';
import type { VistaUnidad } from '../../src/casos/unidades.ts';
import { anota, SEGUNDO } from '../apoyo/caso.ts';
import { enTexto } from '../apoyo/expediente.ts';
import type { Pedido } from '../apoyo/modelo.ts';
import { enReparacion } from '../apoyo/reinspeccion.ts';
import { JPEG, lecturas, programada } from '../apoyo/visita.ts';

/** El final del diagrama 5 del flujo: volver a la vivienda, comprobar cada reparación y cerrar. */

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const CASA = '/unidades/casa-12';

describe('qué visita se programa', () => {
  const programar = (v: Awaited<ReturnType<typeof enReparacion>>) =>
    v.pedir('POST', '/inspecciones', { unidad: 'casa-12', inspector: { nombre: 'Inés' } });

  test('no se vuelve mientras nadie avise que reparó algo', async () => {
    const v = await enReparacion();
    const r = await programar(v);
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({
      error: 'Casa 12 todavía no tiene reparaciones listas para comprobar',
    });
  });

  test('con reparaciones avisadas, la visita tiene solo esas', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0001', 'HAL-0003');
    const { toca } = (await (await v.pedir('GET', CASA)).json()) as VistaUnidad;
    expect(toca).toEqual({ tipo: 'reinspeccion', listas: 2, faltan: 1 });
    expect(((await (await v.pedir('GET', '/inicio')).json()) as Inicio).bandeja).toMatchObject([
      {
        tipo: 'comprobar',
        titulo: 'Casa 12: 2 reparaciones por comprobar',
        detalle: 'Hay que volver a la vivienda. 1 hallazgo más sigue en reparación',
        caso: { unidad: 'casa-12' },
      },
    ]);
    const visita = await v.volver();
    expect(((await (await v.pedir('GET', '/inicio')).json()) as Inicio).bandeja).toEqual([]);
    expect(v.almacen.exigir('inspecciones', visita.id)).toMatchObject({ tipo: 'reinspeccion', estado: 'en_curso' });
    const plan = v.almacen.buscar('plan', { inspeccion: visita.id });
    expect(plan.map((x) => x.reparacion).sort()).toEqual(['HAL-0001', 'HAL-0003']);
  });

  test('lo que se avisa después se suma a la visita, aunque ya haya empezado', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    await visita.quedoBien('HAL-0001');
    expect((await visita.ver()).inspeccion.puntoActual).toBeNull();
    await v.reparan('HAL-0002');
    const { inspeccion, reparaciones } = await visita.ver();
    expect(inspeccion.puntoActual).toBe(visita.puntoDe('HAL-0002').id);
    expect(reparaciones.map((r) => r.hallazgo.id)).toEqual(['HAL-0001', 'HAL-0002']);
  });

  test('lo que se descarta sale de la visita, y sin nada que mirar no hay visita', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0001', 'HAL-0002');
    const { id, celular, aqui } = await programada(v, v.jefe, 'casa-12');
    const descartar = (h: string) =>
      v.pedir('POST', `/hallazgos/${h}/decision`, { accion: 'descartar', motivo: 'Se cambió por otra' });
    await descartar('HAL-0001');
    expect(v.almacen.buscar('plan', { inspeccion: id }).map((x) => x.reparacion)).toEqual(['HAL-0002']);
    await descartar('HAL-0002');
    expect(v.almacen.leer('inspecciones', id)).toBeNull();
    expect((await celular.enProyecto('GET', aqui)).ok).toBe(false);
  });

  test('una visita que no ha empezado se puede cancelar, y se vuelve a programar', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0001');
    const primera = await programada(v, v.jefe, 'casa-12');
    expect((await v.pedir('DELETE', primera.aqui)).status).toBe(204);
    expect(v.almacen.buscar('plan', { inspeccion: primera.id })).toEqual([]);
    expect((await primera.celular.enProyecto('GET', primera.aqui)).ok).toBe(false);
    const segunda = await v.volver();
    expect((await v.pedir('DELETE', segunda.aqui)).status).toBe(409);
  });
});

describe('con qué se compara', () => {
  test('cada reparación llega con su número, su empresa y sus fotos', async () => {
    const v = await enReparacion({
      ademas: (x) => x.fotografiar({ hallazgo: 'HAL-0001' }),
    });
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    const [r, ...mas] = (await visita.ver()).reparaciones;
    expect(mas).toEqual([]);
    expect(r).toMatchObject({
      hallazgo: { id: 'HAL-0001', titulo: 'Hoja rayada' },
      contraparte: 'Terminaciones Quillay',
      medicion: null,
      fotos: [{ momento: 'antes', captura: { ancho: 100, alto: 100, marca: null } }],
    });
    expect(r!.numero).toBeGreaterThan(0);
  });

  test('esas fotos, y ninguna otra, se abren desde el celular de la visita', async () => {
    const v = await enReparacion({
      ademas: async (x) => {
        await x.fotografiar({ hallazgo: 'HAL-0001' });
        await x.fotografiar({ hallazgo: 'HAL-0002' });
      },
    });
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    const abrir = (clave: string) =>
      visita.celular.enProyecto('GET', `${visita.aqui}/reparaciones/${clave}`);
    const foto = (hallazgo: string) => v.almacen.uno('capturas', { hallazgo })!.clave;
    const r = await abrir(foto('HAL-0001'));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/jpeg');
    expect((await abrir(foto('HAL-0002'))).status).toBe(404);
  });

  test('también la que mandó la empresa por correo, que se guarda fuera de la carpeta del proyecto', async () => {
    const v = await enReparacion({
      lee: (_, paso) =>
        paso === 1
          ? {
              usar: [
                anota('revisar_evidencia', {
                  hallazgo: 'HAL-0001',
                  adjuntos: ['EL-MENSAJE/1'],
                  muestra_reparado: true,
                  que_falta: null,
                  citas: ['EL-MENSAJE/1'],
                }),
              ],
            }
          : { texto: 'Listo.' },
    });
    await v.porCorreo('Quedó lista la hoja', { adjuntos: [{ nombre: 'hoja.jpg', tipo: 'image/jpeg', bytes: JPEG }] });
    const visita = await v.volver();
    const [r] = (await visita.ver()).reparaciones;
    const foto = r!.fotos.find((f) => f.momento === 'empresa')!;
    expect(foto.clave).toMatch(/^entrantes\//);
    const abierta = await visita.celular.enProyecto('GET', `${visita.aqui}/reparaciones/${foto.clave}`);
    expect(abierta.status).toBe(200);
    expect(new Uint8Array(await abierta.arrayBuffer())).toEqual(new Uint8Array(JPEG));
  });

  test('lo que se encontró midiendo se mide de nuevo, y decide el número', async () => {
    const v = await enReparacion({
      ademas: async (x) => {
        const puntoPlan = x.punto('PR-01', 'puerta-bano').id;
        await x.operar({ tipo: 'medicion', puntoPlan, lecturas: lecturas(7), giro: 176 });
        await x.operar({
          tipo: 'hallazgo',
          puntoPlan,
          elemento: 'puerta-bano',
          titulo: 'Marco desaplomado',
          descripcion: 'El marco está inclinado',
          partida: 'puertas',
          severidad: 'media',
        });
      },
    });
    await v.reparan('HAL-0003');
    const visita = await v.volver();
    const [r] = (await visita.ver()).reparaciones;
    expect(r).toMatchObject({ hallazgo: { titulo: 'Marco desaplomado' }, medicion: { resultado: 'fuera' } });
    const puntoPlan = visita.puntoDe('HAL-0003').id;
    const dice = await visita.operar({ tipo: 'resultado', puntoPlan, resolucion: { estado: 'conforme' } });
    expect(dice.status).toBe(409);
    await visita.operar({ tipo: 'medicion', puntoPlan, lecturas: lecturas(1), giro: 176 });
    expect(visita.puntoDe('HAL-0003').estado).toBe('conforme');
    await visita.terminar();
    expect(v.hallazgo('HAL-0003').estado).toBe('cerrado');
    expect(v.almacen.uno('evidencias', { hallazgo: 'HAL-0003', tipo: 'medicion', etapa: 'despues' })).not.toBeNull();
  });
});

describe('lo que se vio en terreno decide', () => {
  test('lo que quedó bien se cierra, con su antes y su después', async () => {
    const v = await enReparacion({ ademas: (x) => x.fotografiar({ hallazgo: 'HAL-0001' }) });
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    await visita.quedoBien('HAL-0001');
    expect(v.hallazgo('HAL-0001').estado).toBe('por_verificar');
    await visita.terminar();
    expect(v.hallazgo('HAL-0001')).toMatchObject({ estado: 'cerrado', reincidencias: 0 });
    const fotos = v.almacen.buscar('evidencias', { hallazgo: 'HAL-0001', tipo: 'captura' });
    expect(fotos.map((e) => e.etapa)).toEqual(['antes', 'despues']);
    expect(v.envioA('CON-02').estado).toBe('completo');
    // Sin daños nuevos no hay otro expediente que aprobar.
    expect(v.almacen.exigir('inspecciones', visita.id).estado).toBe('consolidada');
    expect(v.almacen.contar('expedientes', {})).toBe(1);
    await v.esperar(SEGUNDO);
    expect(v.enviados).toEqual([]);
  });

  test('lo que sigue mal vuelve a la empresa, con lo que le falta y la foto nueva', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0002', 'HAL-0003');
    const visita = await v.volver();
    await visita.quedoBien('HAL-0002');
    await visita.sigueMal('HAL-0003', 'La mancha se sigue viendo');
    await visita.terminar();
    expect(v.hallazgo('HAL-0002').estado).toBe('cerrado');
    expect(v.hallazgo('HAL-0003')).toMatchObject({ estado: 'enviado', reincidencias: 1 });
    expect(v.envioA('CON-01')).toMatchObject({ estado: 'enviado', insistencias: 0 });
    await v.esperar(SEGUNDO);
    const [m, ...mas] = v.enviados;
    expect(mas).toEqual([]);
    expect(m!.texto).toContain('1. Mancha de humedad en el muro');
    expect(m!.texto).toContain('Volvimos el lunes 21 de diciembre y no quedó bien: la mancha se sigue viendo.');
    expect(m!.texto).not.toContain('Llave suelta');
    const nueva = v.almacen.buscar('capturas', { hallazgo: 'HAL-0003' }).find((c) => c.etapa === 'despues')!;
    expect(m!.adjuntos.map((a) => a.url)).toEqual([expect.stringContaining(nueva.clave.split('/').at(-1)!)]);
    // Vuelve a faltar una fecha: se le insiste como la primera vez. No es algo que deba ver el responsable.
    expect(v.tarea(`insistir:${v.envioA('CON-01').id}`)).toMatchObject({ estado: 'pendiente' });
    expect(v.avisos()).toEqual([]);
  });

  test('a la segunda reparación que no resulta, lo ve el responsable', async () => {
    const v = await enReparacion();
    for (const motivo of ['Pintaron encima', 'La mancha volvió']) {
      await v.reparan('HAL-0003');
      const visita = await v.volver();
      await visita.sigueMal('HAL-0003', motivo);
      await visita.terminar();
      await v.esperar(SEGUNDO);
    }
    expect(v.hallazgo('HAL-0003').reincidencias).toBe(2);
    expect(v.avisos()).toMatchObject([
      {
        tipo: 'reincidencia',
        titulo: 'Casa 12: mancha de humedad en el muro no queda bien',
        detalle: 'Van 2 reparaciones de Gasfitería Los Litres que no resultan. Esta vez: la mancha volvió.',
      },
    ]);
    // Cuando por fin queda bien, el aviso se cierra solo.
    await v.reparan('HAL-0003');
    const visita = await v.volver();
    await visita.quedoBien('HAL-0003');
    await visita.terminar();
    expect(v.avisos()).toEqual([]);
  });

  test('lo que no se alcanzó a mirar espera otra visita', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0001', 'HAL-0003');
    const visita = await v.volver();
    await visita.quedoBien('HAL-0001');
    await visita.terminar('Se cortó la luz');
    expect(v.hallazgo('HAL-0003')).toMatchObject({ estado: 'por_verificar', reincidencias: 0 });
    const otra = await v.volver();
    expect(v.almacen.buscar('plan', { inspeccion: otra.id }).map((x) => x.reparacion)).toEqual(['HAL-0003']);
  });

  test('volver a procesarla no aplica dos veces lo mismo', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0003');
    const visita = await v.volver();
    await visita.sigueMal('HAL-0003', 'La mancha se sigue viendo');
    await visita.terminar();
    await v.reparan('HAL-0003');
    await v.pedir('POST', `${visita.aqui}/consolidar`);
    await v.esperar(SEGUNDO);
    expect(v.almacen.exigir('inspecciones', visita.id).estado).toBe('consolidada');
    expect(v.hallazgo('HAL-0003')).toMatchObject({ estado: 'por_verificar', reincidencias: 1 });
  });

  test('un daño nuevo pasa por un expediente aparte, que aprueba el responsable', async () => {
    const v = await enReparacion();
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    await visita.quedoBien('HAL-0001');
    await visita.operar({
      tipo: 'hallazgo',
      puntoPlan: null,
      elemento: 'puerta-bano',
      titulo: 'Manilla floja',
      descripcion: 'Se mueve al girarla',
      partida: 'puertas',
      severidad: 'media',
    });
    await visita.terminar();
    expect(v.hallazgo('HAL-0001').estado).toBe('cerrado');
    const expediente = v.almacen.uno('expedientes', { inspeccion: visita.id })!;
    expect(expediente).toMatchObject({ estado: 'en_revision' });
    expect(expediente.observaciones).toContain('Son daños que aparecieron al volver a comprobar las reparaciones');
    await v.pedir('POST', `/expedientes/${expediente.id}/aprobar`, { incluirCostos: false });
    await v.esperar(SEGUNDO);
    expect(v.enviados.map((m) => m.texto.includes('Manilla floja'))).toEqual([true]);
  });
});

describe('el Guía en una reinspección', () => {
  const HALLAZGO = /\[(HAL-\d{4})\]/g;

  test('sabe qué se comprueba y anota cómo quedó', async () => {
    const pedidos: Pedido[] = [];
    let puntoPlan = '';
    const v = await enReparacion({
      ademas: (x) => x.fotografiar({ hallazgo: 'HAL-0001' }),
      guia: (pedido) => {
        pedidos.push(pedido);
        return {
          texto: 'Anotado, se lo decimos a la empresa.',
          usar: [
            {
              nombre: 'registrar_reparacion',
              entrada: { punto: puntoPlan, resultado: 'sigue_mal', motivo: 'Todavía se nota la raya' },
            },
          ],
        };
      },
    });
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    puntoPlan = visita.puntoDe('HAL-0001').id;
    await visita.subirCuadro();
    const charla = await visita.conversar();
    expect(await charla.decir('no, todavía se nota la raya')).toContain('Anotado');
    expect(visita.puntoDe('HAL-0001')).toMatchObject({ estado: 'hallazgo', motivo: 'Todavía se nota la raya' });
    const todo = enTexto(pedidos[0]!);
    expect(todo).toContain('vuelve a una vivienda a comprobar reparaciones');
    expect([...todo.matchAll(HALLAZGO)].map((m) => m[1])).toContain('HAL-0001');
    expect(pedidos[0]!.cuerpo.tools.map((t: { name: string }) => t.name)).toContain('registrar_reparacion');
    // Ve la foto de cómo estaba al lado de lo que muestra la cámara.
    expect(todo.match(/"type":"image"/g)).toHaveLength(2);
  });

  test('no puede dar por resuelto algo que la persona todavía no dice', async () => {
    let puntoPlan = '';
    let veces = 0;
    const v = await enReparacion({
      guia: () =>
        veces++ === 0
          ? {
              texto: 'Quedó bien.',
              usar: [
                {
                  nombre: 'registrar_reparacion',
                  entrada: { punto: puntoPlan, resultado: 'quedo_bien', motivo: null },
                },
              ],
            }
          : { texto: '¿Cómo la ves?' },
    });
    await v.reparan('HAL-0001');
    const visita = await v.volver();
    puntoPlan = visita.puntoDe('HAL-0001').id;
    await (await visita.conversar()).decir('(empieza la visita)');
    expect(visita.puntoDe('HAL-0001').estado).toBe('pendiente');
  });
});

describe('el cierre', () => {
  test('una unidad llega a «apta» pasando por una reparación rechazada', async () => {
    const v = await enReparacion();
    const fila = async () =>
      ((await (await v.pedir('GET', '/inicio')).json()) as Inicio).unidades.find((u) => u.id === 'casa-12')!;
    const dar = () => v.pedir('POST', `${CASA}/apta`, { nota: 'Entregada con todo reparado' });
    expect((await fila()).estado).toBe('en_reparacion');
    expect((await dar()).status).toBe(409);

    // La primera reparación no resulta.
    await v.reparan('HAL-0001', 'HAL-0002', 'HAL-0003');
    expect((await fila()).estado).toBe('por_reinspeccionar');
    const primera = await v.volver();
    await primera.quedoBien('HAL-0001');
    await primera.quedoBien('HAL-0002');
    await primera.sigueMal('HAL-0003', 'La mancha se sigue viendo');
    await primera.terminar();
    expect((await fila()).estado).toBe('en_reparacion');
    expect((await dar()).status).toBe(409);

    // La empresa vuelve, y ahora sí.
    await v.reparan('HAL-0003');
    const segunda = await v.volver();
    await segunda.quedoBien('HAL-0003');
    await segunda.terminar();
    expect(v.hallazgo('HAL-0003')).toMatchObject({ estado: 'cerrado', reincidencias: 1 });
    expect((await fila()).estado).toBe('por_decidir');
    expect((await dar()).ok).toBe(true);
    expect((await fila()).estado).toBe('apta');
  });
});
