import type { FilaCosto } from '../dominio/tipos.ts';
import filas from './costos.json' with { type: 'json' };

/** Base de costos de la demo. Se regenera con `npm run costos`. */
export const COSTOS_DEMO = filas as FilaCosto[];

export const UF_DEMO = {
  valor: COSTOS_DEMO[0]!.fuente.ufValor,
  fecha: COSTOS_DEMO[0]!.fuente.ufFecha,
};
