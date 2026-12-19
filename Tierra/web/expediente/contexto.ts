import { createContext, useContext } from 'react';
import type { VistaUnidad } from '../../src/casos/unidades.ts';

/** Lo que hace falta para mostrar un hallazgo. A una contraparte le llega solo su parte. */
export interface Expuesto
  extends Pick<
    VistaUnidad,
    'planta' | 'capturas' | 'cuadros' | 'mediciones' | 'tramos' | 'adjuntos' | 'puntos' | 'contrapartes' | 'costos'
  > {
  /** Dónde pedir un archivo privado de la visita. */
  archivo(clave: string): string;
  /** Dónde pedir un archivo que mandó quien repara. */
  adjunto(ref: string): string;
}

export const ContextoExpediente = createContext<Expuesto | null>(null);

export const useExpediente = () => useContext(ContextoExpediente)!;

export const nombreDe = (lista: { id: string; nombre: string }[], id: string | null) =>
  lista.find((x) => x.id === id)?.nombre ?? null;
