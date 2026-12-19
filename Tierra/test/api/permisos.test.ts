import { describe, expect, test, vi } from 'vitest';
import { type Credencial, type Permiso, puede } from '../../src/acceso/permisos.ts';
import { calzar, despachar } from '../../src/api/ruta.ts';
import { RUTAS } from '../../src/api/rutas.ts';
import { programarInspeccion } from '../../src/casos/inspecciones.ts';
import type { Rol } from '../../src/dominio/tipos.ts';
import { mundoDePrueba } from '../apoyo/mundo.ts';

const ROLES: Rol[] = ['administrador', 'responsable', 'inspector', 'auditor', 'contraparte'];

async function conTodos() {
  const m = mundoDePrueba();
  for (const rol of ['administrador', 'responsable', 'inspector', 'auditor'] as const) await m.persona(rol);
  const suya = programarInspeccion(m.puertos, { unidad: 'casa-12', modo: 'guiada', inspector: { persona: 'PER-inspector' }, programadaPara: null }, 'prueba');
  const ajena = programarInspeccion(m.puertos, { unidad: 'casa-07', modo: 'guiada', inspector: { nombre: 'Otra persona' }, programadaPara: null }, 'prueba');
  m.almacen.guardar('envios', {
    id: 'ENV-0001', expediente: 'EXP-0001', unidad: 'casa-12', contraparte: 'CON-01', codigo: 'T-7KQ2M', canal: 'correo', hallazgos: [],
    estado: 'enviado', propuesta: null,
      propuestas: 0,
      insistencias: 0, aclaraciones: 0, ultimoContacto: null, documento: null, creado: '2026-12-21T13:00:00Z',
  }, 'prueba', 'crear');
  m.almacen.guardar('enlaces', {
    id: 'ENL-9999', tipo: 'contraparte', alcance: 'ENV-0001', para: 'Gasfitería', vence: '2027-12-31T00:00:00Z', revocado: false, dispositivo: null, abierto: null,
  }, 'prueba', 'crear');
  const credencial = (rol: Rol): Credencial =>
    rol === 'contraparte' ? { contraparte: { envio: 'ENV-0001', enlace: 'ENL-9999' } } : { correo: `${rol}@ejemplo.test` };
  const pedir = (metodo: string, camino: string, c: Credencial, datos?: unknown) =>
    despachar(RUTAS, m.puertos, new Request(`https://tierra.test${camino}`, {
      method: metodo,
      headers: { 'content-type': 'application/json' },
      ...(metodo === 'GET' ? {} : { body: JSON.stringify(datos ?? {}) }),
    }), camino, c);
  return { ...m, suya, ajena, credencial, pedir };
}

describe('todas las rutas con todos los roles', () => {
  test('cada ruta abre solo a quien tiene el permiso', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { credencial, pedir, suya } = await conTodos();
    expect(RUTAS.length).toBeGreaterThan(10);
    for (const r of RUTAS) {
      const camino = r.camino.replace(r.inspeccion ? `:${r.inspeccion}` : '\0', suya.id).replace(/[:*]\w+/g, 'X-1');
      for (const rol of ROLES) {
        const { status } = await pedir(r.metodo, camino, credencial(rol));
        const caso = `${rol} ${r.metodo} ${camino} → ${status}`;
        if (puede(rol, r.permiso)) expect(status, caso).not.toBe(403);
        else expect(status, caso).toBe(403);
        expect(status, caso).not.toBe(401);
      }
      expect((await pedir(r.metodo, camino, {})).status).toBe(401);
      expect((await pedir(r.metodo, camino, { correo: 'nadie@ejemplo.test' })).status).toBe(401);
    }
    vi.restoreAllMocks();
  });

  test('ninguna ruta de escritura queda abierta a quien solo lee', () => {
    const deLectura: Permiso[] = ['leer', 'ver_caso'];
    for (const r of RUTAS.filter((x) => x.metodo !== 'GET')) {
      expect(r.permiso.some((p) => deLectura.includes(p)), `${r.metodo} ${r.camino}`).toBe(false);
    }
  });

  test('las rutas sobre una inspección limitan al inspector a las suyas', async () => {
    const { credencial, pedir, ajena } = await conTodos();
    const deInspeccion = RUTAS.filter((r) => r.permiso.includes('inspeccionar') && r.camino.startsWith('/inspecciones/'));
    for (const r of deInspeccion) {
      expect(r.inspeccion, r.camino).not.toBeNull();
      const camino = r.camino.replace(`:${r.inspeccion}`, ajena.id).replace(/[:*]\w+/g, 'X-1');
      expect((await pedir(r.metodo, camino, credencial('inspector'))).status, camino).toBe(403);
    }
  });

  test('si lo sacan del proyecto o le revocan el enlace, deja de entrar al tiro', async () => {
    const { almacen, credencial, pedir } = await conTodos();
    expect((await pedir('GET', '/configuracion', credencial('auditor'))).status).toBe(200);
    almacen.borrar('personas', 'PER-auditor', 'prueba', 'quitar');
    expect((await pedir('GET', '/configuracion', credencial('auditor'))).status).toBe(401);
    almacen.cambiar('enlaces', 'ENL-9999', { revocado: true }, 'prueba', 'revocar');
    expect((await pedir('GET', '/configuracion', credencial('contraparte'))).status).toBe(401);
  });
});

describe('direcciones y datos', () => {
  test('patrones', () => {
    expect(calzar('/a/:x/b', '/a/1/b')).toEqual({ x: '1' });
    expect(calzar('/a/:x', '/a/1/b')).toBeNull();
    expect(calzar('/a/:x', '/a')).toBeNull();
    expect(calzar('/a/*r', '/a/1/2%203')).toEqual({ r: '1/2 3' });
    expect(calzar('/a/*r', '/a')).toBeNull();
  });

  test('rechaza datos que no calzan y dice cuál', async () => {
    const { credencial, pedir } = await conTodos();
    const r = await pedir('POST', '/personas', credencial('administrador'), { correo: 'x@ejemplo.test', nombre: 'X', rol: 'jefe' });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: string }).error).toContain('rol');
    const otra = await pedir('GET', '/no-existe', credencial('administrador'));
    expect(otra.status).toBe(404);
  });
});
