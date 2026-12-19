import { describe, expect, test } from 'vitest';
import { filtroDeHabla, yaLoDijo } from '../../src/agentes/habla.ts';
import type { Sesion } from '../../src/casos/estado-visita.ts';
import type { Accion, Hallazgo } from '../../src/dominio/tipos.ts';
import { modeloDePrueba } from '../apoyo/modelo.ts';
import { clave, JPEG, lecturas, visitaDePrueba } from '../apoyo/visita.ts';

const errorDe = async (r: Response) => ((await r.json()) as { error: string }).error;

async function empezada(modelo?: ReturnType<typeof modeloDePrueba>) {
  const v = await visitaDePrueba(modelo);
  await v.operar({ tipo: 'iniciar' });
  v.tiempo.avanzar(30_000);
  return v;
}

describe('puntos que se miden', () => {
  test('no quedan conformes de palabra: decide el número', async () => {
    const v = await empezada();
    const marco = v.punto('PR-01', 'puerta-bano');
    const conforme = { tipo: 'resultado', puntoPlan: marco.id, resolucion: { estado: 'conforme' } };
    expect(await errorDe(await v.operar(conforme))).toContain('se mide');
    await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: lecturas(1) });
    expect(v.almacen.exigir('plan', marco.id).estado).toBe('conforme');

    const otro = v.punto('PR-01', 'puerta-dormitorio-1');
    await v.operar({ tipo: 'medicion', puntoPlan: otro.id, lecturas: lecturas(7) });
    expect(v.almacen.exigir('plan', otro.id).estado).toBe('pendiente');
    expect(await errorDe(await v.operar({ ...conforme, puntoPlan: otro.id }))).toContain('fuera de tolerancia');
  });

  test('a la tercera sin acuerdo, queda para después con un nivel', async () => {
    const v = await empezada();
    const marco = v.punto('PR-01', 'puerta-bano');
    await v.operar({ tipo: 'ir_a', recinto: null, puntoPlan: marco.id });
    for (let i = 0; i < 3; i++) {
      expect(v.almacen.exigir('inspecciones', v.id).puntoActual).toBe(marco.id);
      await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: lecturas(3) });
    }
    expect(v.almacen.exigir('plan', marco.id)).toMatchObject({ estado: 'pendiente', aplazado: true, motivo: 'Hay que medirlo con un nivel' });
    expect(v.almacen.exigir('inspecciones', v.id).puntoActual).not.toBe(marco.id);
  });

  test('dos lecturas sin media vuelta no son una medición', async () => {
    const v = await empezada();
    const marco = v.punto('PR-01', 'puerta-bano');
    const [a] = lecturas(60);
    const r = await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: [a, a] });
    expect(r.status).toBe(409);
    expect(await errorDe(r)).toContain('media vuelta');
    // Sin girar, un marco chueco daría cero y quedaría conforme.
    const [b] = lecturas(6);
    const igual = await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: [b, b], giro: 4 });
    expect(await errorDe(igual)).toContain('no dio la media vuelta');
    expect(v.almacen.buscar('mediciones')).toHaveLength(0);
  });
});

describe('recorrido', () => {
  test('«lo demás está bien» no toca lo que se mide', async () => {
    const v = await empezada();
    const r = (await (await v.operar({ tipo: 'resto_conforme', recinto: 'bano' })).json()) as { resumen: string };
    expect(r.resumen).toContain('quedan 1 por medir');
    const bano = (await v.ver()).plan.filter((x) => x.recinto === 'bano');
    expect(bano.filter((x) => x.estado === 'pendiente').map((x) => x.punto)).toEqual(['PR-01']);
  });

  test('lo aplazado vuelve cuando ya no queda nada más en el recinto', async () => {
    const v = await empezada();
    await v.operar({ tipo: 'ir_a', recinto: 'bano', puntoPlan: null });
    const primero = v.almacen.exigir('inspecciones', v.id).puntoActual!;
    await v.operar({ tipo: 'resultado', puntoPlan: primero, resolucion: { estado: 'pendiente', motivo: 'Está mojado' } });
    expect(v.almacen.exigir('inspecciones', v.id).puntoActual).not.toBe(primero);
    await v.operar({ tipo: 'ir_a', recinto: null, puntoPlan: primero });
    expect((await v.ver()).proximos[0]).toBe(primero);
  });

  test('no se puede seguir una visita que no empezó, ni una cerrada', async () => {
    const v = await visitaDePrueba();
    const punto = v.punto('PR-02', 'puerta-bano').id;
    const op = { tipo: 'resultado', puntoPlan: punto, resolucion: { estado: 'conforme' } };
    expect(await errorDe(await v.operar(op))).toContain('todavía no empieza');
    expect((await v.subirCuadro(0)).status).toBe(409);
    await v.operar({ tipo: 'iniciar' });
    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    expect(await errorDe(await v.operar(op))).toContain('ya se cerró');
    // Los archivos que quedaron en la cola del celular sí se reciben.
    expect((await v.subirCuadro(1000)).status).toBe(204);
  });
});

describe('hallazgos en la visita', () => {
  const rayada = { tipo: 'hallazgo', puntoPlan: null as string | null, elemento: 'puerta-bano', titulo: 'Puerta rayada', descripcion: 'Una raya larga', partida: 'pintura', severidad: 'leve' };

  test('uno registrado a mano queda confirmado, con su foto pedida', async () => {
    const v = await empezada();
    const punto = v.punto('PR-04', 'puerta-bano');
    await v.operar({ ...rayada, puntoPlan: punto.id });
    const h = v.almacen.exigir('hallazgos', 'HAL-0001');
    expect(h).toMatchObject({ estado: 'confirmado', origen: 'inspector', recinto: 'bano', x: 4350, y: 3000, contraparte: 'CON-02' });
    expect(v.almacen.exigir('plan', punto.id).estado).toBe('hallazgo');
    expect((await v.ver()).inspeccion.ordenes).toMatchObject([{ tipo: 'capturar', hallazgo: 'HAL-0001' }]);
    const otra = await v.operar({ ...rayada, puntoPlan: punto.id });
    expect(await errorDe(otra)).toContain('ya tiene HAL-0001');
    // Otro daño en la misma puerta va sin punto.
    expect((await v.operar(rayada)).status).toBe(200);
    expect(v.almacen.contar('hallazgos', {})).toBe(2);
  });

  test('descartar uno medido fuera de tolerancia no deja el punto conforme', async () => {
    const v = await empezada();
    const { anotarHallazgo, respaldarConLaVisita } = await import('../../src/casos/hallazgos.ts');
    const proponer = (base: string, elemento: string): Hallazgo => {
      const punto = v.punto(base, elemento);
      const h = anotarHallazgo(
        v.puertos,
        v.almacen.exigir('inspecciones', v.id),
        { puntoPlan: punto.id, recinto: 'bano', elemento, titulo: 'x', descripcion: 'x', justificacion: 'x', partida: 'puertas', severidad: 'media', lugar: null, ms: 1 },
        { origen: 'guia', estado: 'propuesto', quien: 'guia' },
      );
      respaldarConLaVisita(v.puertos, h, null, 'guia');
      return h;
    };
    const marco = v.punto('PR-01', 'puerta-bano');
    await v.operar({ tipo: 'medicion', puntoPlan: marco.id, lecturas: lecturas(7) });
    await v.operar({ tipo: 'responder', hallazgo: proponer('PR-01', 'puerta-bano').id, acepta: false, motivo: 'No se nota' });
    expect(v.almacen.exigir('plan', marco.id)).toMatchObject({ estado: 'no_revisado', motivo: expect.stringContaining('fuera de tolerancia') });
    const h = proponer('PR-03', 'puerta-bano');
    await v.operar({ tipo: 'responder', hallazgo: h.id, acepta: false, motivo: null });
    expect(v.almacen.exigir('plan', h.puntoPlan!).estado).toBe('conforme');
    expect(v.almacen.exigir('hallazgos', h.id)).toMatchObject({ estado: 'descartado', motivoDescarte: 'El inspector dijo que no' });

    // Al cerrar, lo que nadie respondió lo decide el responsable.
    const suelto = proponer('PR-02', 'puerta-bano');
    await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: null });
    expect(v.almacen.exigir('hallazgos', suelto.id).estado).toBe('por_confirmar');
  });

  test('con una tarjeta en la foto, la marca se vuelve superficie', async () => {
    const v = await empezada();
    await v.operar(rayada);
    const r = await v.celular.enProyecto('PUT', `${v.aqui}/capturas/foto-000009?ms=100&ancho=4000&alto=3000&hallazgo=HAL-0001`, JPEG, { 'content-type': 'image/jpeg' });
    const captura = ((await r.json()) as { id: string }).id;
    // La tarjeta mide 400 × 252 píxeles: el contorno de 4.000 × 2.520 es cien veces más grande.
    const caja = (x: number, y: number, ancho: number, alto: number) => [{ x, y }, { x: x + ancho, y }, { x: x + ancho, y: y + alto }, { x, y: y + alto }];
    await v.operar({ tipo: 'marca', captura, marca: caja(0, 0, 4000, 2522), tarjeta: caja(10, 10, 400, 252.2) });
    expect(v.almacen.exigir('hallazgos', 'HAL-0001')).toMatchObject({ cantidad: 0.462, unidadCantidad: 'm2', origenCantidad: 'marca' });
  });
});

describe('sin señal', () => {
  test('lo que se hizo desconectado se aplica en orden y una sola vez', async () => {
    const v = await visitaDePrueba();
    // El celular empezó hace cinco minutos y recién ahora encuentra señal.
    const inicio = new Date(v.tiempo.reloj().getTime() - 300_000).toISOString();
    const creado = clave();
    const foto = clave();
    const mandar = (operacion: unknown, ms: number, con = clave()) =>
      v.celular.enProyecto('POST', `${v.aqui}/operaciones`, { clave: con, ms, cuando: new Date(Date.parse(inicio) + ms).toISOString(), operacion });
    await mandar({ tipo: 'iniciar' }, 0);
    expect(v.almacen.exigir('inspecciones', v.id).inicio).toBe(inicio);
    const op = { tipo: 'hallazgo', puntoPlan: null, elemento: 'lavamanos', titulo: 'Llave suelta', descripcion: 'Se mueve', partida: 'gasfiteria', severidad: 'media' };
    const [a, b] = [await mandar(op, 60_000, creado), await mandar(op, 60_000, creado)];
    expect(await a.json()).toEqual(await b.json());
    expect(v.almacen.contar('hallazgos', {})).toBe(1);
    // El celular solo conoce el hallazgo y la foto por la clave que él les puso.
    const subida = await v.celular.enProyecto('PUT', `${v.aqui}/capturas/${foto}?ms=61000&ancho=10&alto=10&hallazgo=${creado}`, JPEG, { 'content-type': 'image/jpeg' });
    expect(await subida.json()).toMatchObject({ hallazgo: 'HAL-0001' });
    expect((await mandar({ tipo: 'pin', hallazgo: creado, lugar: { x: 5000, y: 2100 } }, 62_000)).status).toBe(200);
    expect((await mandar({ tipo: 'nota', texto: 'Falta un perno', hallazgo: creado }, 63_000)).status).toBe(200);
    expect((await mandar({ tipo: 'marca', captura: foto, marca: null, tarjeta: null }, 64_000)).status).toBe(200);
    expect(v.almacen.exigir('hallazgos', 'HAL-0001')).toMatchObject({ x: 5000, y: 2100, ms: 60_000 });
    const tipos = v.almacen.buscar('acciones', { inspeccion: v.id }).map((x: Accion) => x.tipo);
    expect(tipos).toEqual(['iniciar', 'hallazgo', 'captura', 'pin', 'nota', 'marca']);
  });

  test('un pin fuera de la casa se rechaza', async () => {
    const v = await empezada();
    await v.operar({ tipo: 'hallazgo', puntoPlan: null, elemento: 'wc', titulo: 'x', descripcion: 'x', partida: 'gasfiteria', severidad: 'leve' });
    expect((await v.operar({ tipo: 'pin', hallazgo: 'HAL-0001', lugar: { x: -10, y: 0 } })).status).toBe(409);
  });
});

describe('archivos del celular', () => {
  test('se comprueba que sean lo que dicen, y su tamaño', async () => {
    const v = await empezada();
    const subir = (bytes: Uint8Array, tipo: string, camino = 'cuadros/1000') =>
      v.celular.enProyecto('PUT', `${v.aqui}/${camino}`, bytes, { 'content-type': tipo });
    expect((await subir(new TextEncoder().encode('<script>'), 'image/jpeg')).status).toBe(415);
    expect((await subir(JPEG, 'text/html')).status).toBe(415);
    const enorme = new Uint8Array(1_600_000);
    enorme.set(JPEG);
    expect((await subir(enorme, 'image/jpeg')).status).toBe(413);
    expect((await subir(JPEG, 'image/jpeg', 'cuadros/nada')).status).toBe(400);
    expect((await subir(JPEG, 'image/jpeg')).status).toBe(204);
    // Subir dos veces el mismo segundo no lo duplica.
    await subir(JPEG, 'image/jpeg');
    expect(v.almacen.contar('cuadros', {})).toBe(1);
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2]);
    expect((await subir(webm, 'video/webm;codecs=vp8', 'tramos/0?hasta=20000')).status).toBe(204);
    expect((await subir(webm, 'video/webm', 'tramos/5?hasta=5')).status).toBe(400);
    expect(v.almacen.buscar('tramos')).toMatchObject([{ desdeMs: 0, hastaMs: 20_000, tipo: 'video/webm' }]);
    expect(v.archivos.claves().every((k) => k.startsWith(`los-boldos/${v.id}/`))).toBe(true);
  });
});

describe('lo que se dice en voz alta', () => {
  const decir = (...trozos: string[]) => {
    const salida: string[] = [];
    const f = filtroDeHabla((t) => salida.push(t));
    for (const t of trozos) f.recibir(t);
    const todo = f.terminar();
    expect(salida.join('').trim()).toBe(todo);
    return todo;
  };

  test('quita referencias, códigos y formato, aunque lleguen partidos', () => {
    expect(decir('Anotado [TUR-0', '00001]. **Sig', 'amos**.')).toBe('Anotado. Sigamos.');
    expect(decir('Registré HAL-0003 en el baño.')).toBe('Registré en el baño.');
    expect(decir('Punto INS-0001-', '004 listo')).toBe('Punto listo');
    expect(decir('Mide 6,1 mm', ' por metro.')).toBe('Mide 6,1 mm por metro.');
    expect(decir('')).toBe('');
  });

  test('un corchete que no se cierra no deja mudo al agente', () => {
    const largo = 'palabra '.repeat(12);
    expect(decir(`Mira [${largo}`, 'fin')).toContain('palabra');
  });

  test('reconoce una instrucción dicha con otras palabras', () => {
    const instruccion = 'Abre y cierra la ventana completa, y prueba el seguro.';
    expect(yaLoDijo('Ahora abre la ventana completa y prueba el seguro', instruccion)).toBe(true);
    expect(yaLoDijo('Anotado.', instruccion)).toBe(false);
  });
});

describe('repetir una visita', () => {
  test('la sesión nombra los puntos por su lugar, no por su número', async () => {
    const v = await empezada();
    const ducha = v.punto('PR-17', 'ducha');
    await v.subirCuadro(1000);
    const sinSenal = clave();
    await v.operar(
      { tipo: 'hallazgo', puntoPlan: ducha.id, elemento: 'ducha', titulo: 'Sello incompleto', descripcion: 'Falta en la esquina', partida: 'gasfiteria', severidad: 'media' },
      sinSenal,
    );
    // Sin señal, el celular se refiere al hallazgo por la clave que le puso.
    await v.operar({ tipo: 'nota', texto: 'La esquina izquierda', hallazgo: sinSenal });
    await v.celular.enProyecto('PUT', `${v.aqui}/capturas/${clave()}?ms=2000&ancho=10&alto=10&punto=${ducha.id}`, JPEG, { 'content-type': 'image/jpeg' });

    const r = await v.jefe.enProyecto('GET', `${v.aqui}/sesion`);
    const s = (await r.json()) as Sesion;
    expect(s.operaciones.map((o) => o.operacion)).toMatchObject([
      { tipo: 'iniciar' },
      { tipo: 'hallazgo', puntoPlan: 'PR-17@ducha' },
      { tipo: 'nota', hallazgo: 'PR-17@ducha' },
    ]);
    expect(s.capturas).toMatchObject([{ ms: 2000, punto: 'PR-17@ducha' }]);
    expect(JSON.stringify(s)).not.toContain('INS-0001');
    expect(JSON.stringify(s)).not.toContain('HAL-0001');
    const foto = await v.jefe.enProyecto('GET', `${v.aqui}/archivos/${s.cuadros[0]!.archivo}`);
    expect(new Uint8Array(await foto.arrayBuffer())).toEqual(JPEG);
  });

  test('un turno puede decir en qué segundo fue, pero no en el futuro', async () => {
    const v = await empezada(modeloDePrueba({ texto: 'Hola.' }, { texto: 'Sigamos.' }));
    const decir = (ms?: number) =>
      v.celular.enProyecto('POST', `${v.aqui}/turno`, { texto: 'hola', clave: clave(), ms });
    await (await decir(12_000)).text();
    await (await decir(3_600_000)).text();
    const dichos = v.almacen.buscar('turnos', { inspeccion: v.id, quien: 'inspector' });
    expect(dichos.map((t) => t.ms)).toEqual([12_000, 30_000]);
  });
});

test('revocar el enlace corta la voz aunque su código siga firmado', async () => {
  const v = await empezada(modeloDePrueba({ texto: 'Hola.' }));
  const voz = await v.conversar();
  const hablar = () => voz.mandar([{ role: 'user', content: 'hola' }]);
  const antes = await hablar();
  expect(antes.status).toBe(200);
  await antes.text();
  const [enlace] = v.almacen.buscar('enlaces');
  expect((await v.jefe.enProyecto('POST', `/enlaces/${enlace!.id}/revocar`)).ok).toBe(true);
  expect((await hablar()).status).toBe(403);
});
