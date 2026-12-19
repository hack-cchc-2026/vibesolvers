import { createContext, useContext } from 'react';
import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { Operacion } from '../../src/casos/operaciones.ts';
import type { Aviso, Conversacion, VistaVoz } from './conversacion.ts';
import type { VisitaLocal } from './visita-local.ts';

/** Lo que necesitan las pantallas de la visita. */
export interface Mundo {
  visita: VisitaLocal;
  estado: EstadoVisita;
  voz: Conversacion;
  vozVista: VistaVoz;
  /** Hace algo sobre la visita. Con `aviso`, el Guía se entera y sigue desde ahí. Responde si se pudo. */
  hacer(operacion: Operacion, aviso?: Aviso): Promise<string | null>;
  mostrar(mensaje: string, tono?: 'bien' | 'grave'): void;
}

export const ContextoVisita = createContext<Mundo | null>(null);

export function useVisita(): Mundo {
  const mundo = useContext(ContextoVisita);
  if (!mundo) throw new Error('Falta ContextoVisita');
  return mundo;
}
