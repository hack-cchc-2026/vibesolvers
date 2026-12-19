import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Inicio } from '../../src/casos/inicio.ts';
import type { Marcha } from '../../src/casos/marcha.ts';
import type { Requisito } from '../../src/casos/requisitos.ts';
import type { VistaUnidad } from '../../src/casos/unidades.ts';
import type { Aviso, Hallazgo } from '../../src/dominio/tipos.ts';
import { agentes, cerrada, RAYADA } from '../apoyo/expediente.ts';
import { mundoDePrueba } from '../apoyo/mundo.ts';
import { JPEG, visitaDePrueba } from '../apoyo/visita.ts';

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const json = async <T>(r: Response | Promise<Response>) => (await (await r).json()) as T;

/** Un expediente por revisar: dos hallazgos del inspector y uno que encontró el Revisor. */
async function enRevision() {
  const { modelo } = agentes({
    revisor: (tramo) => (tramo === 1 ? [{}] : []),
    ficha: () => ({ reparacion: 'REP-02', cantidad: 2 }),
  });
  const v = await cerrada(modelo);
  await v.esperar(3000);
  const pedir = (metodo: string, camino: string, datos?: unknown) => v.jefe.enProyecto(metodo, camino, datos);
  const corregir = (id: string, datos: unknown) => pedir('PATCH', `/hallazgos/${id}`, datos);
  const decidir = (id: string, datos: unknown) => pedir('POST', `/hallazgos/${id}/decision`, datos);
  const aprobar = (incluirCostos = false) => pedir('POST', '/expedientes/EXP-0001/aprobar', { incluirCostos });
  const unidad = () => json<VistaUnidad>(pedir('GET', '/unidades/casa-12'));
  const hallazgo = (id: string) => v.almacen.exigir('hallazgos', id);
  const desenlace = (id: string, campo: string) =>
    v.almacen.uno('desenlaces', { hallazgo: id, campo }, { orden: 'id', descendente: true });
  return { ...v, pedir, corregir, decidir, aprobar, unidad, hallazgo, desenlace };
}

describe('la bandeja', () => {
  test('muestra qué espera por el responsable, qué está pasando y en qué va cada unidad', async () => {
    const v = await visitaDePrueba();
    const inicio = () => json<Inicio>(v.jefe.enProyecto('GET', '/inicio'));
    let i = await inicio();
    expect(i.bandeja).toEqual([]);
    expect(i.visitas).toMatchObject([{ id: v.id, nombreUnidad: 'Casa 12', estado: 'programada', cobertura: { hallazgos: 0 } }]);
    expect(i.unidades.map((u) => [u.id, u.estado])).toEqual([
      ['casa-03', 'por_inspeccionar'],
      ['casa-07', 'por_inspeccionar'],
      ['casa-12', 'por_inspeccionar'],
    ]);

    await v.operar({ tipo: 'iniciar' });
    await v.operar({ ...RAYADA, puntoPlan: v.punto('PR-04', 'puerta-bano').id });
    i = await inicio();
    expect(i.visitas[0]).toMatchObject({ estado: 'en_curso', cobertura: { hallazgos: 1 } });
    expect(i.unidades.at(-1)).toMatchObject({ estado: 'en_inspeccion', abiertos: 1, bloquean: 0, expediente: null });

    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    await v.esperar(600_000);
    i = await inicio();
    expect(i.visitas).toEqual([]);
    expect(i.bandeja).toMatchObject([
      { id: 'EXP-0001', tipo: 'aprobar', titulo: 'Casa 12: expediente por aprobar', detalle: '1 hallazgo', caso: { unidad: 'casa-12' } },
      { tipo: 'falta_acceso', falta: 'A4' },
    ]);
    // Un aviso visto sale de la bandeja y queda en la historia quién lo cerró.
    const [, aviso] = i.bandeja;
    expect((await v.jefe.enProyecto('POST', `/avisos/${aviso!.id}/resolver`)).status).toBe(204);
    expect((await inicio()).bandeja.map((x) => x.id)).toEqual(['EXP-0001']);
    expect(v.almacen.exigir('avisos', aviso!.id).resuelto).toMatchObject({ por: 'PER-responsable' });
  });

  test('avisa cuando solo falta decidir si queda apta', async () => {
    const v = await enRevision();
    for (const id of ['HAL-0001', 'HAL-0002', 'HAL-0003']) await v.decidir(id, { accion: 'descartar', motivo: 'No corresponde' });
    await v.aprobar();
    const { bandeja } = await json<Inicio>(v.pedir('GET', '/inicio'));
    expect(bandeja).toMatchObject([{ id: 'apta:casa-12', tipo: 'apta', detalle: 'No quedan hallazgos abiertos' }]);
  });
});

describe('seguir una visita desde el panel', () => {
  test('la imagen de la cámara, y después el avance del expediente', async () => {
    const { modelo } = agentes({ revisor: (tramo) => (tramo === 2 ? { estado: 400 } : []) });
    const v = await cerrada(modelo);
    const marcha = () => json<Marcha>(v.jefe.enProyecto('GET', `${v.aqui}/marcha`));
    expect(await marcha()).toMatchObject({ armado: { estado: 'pendiente', tramos: null, revisados: 0 }, expediente: null });
    await v.esperar(3000);
    expect(await marcha()).toMatchObject({ armado: { estado: 'pendiente', tramos: 2, revisados: 1 }, expediente: null });
    for (const espera of [10_000, 40_000, 160_000]) await v.esperar(espera);
    expect(await marcha()).toMatchObject({ visita: { inspeccion: { estado: 'consolidada' } }, armado: null, expediente: 'EXP-0001' });

    const camara = await v.jefe.enProyecto('GET', `${v.aqui}/camara`);
    expect(camara.status).toBe(200);
    expect(new Uint8Array(await camara.arrayBuffer())).toEqual(JPEG);
    expect(v.almacen.buscar('accesos').at(-1)).toMatchObject({ quien: 'PER-responsable', recurso: `${v.aqui}/camara` });
    // El celular del inspector no abre el panel.
    expect((await v.celular.enProyecto('GET', `${v.aqui}/marcha`)).status).toBe(403);
  });

  test('antes del primer cuadro dice que no hay imagen', async () => {
    const v = await visitaDePrueba();
    expect((await v.jefe.enProyecto('GET', `${v.aqui}/camara`)).status).toBe(404);
  });
});

describe('el expediente de una unidad', () => {
  test('trae cada hallazgo numerado, con su respaldo, su costo y por qué mirarlo', async () => {
    const v = await enRevision();
    const u = await v.unidad();
    expect(u).toMatchObject({
      estado: 'en_revision',
      apta: { puede: false, motivo: 'El expediente está sin aprobar' },
      expediente: { id: 'EXP-0001', orden: [] },
      inspecciones: [{ id: v.id, cobertura: { hallazgos: 1 } }],
    });
    // Primero lo que bloquea, después por severidad.
    expect(u.hallazgos.map((h) => [h.numero, h.id])).toEqual([[1, 'HAL-0003'], [2, 'HAL-0002'], [3, 'HAL-0001']]);
    const [humedad] = u.hallazgos;
    expect(humedad).toMatchObject({ estado: 'por_confirmar', estimacion: { fila: 'REP-02' }, compromiso: null });
    expect(humedad!.motivos.length).toBeGreaterThan(0);
    expect(humedad!.evidencias.map((e) => e.tipo)).toContain('cuadro');
    // De los cuadros vienen solo los que respaldan algo: los demás son miles.
    const citados = new Set(u.hallazgos.flatMap((h) => h.evidencias.filter((e) => e.tipo === 'cuadro').map((e) => e.ref)));
    expect(new Set(u.cuadros.map((c) => c.id))).toEqual(citados);
    expect(v.almacen.contar('cuadros', {})).toBeGreaterThan(citados.size);
  });

  test('corregir recalcula lo que depende de las reglas y deja qué proponía el agente', async () => {
    const v = await enRevision();
    const antes = v.hallazgo('HAL-0003');
    expect(antes).toMatchObject({ partida: 'gasfiteria', contraparte: 'CON-01', severidad: 'grave', bloqueaEntrega: true });

    // Cambiar la partida cambia quién la repara.
    expect((await v.corregir('HAL-0003', { partida: 'pintura', severidad: 'leve' })).status).toBe(200);
    expect(v.hallazgo('HAL-0003')).toMatchObject({ partida: 'pintura', contraparte: 'CON-02', severidad: 'leve' });
    expect(v.hallazgo('HAL-0003').plazoObjetivo).not.toBe(antes.plazoObjetivo);
    expect(v.desenlace('HAL-0003', 'partida')).toMatchObject({ propuesto: 'gasfiteria', final: 'pintura', resultado: 'corregido', quien: 'PER-responsable' });

    // Si la persona elige la contraparte, cambiar la severidad no se la quita.
    await v.corregir('HAL-0003', { contraparte: 'CON-03' });
    await v.corregir('HAL-0003', { severidad: 'grave' });
    expect(v.hallazgo('HAL-0003')).toMatchObject({ contraparte: 'CON-03', severidad: 'grave' });
    // Volver a lo que decía el agente cuenta como haberle dado la razón.
    expect(v.desenlace('HAL-0003', 'severidad')).toMatchObject({ final: 'grave', resultado: 'confirmado' });

    // El texto queda a nombre de quien lo escribió, y volver a armar no lo pisa.
    expect(v.hallazgo('HAL-0003').redactadoPor).toBe('redactor');
    await v.corregir('HAL-0003', { descripcion: 'Mancha de 40 cm junto a la ventana.' });
    expect(v.hallazgo('HAL-0003')).toMatchObject({ redactadoPor: 'responsable' });
    expect(v.desenlace('HAL-0003', 'descripcion')).toMatchObject({ resultado: 'corregido' });

    expect((await v.corregir('HAL-0003', { contraparte: 'CON-99' })).status).toBe(404);
    expect((await v.corregir('HAL-0003', { partida: 'jardines' })).status).toBe(400);
  });

  test('mover el pin a otro recinto suelta el elemento', async () => {
    const v = await enRevision();
    const { planta } = await v.unidad();
    const cocina = planta.recintos.find((r) => r.id === 'cocina')!;
    const lugar = {
      x: cocina.poligono.reduce((n, p) => n + p.x, 0) / cocina.poligono.length,
      y: cocina.poligono.reduce((n, p) => n + p.y, 0) / cocina.poligono.length,
    };
    await v.corregir('HAL-0003', { lugar });
    expect(v.hallazgo('HAL-0003')).toMatchObject({ recinto: 'cocina', elemento: null });
    expect(v.desenlace('HAL-0003', 'elemento')).toMatchObject({ propuesto: 'muros-dormitorio-1', final: '', resultado: 'corregido' });
    expect((await v.corregir('HAL-0003', { lugar: { x: -5000, y: 0 } })).status).toBe(409);
  });

  test('el costo: otra cantidad, otra reparación, un monto a mano o sin precio', async () => {
    const v = await enRevision();
    const costo = () => v.estimacion('HAL-0003')!;
    const unitario = (fila: string) => v.almacen.exigir('costos', fila).unitario;
    expect(costo()).toMatchObject({ fila: 'REP-02', cantidad: 2, elegidaPor: 'agente' });

    // Cambia la cantidad y no la reparación: sigue constando que la eligió el agente.
    await v.corregir('HAL-0003', { costo: { fila: 'REP-02', cantidad: 3.5 } });
    expect(costo()).toMatchObject({ cantidad: 3.5, elegidaPor: 'agente', total: Math.round(3.5 * unitario('REP-02')) });
    expect(v.hallazgo('HAL-0003')).toMatchObject({ cantidad: 3.5, origenCantidad: 'responsable' });
    expect(v.desenlace('HAL-0003', 'cantidad')).toMatchObject({ propuesto: '2', final: '3.5', resultado: 'corregido' });
    expect(v.desenlace('HAL-0003', 'reparacion')).toMatchObject({ resultado: 'confirmado' });

    await v.corregir('HAL-0003', { costo: { fila: 'REP-01', cantidad: 3.5 } });
    expect(costo()).toMatchObject({ fila: 'REP-01', elegidaPor: 'responsable', total: Math.round(3.5 * unitario('REP-01')) });

    await v.corregir('HAL-0003', { costo: { total: 120_000 } });
    expect(costo()).toMatchObject({ estado: 'calculada', fila: null, total: 120_000, elegidaPor: 'responsable' });
    // Rehacer la cuenta no pisa lo que escribió la persona.
    await v.pedir('POST', `${v.aqui}/consolidar`);
    await v.esperar(0);
    expect(costo()).toMatchObject({ total: 120_000 });

    await v.corregir('HAL-0003', { costo: { fila: null, cantidad: null } });
    expect(costo()).toMatchObject({ estado: 'sin_precio', total: null });
    expect((await v.corregir('HAL-0003', { costo: { fila: 'REP-99', cantidad: 1 } })).status).toBe(404);
    expect((await v.corregir('HAL-0003', { costo: { total: -5 } })).status).toBe(400);
  });

  test('confirmar, descartar y arrepentirse', async () => {
    const v = await enRevision();
    const pendientes = (id: string) => v.almacen.contar('desenlaces', { hallazgo: id, resultado: 'pendiente' });
    await v.decidir('HAL-0003', { accion: 'confirmar' });
    expect(v.hallazgo('HAL-0003').estado).toBe('confirmado');
    expect(v.desenlace('HAL-0003', 'hallazgo')).toMatchObject({ resultado: 'confirmado' });
    const quedaban = pendientes('HAL-0003');

    expect((await v.decidir('HAL-0003', { accion: 'descartar' })).status).toBe(400);
    await v.decidir('HAL-0003', { accion: 'descartar', motivo: 'Es la sombra de la cortina' });
    expect(v.hallazgo('HAL-0003')).toMatchObject({ estado: 'descartado', motivoDescarte: 'Es la sombra de la cortina' });
    expect(pendientes('HAL-0003')).toBe(0);
    // Un descartado pierde su número, y los demás se corren.
    expect((await v.unidad()).hallazgos.map((h) => [h.numero, h.id])).toEqual([[1, 'HAL-0002'], [2, 'HAL-0001'], [null, 'HAL-0003']]);

    await v.decidir('HAL-0003', { accion: 'recuperar' });
    expect(v.hallazgo('HAL-0003')).toMatchObject({ estado: 'confirmado', motivoDescarte: null });
    expect(v.desenlace('HAL-0003', 'hallazgo')).toMatchObject({ resultado: 'confirmado' });
    expect(pendientes('HAL-0003')).toBe(quedaban);

    // Con un punto del plan, el punto va y vuelve con él.
    const punto = () => v.almacen.exigir('plan', v.hallazgo('HAL-0001').puntoPlan!);
    await v.decidir('HAL-0001', { accion: 'descartar', motivo: 'Se limpió' });
    expect(punto()).toMatchObject({ estado: 'conforme' });
    await v.decidir('HAL-0001', { accion: 'recuperar' });
    expect(punto()).toMatchObject({ estado: 'hallazgo' });
    // Después de la visita ya no se suman verificaciones al plan.
    expect(v.almacen.buscar('plan', { inspeccion: v.id }).filter((p) => p.porHallazgo)).toEqual([]);
  });

  test('agregar uno que no quedó en la visita', async () => {
    const v = await enRevision();
    const nuevo = { lugar: { x: 1000, y: 1000 }, titulo: 'Enchufe suelto', descripcion: 'Se sale de la caja', partida: 'electricidad', severidad: 'media' };
    const h = await json<Hallazgo>(v.pedir('POST', '/expedientes/EXP-0001/hallazgos', nuevo));
    expect(h).toMatchObject({ origen: 'responsable', redactadoPor: 'responsable', estado: 'confirmado', contraparte: 'CON-01', inspeccion: v.id });
    expect(v.estimacion(h.id)).toMatchObject({ estado: 'sin_precio' });
    const fuera = await v.pedir('POST', '/expedientes/EXP-0001/hallazgos', { ...nuevo, lugar: { x: 99_000, y: 0 } });
    expect(await json<{ error: string }>(fuera)).toMatchObject({ error: 'Ese lugar está fuera de la planta' });
  });
});

describe('aprobar', () => {
  test('no deja nada sin decidir, y la numeración queda fija', async () => {
    const v = await enRevision();
    const porConfirmar = await v.aprobar();
    expect(porConfirmar.status).toBe(409);
    expect(await json<{ error: string }>(porConfirmar)).toMatchObject({ error: 'Falta confirmar o descartar HAL-0003' });
    await v.decidir('HAL-0003', { accion: 'confirmar' });
    v.almacen.cambiar('hallazgos', 'HAL-0001', { contraparte: null }, 'x', 'x');
    expect(await json<{ error: string }>(v.aprobar())).toMatchObject({ error: 'Falta decir quién repara HAL-0001' });
    await v.corregir('HAL-0001', { contraparte: 'CON-02' });

    expect((await v.aprobar(true)).status).toBe(200);
    expect(v.expediente()).toMatchObject({
      estado: 'aprobado',
      incluirCostos: true,
      orden: ['HAL-0003', 'HAL-0002', 'HAL-0001'],
      aprobado: { por: 'PER-responsable' },
    });
    // Lo que no corrigió quedó aceptado.
    expect(v.almacen.contar('desenlaces', { resultado: 'pendiente' })).toBe(0);
    expect((await v.unidad()).estado).toBe('en_reparacion');

    // Desde aquí nada cambia por debajo.
    for (const r of [
      v.aprobar(),
      v.corregir('HAL-0001', { titulo: 'Otro' }),
      v.decidir('HAL-0001', { accion: 'descartar', motivo: 'x' }),
      v.pedir('PATCH', '/expedientes/EXP-0001', { resumen: 'Otro' }),
      v.pedir('POST', `${v.aqui}/consolidar`),
    ]) {
      expect((await r).status).toBe(409);
    }
    // El costo es interno: se puede corregir siempre.
    expect((await v.corregir('HAL-0001', { costo: { total: 45_000 } })).status).toBe(200);
    // Uno descartado después conserva su número, porque la contraparte ya lo conoce.
    v.almacen.cambiar('hallazgos', 'HAL-0002', { estado: 'descartado' }, 'x', 'descartar');
    expect((await v.unidad()).hallazgos.map((h) => [h.numero, h.id])).toEqual([[1, 'HAL-0003'], [2, 'HAL-0002'], [3, 'HAL-0001']]);
  });

  test('mientras se arma de nuevo no se toca nada', async () => {
    const v = await enRevision();
    await v.pedir('POST', `${v.aqui}/consolidar`);
    const r = await v.corregir('HAL-0001', { titulo: 'Otro' });
    expect(r.status).toBe(409);
    expect(await json<{ error: string }>(r)).toMatchObject({ error: 'El expediente se está armando de nuevo: espera a que termine' });
  });

  test('el resumen y si lleva costos se corrigen antes', async () => {
    const v = await enRevision();
    await v.pedir('PATCH', '/expedientes/EXP-0001', { resumen: 'Partir por la humedad.', incluirCostos: true });
    expect(v.expediente()).toMatchObject({ resumen: 'Partir por la humedad.', incluirCostos: true });
  });
});

describe('dar por apta', () => {
  test('la detiene lo que bloquea, no lo menor', async () => {
    const v = await enRevision();
    const apta = (nota = '') => v.pedir('POST', '/unidades/casa-12/apta', { nota });
    expect((await apta()).status).toBe(409);
    await v.decidir('HAL-0003', { accion: 'confirmar' });
    await v.aprobar();
    expect(await json<{ error: string }>(apta())).toMatchObject({ error: expect.stringContaining('HAL-0003') });
    for (const id of ['HAL-0003', 'HAL-0002', 'HAL-0001']) v.almacen.cambiar('hallazgos', id, { estado: 'cerrado' }, 'x', 'x');
    expect((await v.unidad()).apta).toEqual({ puede: true, motivo: null });
    expect((await apta('Todo reparado')).status).toBe(200);
    expect(await v.unidad()).toMatchObject({ estado: 'apta', unidad: { apta: { por: 'PER-responsable', nota: 'Todo reparado' } } });
    expect((await v.pedir('DELETE', '/unidades/casa-12/apta')).status).toBe(200);
    expect((await v.unidad()).estado).toBe('por_decidir');
  });

  test('la fecha de entrega se puede cambiar', async () => {
    const m = mundoDePrueba();
    const jefe = await m.entrar('responsable');
    await jefe.enProyecto('PATCH', '/unidades/casa-12', { entregaEl: '2027-02-01' });
    expect(m.almacen.exigir('unidades', 'casa-12').entregaEl).toBe('2027-02-01');
    expect((await jefe.enProyecto('PATCH', '/unidades/casa-12', { entregaEl: '2027-02-31' })).status).toBe(400);
  });
});

describe('qué falta y volver a empezar', () => {
  test('dice qué no está conectado y qué punto de FALTA.md lo resuelve', async () => {
    const m = mundoDePrueba();
    const jefe = await m.entrar('responsable');
    const falta = async () => (await json<Requisito[]>(jefe.enProyecto('GET', '/requisitos'))).filter((r) => !r.listo).map((r) => r.falta);
    expect(await falta()).toEqual(['A4', 'A5', 'D2']);
    for (const c of m.almacen.buscar('contrapartes')) m.almacen.cambiar('contrapartes', c.id, { correo: 'x@ejemplo.test' }, 'x', 'x');
    expect(await falta()).toEqual(['A4', 'A5']);
  });

  test('reiniciar deja la demo como nueva y conserva a las personas', async () => {
    const v = await enRevision();
    const admin = await v.entrar('administrador');
    v.almacen.cambiar('contrapartes', 'CON-01', { correo: 'gasfiter@ejemplo.test' }, 'x', 'x');
    const reiniciar = (quien: typeof admin, proyecto = 'Condominio Los Boldos') => quien.enProyecto('POST', '/reiniciar', { proyecto });
    expect((await reiniciar(v.jefe)).status).toBe(403);
    expect((await reiniciar(admin, 'otro')).status).toBe(400);
    expect((await reiniciar(admin)).status).toBe(204);
    expect(v.almacen.contar('hallazgos', {})).toBe(0);
    expect(v.almacen.contar('decisiones', {})).toBe(0);
    expect(v.almacen.exigir('contrapartes', 'CON-01').correo).toBe('gasfiter@ejemplo.test');
    // La jefa sigue adentro, y la visita nueva no repite el número de la que guarda el celular.
    const otra = await json<{ id: string }>(v.jefe.enProyecto('POST', '/inspecciones', { unidad: 'casa-12', inspector: { nombre: 'Inés' } }));
    expect(otra.id).toBe('INS-0002');
  });
});

describe('avisos al panel', () => {
  test('lo que va dentro del caso también llega a quien mira esa visita', async () => {
    const { cambioDe, leInteresa } = await import('../../src/almacen/vivo.ts');
    const aviso = { id: 'AVI-0001', tipo: 'tope', titulo: '', detalle: '', caso: { unidad: 'casa-12', inspeccion: 'INS-0001' }, falta: null, creado: '', resuelto: null } satisfies Aviso;
    const cambio = cambioDe({ n: 1, cuando: '', quien: 'sistema', tabla: 'avisos', id: 'AVI-0001', que: 'avisar', antes: null, despues: aviso })!;
    expect(cambio).toMatchObject({ unidad: 'casa-12', inspeccion: 'INS-0001' });
    const inspector = { id: 'ENL-0001', rol: 'inspector' as const, inspeccion: 'INS-0001' };
    expect(leInteresa(cambio, inspector)).toBe(true);
    // Los cuadros los manda el mismo celular: devolvérselos es gastarle datos.
    expect(leInteresa({ ...cambio, tabla: 'cuadros' }, inspector)).toBe(false);
    expect(leInteresa({ ...cambio, tabla: 'cuadros' }, { id: 'PER-1', rol: 'responsable', inspeccion: null })).toBe(true);
  });
});
