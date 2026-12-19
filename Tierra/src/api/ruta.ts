import * as z from 'zod';
import {
  alcanza,
  type Credencial,
  type Identidad,
  identidades,
  type Permiso,
  puede,
} from '../acceso/permisos.ts';
import { NoExiste } from '../almacen/almacen.ts';
import { FaltaAcceso, Rechazo } from '../casos/errores.ts';
import type { Puertos } from '../casos/puertos.ts';

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Contexto<E = undefined> {
  p: Puertos;
  quien: Identidad;
  /** Parte variable de la dirección. */
  de(nombre: string): string;
  entrada: E;
  consulta: URLSearchParams;
  peticion: Request;
}

export interface Ruta {
  metodo: Metodo;
  camino: string;
  permiso: readonly Permiso[];
  entrada: z.ZodType | null;
  /** Parte de la dirección con la inspección, si la ruta es sobre una: limita al inspector. */
  inspeccion: string | null;
  /** Deja constancia de quién abrió esto. */
  constancia: boolean;
  // Cada ruta conoce el tipo de su entrada; la tabla, no.
  manejar(c: Contexto<any>): unknown;
}

interface Opciones<S extends z.ZodType> {
  permiso: Permiso | readonly Permiso[];
  entrada?: S;
  inspeccion?: string;
  constancia?: boolean;
}

export function ruta<S extends z.ZodType = z.ZodUndefined>(
  metodo: Metodo,
  camino: string,
  opciones: Opciones<S>,
  manejar: (c: Contexto<z.infer<S>>) => unknown,
): Ruta {
  return {
    metodo,
    camino,
    permiso: typeof opciones.permiso === 'string' ? [opciones.permiso] : opciones.permiso,
    entrada: opciones.entrada ?? null,
    inspeccion: opciones.inspeccion ?? null,
    constancia: opciones.constancia ?? false,
    manejar,
  };
}

/** Compara una dirección con su patrón. `:x` toma una parte; `*x`, todo lo que queda. */
export function calzar(patron: string, camino: string): Record<string, string> | null {
  const a = patron.split('/').filter(Boolean);
  const b = camino.split('/').filter(Boolean);
  const partes: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const esperado = a[i]!;
    if (esperado.startsWith('*')) {
      if (i >= b.length) return null;
      partes[esperado.slice(1)] = b.slice(i).map(decodeURIComponent).join('/');
      return partes;
    }
    const parte = b[i];
    if (parte === undefined) return null;
    if (esperado.startsWith(':')) partes[esperado.slice(1)] = decodeURIComponent(parte);
    else if (esperado !== parte) return null;
  }
  return a.length === b.length ? partes : null;
}

export const fallo = (estado: number, error: string, mas: Record<string, unknown> = {}) =>
  Response.json({ error, ...mas }, { status: estado, headers: { 'cache-control': 'no-store' } });

const LIMITE_JSON = 2_000_000;

export async function leerJson<S extends z.ZodType>(peticion: Request, forma: S): Promise<z.infer<S>> {
  // Exigir el tipo impide que otro sitio mande un formulario en nombre de la persona.
  if (!peticion.headers.get('content-type')?.startsWith('application/json')) {
    throw new Rechazo('Se esperaba JSON', 415);
  }
  const texto = await peticion.text();
  if (texto.length > LIMITE_JSON) throw new Rechazo('Es demasiado grande', 413);
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Rechazo('El JSON está mal escrito', 400);
  }
  const leido = forma.safeParse(datos);
  if (!leido.success) {
    const [primero] = leido.error.issues;
    throw new Rechazo(`${primero?.path.join('.') || 'datos'}: ${primero?.message}`, 400);
  }
  return leido.data;
}

/** Convierte cualquier error en una respuesta que la pantalla puede mostrar. */
export function respuestaDeError(e: unknown): Response {
  if (e instanceof Rechazo) return fallo(e.estado, e.message);
  if (e instanceof FaltaAcceso) return fallo(503, e.message, { falta: e.falta });
  if (e instanceof NoExiste) return fallo(404, e.message);
  if (e instanceof URIError) return fallo(400, 'La dirección está mal escrita');
  console.error(e);
  return fallo(500, 'Algo falló en el servidor. Quedó registrado');
}

const MISMA_VISITA = 10 * 60_000;

function dejarConstancia(p: Puertos, quien: Identidad, recurso: string) {
  const ultimo = p.almacen.uno('accesos', { recurso, quien: quien.id }, { orden: 'cuando', descendente: true });
  const ahora = p.almacen.ahora();
  if (ultimo && ahora.getTime() - new Date(ultimo.cuando).getTime() < MISMA_VISITA) return;
  p.almacen.guardar(
    'accesos',
    {
      id: p.almacen.siguienteId('ACC', 6),
      cuando: ahora.toISOString(),
      quien: quien.id,
      rol: quien.rol,
      recurso,
      enlace: quien.enlace,
    },
    quien.id,
    'abrir',
  );
}

/** Identidad, permiso, alcance, forma de los datos y recién entonces la ruta. */
export async function despachar(
  rutas: readonly Ruta[],
  p: Puertos,
  peticion: Request,
  camino: string,
  credencial: Credencial,
): Promise<Response> {
  try {
    const quienes = identidades(p.almacen, credencial);
    if (quienes.length === 0) return fallo(401, 'Entra con tu correo para continuar');
    for (const r of rutas) {
      const partes = r.metodo === peticion.method ? calzar(r.camino, camino) : null;
      if (!partes) continue;
      const conPermiso = quienes.filter((q) => puede(q.rol, r.permiso));
      const inspeccion =
        r.inspeccion && conPermiso.length > 0
          ? p.almacen.exigir('inspecciones', partes[r.inspeccion]!)
          : null;
      const quien = conPermiso.find((q) => !inspeccion || alcanza(q, inspeccion));
      if (!quien) return fallo(403, 'No tienes permiso para esto');
      const entrada = r.entrada ? await leerJson(peticion, r.entrada) : undefined;
      // Una contraparte llega siempre a «/caso»: cuál es lo dice su enlace.
      if (r.constancia) dejarConstancia(p, quien, quien.envio ? `/envios/${quien.envio}` : camino);
      const respuesta = await r.manejar({
        p,
        quien,
        entrada,
        peticion,
        consulta: new URL(peticion.url).searchParams,
        de(nombre) {
          const parte = partes[nombre];
          if (parte === undefined) throw new Error(`${r.camino} no tiene «${nombre}»`);
          return parte;
        },
      });
      if (respuesta instanceof Response) return respuesta;
      if (respuesta === undefined) return new Response(null, { status: 204 });
      return Response.json(respuesta, { headers: { 'cache-control': 'no-store' } });
    }
    return fallo(404, 'Esa dirección no existe');
  } catch (e) {
    return respuestaDeError(e);
  }
}
