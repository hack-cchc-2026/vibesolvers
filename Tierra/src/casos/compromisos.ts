import type { Compromiso } from '../dominio/tipos.ts';
import type { SoloDatos } from './datos.ts';

/** El día que alguien se comprometió a reparar, o el que no cumplió si no ha dado otro. */
export const compromisoDe = (p: SoloDatos, hallazgo: string): Compromiso | null =>
  p.almacen.uno(
    'compromisos',
    { hallazgo, estado: ['vigente', 'atrasado'] },
    { orden: 'id', descendente: true },
  );
