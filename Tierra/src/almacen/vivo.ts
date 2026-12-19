import type { Evento, Rol } from '../dominio/tipos.ts';
import type { NombreTabla } from './almacen.ts';

/** Aviso de que algo cambió. Lleva dónde mirar, no los datos: cada pantalla los pide con su permiso. */
export interface Cambio {
  tabla: NombreTabla;
  id: string;
  que: string;
  unidad?: string;
  inspeccion?: string;
  hallazgo?: string;
  envio?: string;
}

/** Cambian a cada rato o son internas: nadie las mira en vivo. */
const SILENCIOSAS = new Set<string>(['tareas', 'accesos', 'tramos', 'desenlaces', 'acciones']);

export function cambioDe(evento: Evento): Cambio | null {
  if (SILENCIOSAS.has(evento.tabla)) return null;
  const fila = (evento.despues ?? evento.antes ?? {}) as Record<string, unknown>;
  // Las decisiones y los avisos lo llevan dentro del caso.
  const caso = (fila.caso ?? {}) as Record<string, unknown>;
  const cambio: Cambio = { tabla: evento.tabla as NombreTabla, id: evento.id, que: evento.que };
  for (const campo of ['unidad', 'inspeccion', 'hallazgo', 'envio'] as const) {
    const valor = fila[campo] ?? caso[campo];
    if (typeof valor === 'string') cambio[campo] = valor;
  }
  if (evento.tabla === 'inspecciones') cambio.inspeccion = evento.id;
  return cambio;
}

export interface Oyente {
  id: string;
  rol: Rol;
  /** Al inspector solo le llega lo de su visita, sin los cuadros que manda él mismo. */
  inspeccion: string | null;
}

export const leInteresa = (cambio: Cambio, oyente: Oyente) =>
  oyente.rol !== 'inspector' || (cambio.tabla !== 'cuadros' && cambio.inspeccion === oyente.inspeccion);
