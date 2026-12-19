import { atenderVoz } from '../../src/api/voz.ts';
import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { Lectura } from '../../src/dominio/medicion.ts';
import type { modeloDePrueba } from './modelo.ts';
import { mundoDePrueba, SECRETO_VOZ, URL_PRUEBA } from './mundo.ts';

/** Un JPEG mínimo: lo justo para que el servidor lo reconozca. */
export const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 1, 2, 3, 4]);

/** Dos lecturas con su media vuelta que dan esa inclinación. */
export function lecturas(mmPorMetro: number, ruido = 0.2): [Lectura, Lectura] {
  const gravedad = { x: 0, y: 9.81, z: 0 };
  const sesgo = 4;
  return [
    { desvio: sesgo + mmPorMetro, ruido, gravedad },
    { desvio: sesgo - mmPorMetro, ruido, gravedad },
  ];
}

/** Lee una respuesta por partes, como la recibe el servicio de voz. */
export async function oir(r: Response) {
  const crudo = await r.text();
  const partes = crudo
    .split('\n\n')
    .filter((x) => x.startsWith('data: ') && !x.includes('[DONE]'))
    .map((x) => JSON.parse(x.slice(6)));
  const deltas = partes.flatMap((x) => x.choices ?? []).map((x) => x.delta);
  return {
    estado: r.status,
    texto: deltas.map((d) => d.content ?? '').join('') || partes.map((x) => (x.fin ? '' : (x.texto ?? ''))).join(''),
    trozos: partes.length,
    omite: deltas.some((d) => d.tool_calls?.[0]?.function?.name === 'skip_turn'),
    final: partes.findLast((x) => x.fin),
    terminada: crudo.endsWith('data: [DONE]\n\n'),
  };
}

let n = 0;
export const clave = () => `celular-${String(++n).padStart(6, '0')}`;

/** Una visita programada, con su celular ya enlazado. */
export async function visitaDePrueba(modelo?: ReturnType<typeof modeloDePrueba>, unidad = 'casa-12') {
  const m = mundoDePrueba({ modelo, voz: async () => Response.json({ token: 'permiso-de-voz' }) });
  const jefe = await m.entrar('responsable');
  const i = (await (
    await jefe.enProyecto('POST', '/inspecciones', { unidad, inspector: { nombre: 'Inés' } })
  ).json()) as { id: string };
  const enlace = (await (await jefe.enProyecto('POST', `/inspecciones/${i.id}/enlace`)).json()) as { url: string };
  const celular = m.navegador();
  await celular.pedir('POST', '/api/celular', { codigo: enlace.url.split('/i#')[1] });

  const aqui = `/inspecciones/${i.id}`;
  const ms = () => {
    const { inicio } = m.almacen.exigir('inspecciones', i.id);
    return inicio ? m.tiempo.reloj().getTime() - new Date(inicio).getTime() : 0;
  };
  const operar = (operacion: Record<string, unknown>, conClave = clave()) =>
    celular.enProyecto('POST', `${aqui}/operaciones`, {
      clave: conClave,
      ms: ms(),
      cuando: m.tiempo.reloj().toISOString(),
      operacion,
    });
  const ver = async () => (await (await celular.enProyecto('GET', aqui)).json()) as EstadoVisita;
  const punto = (base: string, elemento: string) =>
    m.almacen.buscar('plan', { inspeccion: i.id, punto: base, elemento })[0]!;
  const subirCuadro = (cuando = ms()) =>
    celular.enProyecto('PUT', `${aqui}/cuadros/${cuando}?cambio=0.5`, JPEG, { 'content-type': 'image/jpeg' });

  /** Conversa como lo hace el servicio de voz: manda siempre la conversación completa. */
  async function conversar() {
    const r = await celular.enProyecto('POST', `${aqui}/voz`);
    const permiso = (await r.json()) as { permiso: string; codigo: string; conversacion: string };
    const mensajes: { role: string; content: string }[] = [];
    const mandar = (
      lista: { role: string; content: string }[],
      cambios: Record<string, unknown> = {},
      secreto = SECRETO_VOZ,
      cabeceras: Record<string, string> = {},
    ) =>
      atenderVoz(
        new Request(`${URL_PRUEBA}/voz/v1/chat/completions`, {
          method: 'POST',
          headers: { authorization: `Bearer ${secreto}`, 'content-type': 'application/json', ...cabeceras },
          body: JSON.stringify({
            model: 'tierra-guia',
            stream: true,
            messages: [{ role: 'system', content: 'de ellos, no se usa' }, ...lista],
            tools: [{ type: 'function', function: { name: 'skip_turn', parameters: {} } }],
            elevenlabs_extra_body: { codigo: permiso.codigo, conversacion: permiso.conversacion },
            ...cambios,
          }),
        }),
        m.mundo,
      );
    async function decir(texto: string) {
      m.tiempo.avanzar(8000);
      mensajes.push({ role: 'user', content: texto });
      const oido = await oir(await mandar(mensajes));
      mensajes.push({ role: 'assistant', content: oido.texto });
      return oido.texto;
    }
    return { permiso, mensajes, mandar, decir };
  }

  return { ...m, id: i.id, aqui, jefe, celular, ms, operar, ver, punto, subirCuadro, conversar };
}
