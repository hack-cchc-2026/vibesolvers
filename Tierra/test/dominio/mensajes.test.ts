import { describe, expect, test } from 'vitest';
import { asociar, reparoDeTexto, soloLoNuevo } from '../../src/dominio/mensajes.ts';
import type { Envio } from '../../src/dominio/tipos.ts';

describe('de qué caso es un mensaje', () => {
  const envio = (id: string, contraparte: string, unidad: string, contacto: string | null): Envio => ({
    id,
    contraparte,
    unidad,
    codigo: `T-${id.slice(-5)}`,
    expediente: 'EXP-0001',
    hallazgos: [],
    canal: 'correo',
    estado: 'enviado',
    insistencias: 0,
    aclaraciones: 0,
    ultimoContacto: contacto,
    documento: null,
    propuesta: null,
    propuestas: 0,
    creado: '2026-12-21T13:00:00.000Z',
  });
  const ENVIOS = [
    envio('ENV-AAAAA', 'CON-01', 'casa-12', '2026-12-21T13:00:00.000Z'),
    envio('ENV-BBBBB', 'CON-01', 'casa-07', '2026-12-22T13:00:00.000Z'),
    envio('ENV-CCCCC', 'CON-02', 'casa-12', '2026-12-21T13:00:00.000Z'),
    envio('ENV-DDDDD', 'CON-01', 'casa-03', null),
  ];
  const UNIDADES = [
    { id: 'casa-12', nombre: 'Casa 12' },
    { id: 'casa-07', nombre: 'Casa 7' },
    { id: 'casa-03', nombre: 'Casa 3' },
  ];
  const MANDADOS = [{ envio: 'ENV-AAAAA', externo: '<nuestro-1@obra.cl>' }];
  type Llego = Parameters<typeof asociar>[0];
  const llego: Llego = { codigo: null, enRespuestaA: [], asunto: null, texto: 'ok' };
  const de = (m: Partial<Llego>, quienes = ['CON-01']) => {
    const { envio: e, motivo } = asociar({ ...llego, ...m }, quienes, ENVIOS, MANDADOS, UNIDADES);
    return [e?.id ?? null, motivo];
  };

  test('el hilo manda sobre el código', () => {
    expect(de({ enRespuestaA: ['NUESTRO-1@obra.cl'], codigo: 'T-BBBBB' })).toEqual(['ENV-AAAAA', null]);
  });

  test('sin pista, la unidad que nombra; si no, el último caso en que se le escribió', () => {
    expect(de({ texto: 'lo de la casa 12 va el jueves' })).toEqual(['ENV-AAAAA', null]);
    expect(de({ texto: 'lo de la CASA  7 va el jueves' })).toEqual(['ENV-BBBBB', null]);
    expect(de({ texto: 'vamos el jueves' })).toEqual(['ENV-BBBBB', null]);
    // «Casa 1» no es «Casa 12», y un caso al que nunca se le escribió no se adivina.
    expect(de({ texto: 'en la casa 1 y la casa 3' })).toEqual(['ENV-BBBBB', null]);
  });

  test('quien no está registrado, o no tiene ese caso, no entra', () => {
    expect(de({ codigo: 'T-AAAAA' }, [])[1]).toContain('dirección que no está registrada');
    expect(de({}, [])).toEqual([null, 'No se sabe de quién es ni de qué caso']);
    expect(de({ codigo: 'T-CCCCC' })).toEqual(['ENV-CCCCC', 'Trae el código de un caso que tiene otra empresa']);
    expect(de({}, ['CON-03'])).toEqual([null, 'No tiene ningún caso enviado']);
  });

  test('un mismo teléfono puede atender por dos empresas', () => {
    expect(de({ codigo: 'T-CCCCC' }, ['CON-01', 'CON-02'])).toEqual(['ENV-CCCCC', null]);
  });
});

describe('lo nuevo de un correo', () => {
  test.each([
    ['Gmail', 'Vamos el jueves.\n\nEl lun, 21 dic 2026 a las 10:02, Tierra (<casos@obra.cl>) escribió:\n\n> Hola'],
    ['Gmail en dos líneas', 'Vamos el jueves.\n\nEl lun, 21 dic 2026 a las 10:02, Tierra\n<casos@obra.cl> escribió:\n> Hola'],
    ['Gmail en inglés', 'Vamos el jueves.\n\nOn Mon, Dec 21, 2026 at 10:02 AM Tierra <casos@obra.cl> wrote:\n> Hola'],
    ['Outlook', 'Vamos el jueves.\n\nDe: Tierra <casos@obra.cl>\nEnviado: lunes, 21 de diciembre\nHola'],
    ['Outlook con raya', 'Vamos el jueves.\n\n________________________________\nDe: Tierra\nHola'],
    ['reenviado', 'Vamos el jueves.\n\n-----Mensaje original-----\nHola'],
  ])('quita lo copiado abajo: %s', (_, texto) => expect(soloLoNuevo(texto)).toBe('Vamos el jueves.'));

  test('si contestó entre las líneas citadas, se lee todo', () => {
    const texto = 'Abajo va.\n\nEl lun, 21 dic, Tierra escribió:\n> 1. Mancha\nVamos el jueves\n> 2. Llave\nEl viernes';
    expect(soloLoNuevo(texto)).toBe(texto);
  });

  test('no corta un texto normal', () => {
    expect(soloLoNuevo('  El jueves vamos. De: 9 a 13.  ')).toBe('El jueves vamos. De: 9 a 13.');
    // Si arriba no hay nada, es mejor leer de más que quedarse sin nada.
    expect(soloLoNuevo('El lun, 21 dic, Tierra escribió:\n> Hola')).toContain('Hola');
  });
});

describe('lo que puede decir un mensaje nuestro', () => {
  test.each([
    ['  ', 'vacío'],
    ['Miren https://otro.test', 'enlace'],
    ['Entren a www.otro.test', 'enlace'],
    ['Falta el HAL-0003', 'código interno'],
    ['Son $50.000', 'plata'],
    ['x'.repeat(1300), 'caben 1200'],
  ])('%s', (texto, motivo) => expect(reparoDeTexto(texto, false)).toContain(motivo));

  test('lo demás pasa, y los montos también si el responsable lo decidió', () => {
    expect(reparoDeTexto('El punto 2 va el jueves 24 a las 9:00.', false)).toBeNull();
    expect(reparoDeTexto('Son $50.000', true)).toBeNull();
  });
});
