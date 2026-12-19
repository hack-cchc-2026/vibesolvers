import { createContext, useContext } from 'react';
import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { Operacion } from '../../src/casos/operaciones.ts';
import type { Elemento, PuntoPlan, PuntoRevision, Recinto } from '../../src/dominio/tipos.ts';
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

/** Un punto del plan con todo lo que se muestra de él. */
export interface PuntoVisto {
  plan: PuntoPlan;
  revision: PuntoRevision;
  elemento: Elemento;
  recinto: Recinto;
}

export function verPunto(e: EstadoVisita, id: string | null): PuntoVisto | null {
  const plan = e.plan.find((x) => x.id === id);
  const revision = plan && e.base.find((x) => x.id === plan.punto);
  const elemento = plan && e.planta.elementos.find((x) => x.id === plan.elemento);
  const recinto = plan && e.planta.recintos.find((x) => x.id === plan.recinto);
  return plan && revision && elemento && recinto ? { plan, revision, elemento, recinto } : null;
}

export const nombreRecinto = (e: EstadoVisita, id: string | null) =>
  e.planta.recintos.find((r) => r.id === id)?.nombre ?? '';
