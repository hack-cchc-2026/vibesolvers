import { describe, expect, test, vi } from 'vitest';
import type { Evidencia } from '../../src/dominio/tipos.ts';
import { modeloDePrueba, type Pedido } from '../apoyo/modelo.ts';
import { JPEG, lecturas, oir, visitaDePrueba } from '../apoyo/visita.ts';

/** Todo el texto que recibió el modelo en el último mensaje de la persona y en el estado. */
const ultimoTexto = (p: Pedido) =>
  p.cuerpo.messages
    .slice(-2)
    .flatMap((m: any) => (typeof m.content === 'string' ? [m.content] : m.content.map((b: any) => b.text ?? b.type)))
    .join('\n');

describe('una visita completa por la puerta del servicio de voz', () => {
  test('de empezar a cerrar: mide, propone, confirma y deja todo respaldado', async () => {
    const modelo = modeloDePrueba();
    const v = await visitaDePrueba(modelo);
    expect((await v.operar({ tipo: 'iniciar' })).status).toBe(200);
    const { decir, permiso } = await v.conversar();
    expect(permiso.permiso).toBe('permiso-de-voz');

    modelo.agregar({ texto: 'Hola. Partamos por el estar: recorre con la cámara el borde de la ventana.' });
    expect(await decir('(empieza la visita)')).toContain('Partamos por el estar');

    // Un punto conforme: el modelo ya dijo lo que sigue, así que el servidor no lo repite.
    const primero = v.almacen.exigir('inspecciones', v.id).puntoActual!;
    modelo.agregar({
      texto: 'Anotado. Ahora abre y cierra la ventana completa.',
      usar: [{ nombre: 'registrar_resultado', entrada: { puntos: [primero], resto_del_recinto: false, resultado: 'conforme', motivo: null } }],
    });
    expect(await decir('el sello está perfecto')).toBe('Anotado. Ahora abre y cierra la ventana completa.');
    expect(v.almacen.exigir('plan', primero)).toMatchObject({ estado: 'conforme', ms: 16_000 });

    // Cambia de recinto: el modelo no presentó el punto y lo completa el servidor.
    modelo.agregar({
      texto: 'Vamos al baño.',
      usar: [{ nombre: 'reordenar_plan', entrada: { accion: 'ir_a_recinto', recinto: 'bano', punto: null, motivo: null } }],
    });
    expect(await decir('pasemos al baño mejor')).toMatch(/^Vamos al baño\. .+\. .+/);
    expect(ultimoTexto(modelo.pedidos.at(-1)!)).toContain('El recinto que nombró la persona es bano');

    // El marco se ve chueco: se mide, y el número decide.
    const marco = v.punto('PR-01', 'puerta-bano');
    modelo.agregar({ texto: 'Vamos a medirlo.', usar: [{ nombre: 'pedir_medicion', entrada: { punto: marco.id } }] });
    expect(await decir('el marco de la puerta se ve medio chueco')).toBe(
      'Vamos a medirlo. Apoya el canto largo del celular en el marco, parado y quieto.',
    );
    expect((await v.ver()).inspeccion.ordenes).toMatchObject([{ tipo: 'medir', puntoPlan: marco.id, medicion: 'plomo' }]);
    v.tiempo.avanzar(9000);
    const medida = (await (await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: lecturas(6.1) })).json()) as { creado: string; resumen: string };
    expect(medida).toMatchObject({ creado: 'MED-0001', resumen: expect.stringContaining('6,1 mm por metro') });

    modelo.agregar({
      texto: 'Son seis milímetros por metro y el máximo es tres. ¿Lo registro?',
      usar: [{
        nombre: 'proponer_hallazgo',
        entrada: {
          fundamento: 'La medición supera la tolerancia del punto.', citas: ['MED-0001', 'PR-01'],
          punto: marco.id, elemento: 'puerta-bano', titulo: 'Marco de la puerta fuera de plomo',
          descripcion: 'El marco mide 6,1 mm por metro de desvío.', partida: 'puertas', severidad: 'media', confianza: 'alta',
        },
      }],
    });
    expect(await decir('(medición lista)')).toBe('Son seis milímetros por metro y el máximo es tres. ¿Lo registro?');
    const visto = ultimoTexto(modelo.pedidos.at(-1)!);
    expect(visto).toContain('[MED-0001]');
    expect(visto).toContain('fuera');
    expect(v.almacen.exigir('hallazgos', 'HAL-0001')).toMatchObject({ estado: 'propuesto', punto: 'PR-01', contraparte: 'CON-03' });

    // La foto la toma el celular solo, porque el agente la dejó pedida.
    const foto = (await v.ver()).inspeccion.ordenes.find((o) => o.tipo === 'capturar')!;
    expect(foto).toMatchObject({ hallazgo: 'HAL-0001' });
    const subida = await v.celular.enProyecto(
      'PUT',
      `${v.aqui}/capturas/foto-000001?ms=${v.ms()}&ancho=4000&alto=3000&hallazgo=HAL-0001&orden=${foto.id}`,
      JPEG,
      { 'content-type': 'image/jpeg' },
    );
    expect(subida.status, await subida.clone().text()).toBe(200);
    expect((await v.ver()).inspeccion.ordenes).toEqual([]);

    modelo.agregar({ texto: 'Registrado.', usar: [{ nombre: 'confirmar_hallazgo', entrada: { hallazgo: 'HAL-0001', acepta: true, motivo: null } }] });
    expect(await decir('sí, regístralo')).toMatch(/^Registrado\. \S+/);
    expect(v.almacen.exigir('hallazgos', 'HAL-0001').estado).toBe('confirmado');
    expect(v.almacen.exigir('plan', marco.id).estado).toBe('hallazgo');

    // Algo que se muestra: el modelo recibe el cuadro y lo puede citar.
    const humedad = v.punto('PR-09', 'muros-bano');
    await v.subirCuadro(v.ms() + 7000);
    const cuadro = v.almacen.buscar('cuadros').at(-1)!;
    modelo.agregar({
      texto: 'Veo una mancha en la parte baja del muro. ¿La registro?',
      usar: [{
        nombre: 'proponer_hallazgo',
        entrada: {
          fundamento: 'En el cuadro se ve una mancha oscura en el muro.', citas: [cuadro.id, 'PR-09'],
          punto: humedad.id, elemento: 'muros-bano', titulo: 'Mancha de humedad en el muro',
          descripcion: 'Mancha oscura en la parte baja del muro.', partida: 'gasfiteria', severidad: 'grave', confianza: 'media',
        },
      }],
    });
    await decir('mira, acá abajo hay una mancha');
    const conImagen = modelo.pedidos.at(-1)!.cuerpo.messages.findLast((x: any) => x.role === 'user').content;
    expect(conImagen.some((b: any) => b.type === 'image' && b.source.media_type === 'image/jpeg')).toBe(true);
    const antes = v.almacen.buscar('plan', { inspeccion: v.id }).length;
    modelo.agregar({ texto: 'Registrada.', usar: [{ nombre: 'confirmar_hallazgo', entrada: { hallazgo: 'HAL-0002', acepta: true, motivo: null } }] });
    await decir('sí');
    // La humedad obliga a mirar los recintos de al lado, y eso queda a la vista.
    const plan = v.almacen.buscar('plan', { inspeccion: v.id });
    expect(plan.some((x) => x.porHallazgo === 'HAL-0002')).toBe(true);
    expect(plan.length).toBeGreaterThanOrEqual(antes);
    expect(v.almacen.exigir('hallazgos', 'HAL-0002')).toMatchObject({ bloqueaEntrega: true, severidad: 'grave', contraparte: 'CON-01' });
    // Un cuadro se ve una vez: en el historial queda solo su referencia.
    const historial = modelo.pedidos.at(-1)!.cuerpo.messages;
    expect(JSON.stringify(historial)).not.toContain('"type":"image"');
    expect(JSON.stringify(historial)).toContain(`[${cuadro.id}]`);

    // Cerrar con puntos pendientes: primero avisa, después insiste la persona.
    modelo.agregar({ usar: [{ nombre: 'cerrar_visita', entrada: { aunque_falte: false, motivo: null } }] });
    expect(await decir('ya, cerremos')).toMatch(/^Todavía faltan \d+ puntos\. ¿Los revisamos o cierro la visita así\?$/);
    modelo.agregar({ texto: 'Listo, quedó cerrada. Gracias.', usar: [{ nombre: 'cerrar_visita', entrada: { aunque_falte: true, motivo: 'Se acabó el tiempo' } }] });
    expect(await decir('ciérrala así nomás')).toBe('Listo, quedó cerrada. Gracias.');

    const estado = await v.ver();
    expect(estado.inspeccion).toMatchObject({ estado: 'cerrada', puntoActual: null, ordenes: [] });
    expect(estado.cobertura).toMatchObject({ pendientes: 0, hallazgos: 2 });
    expect(estado.plan.filter((x) => x.estado === 'no_revisado').every((x) => x.motivo)).toBe(true);
    expect(estado.hallazgos.map((h) => h.id)).toEqual(['HAL-0002', 'HAL-0001']);

    // Cada hallazgo se puede abrir: video, medición, foto y cuadro.
    const respaldo = (hallazgo: string) => v.almacen.buscar('evidencias', { hallazgo }).map((e: Evidencia) => e.tipo).sort();
    expect(respaldo('HAL-0001')).toEqual(['captura', 'medicion', 'tramo']);
    expect(respaldo('HAL-0002')).toEqual(['cuadro', 'tramo']);
    // Y cada decisión se puede seguir: en qué se basó, qué decidió y qué se aceptó.
    const decision = v.almacen.buscar('decisiones').find((d) => d.conclusion.includes('HAL-0001') && d.citas.includes('MED-0001'))!;
    expect(decision).toMatchObject({ agente: 'guia', confianza: 'alta', fin: 'ok', citas: ['MED-0001', 'PR-01'] });
    const desenlaces = v.almacen.buscar('desenlaces', { hallazgo: 'HAL-0001' });
    expect(desenlaces.find((d) => d.campo === 'hallazgo')).toMatchObject({ decision: decision.id, resultado: 'confirmado' });
    expect(v.almacen.buscar('decisiones').every((d) => d.fin === 'ok' && d.costoModelo > 0)).toBe(true);
    expect(modelo.sobrantes()).toBe(0);
  });
});

describe('la puerta del servicio de voz', () => {
  test('pide la clave compartida y el código firmado de la visita', async () => {
    const v = await visitaDePrueba(modeloDePrueba());
    await v.operar({ tipo: 'iniciar' });
    const { mandar, permiso } = await v.conversar();
    const hola = [{ role: 'user', content: 'hola' }];
    expect((await mandar(hola, {}, 'otra-clave')).status).toBe(401);
    expect((await mandar(hola, { elevenlabs_extra_body: { codigo: 'x.y', conversacion: 'c' } })).status).toBe(401);
    expect((await mandar(hola, { elevenlabs_extra_body: undefined })).status).toBe(400);
    // El mismo código vencido deja de servir.
    v.tiempo.avanzar(4 * 3_600_000);
    expect((await mandar(hola)).status).toBe(401);
    expect(permiso.conversacion.length).toBeGreaterThan(10);
  });

  test('el turno guarda el identificador del servicio, para pedirle después lo que costó', async () => {
    const v = await visitaDePrueba(modeloDePrueba({ texto: 'Hola.' }, { texto: 'Te oigo.' }));
    await v.operar({ tipo: 'iniciar' });
    const { mandar, permiso } = await v.conversar();
    const hola = [{ role: 'user', content: 'hola' }];
    await oir(await mandar(hola, {}, undefined, { 'x-tierra-conversacion': 'conv_01abc' }));
    const otra = [...hola, { role: 'assistant', content: 'Hola.' }, { role: 'user', content: '¿me oyes?' }];
    await oir(await mandar(otra, {}, undefined, { 'x-tierra-conversacion': '{{sin_reemplazar}}' }));
    const turnos = v.almacen.buscar('turnos', { quien: 'inspector' }, { orden: 'ms' });
    expect(turnos.map((t) => t.conversacion)).toEqual(['conv_01abc', permiso.conversacion]);
  });

  test('si nadie habló, se queda en silencio sin gastar modelo', async () => {
    const modelo = modeloDePrueba();
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const { mandar } = await v.conversar();
    const lista = [{ role: 'user', content: 'hola' }, { role: 'assistant', content: 'Hola' }];
    expect(await oir(await mandar(lista))).toMatchObject({ omite: true, texto: '', terminada: true });
    expect(await oir(await mandar([{ role: 'user', content: '...' }]))).toMatchObject({ omite: true });
    const sinHerramienta = await oir(await mandar(lista, { tools: null }));
    expect(sinHerramienta).toMatchObject({ omite: false, terminada: true });
    expect(sinHerramienta.texto.trim()).toBe('');
    expect(modelo.pedidos).toHaveLength(0);
  });

  test('un turno repetido contesta lo mismo y no hace las cosas dos veces', async () => {
    const modelo = modeloDePrueba();
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const { mandar } = await v.conversar();
    const punto = v.almacen.exigir('inspecciones', v.id).puntoActual!;
    modelo.agregar({ texto: 'Anotado.', usar: [{ nombre: 'registrar_resultado', entrada: { puntos: [punto], resto_del_recinto: false, resultado: 'conforme', motivo: null } }] });
    const lista = [{ role: 'user', content: 'está bien' }];
    // Los dos llegan a la vez, como cuando el servicio insiste porque no alcanzó a oír.
    const [a, b] = await Promise.all([mandar(lista).then(oir), mandar(lista).then(oir)]);
    expect(a.texto).toBe(b.texto);
    expect(modelo.pedidos).toHaveLength(1);
    expect(v.almacen.buscar('turnos').map((t) => t.quien)).toEqual(['inspector', 'agente']);
  });

  test('si el modelo falla pide repetir; a la segunda, manda a la pantalla y avisa', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const caida = { estado: 500 };
    const modelo = modeloDePrueba(caida, caida, caida, caida, { texto: 'Aquí estoy. Sigamos.' });
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const { decir } = await v.conversar();
    expect(await decir('hola')).toBe('Se me cortó, repite por favor.');
    expect(v.almacen.buscar('avisos')).toHaveLength(0);
    expect(await decir('hola')).toBe('No logro responder. Marca este punto en la pantalla y seguimos.');
    expect(v.almacen.buscar('avisos')).toHaveLength(1);
    expect(await decir('¿me oyes?')).toBe('Aquí estoy. Sigamos.');
    vi.restoreAllMocks();
  });

  test('si quien escucha se va a la mitad, el turno termina igual', async () => {
    const modelo = modeloDePrueba();
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const pendientes: Promise<unknown>[] = [];
    v.puertos.enFondo = (trabajo) => void pendientes.push(trabajo);
    const { mandar } = await v.conversar();
    const punto = v.almacen.exigir('inspecciones', v.id).puntoActual!;
    modelo.agregar({ demoraMs: 30, texto: 'Anotado.', usar: [{ nombre: 'registrar_resultado', entrada: { puntos: [punto], resto_del_recinto: false, resultado: 'conforme', motivo: null } }] });
    const r = await mandar([{ role: 'user', content: 'está bien' }]);
    await r.body!.cancel();
    await Promise.all(pendientes);
    expect(v.almacen.exigir('plan', punto).estado).toBe('conforme');
  });

  test('sin la clave de Anthropic lo dice, y la visita sigue a mano', async () => {
    const v = await visitaDePrueba();
    await v.operar({ tipo: 'iniciar' });
    const r = await v.celular.enProyecto('POST', `${v.aqui}/voz`);
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ falta: 'A4' });
    const turno = await v.celular.enProyecto('POST', `${v.aqui}/turno`, { texto: 'hola', clave: 'celular-x00001' });
    expect(turno.status).toBe(503);
    expect((await v.ver()).guia).toMatchObject({ disponible: false, falta: 'A4' });
    const punto = (await v.ver()).proximos[0]!;
    expect((await v.operar({ tipo: 'resultado', puntoPlan: punto, resolucion: { estado: 'conforme' } })).status).toBe(200);
  });
});

describe('la conversación desde la propia aplicación', () => {
  test('el texto y la voz del navegador usan el mismo turno', async () => {
    const modelo = modeloDePrueba({ texto: 'Hola. Muéstrame la ventana.' });
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const r = await v.celular.enProyecto('POST', `${v.aqui}/turno`, { texto: 'hola', clave: 'celular-t00001' });
    const oido = await oir(r);
    expect(r.headers.get('content-type')).toContain('text/event-stream');
    expect(oido).toMatchObject({ texto: 'Hola. Muéstrame la ventana.', final: { fallo: false, falta: null } });
  });

  test('lo que hizo en la pantalla se le cuenta al agente una sola vez, y lo puede citar', async () => {
    const modelo = modeloDePrueba({ texto: 'Bien.' }, { texto: 'Dale.' });
    const v = await visitaDePrueba(modelo);
    await v.operar({ tipo: 'iniciar' });
    const puerta = v.punto('PR-04', 'puerta-acceso');
    await v.operar({ tipo: 'hallazgo', puntoPlan: puerta.id, elemento: 'puerta-acceso', titulo: 'Puerta rayada', descripcion: 'Una raya larga.', partida: 'pintura', severidad: 'leve' });
    const turno = (texto: string, clave: string) => v.celular.enProyecto('POST', `${v.aqui}/turno`, { texto, clave }).then(oir);
    await turno('anoté una raya', 'celular-t00002');
    expect(ultimoTexto(modelo.pedidos[0]!)).toContain('[HAL-0001] hallazgo registrado a mano: Puerta rayada');
    await turno('sigamos', 'celular-t00003');
    const actual = modelo.pedidos[1]!.cuerpo.messages.findLast((x: any) => x.role === 'user');
    expect(JSON.stringify(actual)).not.toContain('HAL-0001');
    expect(JSON.stringify(modelo.pedidos[1]!.cuerpo.messages)).toContain('HAL-0001');
  });
});
