import { describe, expect, test, vi } from 'vitest';
import { firmar } from '../../src/acceso/firmas.ts';
import { oyente } from '../../src/api/proyecto.ts';
import { cambioDe, leInteresa } from '../../src/almacen/vivo.ts';
import type { Persona } from '../../src/dominio/tipos.ts';
import { mundoDePrueba, SECRETO, URL_PRUEBA } from '../apoyo/mundo.ts';

const errorDe = async (r: Response) => ((await r.json()) as { error: string }).error;

describe('entrar por correo', () => {
  test('el enlace llega al correo, sirve una vez y deja una sesión', async () => {
    const m = mundoDePrueba();
    await m.persona('responsable', 'Rosa');
    const n = m.navegador();
    expect(await (await n.pedir('POST', '/api/entrar', { correo: 'Responsable@Ejemplo.test ' })).json()).toEqual({ enviado: true });
    expect(m.correos).toHaveLength(1);
    const codigo = m.correos[0]!.texto.match(/entrar#(\S+)/)![1];
    expect((await n.pedir('POST', '/api/entrar/confirmar', { codigo })).status).toBe(200);
    const yo = (await (await n.pedir('GET', '/api/yo')).json()) as { correo: string; proyectos: { rol: string; quien: string }[] };
    expect(yo).toMatchObject({ correo: 'responsable@ejemplo.test', proyectos: [{ rol: 'responsable', quien: 'Rosa', proyecto: 'los-boldos' }] });
    expect((await n.enProyecto('GET', '/configuracion')).status).toBe(200);

    const otro = m.navegador();
    const repetido = await otro.pedir('POST', '/api/entrar/confirmar', { codigo });
    expect(repetido.status).toBe(410);
    expect(otro.cookies.size).toBe(0);

    await n.pedir('POST', '/api/salir');
    expect((await n.enProyecto('GET', '/configuracion')).status).toBe(401);
  });

  test('responde igual a un correo que no existe, y no manda nada', async () => {
    const m = mundoDePrueba();
    const r = await m.navegador().pedir('POST', '/api/entrar', { correo: 'nadie@ejemplo.test' });
    expect(await r.json()).toEqual({ enviado: true });
    expect(m.correos).toHaveLength(0);
  });

  test('pedirlo muchas veces seguidas manda un solo correo por minuto', async () => {
    const m = mundoDePrueba();
    await m.persona('responsable');
    const n = m.navegador();
    for (let i = 0; i < 5; i++) await n.pedir('POST', '/api/entrar', { correo: 'responsable@ejemplo.test' });
    expect(m.correos).toHaveLength(1);
    m.tiempo.avanzar(61_000);
    await n.pedir('POST', '/api/entrar', { correo: 'responsable@ejemplo.test' });
    expect(m.correos).toHaveLength(2);
  });

  test('el enlace vence a los quince minutos y la sesión a los tres días', async () => {
    const m = mundoDePrueba();
    await m.persona('responsable');
    const n = m.navegador();
    await n.pedir('POST', '/api/entrar', { correo: 'responsable@ejemplo.test' });
    const codigo = m.correos[0]!.texto.match(/#(\S+)/)![1];
    m.tiempo.avanzar(16 * 60_000);
    expect((await n.pedir('POST', '/api/entrar/confirmar', { codigo })).status).toBe(410);
    const s = await m.entrar('auditor');
    expect((await s.enProyecto('GET', '/configuracion')).status).toBe(200);
    m.tiempo.avanzar(73 * 3_600_000);
    expect((await s.enProyecto('GET', '/configuracion')).status).toBe(401);
  });

  test('sin servicio de correo lo dice; en el computador muestra el enlace', async () => {
    const m = mundoDePrueba();
    await m.persona('responsable');
    m.mundo.enviarCorreo = null;
    const r = await m.navegador().pedir('POST', '/api/entrar', { correo: 'responsable@ejemplo.test' });
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ falta: 'A3' });
    // El modo local no vale fuera del computador, aunque alguien lo deje prendido al publicar.
    m.mundo.modoLocal = true;
    expect((await m.navegador().pedir('POST', '/api/entrar', { correo: 'responsable@ejemplo.test' })).status).toBe(503);
    const { atenderApi } = await import('../../src/api/puerta.ts');
    const local = await atenderApi(new Request('http://localhost:8787/api/entrar', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ correo: 'responsable@ejemplo.test' }),
    }), m.mundo);
    expect(((await local.json()) as { enlace: string }).enlace).toMatch(/^http:\/\/localhost:8787\/entrar#/);
  });

  test('el primer administrador entra con un enlace firmado y después suma al resto', async () => {
    const m = mundoDePrueba();
    const codigo = await firmar(SECRETO, 'ingreso', { id: 'f1', correo: 'jefa@ejemplo.test', fundar: { proyecto: 'los-boldos', nombre: 'Jefa' } }, new Date(m.tiempo.reloj().getTime() + 1000));
    const n = m.navegador();
    expect((await n.pedir('POST', '/api/entrar/confirmar', { codigo })).status).toBe(200);
    const r = await n.enProyecto('POST', '/personas', { correo: 'Nuevo@Ejemplo.test', nombre: 'Nuevo', rol: 'inspector' });
    const nuevo = (await r.json()) as Persona;
    expect(nuevo).toMatchObject({ id: 'PER-02', correo: 'nuevo@ejemplo.test' });
    expect(await m.directorio.proyectosDe('nuevo@ejemplo.test')).toEqual(['los-boldos']);
    expect((await n.enProyecto('POST', '/personas', { correo: 'nuevo@ejemplo.test', nombre: 'Otro', rol: 'auditor' })).status).toBe(409);
    // No puede quedar sin administrador.
    expect(await errorDe(await n.enProyecto('DELETE', '/personas/PER-01'))).toContain('único administrador');
    expect((await n.enProyecto('PUT', '/personas/PER-01', { correo: 'jefa@ejemplo.test', nombre: 'Jefa', rol: 'auditor' })).status).toBe(409);
    expect((await n.enProyecto('DELETE', `/personas/${nuevo.id}`)).status).toBe(204);
    expect(await m.directorio.proyectosDe('nuevo@ejemplo.test')).toEqual([]);
  });
});

describe('otros sitios', () => {
  test('no pueden mandar peticiones en nombre de la persona', async () => {
    const m = mundoDePrueba();
    const n = await m.entrar('administrador');
    const datos = { correo: 'x@ejemplo.test', nombre: 'X', rol: 'administrador' };
    const camino = '/api/p/los-boldos/personas';
    expect((await n.pedir('POST', camino, datos, { origin: 'https://malo.test' })).status).toBe(403);
    expect((await n.pedir('POST', camino, datos, { origin: 'null' })).status).toBe(403);
    expect((await n.pedir('POST', camino, datos, { 'content-type': 'text/plain' })).status).toBe(415);
    expect((await n.pedir('POST', camino, datos)).status).toBe(200);
  });
});

describe('enlace del inspector', () => {
  async function conEnlace() {
    const m = mundoDePrueba();
    const jefe = await m.entrar('responsable');
    const ins = (await (await jefe.enProyecto('POST', '/inspecciones', { unidad: 'casa-12', inspector: { nombre: 'Externo' } })).json()) as { id: string };
    const enlace = (await (await jefe.enProyecto('POST', `/inspecciones/${ins.id}/enlace`)).json()) as { id: string; url: string };
    return { m, jefe, ins, enlace, codigo: enlace.url.split('/i#')[1]! };
  }

  test('queda atado al primer celular que lo abre', async () => {
    const { m, ins, enlace, codigo } = await conEnlace();
    expect(enlace.url.startsWith(`${URL_PRUEBA}/i#`)).toBe(true);
    const celular = m.navegador();
    expect(await (await celular.pedir('POST', '/api/celular', { codigo })).json()).toEqual({ proyecto: 'los-boldos', inspeccion: ins.id });
    // Reabrirlo en el mismo funciona; en otro, no.
    expect((await celular.pedir('POST', '/api/celular', { codigo })).status).toBe(200);
    const otro = m.navegador();
    const r = await otro.pedir('POST', '/api/celular', { codigo });
    expect(r.status).toBe(403);
    expect(await errorDe(r)).toContain('otro celular');
    const mias = (await (await celular.enProyecto('GET', '/mis-inspecciones')).json()) as { id: string }[];
    expect(mias.map((i) => i.id)).toEqual([ins.id]);
    expect((await celular.enProyecto('GET', '/configuracion')).status).toBe(403);
  });

  test('al crear otro, el anterior deja de servir, aunque ya estuviera abierto', async () => {
    const { m, jefe, ins, codigo } = await conEnlace();
    const celular = m.navegador();
    await celular.pedir('POST', '/api/celular', { codigo });
    await jefe.enProyecto('POST', `/inspecciones/${ins.id}/enlace`);
    expect((await celular.enProyecto('GET', '/mis-inspecciones')).status).toBe(401);
    expect((await celular.pedir('POST', '/api/celular', { codigo })).status).toBe(410);
  });

  test('vence, y un enlace de otro tipo no sirve aquí', async () => {
    const { m, codigo } = await conEnlace();
    m.tiempo.avanzar(49 * 3_600_000);
    expect((await m.navegador().pedir('POST', '/api/celular', { codigo })).status).toBe(410);
    const sesion = await firmar(SECRETO, 'sesion', { correo: 'x' }, new Date('2030-01-01'));
    expect((await m.navegador().pedir('POST', '/api/celular', { codigo: sesion })).status).toBe(410);
  });

  test('una unidad no tiene dos inspecciones abiertas a la vez', async () => {
    const { jefe } = await conEnlace();
    const r = await jefe.enProyecto('POST', '/inspecciones', { unidad: 'casa-12', inspector: { nombre: 'Otro' } });
    expect(r.status).toBe(409);
    expect(await errorDe(r)).toContain('INS-0001');
  });
});

describe('cambios en vivo', () => {
  test('al panel le llega todo; al inspector, solo lo suyo', async () => {
    const m = mundoDePrueba();
    await m.persona('auditor');
    await m.persona('inspector');
    const jefe = await m.entrar('responsable');
    const vistos: ReturnType<typeof cambioDe>[] = [];
    m.almacen.observar((e) => vistos.push(cambioDe(e)));
    const ins = (await (await jefe.enProyecto('POST', '/inspecciones', { unidad: 'casa-12', inspector: { persona: 'PER-inspector' } })).json()) as { id: string };
    const cambios = vistos.filter((c) => c !== null);
    expect(cambios[0]).toMatchObject({ tabla: 'inspecciones', id: ins.id, inspeccion: ins.id, unidad: 'casa-12' });
    const inspector = oyente(m.puertos, { correo: 'inspector@ejemplo.test' }, ins.id)!;
    expect(leInteresa(cambios[0]!, { ...inspector, inspeccion: ins.id })).toBe(true);
    expect(leInteresa({ tabla: 'mensajes', id: 'MEN-1', que: 'x' }, { ...inspector, inspeccion: ins.id })).toBe(false);
    expect(oyente(m.puertos, { correo: 'inspector@ejemplo.test' }, null)).toBeNull();
    expect(oyente(m.puertos, { correo: 'auditor@ejemplo.test' }, null)?.rol).toBe('auditor');
    expect(oyente(m.puertos, {}, ins.id)).toBeNull();
  });
});

describe('respaldo de correo', () => {
  test('si Cloudflare falla, sale por Resend; sin ninguno, no hay envío', async () => {
    const { correoDe } = await import('../../src/canales/correo.ts');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const pedir = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ id: 're_1' }));
    const EMAIL = { send: vi.fn().mockRejectedValue(new Error('no habilitado')) } as unknown as SendEmail;
    const enviar = correoDe({ EMAIL, CORREO_DESDE: 'tierra@ejemplo.test', CORREO_API_CLAVE: 'clave' })!;
    const id = await enviar({ para: 'a@ejemplo.test', asunto: 'Hola', texto: 'x', responderA: 'caso+T-7KQ2M@ejemplo.test', adjuntos: [{ nombre: 'a.pdf', tipo: 'application/pdf', bytes: new Uint8Array([1, 2, 3]) }] });
    expect(id).toBe('re_1');
    const cuerpo = JSON.parse(pedir.mock.calls[0]![1]!.body as string);
    expect(cuerpo).toMatchObject({ to: ['a@ejemplo.test'], reply_to: 'caso+T-7KQ2M@ejemplo.test', attachments: [{ filename: 'a.pdf', content: 'AQID' }] });
    expect(correoDe({ CORREO_DESDE: '' })).toBeNull();
    expect(correoDe({ EMAIL, CORREO_DESDE: '' })).toBeNull();
    vi.restoreAllMocks();
  });
});
