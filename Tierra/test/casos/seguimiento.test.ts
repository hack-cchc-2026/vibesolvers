import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { VistaExterna } from '../../src/casos/coordinacion/externo.ts';
import type { VistaCalendario, VistaCaso, VistaMensajes } from '../../src/casos/coordinacion/vista.ts';
import type { Inicio } from '../../src/casos/inicio.ts';
import type { DecisionAbierta } from '../../src/casos/traza.ts';
import type { VistaUnidad } from '../../src/casos/unidades.ts';
import { anota, enviado, GASFITERIA, HORA, SEGUNDO } from '../apoyo/caso.ts';
import { enTexto } from '../apoyo/expediente.ts';
import type { Paso, Pedido } from '../apoyo/modelo.ts';
import { JPEG } from '../apoyo/visita.ts';

/** El diagrama 5 del flujo, hasta que alguien tiene que ir a mirar: recordar, atrasos y evidencia. */

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const dice = (texto: string): Paso => ({ usar: [{ nombre: 'enviar_mensaje', entrada: { texto, fotos_de: [] } }] });
const va = (hallazgos: string[], fecha: string): Paso => ({
  usar: [anota('registrar_respuesta', { hallazgos, respuesta: 'acepta', fecha, bloque: 'dia', detalle: null })],
});
const AMBOS = ['HAL-0003', 'HAL-0002'];

/** Cada lectura de una respuesta sigue su propio guion. */
async function conversado(...lecturas: Paso[][]) {
  let lectura = -1;
  const pedidos: string[] = [];
  const escritos: string[] = [];
  const v = await enviado({
    lee: (pedido, paso) => {
      if (paso === 1) lectura++;
      pedidos.push(enTexto(pedido));
      return lecturas[lectura]?.[paso - 1] ?? { texto: 'Listo.' };
    },
    escribe: (pedido: Pedido) => {
      escritos.push(enTexto(pedido));
      return 'Hola, les escribimos por sus puntos.';
    },
  });
  const { id, codigo } = v.envioA('CON-01');
  const aGas = () => v.enviados.splice(0).filter((m) => m.codigo === codigo);
  return { ...v, id, pedidos, escritos, aGas };
}

/** Gasfitería va el miércoles 23 por sus dos puntos. Es lunes 21. */
const comprometida = async (...despues: Paso[][]) => {
  const v = await conversado([va(AMBOS, '2026-12-23'), dice('Anotado.')], ...despues);
  await v.porWhatsapp('vamos el miércoles por los dos');
  v.aGas();
  return v;
};

describe('antes y después del día comprometido', () => {
  test('el día hábil anterior se lo recuerda, una sola vez', async () => {
    const v = await comprometida();
    expect(v.tarea(`recordar:${v.id}:2026-12-23`)).toMatchObject({ cuando: '2026-12-22T12:00:00.000Z' });
    await v.esperar(23 * HORA);
    const [m, ...mas] = v.aGas();
    expect(mas).toEqual([]);
    expect(m!.texto).toContain('1. Mancha de humedad en el muro');
    expect(m!.texto).toContain('Agendado para el miércoles 23 de diciembre.');
    expect(v.mensajes(v.id).at(-1)).toMatchObject({ motivo: 'recordar' });
    await v.esperar(20 * HORA);
    expect(v.aGas()).toEqual([]);
  });

  test('si pasa el día sin noticias, lo dice y pide otra fecha', async () => {
    const v = await comprometida();
    await v.esperar(24 * HORA);
    v.aGas();
    await v.esperar(48 * HORA);
    expect(v.aGas()).toHaveLength(1);
    expect(v.mensajes(v.id).at(-1)).toMatchObject({ motivo: 'atraso' });
    expect(v.escritos.at(-1)).toContain('miércoles 23 de diciembre');
    expect(v.compromiso('HAL-0003')).toMatchObject({ fecha: '2026-12-23', estado: 'atrasado' });
    // Vuelve a faltar una fecha: se le insiste como si fuera la primera vez.
    expect(v.tarea(`insistir:${v.id}`)).toMatchObject({ estado: 'pendiente' });
    expect(v.avisos()).toEqual([]);
  });

  test('si vuelve a faltar, ya no se le pregunta: lo ve el responsable', async () => {
    const v = await comprometida([va(AMBOS, '2026-12-28'), dice('Anotado el lunes.')]);
    await v.esperar(24 * HORA);
    await v.esperar(48 * HORA);
    await v.porWhatsapp('se nos complicó, vamos el lunes');
    expect(v.compromiso('HAL-0003')).toMatchObject({ fecha: '2026-12-28', estado: 'vigente' });
    v.aGas();
    await v.esperar(24 * HORA);
    await v.esperar(4 * 24 * HORA);
    expect(v.mensajes(v.id).filter((m) => m.motivo === 'atraso')).toHaveLength(1);
    expect(v.avisos().find((a) => a.caso.envio === v.id)).toMatchObject({
      tipo: 'atraso',
      titulo: 'Gasfitería Los Litres volvió a faltar en Casa 12',
      detalle:
        'No avisó si reparó los puntos 1 y 2. Tenía que ir el lunes 28 de diciembre, y ya había faltado antes',
    });
  });

  test('cambiar el día mueve el recordatorio', async () => {
    const v = await comprometida([va(AMBOS, '2026-12-28'), dice('Anotado.')]);
    await v.porWhatsapp('mejor el lunes 28');
    expect(v.tarea(`recordar:${v.id}:2026-12-23`)).toMatchObject({ estado: 'hecha' });
    expect(v.tarea(`atraso:${v.id}:2026-12-23`)).toMatchObject({ estado: 'hecha' });
    expect(v.tarea(`recordar:${v.id}:2026-12-28`)).toMatchObject({
      estado: 'pendiente',
      cuando: '2026-12-24T12:00:00.000Z',
    });
    const dias = v.almacen.buscar('compromisos', { hallazgo: 'HAL-0003' }).map((c) => [c.fecha, c.estado]);
    expect(dias).toEqual([
      ['2026-12-23', 'reemplazado'],
      ['2026-12-28', 'vigente'],
    ]);
  });
});

describe('avisa que reparó', () => {
  const FOTO = 'https://api.twilio.com/foto-1';
  const revisa = (mas: Record<string, unknown> = {}): Paso => ({
    usar: [
      anota('revisar_evidencia', {
        hallazgo: 'HAL-0003',
        adjuntos: ['EL-MENSAJE/1'],
        muestra_reparado: true,
        que_falta: null,
        citas: ['EL-MENSAJE/1'],
        ...mas,
      }),
    ],
  });

  async function conFoto(...pasos: Paso[]) {
    const v = await comprometida(pasos);
    v.enServicio.set(FOTO, { bytes: JPEG, tipo: 'image/jpeg' });
    await v.porWhatsapp('quedó listo el muro', { archivos: [{ url: FOTO, tipo: 'image/jpeg' }] });
    return v;
  }

  test('con una foto que sirve queda por revisar en terreno, no cerrado', async () => {
    const v = await conFoto(revisa(), dice('Gracias. Lo vamos a revisar en terreno.'));
    expect(v.hallazgo('HAL-0003').estado).toBe('por_verificar');
    expect(v.hallazgo('HAL-0002').estado).toBe('comprometido');
    expect(v.compromiso('HAL-0003')).toMatchObject({ estado: 'cumplido' });
    const foto = v.mensajes(v.id).find((m) => m.adjuntos.length > 0)!;
    expect(foto.adjuntos).toMatchObject([{ tipo: 'image/jpeg', clave: `los-boldos/mensajes/${foto.id}/1` }]);
    expect(v.almacen.uno('evidencias', { hallazgo: 'HAL-0003', tipo: 'mensaje' })).toMatchObject({
      ref: `${foto.id}/1`,
      etapa: 'despues',
    });
    expect(foto.entendido).toBe('La foto muestra reparado el punto 1. Falta revisarlo en terreno. Le contestó.');
    // El agente la ve junto a la foto original del mismo punto.
    const pedido = v.pedidos.findLast((x) => x.includes('LO QUE ACABA DE LLEGAR'))!;
    expect(pedido).toContain('respaldo del punto 1');
    expect(pedido.match(/"type":"image"/g)!.length).toBeGreaterThan(1);
    // El otro punto sigue con su día: se lo van a recordar.
    expect(v.tarea(`recordar:${v.id}:2026-12-23`)).toMatchObject({ estado: 'pendiente' });
  });

  test('la foto se ve junto al punto, en el panel y con el enlace, y se abre desde la traza', async () => {
    const v = await conFoto(revisa(), dice('Gracias.'));
    const foto = v.mensajes(v.id).find((m) => m.adjuntos.length > 0)!;
    const ref = `${foto.id}/1`;
    const adjuntos = [{ ref, tipo: 'image/jpeg', cuando: foto.cuando }];

    const unidad = (await (await v.pedir('GET', '/unidades/casa-12')).json()) as VistaUnidad;
    expect(unidad.adjuntos).toEqual(adjuntos);
    expect(unidad.hallazgos.find((h) => h.id === 'HAL-0003')).toMatchObject({
      envio: v.id,
      evidencias: expect.arrayContaining([expect.objectContaining({ tipo: 'mensaje', ref, etapa: 'despues' })]),
    });
    expect((await v.pedir('GET', `/mensajes/${foto.id}/adjuntos/1`)).status).toBe(200);

    const enlace = v.mensajes(v.id)[0]!.texto.match(/\/c#(\S+)/)![1]!;
    const abrir = (camino: string) => v.navegador().pedir('GET', `/api/c/${enlace}${camino}`);
    expect(((await (await abrir('/caso')).json()) as VistaExterna).adjuntos).toEqual(adjuntos);
    expect((await abrir(`/caso/adjuntos/${ref}`)).status).toBe(200);

    const camino = `/traza/decisiones/${foto.decision}`;
    const { fuentes } = (await (await v.pedir('GET', camino)).json()) as DecisionAbierta;
    expect(fuentes.find((f) => f.ref === ref)).toMatchObject({ tipo: 'mensaje', citada: true, clave: foto.adjuntos[0]!.clave });
  });

  test('con una foto que no alcanza se le dice qué falta y el punto sigue pendiente', async () => {
    const falta = 'que se vea todo el muro, con luz';
    const v = await conFoto(
      revisa({ muestra_reparado: false, que_falta: falta }),
      dice('La foto salió oscura. ¿Pueden mandar otra donde se vea todo el muro?'),
    );
    expect(v.hallazgo('HAL-0003').estado).toBe('comprometido');
    expect(v.almacen.buscar('evidencias', { hallazgo: 'HAL-0003', tipo: 'mensaje' })).toEqual([]);
    expect(v.aGas()).toMatchObject([{ texto: expect.stringContaining('salió oscura') }]);
    expect(v.mensajes(v.id).find((m) => m.adjuntos.length > 0)!.entendido).toContain(
      `La foto no muestra reparado el punto 1: ${falta}.`,
    );
  });

  test('sin foto no se da por reparado', async () => {
    const v = await comprometida([revisa({ adjuntos: [], citas: ['EL-MENSAJE'] }), dice('¿Nos mandan una foto?')]);
    await v.porWhatsapp('listo el muro');
    expect(v.hallazgo('HAL-0003').estado).toBe('comprometido');
    expect(v.aGas()).toMatchObject([{ texto: '¿Nos mandan una foto?' }]);
  });

  test('si el responsable lo anota a mano queda igual por revisar', async () => {
    const v = await comprometida();
    const r = await v.pedir('POST', `/envios/${v.id}/respuestas`, {
      mensaje: null,
      respuestas: [{ hallazgo: 'HAL-0003', respuesta: 'reparado' }],
    });
    expect(r.status).toBe(204);
    expect(v.hallazgo('HAL-0003').estado).toBe('por_verificar');
  });

  test('si el archivo no se puede traer, se reintenta y después se le pide de nuevo', async () => {
    const v = await comprometida([dice('No pudimos abrir la foto. ¿La mandan otra vez?')]);
    await v.porWhatsapp('listo', { archivos: [{ url: FOTO, tipo: 'image/jpeg' }] });
    expect(v.mensajes(v.id).at(-1)).toMatchObject({ estado: 'por_leer' });
    await v.agotarIntentos();
    expect(v.mensajes(v.id).find((m) => m.adjuntos.length > 0)).toMatchObject({ estado: 'leido' });
    expect(v.pedidos.at(-1)).toContain('No se pudo traer el archivo');
  });
});

describe('lo que muestra el panel', () => {
  const ver = async <T>(v: Awaited<ReturnType<typeof conversado>>, camino: string): Promise<T> => {
    const r = await v.pedir('GET', camino);
    expect(r.status).toBe(200);
    return r.json();
  };

  test('las conversaciones: primero las que esperan a una persona', async () => {
    const v = await conversado([{ usar: [{ nombre: 'escalar', entrada: { motivo: 'Quiere hablar con alguien' } }] }]);
    await v.porWhatsapp('llámenme por favor');
    const { casos, sueltos } = await ver<VistaMensajes>(v, '/mensajes');
    expect(sueltos).toEqual([]);
    expect(casos.map((c) => [c.contraparte.nombre, c.puntos, c.sinFecha, c.avisos.length])).toEqual([
      ['Gasfitería Los Litres', 2, 2, 1],
      ['Terminaciones Quillay', 1, 1, 0],
    ]);
    expect(casos[0]!.ultimo).toMatchObject({ texto: 'llámenme por favor', estado: 'ambiguo' });
  });

  test('un caso: sus puntos, lo conversado y cuándo se le insiste', async () => {
    const v = await conversado();
    const caso = await ver<VistaCaso>(v, `/envios/${v.id}`);
    expect(caso.puntos.map((x) => [x.numero, x.lugar])).toEqual([
      [1, 'Muros de dormitorio 1'],
      [2, 'Baño, lavamanos'],
    ]);
    expect(caso).toMatchObject({ insistirEl: '2026-12-22T12:02:06.000Z', abierto: null });
    expect(caso.mensajes).toHaveLength(1);
  });

  test('el calendario: los días, lo que no calza y lo que falta', async () => {
    const v = await comprometida();
    const { unidades } = await ver<VistaCalendario>(v, '/calendario');
    expect(unidades).toHaveLength(1);
    const [casa] = unidades;
    expect(casa!.dias.map((d) => [d.numero, d.compromiso.fecha, d.contraparte])).toEqual([
      [1, '2026-12-23', 'Gasfitería Los Litres'],
      [2, '2026-12-23', 'Gasfitería Los Litres'],
    ]);
    expect(casa!.sinDia).toMatchObject([{ numero: 3, contraparte: 'Terminaciones Quillay' }]);
    expect(casa!.topes).toEqual([]);
  });

  test('el día anterior avisa que hay que abrir la vivienda', async () => {
    const v = await comprometida();
    expect((await ver<Inicio>(v, '/inicio')).porAbrir).toEqual([]);
    await v.esperar(24 * HORA);
    expect((await ver<Inicio>(v, '/inicio')).porAbrir).toEqual([
      {
        envio: v.id,
        fecha: '2026-12-23',
        bloque: 'dia',
        unidad: { id: 'casa-12', nombre: 'Casa 12' },
        contraparte: 'Gasfitería Los Litres',
        puntos: [1, 2],
      },
    ]);
  });
});

describe('lo que ve una contraparte con su enlace', () => {
  async function conEnlace(incluirCostos = false) {
    const v = await enviado({ incluirCostos });
    const codigo = v.primeros.find((m) => m.para === GASFITERIA.whatsapp)!.texto.match(/\/c#(\S+)/)![1]!;
    const abrir = (camino: string) => v.navegador().pedir('GET', `/api/c/${codigo}${camino}`);
    const ver = async (): Promise<VistaExterna> => (await abrir('/caso')).json();
    return { ...v, codigo, abrir, ver };
  }

  test('solo sus puntos con su respaldo, y nada interno', async () => {
    const v = await conEnlace();
    const r = await v.abrir('/caso');
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-store');
    const caso = (await r.json()) as VistaExterna;
    expect(caso.hallazgos.map((h) => [h.numero, h.titulo])).toEqual([
      [1, 'Mancha de humedad en el muro'],
      [2, 'Llave suelta'],
    ]);
    expect(caso).toMatchObject({ contraparte: 'Gasfitería Los Litres', conCostos: false, costos: [] });
    const todo = JSON.stringify(caso);
    expect(todo).not.toContain('Hoja rayada');
    expect(todo).not.toContain('Terminaciones Quillay');
    for (const h of caso.hallazgos) expect(h).toMatchObject({ estimacion: null, motivos: [], revisar: [] });
    // Solo los cuadros que respaldan sus puntos, de todos los de la visita.
    expect(caso.cuadros.length).toBeGreaterThan(0);
    expect(caso.cuadros.length).toBeLessThan(v.almacen.contar('cuadros', {}));
  });

  test('queda constancia de que lo abrió', async () => {
    const v = await conEnlace();
    const { id } = v.envioA('CON-01');
    expect(((await (await v.pedir('GET', `/envios/${id}`)).json()) as VistaCaso).abierto).toBeNull();
    await v.abrir('/caso');
    expect(((await (await v.pedir('GET', `/envios/${id}`)).json()) as VistaCaso).abierto).toBe(
      v.tiempo.reloj().toISOString(),
    );
    expect(v.almacen.buscar('accesos', { recurso: `/envios/${id}` }).map((a) => a.rol)).toContain('contraparte');
  });

  test('abre los archivos de su respaldo y ningún otro', async () => {
    const v = await conEnlace();
    const caso = await v.ver();
    const camino = (clave: string) => `/caso/archivos/${clave.split('/').slice(1).join('/')}`;
    expect((await v.abrir(camino(caso.cuadros[0]!.clave))).status).toBe(200);
    const suyos = new Set(caso.cuadros.map((c) => c.id));
    const ajeno = v.almacen.buscar('cuadros').find((c) => !suyos.has(c.id))!;
    expect((await v.abrir(camino(ajeno.clave))).status).toBe(404);
    const ajena = v.mensajes(v.envioA('CON-02').id)[0]!;
    expect((await v.abrir(`/caso/adjuntos/${ajena.id}/1`)).status).toBe(404);
  });

  test('el costo se ve solo si el responsable lo decidió', async () => {
    const v = await conEnlace(true);
    const caso = await v.ver();
    expect(caso.conCostos).toBe(true);
    expect(caso.hallazgos[0]!.estimacion).toMatchObject({ estado: 'calculada' });
    expect(caso.costos.length).toBeGreaterThan(0);
  });

  test('con el enlace revocado no entra, ni puede tocar el panel', async () => {
    const v = await conEnlace();
    expect((await v.abrir('/unidades/casa-12')).status).toBe(403);
    expect((await v.abrir('/mensajes')).status).toBe(403);
    const [enlace] = v.almacen.buscar('enlaces', { tipo: 'contraparte', alcance: v.envioA('CON-01').id });
    expect((await v.pedir('POST', `/enlaces/${enlace!.id}/revocar`)).ok).toBe(true);
    expect([401, 403]).toContain((await v.abrir('/caso')).status);
  });

  test('un punto que pasó a otra empresa deja de verse', async () => {
    const v = await conEnlace();
    const motivo = 'Le toca a otra empresa';
    await v.pedir('POST', '/hallazgos/HAL-0002/decision', { accion: 'reasignar', contraparte: 'CON-03', motivo });
    expect((await v.ver()).hallazgos.map((h) => h.id)).toEqual(['HAL-0003']);
    await v.esperar(SEGUNDO);
  });
});
