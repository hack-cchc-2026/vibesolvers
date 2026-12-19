import { describe, expect, test } from 'vitest';
import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { Operacion } from '../../src/casos/operaciones.ts';
import { type Pendiente, porQueNo, verConPendientes } from '../../web/inspeccion/copia.ts';
import { enReparacion } from '../apoyo/reinspeccion.ts';
import { clave, JPEG, lecturas, programada, visitaDePrueba } from '../apoyo/visita.ts';

const CUANDO = '2026-12-19T15:00:00.000Z';

/** Quita lo que solo el servidor puede saber: números definitivos, horas y quién fue. */
function comparable(e: EstadoVisita) {
  const nombres = new Map<string, string>();
  const anotar = (filas: { id: string }[], tipo: string) =>
    filas.forEach((f, i) => nombres.set(f.id, `${tipo}${i}`));
  anotar([...e.hallazgos].sort((a, b) => a.titulo.localeCompare(b.titulo)), 'hallazgo');
  anotar(e.mediciones, 'medicion');
  anotar(e.capturas, 'captura');
  anotar(e.inspeccion.ordenes, 'orden');
  const limpiar = (valor: unknown): unknown => {
    if (typeof valor === 'string') return nombres.get(valor) ?? valor;
    if (Array.isArray(valor)) return valor.map(limpiar);
    if (valor === null || typeof valor !== 'object') return valor;
    return Object.fromEntries(
      Object.entries(valor)
        .filter(([k]) => !['cuando', 'creado', 'actualizado', 'inicio', 'fin', 'clave', 'contraparte'].includes(k))
        .map(([k, v]) => [k, limpiar(v)]),
    );
  };
  const { inspeccion, plan, cobertura, proximos, hallazgos, mediciones, capturas } = e;
  return limpiar({
    inspeccion,
    plan,
    cobertura,
    proximos,
    hallazgos: [...hallazgos].sort((a, b) => a.titulo.localeCompare(b.titulo)),
    mediciones,
    capturas,
  });
}

/** Sube la cola en orden, como la sube el celular cuando vuelve la señal. */
async function subir({ celular, aqui }: Pick<Awaited<ReturnType<typeof programada>>, 'celular' | 'aqui'>, cola: Pendiente[]) {
  for (const { clave, ms, cuando, ...x } of cola) {
    const { puntoPlan: punto, hallazgo, orden } = x.clase === 'captura' ? x.foto : ({} as Record<string, null>);
    const de = Object.entries({ punto, hallazgo, orden }).flatMap(([k, valor]) => (valor ? [[k, valor]] : []));
    const consulta = new URLSearchParams([['ms', String(ms)], ['ancho', '100'], ['alto', '100'], ...de]);
    const r =
      x.clase === 'captura'
        ? await celular.enProyecto('PUT', `${aqui}/capturas/${clave}?${consulta}`, JPEG, { 'content-type': 'image/jpeg' })
        : await celular.enProyecto('POST', `${aqui}/operaciones`, { clave, ms, cuando, operacion: x.operacion });
    expect(r.status, await r.clone().text()).toBe(200);
  }
}

describe('la copia del celular', () => {
  test('sin señal llega a lo mismo que el servidor cuando la cola sube', async () => {
    const v = await visitaDePrueba();
    const base = await v.ver();
    const punto = (id: string, elemento: string) => v.punto(id, elemento).id;
    const registrado = clave();
    const foto = clave();
    const pasos: (Operacion | 'foto')[] = [
      { tipo: 'iniciar' },
      { tipo: 'ir_a', recinto: 'bano', puntoPlan: null },
      { tipo: 'medicion', puntoPlan: punto('PR-01', 'puerta-bano'), lecturas: lecturas(7), giro: 176 },
      {
        tipo: 'hallazgo',
        puntoPlan: punto('PR-01', 'puerta-bano'),
        elemento: 'puerta-bano',
        titulo: 'Marco desaplomado',
        descripcion: 'El marco está inclinado',
        partida: 'puertas',
        severidad: 'media',
      },
      'foto',
      { tipo: 'marca', captura: foto, marca: [{ x: 1, y: 1 }, { x: 90, y: 1 }, { x: 90, y: 90 }], tarjeta: null },
      { tipo: 'pin', hallazgo: registrado, lugar: { x: 4400, y: 2900 } },
      { tipo: 'resto_conforme', recinto: 'bano' },
      { tipo: 'ir_a', recinto: 'estar', puntoPlan: null },
      { tipo: 'cerrar', aunqueFalte: true, motivo: 'Se acabó el tiempo' },
    ];
    const cola = pasos.map((paso, i): Pendiente => {
      const sobre = {
        clave: paso === 'foto' ? foto : paso.tipo === 'hallazgo' ? registrado : clave(),
        ms: i * 10_000,
        cuando: CUANDO,
      };
      return paso === 'foto'
        ? { ...sobre, clase: 'captura', foto: { ancho: 100, alto: 100, puntoPlan: null, hallazgo: registrado, orden: null } }
        : { ...sobre, clase: 'operacion', operacion: paso };
    });

    const local = verConPendientes(base, cola, v.tiempo.reloj);
    expect(local.inspeccion.estado).toBe('cerrada');
    expect(local.hallazgos).toMatchObject([{ titulo: 'Marco desaplomado', x: 4400, y: 2900 }]);
    expect(local.capturas).toMatchObject([{ clave: `sin-subir:${foto}`, hallazgo: local.hallazgos[0]!.id }]);

    await subir(v, cola);
    const servidor = await v.ver();
    expect(comparable(local)).toEqual(comparable(servidor));
    // Lo que el servidor ya tiene no se vuelve a aplicar, aunque siga en la cola.
    expect(verConPendientes(servidor, cola, v.tiempo.reloj)).toBe(servidor);
  });

  test('en una reinspección también: lo medido, cómo quedó cada reparación y sus fotos', async () => {
    const v = await enReparacion({
      ademas: async (x) => {
        const puntoPlan = x.punto('PR-01', 'puerta-bano').id;
        await x.operar({ tipo: 'medicion', puntoPlan, lecturas: lecturas(7), giro: 176 });
        const marco = { elemento: 'puerta-bano', titulo: 'Marco desaplomado', descripcion: 'Está inclinado' };
        await x.operar({ tipo: 'hallazgo', puntoPlan, ...marco, partida: 'puertas', severidad: 'media' });
      },
    });
    await v.reparan('HAL-0001', 'HAL-0003');
    const visita = await programada(v, v.jefe, 'casa-12');
    const base = await visita.ver();
    const punto = (hallazgo: string) => base.plan.find((x) => x.reparacion === hallazgo)!.id;
    const sobre = (n: number, conClave = clave()) => ({ clave: conClave, ms: n * 10_000, cuando: CUANDO });
    const sigueMal = clave();
    const operaciones: [string, Operacion][] = [
      [clave(), { tipo: 'iniciar' }],
      [clave(), { tipo: 'medicion', puntoPlan: punto('HAL-0003'), lecturas: lecturas(5), giro: 176 }],
      [sigueMal, { tipo: 'resultado', puntoPlan: punto('HAL-0003'), resolucion: { estado: 'hallazgo', motivo: 'Sigue chueco' } }],
      [clave(), { tipo: 'resultado', puntoPlan: punto('HAL-0001'), resolucion: { estado: 'conforme' } }],
    ];
    const foto = { ancho: 100, alto: 100, puntoPlan: punto('HAL-0003'), hallazgo: 'HAL-0003', orden: `ORD-${sigueMal}` };
    const cola: Pendiente[] = [
      ...operaciones.map(([c, operacion], i): Pendiente => ({ ...sobre(i, c), clase: 'operacion', operacion })),
      { ...sobre(5), clase: 'captura', foto },
    ];

    const local = verConPendientes(base, cola, v.tiempo.reloj);
    expect(local.cobertura).toMatchObject({ conformes: 1, hallazgos: 1, pendientes: 0 });
    expect(local.capturas).toMatchObject([{ hallazgo: 'HAL-0003', etapa: 'despues' }]);
    // Falta la foto de la otra, que se pide al anotar cómo quedó.
    expect(local.inspeccion.ordenes).toMatchObject([{ tipo: 'capturar', hallazgo: 'HAL-0001', de: 'celular' }]);
    // Las reparaciones no son hallazgos de esta visita, aunque el celular las tenga a mano.
    expect(local.hallazgos).toEqual([]);
    expect(local.reparaciones).toEqual(base.reparaciones);

    await subir(visita, cola);
    expect(comparable(local)).toEqual(comparable(await visita.ver()));
  });

  test('lo que se hace sobre algo recién creado se entiende antes y después de subir', async () => {
    const v = await visitaDePrueba();
    await v.operar({ tipo: 'iniciar' });
    const registrado = clave();
    const alta: Operacion = {
      tipo: 'hallazgo',
      puntoPlan: null,
      elemento: 'puerta-bano',
      titulo: 'Puerta rayada',
      descripcion: 'Una raya larga',
      partida: 'pintura',
      severidad: 'leve',
    };
    const pin: Pendiente = {
      clase: 'operacion',
      clave: clave(),
      ms: 2000,
      cuando: CUANDO,
      operacion: { tipo: 'pin', hallazgo: registrado, lugar: { x: 4400, y: 2900 } },
    };
    const antes = verConPendientes(
      await v.ver(),
      [{ clase: 'operacion', clave: registrado, ms: 1000, cuando: CUANDO, operacion: alta }, pin],
      v.tiempo.reloj,
    );
    expect(antes.hallazgos[0]).toMatchObject({ x: 4400 });
    await v.operar({ ...alta }, registrado);
    const despues = verConPendientes(await v.ver(), [pin], v.tiempo.reloj);
    expect(despues.hallazgos).toMatchObject([{ id: 'HAL-0001', x: 4400 }]);
    // La foto que falta es la misma en los dos lados: si no, el celular la pediría dos veces.
    expect(antes.inspeccion.ordenes).toMatchObject([{ tipo: 'capturar', de: 'celular' }]);
    expect(despues.inspeccion.ordenes.map((o) => o.id)).toEqual(antes.inspeccion.ordenes.map((o) => o.id));
  });

  test('dice por qué no se puede, sin preguntar al servidor', async () => {
    const v = await visitaDePrueba();
    await v.operar({ tipo: 'iniciar' });
    const vista = await v.ver();
    const probar = (operacion: Operacion) =>
      porQueNo(vista, { clase: 'operacion', clave: clave(), ms: 1, cuando: CUANDO, operacion }, v.tiempo.reloj);
    const medible = v.punto('PR-01', 'puerta-bano').id;
    expect(probar({ tipo: 'resultado', puntoPlan: medible, resolucion: { estado: 'conforme' } })).toContain('se mide');
    expect(probar({ tipo: 'resultado', puntoPlan: medible, resolucion: { estado: 'pendiente', motivo: null } })).toBeNull();
    // Preguntar no cambia nada.
    expect(vista.plan.find((x) => x.id === medible)!.aplazado).toBe(false);
  });
});
