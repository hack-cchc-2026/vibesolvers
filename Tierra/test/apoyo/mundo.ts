import { crearArnes } from '../../src/agentes/arnes.ts';
import { Almacen } from '../../src/almacen/almacen.ts';
import { correrTareas } from '../../src/almacen/tareas.ts';
import { Directorio, type DirectorioRemoto } from '../../src/almacen/directorio.ts';
import { servirProyecto } from '../../src/api/proyecto.ts';
import type { Buzon } from '../../src/api/entrada.ts';
import { atenderApi } from '../../src/api/puerta.ts';
import type { CorreoSaliente } from '../../src/canales/correo.ts';
import { vozDe } from '../../src/canales/voz.ts';
import type { Puertos } from '../../src/casos/puertos.ts';
import { alFallar, manejadores } from '../../src/casos/tareas.ts';
import { PROYECTO_DEMO } from '../../src/datos/proyecto.ts';
import { sembrar } from '../../src/datos/semilla.ts';
import type { Persona } from '../../src/dominio/tipos.ts';
import { archivosEnMemoria } from './archivos.ts';
import { canalesDePrueba, CLAVE_TWILIO } from './canales.ts';
import type { modeloDePrueba } from './modelo.ts';
import { relojDePrueba } from './reloj.ts';
import { sqlDeNode } from './sqlite.ts';

export const SECRETO = 'secreto-de-prueba-con-mas-de-32-caracteres';
export const SECRETO_VOZ = 'secreto-del-servicio-de-voz';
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

interface Opciones {
  inicio?: string;
  /** Sin él, el mundo está como sin la clave de Anthropic. */
  modelo?: ReturnType<typeof modeloDePrueba>;
  /** Responde por el servicio de voz. Sin él, es como no tener la cuenta. */
  voz?: typeof fetch;
}

export function mundoDePrueba({ inicio, modelo, voz }: Opciones = {}) {
  const tiempo = relojDePrueba(inicio);
  const almacen = new Almacen(sqlDeNode(), tiempo.reloj);
  sembrar(almacen);
  const directorio = remoto(new Directorio(sqlDeNode(), tiempo.reloj));
  const archivos = archivosEnMemoria();
  const { canales, ...servicios } = canalesDePrueba();
  const arnesCon = (clave: string | undefined) =>
    crearArnes({ almacen, clave, modelos: MODELOS, fetch: modelo?.fetch });
  const puertos: Puertos = {
    almacen,
    archivos,
    directorio,
    canales,
    arnes: arnesCon(modelo && 'clave-de-prueba'),
    voz: vozDe(
      voz
        ? { ELEVENLABS_API_KEY: 'clave-de-prueba', VOZ_AGENTE_ID: 'agente-1', VOZ_SECRETO: SECRETO_VOZ }
        : { VOZ_AGENTE_ID: '' },
      voz,
    ),
    ajustes: { urlPublica: URL_PRUEBA, secreto: SECRETO },
    enFondo: () => {},
  };
  const proyecto = servirProyecto(puertos);
  const correos: CorreoSaliente[] = [];
  const mundo: Buzon = {
    secreto: SECRETO,
    secretoVoz: SECRETO_VOZ,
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
    archivos,
    claveTwilio: CLAVE_TWILIO,
    urlPublica: URL_PRUEBA,
    proyectoPorDefecto: PROYECTO_DEMO.id,
  };

  /** Un navegador con sus cookies. */
  function navegador() {
    const cookies = new Map<string, string>();
    async function pedir(metodo: string, camino: string, datos?: unknown, cabeceras: Record<string, string> = {}) {
      const archivo = datos instanceof Uint8Array;
      const respuesta = await atenderApi(
        new Request(`${URL_PRUEBA}${camino}`, {
          method: metodo,
          headers: {
            origin: URL_PRUEBA,
            cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
            ...(datos === undefined || archivo ? {} : { 'content-type': 'application/json' }),
            ...cabeceras,
          },
          ...(datos === undefined ? {} : { body: archivo ? (datos as Uint8Array<ArrayBuffer>) : JSON.stringify(datos) }),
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
    const enProyecto = (metodo: string, camino: string, datos?: unknown, cabeceras?: Record<string, string>) =>
      pedir(metodo, `/api/p/${PROYECTO_DEMO.id}${camino}`, datos, cabeceras);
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

  /** Deja pasar el tiempo y hace sonar la alarma, como el Durable Object. */
  async function esperar(ms: number): Promise<number> {
    tiempo.avanzar(ms);
    return correrTareas(almacen, manejadores(puertos), alFallar(puertos));
  }

  /** Desde aquí, como si nunca hubiera estado la clave de Anthropic. */
  const quitarAgente = () => void Object.assign(puertos, { arnes: arnesCon(undefined) });

  return {
    ...servicios,
    tiempo,
    almacen,
    archivos,
    directorio,
    puertos,
    proyecto,
    mundo,
    correos,
    navegador,
    persona,
    entrar,
    esperar,
    quitarAgente,
  };
}
