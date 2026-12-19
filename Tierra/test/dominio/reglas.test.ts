import { describe, expect, test } from 'vitest';
import { CONTRAPARTES_DEMO } from '../../src/datos/proyecto.ts';
import { proponerFechas, revisarCalendario } from '../../src/dominio/calendario.ts';
import { bloqueos, estadoUnidad, puedeQuedarApta } from '../../src/dominio/cierre.ts';
import {
  canalesDe,
  codigoEn,
  contrapartePara,
  normalizarCorreo,
  normalizarTelefono,
} from '../../src/dominio/contrapartes.ts';
import { cantidadAReparar, cantidadPosible, estimar, llevaMontos, unitarioVigente } from '../../src/dominio/costos.ts';
import { cambiarEstado, motivosDeRevision, ordenarHallazgos, pareceElMismo } from '../../src/dominio/hallazgos.ts';
import { resumirPorRegla } from '../../src/dominio/informe.ts';
import { siguienteInsistencia, vence } from '../../src/dominio/insistencia.ts';
import { convieneMirar, enLotes, MUESTREO, muestrearCuadros } from '../../src/dominio/muestreo.ts';
import { bloquea, plazoObjetivo } from '../../src/dominio/prioridad.ts';
import {
  diaDe,
  diaEnPalabras,
  enChile,
  esDia,
  esHabil,
  habilDesde,
  minutoSegundo,
  sumarHabiles,
  sumarHorasHabiles,
} from '../../src/dominio/tiempo.ts';
import type {
  Compromiso,
  Contraparte,
  Cuadro,
  EstadoHallazgo,
  EstadoInspeccion,
  FilaCosto,
  Partida,
  Plazos,
  PuntoRevision,
} from '../../src/dominio/tipos.ts';

const PLAZOS: Plazos = {
  respuestaHoras: 24,
  maximoInsistencias: 2,
  soloHorarioHabil: true,
  reparacionDias: { grave: 3, media: 7, leve: 15 },
};

describe('estados de un hallazgo', () => {
  test('el camino completo, de la propuesta al cierre', () => {
    let estado: EstadoHallazgo = 'por_confirmar';
    for (const accion of ['confirmar', 'enviar', 'comprometer', 'comprometer', 'informar_reparacion', 'aprobar_reparacion'] as const) {
      estado = cambiarEstado(estado, accion)!;
    }
    expect(estado).toBe('cerrado');
    expect(cambiarEstado('cerrado', 'reabrir')).toBe('enviado');
  });

  test('no se salta pasos', () => {
    expect(cambiarEstado('por_confirmar', 'enviar')).toBeNull();
    expect(cambiarEstado('enviado', 'aprobar_reparacion')).toBeNull();
    expect(cambiarEstado('descartado', 'enviar')).toBeNull();
    expect(cambiarEstado('cerrado', 'comprometer')).toBeNull();
  });

  test('un rechazo lo resuelve el responsable', () => {
    expect(cambiarEstado('rechazado', 'insistir')).toBe('enviado');
    expect(cambiarEstado('rechazado', 'reasignar')).toBe('confirmado');
    expect(cambiarEstado('rechazado', 'comprometer')).toBe('comprometido');
    expect(cambiarEstado('cerrado', 'comprometer')).toBeNull();
  });

  test('ordena primero lo que bloquea y luego por severidad', () => {
    const lista = [
      { id: 'HAL-0001', severidad: 'leve', bloqueaEntrega: false },
      { id: 'HAL-0003', severidad: 'grave', bloqueaEntrega: true },
      { id: 'HAL-0002', severidad: 'media', bloqueaEntrega: true },
      { id: 'HAL-0004', severidad: 'media', bloqueaEntrega: false },
    ] as const;
    expect(ordenarHallazgos([...lista]).map((h) => h.id)).toEqual(['HAL-0003', 'HAL-0002', 'HAL-0004', 'HAL-0001']);
  });

  test('marca lo que el responsable tiene que mirar', () => {
    const limpio = {
      hallazgo: { contraparte: 'CON-01', cantidad: 1, origen: 'guia', origenCantidad: 'marca' },
      evidencias: 1,
      ubicado: true,
      confianza: 'alta',
      sinPrecio: false,
      medicionNoConcluyente: false,
    } as const;
    expect(motivosDeRevision(limpio)).toEqual([]);
    expect(
      motivosDeRevision({ ...limpio, evidencias: 0, confianza: 'baja', sinPrecio: true, hallazgo: { ...limpio.hallazgo, contraparte: null } }),
    ).toHaveLength(4);
  });
});

describe('prioridad y plazos', () => {
  const punto = (bloqueaEntrega: boolean) => ({ bloqueaEntrega }) as PuntoRevision;

  test('lo grave bloquea siempre; lo demás, según el punto', () => {
    expect(bloquea('grave', null)).toBe(true);
    expect(bloquea('media', punto(true))).toBe(true);
    expect(bloquea('media', punto(false))).toBe(false);
    expect(bloquea('leve', punto(true))).toBe(false);
  });

  test('el plazo cuenta días hábiles y no se pasa de la entrega si bloquea', () => {
    expect(plazoObjetivo('grave', true, '2026-12-19', null, PLAZOS)).toBe('2026-12-23');
    expect(plazoObjetivo('media', true, '2026-12-19', '2026-12-24', PLAZOS)).toBe('2026-12-24');
    expect(plazoObjetivo('media', false, '2026-12-19', '2026-12-24', PLAZOS)).toBe('2026-12-30');
    // Una entrega que ya pasó no sirve como plazo.
    expect(plazoObjetivo('grave', true, '2026-12-19', '2026-12-10', PLAZOS)).toBe('2026-12-23');
  });
});

describe('tiempo en Chile', () => {
  test('el día es el de Santiago, no el de UTC', () => {
    expect(diaDe(new Date('2026-12-20T01:30:00Z'))).toBe('2026-12-19');
    expect(enChile(new Date('2026-12-19T15:05:09Z'))).toEqual({ dia: '2026-12-19', hora: 12, minuto: 5, segundo: 9 });
    // En invierno el desfase es otro.
    expect(enChile(new Date('2026-07-01T15:00:00Z')).hora).toBe(11);
  });

  test('valida fechas de verdad', () => {
    expect(esDia('2026-12-31')).toBe(true);
    expect(esDia('2026-02-30')).toBe(false);
    expect(esDia('31-12-2026')).toBe(false);
    expect(esDia('2026-13-01')).toBe(false);
  });

  test('salta fines de semana y feriados', () => {
    expect(esHabil('2026-12-19')).toBe(false); // sábado
    expect(esHabil('2026-12-25')).toBe(false); // Navidad
    expect(habilDesde('2026-12-25')).toBe('2026-12-28');
    expect(sumarHabiles('2026-12-24', 1)).toBe('2026-12-28');
    expect(sumarHabiles('2026-12-21', 0)).toBe('2026-12-21');
  });

  test('suma horas hábiles cruzando noches y fines de semana', () => {
    const viernes17 = new Date('2026-12-18T20:00:00Z'); // 17:00 en Santiago
    expect(sumarHorasHabiles(viernes17, 1).toISOString()).toBe('2026-12-18T21:00:00.000Z');
    expect(sumarHorasHabiles(viernes17, 2).toISOString()).toBe('2026-12-21T13:00:00.000Z');
    const domingo = new Date('2026-12-20T15:00:00Z');
    expect(sumarHorasHabiles(domingo, 9).toISOString()).toBe('2026-12-21T21:00:00.000Z');
  });

  test('se lee como habla la gente', () => {
    expect(diaEnPalabras('2026-12-21')).toBe('lunes 21 de diciembre');
    expect(minutoSegundo(125_400)).toBe('2:05');
    expect(minutoSegundo(-3)).toBe('0:00');
  });
});

describe('costos', () => {
  const fila: FilaCosto = {
    id: 'REP-01',
    reparacion: 'Repintar',
    partida: 'pintura',
    unidad: 'm2',
    unitario: 5000,
    minimo: 4000,
    maximo: 7000,
    cantidadTipica: 3,
    nota: null,
    fuente: { nombre: 'prueba', codigos: [], region: 'RM', ufValor: 1, ufFecha: '2026-12-19' },
  };
  const paga = { pagaReparaciones: true };

  test('la cuenta es cantidad por unitario, y queda escrita', () => {
    const c = estimar(paga, { cantidad: 2.5 }, fila);
    expect(c).toMatchObject({ estado: 'calculada', total: 12_500, minimo: 10_000, maximo: 17_500 });
    expect(c.detalle).toBe('2,5 m² × $5.000 = $12.500');
  });

  test('sin medida usa la cantidad habitual; sin fila o sin cantidad no inventa', () => {
    expect(estimar(paga, { cantidad: null }, fila).total).toBe(15_000);
    expect(estimar(paga, { cantidad: 2 }, null)).toMatchObject({ estado: 'sin_precio', total: null });
    expect(estimar(paga, { cantidad: 0 }, fila)).toMatchObject({ estado: 'sin_precio', total: null });
    expect(estimar({ pagaReparaciones: false }, { cantidad: 2 }, fila)).toMatchObject({ estado: 'no_corresponde', total: null });
  });

  test('cuánto se repara: manda lo decidido, después la marca si pasa de lo habitual', () => {
    const sin = { cantidad: null, unidadCantidad: null, origenCantidad: null };
    const tipica = { cantidad: 3, unidadCantidad: 'm2', origenCantidad: 'tipica' };
    expect(cantidadAReparar(sin, null, fila)).toEqual(tipica);
    expect(cantidadAReparar(sin, 0.2, fila)).toEqual(tipica);
    expect(cantidadAReparar(sin, 4.5, fila)).toEqual({ cantidad: 4.5, unidadCantidad: 'm2', origenCantidad: 'marca' });
    const decidida = { cantidad: 6, unidadCantidad: 'm2', origenCantidad: 'responsable' } as const;
    expect(cantidadAReparar(decidida, 4.5, fila)).toEqual(decidida);
    // Si cambia la reparación y con ella la unidad, los metros cuadrados de antes ya no sirven.
    expect(cantidadAReparar(decidida, 4.5, { ...fila, unidad: 'u', cantidadTipica: 1 })).toMatchObject({ cantidad: 1, origenCantidad: 'tipica' });
    // Una cantidad habitual que quedó de antes no le gana a la marca.
    expect(cantidadAReparar({ ...decidida, origenCantidad: 'tipica' }, 4.5, fila)).toMatchObject({ cantidad: 4.5 });
  });

  test('una cantidad que no cabe en el recinto no se multiplica', () => {
    // Un baño de 2 × 1,5 m: 7 m de muros, 16,45 m² de muros y 6 m² entre piso y cielo.
    const bano = { alturaMm: 2350, poligono: [[0, 0], [2000, 0], [2000, 1500], [0, 1500]].map(([x, y]) => ({ x: x!, y: y! })) };
    expect([22, 23, 0, -1, Number.NaN].map((n) => cantidadPosible(n, 'm2', bano))).toEqual([true, false, false, false, false]);
    expect([14, 15].map((n) => cantidadPosible(n, 'm', bano))).toEqual([true, false]);
    expect([1, 10, 11, 1.5].map((n) => cantidadPosible(n, 'u', bano))).toEqual([true, true, false, false]);
  });

  test('lo que de verdad costó corrige la base', () => {
    const con = (...valores: number[]) => ({
      ...fila,
      reales: valores.map((unitario, i) => ({ hallazgo: `HAL-${i}`, unitario, cuando: '2026-12-01' })),
    });
    expect(unitarioVigente(con(9000))).toEqual({ unitario: 5000, minimo: 4000, maximo: 9000, segun: 'base' });
    expect(unitarioVigente(con(9000, 8000, 10_000))).toEqual({ unitario: 9000, minimo: 8000, maximo: 10_000, segun: 'reales' });
    expect(estimar(paga, { cantidad: 1 }, con(8000, 8200, 9000, 9400)).detalle).toContain('según reparaciones anteriores');
  });

  test.each([
    ['La reparación cuesta $25.000', true],
    ['son 25 lucas', true],
    ['UF 0,5', true],
    ['0,8 UF', true],
    ['30 mil pesos', true],
    ['Humedad de 0,5 m² en el muro', false],
    ['Vamos el 22 de diciembre a las 10', false],
    ['Casa 12, código T-7KQ2M', false],
  ])('montos en «%s»: %s', (texto, esperado) => {
    expect(llevaMontos(texto)).toBe(esperado);
  });
});

describe('contrapartes', () => {
  test('cada partida tiene un responsable', () => {
    expect(contrapartePara('gasfiteria', CONTRAPARTES_DEMO)?.id).toBe('CON-01');
    expect(contrapartePara('pintura', CONTRAPARTES_DEMO)?.id).toBe('CON-02');
    expect(contrapartePara('puertas', [])).toBeNull();
  });

  test('solo se ofrecen los canales con dirección, partiendo por el preferido', () => {
    const c = { ...CONTRAPARTES_DEMO[0]!, canalPreferido: 'whatsapp' } as Contraparte;
    expect(canalesDe({ ...c, correo: 'a@ejemplo.test', whatsapp: null })).toEqual(['correo']);
    expect(canalesDe({ ...c, correo: 'a@ejemplo.test', whatsapp: '+56911111111' })).toEqual(['whatsapp', 'correo']);
    expect(canalesDe({ ...c, correo: null, whatsapp: null })).toEqual([]);
  });

  test('reconoce el código del caso donde venga', () => {
    expect(codigoEn('RE: Casa 12 [T-7KQ2M]', null)).toBe('T-7KQ2M');
    expect(codigoEn(undefined, 'ok con t-7kq2m, vamos el lunes')).toBe('T-7KQ2M');
    expect(codigoEn('T-10OOI')).toBeNull();
    expect(codigoEn('SECT-7KQ2M')).toBeNull();
  });

  test.each([
    ['whatsapp:+56912345678', '+56912345678'],
    ['9 1234 5678', '+56912345678'],
    ['(+56 9) 1234-5678', '+56912345678'],
    ['12345678', '+56912345678'],
    ['hola', null],
  ])('teléfono %s', (texto, esperado) => {
    expect(normalizarTelefono(texto)).toBe(esperado);
  });

  test('correo con nombre y mayúsculas', () => {
    expect(normalizarCorreo('Ana Soto <Ana@Ejemplo.TEST>')).toBe('ana@ejemplo.test');
    expect(normalizarCorreo('ana arroba ejemplo')).toBeNull();
  });
});

describe('calendario', () => {
  const NOMBRES = { A: 'Gasfitería', B: 'Pintura', C: 'Carpintería' };
  const h = (id: string, recinto: string, partida: Partida) => ({ id, recinto, partida, titulo: id });
  const c = (id: string, hallazgo: string, contraparte: string, fecha: string, bloque: Compromiso['bloque'] = 'dia') =>
    ({ id, hallazgo, contraparte, fecha, bloque, estado: 'vigente', unidad: 'casa-12' }) as const;

  test('pintar antes de que termine el gasfíter es un tope, y se propone el día siguiente', () => {
    const hallazgos = [h('H1', 'bano', 'gasfiteria'), h('H2', 'bano', 'pintura')];
    const compromisos = [c('C1', 'H1', 'A', '2026-12-23'), c('C2', 'H2', 'B', '2026-12-22')];
    const topes = revisarCalendario(compromisos, hallazgos, NOMBRES, null);
    expect(topes).toHaveLength(1);
    expect(topes[0]).toMatchObject({ tipo: 'orden', contraparte: 'B', mover: ['C2'] });
    expect(proponerFechas(topes, compromisos, hallazgos, '2026-12-19')).toMatchObject([
      { contraparte: 'B', desde: '2026-12-22', fecha: '2026-12-24' },
    ]);
  });

  test('dos contrapartes el mismo día: se mueve solo una', () => {
    const hallazgos = [h('H1', 'cocina', 'puertas'), h('H2', 'bano', 'pintura')];
    const compromisos = [c('C1', 'H1', 'C', '2026-12-22'), c('C2', 'H2', 'B', '2026-12-22')];
    const topes = revisarCalendario(compromisos, hallazgos, NOMBRES, null);
    expect(topes).toMatchObject([{ tipo: 'mismo_dia', contraparte: 'B', mover: ['C2'] }]);
    // No se le pide venir antes de lo que ofreció: se corre al siguiente día libre.
    expect(proponerFechas(topes, compromisos, hallazgos, '2026-12-19')[0]).toMatchObject({ contraparte: 'B', fecha: '2026-12-23' });
  });

  test('mañana y tarde no se topan', () => {
    const hallazgos = [h('H1', 'cocina', 'puertas'), h('H2', 'bano', 'pintura')];
    const compromisos = [c('C1', 'H1', 'C', '2026-12-22', 'manana'), c('C2', 'H2', 'B', '2026-12-22', 'tarde')];
    expect(revisarCalendario(compromisos, hallazgos, NOMBRES, null)).toEqual([]);
  });

  test('avisa de feriados y de fechas posteriores a la entrega', () => {
    const hallazgos = [h('H1', 'bano', 'gasfiteria'), h('H2', 'cocina', 'gasfiteria')];
    const compromisos = [c('C1', 'H1', 'A', '2026-12-25'), c('C2', 'H2', 'A', '2026-12-30')];
    const topes = revisarCalendario(compromisos, hallazgos, NOMBRES, '2026-12-29');
    expect(topes.map((t) => t.tipo)).toEqual(['no_habil', 'despues_de_entrega']);
    // Lo que se pasa de la entrega no se mueve solo: lo ve el responsable.
    expect(proponerFechas([topes[1]!], compromisos, hallazgos, '2026-12-19')).toEqual([]);
  });

  test('una contraparte con varios trabajos del mismo tope recibe una sola propuesta', () => {
    const hallazgos = [h('H1', 'bano', 'gasfiteria'), h('H2', 'bano', 'pintura'), h('H3', 'bano', 'ceramica')];
    const compromisos = [c('C1', 'H1', 'A', '2026-12-22'), c('C2', 'H2', 'B', '2026-12-22'), c('C3', 'H3', 'B', '2026-12-22')];
    const topes = revisarCalendario(compromisos, hallazgos, NOMBRES, null);
    expect(topes).toHaveLength(1);
    const propuestas = proponerFechas(topes, compromisos, hallazgos, '2026-12-19');
    expect(propuestas).toHaveLength(1);
    expect(propuestas[0]).toMatchObject({ fecha: '2026-12-23', compromisos: ['C2', 'C3'] });
  });

  test('las propuestas no chocan entre sí ni con lo ya comprometido', () => {
    const hallazgos = [h('H1', 'bano', 'gasfiteria'), h('H2', 'bano', 'pintura'), h('H3', 'bano', 'puertas')];
    const compromisos = [c('C1', 'H1', 'A', '2026-12-22'), c('C2', 'H2', 'B', '2026-12-22'), c('C3', 'H3', 'C', '2026-12-21')];
    const topes = revisarCalendario(compromisos, hallazgos, NOMBRES, null);
    const propuestas = proponerFechas(topes, compromisos, hallazgos, '2026-12-19');
    const nueva = new Map(propuestas.map((p) => [p.contraparte, p.fecha]));
    expect(nueva.get('C')).toBe('2026-12-23');
    expect(nueva.get('B')).toBe('2026-12-24');
    const movidos = compromisos.map((x) => ({ ...x, fecha: nueva.get(x.contraparte) ?? x.fecha }));
    expect(revisarCalendario(movidos, hallazgos, NOMBRES, null)).toEqual([]);
  });

  test('un compromiso reemplazado no cuenta', () => {
    const hallazgos = [h('H1', 'bano', 'gasfiteria'), h('H2', 'bano', 'pintura')];
    const compromisos = [{ ...c('C1', 'H1', 'A', '2026-12-23'), estado: 'reemplazado' as const }, c('C2', 'H2', 'B', '2026-12-22')];
    expect(revisarCalendario(compromisos, hallazgos, NOMBRES, null)).toEqual([]);
  });
});

describe('insistencia', () => {
  const contraparte = { ...CONTRAPARTES_DEMO[0]!, canalPreferido: 'correo', correo: 'a@ejemplo.test', whatsapp: '+56911111111' } as Contraparte;

  test('mismo canal, después el otro, después el responsable', () => {
    const envio = { canal: 'correo', insistencias: 0 } as const;
    expect(siguienteInsistencia(envio, contraparte, PLAZOS)).toEqual({ accion: 'insistir', canal: 'correo', numero: 1 });
    expect(siguienteInsistencia({ ...envio, insistencias: 1 }, contraparte, PLAZOS)).toEqual({ accion: 'insistir', canal: 'whatsapp', numero: 2 });
    expect(siguienteInsistencia({ ...envio, insistencias: 2 }, contraparte, PLAZOS)).toEqual({
      accion: 'escalar',
      motivo: 'No respondió después de insistir 2 veces',
    });
  });

  test('con un solo canal insiste por el mismo', () => {
    expect(siguienteInsistencia({ canal: 'correo', insistencias: 1 }, { ...contraparte, whatsapp: null }, PLAZOS)).toMatchObject({ canal: 'correo' });
  });

  test('el plazo corre en horario hábil, salvo que se apague', () => {
    const sabado = new Date('2026-12-19T15:00:00Z');
    expect(vence(sabado, { ...PLAZOS, respuestaHoras: 1 }).toISOString()).toBe('2026-12-21T13:00:00.000Z');
    expect(vence(sabado, { ...PLAZOS, respuestaHoras: 0.05, soloHorarioHabil: false }).toISOString()).toBe('2026-12-19T15:03:00.000Z');
  });
});

describe('cierre de la unidad', () => {
  const h = (id: string, estado: EstadoHallazgo, bloqueaEntrega = false) => ({ id, titulo: id, estado, bloqueaEntrega });
  const base = { unidad: { apta: null }, inspecciones: [], expedientes: [], hallazgos: [] };
  const visita = (estado: EstadoInspeccion) => ({ id: 'INS-0001', estado });
  const aprobado = { inspecciones: [visita('consolidada')], expedientes: [{ estado: 'aprobado' as const }] };

  test('el estado sale de lo que hay', () => {
    expect(estadoUnidad(base)).toBe('por_inspeccionar');
    expect(estadoUnidad({ ...base, inspecciones: [visita('programada')] })).toBe('por_inspeccionar');
    expect(estadoUnidad({ ...base, inspecciones: [visita('en_curso')] })).toBe('en_inspeccion');
    expect(estadoUnidad({ ...base, inspecciones: [visita('cerrada')] })).toBe('en_revision');
    expect(estadoUnidad({ ...base, ...aprobado, hallazgos: [h('1', 'enviado')] })).toBe('en_reparacion');
    expect(estadoUnidad({ ...base, ...aprobado, hallazgos: [h('1', 'enviado'), h('2', 'por_verificar')] })).toBe('por_reinspeccionar');
    expect(estadoUnidad({ ...base, ...aprobado, hallazgos: [h('1', 'cerrado'), h('2', 'descartado')] })).toBe('por_decidir');
  });

  test('una visita posterior la vuelve a poner en revisión hasta que se procesa y se aprueba lo que encontró', () => {
    const hallazgos = [h('1', 'cerrado')];
    const otra = { ...aprobado, inspecciones: [...aprobado.inspecciones, visita('cerrada')] };
    expect(estadoUnidad({ ...base, ...otra, hallazgos })).toBe('en_revision');
    const conOtroExpediente = { ...aprobado, expedientes: [...aprobado.expedientes, { estado: 'en_revision' as const }] };
    expect(estadoUnidad({ ...base, ...conOtroExpediente, hallazgos })).toBe('en_revision');
  });

  test('un defecto menor no detiene la entrega; uno que bloquea, sí', () => {
    const menor = [h('HAL-0001', 'enviado')];
    expect(puedeQuedarApta({ estado: 'en_reparacion', hallazgos: menor }).puede).toBe(true);
    const grave = [...menor, h('HAL-0002', 'comprometido', true)];
    const r = puedeQuedarApta({ estado: 'en_reparacion', hallazgos: grave });
    expect(r).toEqual({ puede: false, motivo: 'Queda 1 hallazgo que bloquea la entrega: HAL-0002' });
    expect(bloqueos([h('1', 'cerrado', true), h('2', 'descartado', true)])).toEqual([]);
  });

  test('no queda apta sin inspección ni con el expediente sin aprobar', () => {
    expect(puedeQuedarApta({ estado: 'por_inspeccionar', hallazgos: [] }).puede).toBe(false);
    expect(puedeQuedarApta({ estado: 'en_revision', hallazgos: [] }).puede).toBe(false);
    expect(puedeQuedarApta({ estado: 'por_decidir', hallazgos: [] }).puede).toBe(true);
  });
});

describe('cuándo mirar y qué cuadros revisar', () => {
  test('mira si el inspector señala algo o si el punto es de vista', () => {
    expect(convieneMirar('mira esta mancha', null)).toBe(true);
    expect(convieneMirar('¿cómo lo ves aquí?', { metodo: 'medicion' } as PuntoRevision)).toBe(true);
    expect(convieneMirar('listo, cierra bien', { metodo: 'prueba' } as PuntoRevision)).toBe(false);
    expect(convieneMirar('listo', { metodo: 'vista' } as PuntoRevision)).toBe(true);
  });

  const cuadros = (n: number, cambio: (i: number) => number = () => 0): Cuadro[] =>
    Array.from({ length: n }, (_, i) => ({ id: `C${i}`, inspeccion: 'I', ms: i * 1000, clave: '', cambio: cambio(i), recinto: null }));

  test('toma uno cada cuatro segundos, más los cambios de escena y lo que rodea una frase', () => {
    const elegidos = muestrearCuadros(cuadros(12, (i) => (i === 6 ? 0.9 : 0)), [
      { quien: 'inspector', ms: 9100 },
      { quien: 'agente', ms: 3000 },
    ]).map((c) => c.id);
    expect(elegidos).toEqual(['C0', 'C4', 'C6', 'C8', 'C9']);
  });

  test('si son demasiados ralea los periódicos y conserva los que importan', () => {
    const elegidos = muestrearCuadros(cuadros(400, (i) => (i === 399 ? 1 : 0)), [], { ...MUESTREO, maximo: 20 });
    expect(elegidos).toHaveLength(20);
    expect(elegidos.at(-1)!.id).toBe('C399');
    expect(elegidos[10]!.ms).toBeGreaterThan(120_000); // repartidos por toda la sesión
  });

  test('parte en lotes sin perder el último', () => {
    expect(enLotes([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(enLotes([], 2)).toEqual([]);
  });
});

describe('el mismo daño dos veces', () => {
  const a = { puntoPlan: 'INS-0001-004', elemento: 'muros-bano', partida: 'pintura' } as const;
  test.each([
    ['el mismo punto, aunque cambie la especialidad', { ...a, partida: 'gasfiteria' }, true],
    ['el mismo elemento y especialidad, en otro punto', { ...a, puntoPlan: 'INS-0001-005' }, true],
    ['el mismo elemento y otra especialidad, sin punto', { ...a, puntoPlan: null, partida: 'gasfiteria' }, false],
    ['otro lugar', { puntoPlan: null, elemento: 'puerta-bano', partida: 'pintura' }, false],
    ['sin ubicar ninguno de los dos', { puntoPlan: null, elemento: null, partida: 'pintura' }, false],
  ] as const)('%s', (_, b, esperado) => {
    expect(pareceElMismo(a, b)).toBe(esperado);
    expect(pareceElMismo(b, a)).toBe(esperado);
  });

  test('dos sin ubicar no son el mismo', () => {
    const suelto = { puntoPlan: null, elemento: null, partida: 'pintura' } as const;
    expect(pareceElMismo(suelto, suelto)).toBe(false);
  });
});

describe('el resumen que escribe la regla', () => {
  const h = (titulo: string, severidad: 'grave' | 'media' | 'leve', cambios = {}) =>
    ({ titulo, severidad, bloqueaEntrega: severidad === 'grave', estado: 'confirmado', ...cambios }) as const;

  test('cuenta lo que hay, en singular y en plural', () => {
    expect(
      resumirPorRegla({
        unidad: 'Casa 12',
        cobertura: { total: 40, noRevisados: 2, pendientes: 1 },
        hallazgos: [h('Fuga en el lavamanos', 'grave'), h('Puerta rayada', 'leve'), h('Muro manchado', 'leve', { estado: 'por_confirmar' })],
      }),
    ).toBe(
      'Se revisaron 37 de los 40 puntos de Casa 12. Quedaron 3 hallazgos: 1 de severidad grave y 2 de severidad leve. Bloquea la entrega: fuga en el lavamanos. 1 está por confirmar. Quedaron 3 puntos sin revisar.',
    );
    expect(
      resumirPorRegla({ unidad: 'Casa 12', cobertura: { total: 40, noRevisados: 0, pendientes: 0 }, hallazgos: [] }),
    ).toBe('Se revisaron 40 de los 40 puntos de Casa 12. No quedaron hallazgos.');
  });
});
