import * as z from 'zod';
import { borrarCookie, CELULAR, escribirCookie, leerCookie, SESION } from '../acceso/cookies.ts';
import { abrir, alAzar, firmar } from '../acceso/firmas.ts';
import type { Credencial } from '../acceso/permisos.ts';
import type { DirectorioRemoto } from '../almacen/directorio.ts';
import type { EnviarCorreo } from '../canales/correo.ts';
import { FaltaAcceso, Rechazo } from '../casos/errores.ts';
import { normalizarCorreo } from '../dominio/contrapartes.ts';
import { texto } from './formas.ts';
import type { ProyectoRemoto } from './proyecto.ts';
import { calzar, fallo, leerJson, respuestaDeError } from './ruta.ts';

const MINUTO = 60_000;
const VIGENCIA_INGRESO = 15 * MINUTO;
const VIGENCIA_SESION = 3 * 24 * 60 * MINUTO;

/** Lo que la entrada necesita para atender. La arma el Worker, o las pruebas. */
export interface Mundo {
  secreto: string;
  /** Lo comparten el servicio de voz y nosotros. Sin él, esa puerta no abre. */
  secretoVoz: string | null;
  /** En un computador de desarrollo el enlace de ingreso se muestra en pantalla. */
  modoLocal: boolean;
  directorio: DirectorioRemoto;
  proyecto(id: string): ProyectoRemoto;
  enviarCorreo: EnviarCorreo | null;
  ahora(): Date;
}

const esLocal = (equipo: string) => equipo === 'localhost' || equipo === '127.0.0.1';

/** Una petición que cambia algo tiene que venir de nuestra propia página. */
function vieneDeOtroSitio(peticion: Request, url: URL): boolean {
  const abreConexion = peticion.headers.get('upgrade') === 'websocket';
  if (['GET', 'HEAD'].includes(peticion.method) && !abreConexion) return false;
  const origen = peticion.headers.get('origin');
  if (!origen) return peticion.headers.get('sec-fetch-site') === 'cross-site';
  if (!URL.canParse(origen)) return true;
  const de = new URL(origen);
  return de.host !== url.host && !(esLocal(de.hostname) && esLocal(url.hostname));
}

const conCookie = (respuesta: Response, ...cookies: string[]) => {
  for (const cookie of cookies) respuesta.headers.append('set-cookie', cookie);
  return respuesta;
};

async function pedirIngreso(peticion: Request, url: URL, m: Mundo): Promise<Response> {
  const entrada = await leerJson(peticion, z.object({ correo: texto(200) }));
  const correo = normalizarCorreo(entrada.correo);
  if (!correo) throw new Rechazo('Ese correo no es válido', 400);
  const enPantalla = m.modoLocal && esLocal(url.hostname);
  if (!m.enviarCorreo && !enPantalla) {
    throw new FaltaAcceso('Todavía no hay un servicio de correo para enviar el enlace', 'A3');
  }
  const ahora = m.ahora().getTime();
  const hasta = new Date(ahora + VIGENCIA_INGRESO);
  // Se responde lo mismo esté o no registrado, para no confirmarle a nadie qué correos existen.
  const respuesta = { enviado: true };
  if ((await m.directorio.proyectosDe(correo)).length === 0) return Response.json(respuesta);
  const turno = `pedir:${correo}:${Math.floor(ahora / MINUTO)}`;
  if (!enPantalla && !(await m.directorio.usar(turno, hasta.toISOString()))) {
    return Response.json(respuesta);
  }
  const codigo = await firmar(m.secreto, 'ingreso', { id: alAzar(), correo }, hasta);
  const enlace = `${url.origin}/entrar#${codigo}`;
  if (enPantalla) return Response.json({ ...respuesta, enlace });
  await m.enviarCorreo!({
    para: correo,
    asunto: 'Tu enlace para entrar a Tierra',
    texto: `Abre este enlace para entrar. Sirve una sola vez y vence en 15 minutos.\n\n${enlace}\n\nSi no lo pediste, ignora este correo.`,
  }).catch((e) => {
    console.error('ingreso:', e);
    throw new Rechazo('No pudimos enviar el correo. Prueba de nuevo en un minuto', 502);
  });
  return Response.json(respuesta);
}

async function confirmarIngreso(peticion: Request, m: Mundo): Promise<Response> {
  const { codigo } = await leerJson(peticion, z.object({ codigo: z.string() }));
  const ingreso = await abrir(m.secreto, 'ingreso', codigo, m.ahora());
  if (!ingreso) throw new Rechazo('Este enlace venció. Pide otro', 410);
  if (!(await m.directorio.usar(ingreso.id, ingreso.vence))) {
    throw new Rechazo('Este enlace ya se usó. Pide otro', 410);
  }
  if (ingreso.fundar) {
    await m.proyecto(ingreso.fundar.proyecto).fundar(ingreso.correo, ingreso.fundar.nombre);
  }
  const vence = new Date(m.ahora().getTime() + VIGENCIA_SESION);
  const sesion = await firmar(m.secreto, 'sesion', { correo: ingreso.correo }, vence);
  return conCookie(
    Response.json({ ok: true }),
    escribirCookie(peticion, SESION, sesion, vence),
  );
}

async function abrirCelular(peticion: Request, m: Mundo): Promise<Response> {
  const { codigo } = await leerJson(peticion, z.object({ codigo: z.string() }));
  const enlace = await abrir(m.secreto, 'inspector', codigo, m.ahora());
  if (!enlace) throw new Rechazo('Este enlace venció. Pide uno nuevo', 410);
  const previo = await abrir(m.secreto, 'celular', leerCookie(peticion, CELULAR), m.ahora());
  const { proyecto, inspeccion } = enlace;
  const abierto = await m
    .proyecto(proyecto)
    .abrirCelular(enlace, previo?.enlace === enlace.enlace ? previo.dispositivo : null);
  if (!abierto.ok) throw new Rechazo(abierto.error, abierto.estado);
  const vence = new Date(abierto.valor.vence);
  const celular = await firmar(
    m.secreto,
    'celular',
    { proyecto, inspeccion, enlace: enlace.enlace, dispositivo: abierto.valor.dispositivo },
    vence,
  );
  return conCookie(
    Response.json({ proyecto, inspeccion }),
    escribirCookie(peticion, CELULAR, celular, vence),
  );
}

async function quienSoy(peticion: Request, m: Mundo): Promise<Response> {
  const sesion = await abrir(m.secreto, 'sesion', leerCookie(peticion, SESION), m.ahora());
  const celular = await abrir(m.secreto, 'celular', leerCookie(peticion, CELULAR), m.ahora());
  const ids = sesion ? await m.directorio.proyectosDe(sesion.correo) : [];
  const fichas = await Promise.all(ids.map((id) => m.proyecto(id).ficha(sesion!.correo)));
  return Response.json(
    {
      correo: sesion?.correo ?? null,
      proyectos: fichas.filter((f) => f !== null),
      celular: celular ? { proyecto: celular.proyecto, inspeccion: celular.inspeccion } : null,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}

/** Todo lo que empieza con /api. Comprueba firmas; qué puede hacer cada uno lo decide el proyecto. */
export async function atenderApi(peticion: Request, m: Mundo): Promise<Response> {
  const url = new URL(peticion.url);
  const camino = `${peticion.method} ${url.pathname}`;
  try {
    if (vieneDeOtroSitio(peticion, url)) return fallo(403, 'Esa petición viene de otro sitio');
    if (camino === 'GET /api/salud') return Response.json({ ok: true });
    if (camino === 'GET /api/yo') return await quienSoy(peticion, m);
    if (camino === 'POST /api/entrar') return await pedirIngreso(peticion, url, m);
    if (camino === 'POST /api/entrar/confirmar') return await confirmarIngreso(peticion, m);
    if (camino === 'POST /api/celular') return await abrirCelular(peticion, m);
    if (camino === 'POST /api/salir') {
      return conCookie(
        new Response(null, { status: 204 }),
        borrarCookie(peticion, SESION),
        borrarCookie(peticion, CELULAR),
      );
    }

    const deProyecto = calzar('/api/p/:proyecto/*resto', url.pathname);
    if (deProyecto) {
      const { proyecto } = deProyecto as { proyecto: string };
      const credencial: Credencial = {};
      const sesion = await abrir(m.secreto, 'sesion', leerCookie(peticion, SESION), m.ahora());
      if (sesion) credencial.correo = sesion.correo;
      const celular = await abrir(m.secreto, 'celular', leerCookie(peticion, CELULAR), m.ahora());
      if (celular?.proyecto === proyecto) credencial.celular = celular;
      if (!credencial.correo && !credencial.celular) {
        return fallo(401, 'Entra con tu correo para continuar');
      }
      const resto = url.pathname.split('/').slice(4).join('/');
      return await m.proyecto(proyecto).atender(peticion, `/${resto}`, credencial);
    }

    const deContraparte = calzar('/api/c/:codigo/*resto', url.pathname);
    if (deContraparte) {
      const enlace = await abrir(m.secreto, 'contraparte', deContraparte.codigo, m.ahora());
      if (!enlace) throw new Rechazo('Este enlace venció. Pide uno nuevo', 410);
      const resto = url.pathname.split('/').slice(4).join('/');
      return await m
        .proyecto(enlace.proyecto)
        .atender(peticion, `/${resto}`, { contraparte: enlace });
    }
    return fallo(404, 'Esa dirección no existe');
  } catch (e) {
    return respuestaDeError(e);
  }
}
