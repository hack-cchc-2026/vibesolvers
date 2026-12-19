import { ordenarHallazgos } from './hallazgos.ts';
import { codigo } from './plan.ts';
import type { Hallazgo, Medicion, Planta, PuntoPlan, PuntoRevision } from './tipos.ts';

/**
 * Una reinspección vuelve a mirar las reparaciones que avisaron las contrapartes: un punto por cada
 * una, donde estaba el problema. Usa el mismo plan, la misma pantalla y el mismo agente que la primera
 * visita; lo que cambia es qué se pide en cada punto.
 */

/** Una reparación por comprobar. */
export interface Reparacion {
  hallazgo: Hallazgo;
  /** La medida que no cumplía, si el problema se encontró midiendo. Entonces se vuelve a medir. */
  medicion: Medicion | null;
}

/** Qué hay que hacer en un punto del plan. */
export type Indicacion = Pick<PuntoRevision, 'titulo' | 'instruccion' | 'metodo' | 'medicion'>;

const DE_CERCA = 'Muéstrame de cerca cómo quedó, desde el mismo lado que en la foto.';

/**
 * En un punto normal manda la base. En una reparación, el hallazgo: si se había medido se mide de
 * nuevo, si era algo que se prueba se vuelve a probar, y si no, se mira.
 */
export function indicacionDe(
  punto: Pick<PuntoPlan, 'punto' | 'reparacion'>,
  base: ReadonlyMap<string, PuntoRevision>,
  reparaciones: ReadonlyMap<string, Reparacion>,
): Indicacion {
  const revision = punto.punto ? base.get(punto.punto) : undefined;
  const reparacion = punto.reparacion ? reparaciones.get(punto.reparacion) : undefined;
  if (!reparacion) {
    return revision ?? { titulo: 'Un punto que ya no está en la base', instruccion: '', metodo: 'vista' };
  }
  const { titulo } = reparacion.hallazgo;
  if (reparacion.medicion && revision?.medicion) {
    return { titulo, instruccion: revision.instruccion, metodo: 'medicion', medicion: revision.medicion };
  }
  if (revision?.metodo === 'prueba') {
    return { titulo, instruccion: revision.instruccion, metodo: 'prueba' };
  }
  return { titulo, instruccion: DE_CERCA, metodo: 'vista' };
}

/** El punto del plan en que se comprueba una reparación. */
export function puntoDeReparacion(inspeccion: string, h: Hallazgo, n: number): PuntoPlan {
  return {
    id: codigo(inspeccion, n),
    inspeccion,
    punto: h.punto,
    recinto: h.recinto,
    elemento: h.elemento,
    x: h.x,
    y: h.y,
    orden: n,
    riesgo: 0,
    riesgoDetalle: `se comprueba la reparación de ${h.id}`,
    estado: 'pendiente',
    aplazado: false,
    motivo: null,
    ms: null,
    porHallazgo: null,
    reparacion: h.id,
  };
}

/** Todas las reparaciones avisadas, recinto por recinto, y dentro de cada uno lo más grave primero. */
export const planReinspeccion = (inspeccion: string, planta: Planta, hallazgos: Hallazgo[]): PuntoPlan[] =>
  planta.recorrido
    .flatMap((recinto) => ordenarHallazgos(hallazgos.filter((h) => h.recinto === recinto)))
    .map((h, i) => puntoDeReparacion(inspeccion, h, i + 1));

/** Lo que se vio al volver a mirar una reparación. */
export interface Comprobacion {
  inspeccion: string;
  cuando: string;
  /** Nulo para quien repara: no necesita saber quién fue. */
  inspector: string | null;
  resultado: 'quedo_bien' | 'sigue_mal' | 'sin_revisar';
  /** Qué le falta, o por qué no se pudo mirar. */
  motivo: string | null;
}
