import { normalizarCorreo, normalizarTelefono } from '../dominio/contrapartes.ts';
import type { Contraparte, FilaCosto, Persona, Proyecto, PuntoRevision } from '../dominio/tipos.ts';
import { Rechazo } from './errores.ts';
import { proyectoDe } from './datos.ts';
import type { Puertos } from './puertos.ts';

/** El directorio es el que sabe, antes de abrir un proyecto, a cuál pertenece alguien. */
async function anotarPersonas(p: Puertos) {
  const correos = p.almacen.buscar('personas').map((x) => x.correo);
  await p.directorio.anotarPersonas(proyectoDe(p).id, correos);
}

const administradores = (p: Puertos) => p.almacen.buscar('personas', { rol: 'administrador' });

export async function guardarPersona(
  p: Puertos,
  id: string | null,
  datos: Omit<Persona, 'id'>,
  quien: string,
): Promise<Persona> {
  const correo = normalizarCorreo(datos.correo);
  if (!correo) throw new Rechazo('Ese correo no es válido', 400);
  const igual = p.almacen.uno('personas', { correo });
  if (igual && igual.id !== id) throw new Rechazo(`Ya está ${igual.nombre} con ese correo`);
  if (id) cuidarAdministrador(p, id, datos.rol);
  const persona = { ...datos, id: id ?? p.almacen.siguienteId('PER', 2), correo };
  p.almacen.guardar('personas', persona, quien, id ? 'editar' : 'agregar');
  await anotarPersonas(p);
  return persona;
}

export async function quitarPersona(p: Puertos, id: string, quien: string): Promise<void> {
  cuidarAdministrador(p, id, null);
  p.almacen.borrar('personas', id, quien, 'quitar');
  await anotarPersonas(p);
}

/** Si se va el último administrador, nadie más puede arreglarlo. */
function cuidarAdministrador(p: Puertos, id: string, rolNuevo: Persona['rol'] | null) {
  const persona = p.almacen.exigir('personas', id);
  const esElUltimo = persona.rol === 'administrador' && administradores(p).length === 1;
  if (esElUltimo && rolNuevo !== 'administrador') {
    throw new Rechazo('Es el único administrador: nombra a otro antes');
  }
}

/** Primer administrador de un proyecto. Entra con un enlace firmado desde la terminal (plan, I12). */
export async function fundar(p: Puertos, correo: string, nombre: string): Promise<Persona> {
  const existe = p.almacen.uno('personas', { correo });
  if (existe?.rol === 'administrador') return existe;
  return guardarPersona(
    p,
    existe?.id ?? null,
    { correo, nombre: existe?.nombre ?? nombre, rol: 'administrador' },
    'sistema',
  );
}

export async function guardarContraparte(
  p: Puertos,
  id: string | null,
  datos: Omit<Contraparte, 'id'>,
  quien: string,
): Promise<Contraparte> {
  if (id) p.almacen.exigir('contrapartes', id);
  const correo = datos.correo ? normalizarCorreo(datos.correo) : null;
  if (datos.correo && !correo) throw new Rechazo('Ese correo no es válido', 400);
  const whatsapp = datos.whatsapp ? normalizarTelefono(datos.whatsapp) : null;
  if (datos.whatsapp && !whatsapp) throw new Rechazo('Ese número de WhatsApp no es válido', 400);
  const contraparte = { ...datos, id: id ?? p.almacen.siguienteId('CON', 2), correo, whatsapp };
  p.almacen.guardar('contrapartes', contraparte, quien, id ? 'editar' : 'agregar');
  await p.directorio.anotarContraparte(
    proyectoDe(p).id,
    contraparte.id,
    [correo, whatsapp].filter((d) => d !== null),
  );
  return contraparte;
}

/** Cada cambio en la base le da una versión nueva. Así la traza dice con cuál se decidió. */
export function guardarPunto(p: Puertos, punto: PuntoRevision, quien: string): PuntoRevision {
  if (punto.reparacion) p.almacen.exigir('costos', punto.reparacion);
  for (const s of punto.siFalla ?? []) p.almacen.exigir('puntos', s.punto);
  return p.almacen.transaccion(() => {
    const antes = p.almacen.leer('puntos', punto.id);
    p.almacen.guardar('puntos', punto, quien, antes ? 'editar' : 'agregar');
    const { id, versionBase } = proyectoDe(p);
    const [, nombre, n] = versionBase.match(/^(.*?)(\d+)$/) ?? [null, `${versionBase}-`, '0'];
    p.almacen.cambiar(
      'proyecto',
      id,
      { versionBase: `${nombre}${Number(n) + 1}` },
      quien,
      `cambiar ${punto.id}`,
    );
    return punto;
  });
}

export function guardarCosto(p: Puertos, fila: FilaCosto, quien: string): FilaCosto {
  if (fila.minimo > fila.unitario || fila.maximo < fila.unitario) {
    throw new Rechazo('El costo tiene que estar entre el mínimo y el máximo', 400);
  }
  return p.almacen.guardar(
    'costos',
    fila,
    quien,
    p.almacen.leer('costos', fila.id) ? 'editar' : 'agregar',
  );
}

export function cambiarProyecto(
  p: Puertos,
  cambios: Partial<Pick<Proyecto, 'nombre' | 'organizacion' | 'pagaReparaciones' | 'plazos'>>,
  quien: string,
): Proyecto {
  return p.almacen.cambiar('proyecto', proyectoDe(p).id, cambios, quien, 'configurar');
}
