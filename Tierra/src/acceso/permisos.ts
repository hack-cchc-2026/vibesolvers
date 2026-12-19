import type { Almacen } from '../almacen/almacen.ts';
import type { Inspeccion, Rol } from '../dominio/tipos.ts';

export type Permiso =
  /** Personas, contrapartes, base de conocimiento y costos. */
  | 'configurar'
  /** Todo lo que cambia un caso. */
  | 'gestionar'
  /** Ver expedientes, mensajes y trazas. */
  | 'leer'
  /** Hacer una inspección. Al inspector, solo las suyas. */
  | 'inspeccionar'
  /** La parte de una contraparte en un expediente aprobado. */
  | 'ver_caso';

/**
 * El administrador puede además lo del responsable: en un equipo chico es la misma persona.
 */
const PERMISOS: Record<Rol, readonly Permiso[]> = {
  administrador: ['configurar', 'gestionar', 'leer', 'inspeccionar'],
  responsable: ['gestionar', 'leer', 'inspeccionar'],
  inspector: ['inspeccionar'],
  auditor: ['leer'],
  contraparte: ['ver_caso'],
};

export const puede = (rol: Rol, permisos: readonly Permiso[]) =>
  permisos.some((p) => PERMISOS[rol].includes(p));

/** Lo que el Worker comprobó con una firma. Qué puede hacer con eso lo decide el proyecto. */
export interface Credencial {
  correo?: string;
  celular?: { inspeccion: string; enlace: string; dispositivo: string };
  contraparte?: { envio: string; enlace: string };
}

export interface Identidad {
  /** Queda en cada evento: PER-01, ENL-0003 o CON-02. */
  id: string;
  nombre: string;
  rol: Rol;
  /** Única inspección a la que llega, si entró con un enlace. */
  inspeccion: string | null;
  /** Único envío al que llega, si es una contraparte. */
  envio: string | null;
  enlace: string | null;
}

/**
 * Quién es, según lo que el proyecto sabe hoy: si sacaron a la persona o revocaron el enlace, la
 * cookie sigue firmada pero ya no abre nada. Puede haber más de una identidad a la vez, por ejemplo
 * el responsable que abre en su propio celular el enlace de un inspector.
 */
export function identidades(almacen: Almacen, credencial: Credencial): Identidad[] {
  const quienes: Identidad[] = [];
  const vigente = (id: string, tipo: 'inspector' | 'contraparte', alcance: string) => {
    const enlace = almacen.leer('enlaces', id);
    const sirve =
      enlace?.tipo === tipo &&
      enlace.alcance === alcance &&
      !enlace.revocado &&
      new Date(enlace.vence) > almacen.ahora();
    return sirve ? enlace : null;
  };
  if (credencial.correo) {
    const persona = almacen.uno('personas', { correo: credencial.correo });
    if (persona) {
      quienes.push({
        id: persona.id,
        nombre: persona.nombre,
        rol: persona.rol,
        inspeccion: null,
        envio: null,
        enlace: null,
      });
    }
  }
  if (credencial.celular) {
    const { inspeccion, enlace: id, dispositivo } = credencial.celular;
    const enlace = vigente(id, 'inspector', inspeccion);
    if (enlace?.dispositivo === dispositivo) {
      quienes.push({
        id: enlace.id,
        nombre: enlace.para,
        rol: 'inspector',
        inspeccion,
        envio: null,
        enlace: id,
      });
    }
  }
  if (credencial.contraparte) {
    const { envio: codigo, enlace: id } = credencial.contraparte;
    const enlace = vigente(id, 'contraparte', codigo);
    const envio = almacen.leer('envios', codigo);
    if (enlace && envio) {
      quienes.push({
        id: envio.contraparte,
        nombre: enlace.para,
        rol: 'contraparte',
        inspeccion: null,
        envio: envio.id,
        enlace: id,
      });
    }
  }
  return quienes;
}

/** Si alguien que abrió la voz sigue teniendo acceso: su código dura horas, y lo pueden haber sacado. */
export function sigueDentro(almacen: Almacen, id: string): boolean {
  const enlace = almacen.leer('enlaces', id);
  if (enlace) return !enlace.revocado && new Date(enlace.vence) > almacen.ahora();
  return almacen.leer('personas', id) !== null;
}

/** Un inspector llega solo a las inspecciones que tiene asignadas. Los demás roles, a todas. */
export function alcanza(quien: Identidad, inspeccion: Inspeccion): boolean {
  if (quien.rol !== 'inspector') return true;
  if (quien.inspeccion) return quien.inspeccion === inspeccion.id;
  return inspeccion.inspector.persona === quien.id;
}
