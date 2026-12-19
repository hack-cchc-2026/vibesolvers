import { describe, expect, it } from 'vitest';
import { avisar, avisarFallo, resolverAvisosDe } from '../../src/casos/avisos.ts';
import { proponerCampos, resolverCampo, resolverPendientes } from '../../src/casos/desenlaces.ts';
import { mundoDePrueba } from '../apoyo/mundo.ts';

const HAL = { hallazgo: 'HAL-0001' };

describe('desenlace por campo', () => {
  const conPropuesta = () => {
    const { puertos: p, almacen } = mundoDePrueba();
    proponerCampos(p, HAL, 'DEC-000001', { partida: 'pintura', severidad: 'media', cantidad: 2 }, 'guia');
    const ver = () =>
      Object.fromEntries(
        almacen.buscar('desenlaces', HAL).map((d) => [d.campo, [d.propuesto, d.final, d.resultado, d.quien]]),
      );
    return { p, almacen, ver };
  };

  it('parte pendiente y distingue lo confirmado de lo corregido', () => {
    const { p, ver } = conPropuesta();
    expect(ver().partida).toEqual(['pintura', null, 'pendiente', null]);
    resolverCampo(p, HAL, 'partida', 'yeso', 'PER-0001', 'es la base, no la pintura');
    resolverCampo(p, HAL, 'cantidad', 2, 'PER-0001');
    resolverPendientes(p, HAL, 'confirmado', 'PER-0001');
    expect(ver()).toEqual({
      partida: ['pintura', 'yeso', 'corregido', 'PER-0001'],
      severidad: ['media', 'media', 'confirmado', 'PER-0001'],
      cantidad: ['2', '2', 'confirmado', 'PER-0001'],
    });
  });

  it('aprobar no pisa lo que ya se había corregido, pero una corrección posterior sí cambia lo aprobado', () => {
    const { p, ver } = conPropuesta();
    resolverPendientes(p, HAL, 'confirmado', 'PER-0001');
    resolverCampo(p, HAL, 'severidad', 'grave', 'PER-0002');
    expect(ver().severidad).toEqual(['media', 'grave', 'corregido', 'PER-0002']);
  });

  it('si el agente cambia su propuesta, la primera queda corregida', () => {
    const { p, almacen } = conPropuesta();
    proponerCampos(p, HAL, 'DEC-000002', { partida: 'yeso', severidad: 'media' }, 'guia');
    const filas = almacen.buscar('desenlaces', { ...HAL, campo: 'partida' });
    expect(filas.map((d) => [d.decision, d.propuesto, d.resultado])).toEqual([
      ['DEC-000001', 'pintura', 'corregido'],
      ['DEC-000002', 'yeso', 'pendiente'],
    ]);
    expect(almacen.contar('desenlaces', { ...HAL, campo: 'severidad' })).toBe(1);
  });

  it('editar algo que no propuso un agente no inventa un desenlace', () => {
    const { p, almacen } = conPropuesta();
    resolverCampo(p, HAL, 'titulo', 'Otro título', 'PER-0001');
    expect(almacen.contar('desenlaces', { campo: 'titulo' })).toBe(0);
  });

  it('descartar el hallazgo descarta lo pendiente y guarda el motivo', () => {
    const { p, almacen } = conPropuesta();
    resolverPendientes(p, HAL, 'descartado', 'PER-0001', 'era suciedad');
    const filas = almacen.buscar('desenlaces', HAL);
    expect(filas.every((d) => d.resultado === 'descartado' && d.motivo === 'era suciedad')).toBe(true);
  });
});

describe('avisos', () => {
  it('no repite un aviso abierto, y lo cierra cuando ya no hace falta', () => {
    const { puertos: p, almacen } = mundoDePrueba();
    const uno = { tipo: 'sin_respuesta' as const, titulo: 'a', detalle: '', caso: { envio: 'ENV-1' } };
    avisar(p, uno);
    avisar(p, { ...uno, detalle: 'segunda vez' });
    avisar(p, { ...uno, caso: { envio: 'ENV-2' } });
    expect(almacen.buscar('avisos').map((a) => a.detalle)).toEqual(['segunda vez', '']);
    resolverAvisosDe(p, { envio: 'ENV-1' }, ['sin_respuesta'], 'sistema', 'respondió');
    expect(almacen.buscar('avisos', { resuelto: null }).map((a) => a.caso.envio)).toEqual(['ENV-2']);
    avisar(p, uno);
    expect(almacen.contar('avisos')).toBe(3);
  });

  it('la falta de una clave se avisa una sola vez, sea cual sea el caso', () => {
    const { puertos: p, almacen } = mundoDePrueba();
    for (const inspeccion of ['INS-0001', 'INS-0002']) {
      avisarFallo(p, { error: 'sin clave', falta: 'A4' }, 'No se pudo revisar', { inspeccion });
      avisarFallo(p, { error: 'falló', falta: null }, 'No se pudo revisar', { inspeccion });
    }
    expect(almacen.contar('avisos', { tipo: 'falta_acceso' })).toBe(1);
    expect(almacen.contar('avisos', { tipo: 'agente_fallo' })).toBe(2);
  });
});
