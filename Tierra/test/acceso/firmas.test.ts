import { describe, expect, test } from 'vitest';
import { abrir, alAzar, firmar, iguales } from '../../src/acceso/firmas.ts';
import { SECRETO } from '../apoyo/mundo.ts';

const manana = new Date(Date.now() + 86_400_000);

describe('firmas', () => {
  test('se abre lo que se firmó, también con tildes', async () => {
    const codigo = await firmar(SECRETO, 'ingreso', { id: 'x', correo: 'a@ejemplo.test', fundar: { proyecto: 'p', nombre: 'Íñigo Ñandú' } }, manana);
    expect(await abrir(SECRETO, 'ingreso', codigo)).toMatchObject({ correo: 'a@ejemplo.test', fundar: { nombre: 'Íñigo Ñandú' } });
    expect(codigo).toMatch(/^[\w.-]+$/);
  });

  test('no sirve si lo tocaron, venció, es de otro tipo o lo firmó otro', async () => {
    const codigo = await firmar(SECRETO, 'sesion', { correo: 'a@ejemplo.test' }, manana);
    const [cuerpo, firma] = codigo.split('.') as [string, string];
    const otro = btoa(atob(cuerpo.replaceAll('-', '+').replaceAll('_', '/')).replace('a@', 'b@')).replace(/=+$/, '');
    expect(await abrir(SECRETO, 'sesion', `${otro}.${firma}`)).toBeNull();
    expect(await abrir(SECRETO, 'sesion', `${cuerpo}.${firma.slice(0, -4)}AAAA`)).toBeNull();
    expect(await abrir(SECRETO, 'ingreso', codigo)).toBeNull();
    expect(await abrir(`${SECRETO}x`, 'sesion', codigo)).toBeNull();
    expect(await abrir(SECRETO, 'sesion', codigo, new Date(Date.now() + 2 * 86_400_000))).toBeNull();
    for (const basura of ['', 'a', 'a.b', '.', `${codigo}.x`, 'ñ.ñ', null, undefined]) {
      expect(await abrir(SECRETO, 'sesion', basura)).toBeNull();
    }
  });

  test('sin un secreto decente no firma nada', async () => {
    await expect(firmar('', 'sesion', { correo: 'a' }, manana)).rejects.toThrow('SECRETO_FIRMA');
    await expect(firmar('corto', 'sesion', { correo: 'a' }, manana)).rejects.toThrow('SECRETO_FIRMA');
  });

  test('comparación y azar', () => {
    expect(iguales('abc', 'abc')).toBe(true);
    expect(iguales('abc', 'abd')).toBe(false);
    expect(iguales('abc', 'abcd')).toBe(false);
    expect(iguales('', 'a')).toBe(false);
    expect(alAzar()).not.toBe(alAzar());
    expect(alAzar().length).toBeGreaterThanOrEqual(24);
  });
});
