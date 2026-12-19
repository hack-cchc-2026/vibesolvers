import { alAzar, type Firmado } from '../acceso/firmas.ts';
import type { Credencial, Identidad } from '../acceso/permisos.ts';
import { identidades, sigueDentro } from '../acceso/permisos.ts';
import { fundar } from '../casos/configuracion.ts';
import { Rechazo } from '../casos/errores.ts';
import { type Entrante, recibir } from '../casos/coordinacion/llegada.ts';
import { entregaFallida } from '../casos/coordinacion/salida.ts';
import { proyectoDe } from '../casos/datos.ts';
import { abrirEnlaceInspector } from '../casos/inspecciones.ts';
import type { Puertos } from '../casos/puertos.ts';
import { contestar, type Dicho } from '../casos/turno.ts';
import type { NombreCanal, Persona, Rol } from '../dominio/tipos.ts';
import { despachar, fallo } from './ruta.ts';
import { RUTAS } from './rutas.ts';
import { formatoVoz, transmitir } from './transmitir.ts';

export interface Ficha {
  proyecto: string;
  nombre: string;
  organizacion: string;
  persona: string;
  quien: string;
  rol: Rol;
}

/** Un error que tiene que cruzar de un objeto a otro sin perder su mensaje. */
export type Resultado<T> = { ok: true; valor: T } | { ok: false; estado: number; error: string };

async function resultado<T>(f: () => T | Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, valor: await f() };
  } catch (e) {
    if (e instanceof Rechazo) return { ok: false, estado: e.estado, error: e.message };
    throw e;
  }
}

/** Lo que el Worker le pide a un proyecto. El Durable Object lo cumple; en las pruebas, Node. */
export interface ProyectoRemoto {
  ficha(correo: string): Promise<Ficha | null>;
  fundar(correo: string, nombre: string): Promise<Persona>;
  abrirCelular(
    contenido: Firmado<'inspector'>,
    dispositivo: string | null,
  ): Promise<Resultado<{ dispositivo: string; vence: string }>>;
  atender(peticion: Request, camino: string, credencial: Credencial): Promise<Response>;
  /** Un turno que llegó por el servicio de voz. */
  conversar(visita: Firmado<'voz'>, dicho: Dicho): Promise<Response>;
  /** Un mensaje de una contraparte, ya guardado y leído. */
  recibir(entrante: Entrante): Promise<void>;
  /** El servicio avisó que un mensaje nuestro no llegó. */
  noSeEntrego(mensaje: string, canal: NombreCanal, motivo: string): Promise<void>;
}

export function servirProyecto(p: Puertos): ProyectoRemoto {
  return {
    async ficha(correo) {
      const persona = p.almacen.uno('personas', { correo });
      if (!persona) return null;
      const { id, nombre, organizacion } = proyectoDe(p);
      return {
        proyecto: id,
        nombre,
        organizacion,
        persona: persona.id,
        quien: persona.nombre,
        rol: persona.rol,
      };
    },
    fundar: (correo, nombre) => fundar(p, correo, nombre),
    abrirCelular: (contenido, dispositivo) =>
      resultado(() => abrirEnlaceInspector(p, contenido, dispositivo)),
    atender: (peticion, camino, credencial) =>
      despachar(RUTAS, p, peticion, camino, credencial),
    async conversar({ inspeccion, quien }, dicho) {
      if (!sigueDentro(p.almacen, quien)) return fallo(403, 'Ya no tienes acceso a esta visita');
      return transmitir(
        formatoVoz(`tierra-${alAzar()}`, p.almacen.ahora()),
        (decir) => contestar(p, inspeccion, dicho, quien, decir),
        p.enFondo,
        // Aquí no hay pantalla donde mostrar el error: se dice.
        (e) => (e instanceof Rechazo ? `${e.message}.` : 'Se me cortó, repite por favor.'),
      );
    },
    recibir: async (entrante) => recibir(p, entrante),
    noSeEntrego: async (mensaje, canal, motivo) => entregaFallida(p, mensaje, canal, motivo),
  };
}

/** Quién puede escuchar los cambios en vivo, y de qué inspección. */
export function oyente(
  p: Puertos,
  credencial: Credencial,
  inspeccion: string | null,
): Identidad | null {
  const quienes = identidades(p.almacen, credencial);
  const dePanel = quienes.find((q) => ['administrador', 'responsable', 'auditor'].includes(q.rol));
  if (dePanel) return dePanel;
  const visita = inspeccion ? p.almacen.leer('inspecciones', inspeccion) : null;
  if (!visita) return null;
  return (
    quienes.find(
      (q) =>
        q.rol === 'inspector' &&
        (q.inspeccion === visita.id || visita.inspector.persona === q.id),
    ) ?? null
  );
}
