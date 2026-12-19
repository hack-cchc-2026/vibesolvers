import { crearArnes } from '../../src/agentes/arnes.ts';
import { Almacen } from '../../src/almacen/almacen.ts';
import { Directorio, type DirectorioRemoto } from '../../src/almacen/directorio.ts';
import { servirProyecto } from '../../src/api/proyecto.ts';
import { atenderApi, type Mundo } from '../../src/api/puerta.ts';
import type { CorreoSaliente } from '../../src/canales/correo.ts';
import type { Puertos } from '../../src/casos/puertos.ts';
import { PROYECTO_DEMO } from '../../src/datos/proyecto.ts';
import { sembrar } from '../../src/datos/semilla.ts';
import type { Persona } from '../../src/dominio/tipos.ts';
import { archivosEnMemoria } from './archivos.ts';
import type { modeloDePrueba } from './modelo.ts';
import { relojDePrueba } from './reloj.ts';
import { sqlDeNode } from './sqlite.ts';

export const SECRETO = 'secreto-de-prueba-con-mas-de-32-caracteres';
export const URL_PRUEBA = 'https://tierra.test';

/** El directorio de verdad, visto con `await` como desde otro objeto. */
function remoto(d: Directorio): DirectorioRemoto {
  return new Proxy({} as DirectorioRemoto, {
    get: (_, nombre: keyof DirectorioRemoto) => async (...a: unknown[]) =>
      (d[nombre] as (...x: unknown[]) => unknown).apply(d, a),
  });
}

export const MODELOS = {
  guia: 'claude-haiku-5-5',
  revisor: 'claude-opus-5-5',
  redactor: 'claude-opus-5-5',
  coordinador: 'claude-opus-5-5',
};

/** Sin `modelo`, el mundo está como sin la clave de Anthropic. */
export function mundoDePrueba({
  inicio,
  modelo,
}: { inicio?: string; modelo?: ReturnType<typeof modeloDePrueba> } = {}) {
  const tiempo = relojDePrueba(inicio);
  const almacen = new Almacen(sqlDeNode(), tiempo.reloj);
  sembrar(almacen);
  const directorio = remoto(new Directorio(sqlDeNode(), tiempo.reloj));
  const archivos = archivosEnMemoria();
  const puertos: Puertos = {
    almacen,
    archivos,
    directorio,
    arnes: crearArnes({
      almacen,
      clave: modelo && 'clave-de-prueba',
      modelos: MODELOS,
      fetch: modelo?.fetch,
    }),
    ajustes: { urlPublica: URL_PRUEBA, secreto: SECRETO },
  };
  const proyecto = servirProyecto(puertos);
  const correos: CorreoSaliente[] = [];
  const mundo: Mundo = {
    secreto: SECRETO,
    modoLocal: false,
    directorio,
    proyecto: (id) => {
      if (id !== PROYECTO_DEMO.id) throw new Error(`no hay proyecto ${id}`);
      return proyecto;
    },
    enviarCorreo: async (c) => {
      correos.push(c);
      return `correo-${correos.length}`;
    },
    ahora: tiempo.reloj,
  };

  /** Un navegador con sus cookies. */
  function navegador() {
    const cookies = new Map<string, string>();
    async function pedir(metodo: string, camino: string, datos?: unknown, cabeceras: Record<string, string> = {}) {
      const respuesta = await atenderApi(
        new Request(`${URL_PRUEBA}${camino}`, {
          method: metodo,
          headers: {
            origin: URL_PRUEBA,
            cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
            ...(datos === undefined ? {} : { 'content-type': 'application/json' }),
            ...cabeceras,
          },
          ...(datos === undefined ? {} : { body: JSON.stringify(datos) }),
        }),
        mundo,
      );
      for (const cookie of respuesta.headers.getSetCookie()) {
        const [par, ...atributos] = cookie.split('; ');
        const [clave, ...valor] = par!.split('=');
        const vence = atributos.find((a) => a.startsWith('Expires='))!.slice(8);
        if (new Date(vence) <= tiempo.reloj()) cookies.delete(clave!);
        else cookies.set(clave!, valor.join('='));
      }
      return respuesta;
    }
    const enProyecto = (metodo: string, camino: string, datos?: unknown) =>
      pedir(metodo, `/api/p/${PROYECTO_DEMO.id}${camino}`, datos);
    return { pedir, enProyecto, cookies };
  }

  async function persona(rol: Persona['rol'], nombre: string = rol): Promise<Persona> {
    const fila: Persona = { id: `PER-${rol}`, correo: `${rol}@ejemplo.test`, nombre, rol };
    almacen.guardar('personas', fila, 'prueba', 'crear');
    await directorio.anotarPersonas(
      PROYECTO_DEMO.id,
      almacen.buscar('personas').map((x) => x.correo),
    );
    return fila;
  }

  /** Entra de verdad, con el enlace que llega al correo. */
  async function entrar(rol: Persona['rol']) {
    const { correo } = await persona(rol);
    const n = navegador();
    await n.pedir('POST', '/api/entrar', { correo });
    const codigo = correos.at(-1)!.texto.match(/#(\S+)/)![1];
    const r = await n.pedir('POST', '/api/entrar/confirmar', { codigo });
    if (!r.ok) throw new Error(await r.text());
    return n;
  }

  return { tiempo, almacen, archivos, directorio, puertos, proyecto, mundo, correos, navegador, persona, entrar };
}
