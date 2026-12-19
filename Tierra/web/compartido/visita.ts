import type { EstadoVisita, ReparacionVista } from '../../src/casos/estado-visita.ts';
import { numerar } from '../../src/dominio/hallazgos.ts';
import { NOMBRE_ESTADO_REPARACION } from '../../src/dominio/nombres.ts';
import { type Indicacion, indicacionDe } from '../../src/dominio/reinspeccion.ts';
import type { Hallazgo, PuntoPlan, PuntoRevision } from '../../src/dominio/tipos.ts';
import type { Pin } from './Planta.tsx';

/** Cómo se leen los datos de una visita. La miran igual el celular de quien inspecciona y el panel. */

/** Un punto del plan con todo lo que se muestra de él. */
export interface PuntoVisto {
  plan: PuntoPlan;
  /** Qué se hace ahí. */
  indicacion: Indicacion;
  /** De la base. Nulo en una reparación que no salió de ninguno de sus puntos. */
  revision: PuntoRevision | null;
  /** Lo que se comprueba, si es una reinspección. */
  reparacion: ReparacionVista | null;
  /** El elemento o, si no se sabe cuál es, el recinto. */
  lugar: string;
}

export const esReinspeccion = (e: EstadoVisita) => e.inspeccion.tipo === 'reinspeccion';

export const nombreRecinto = (e: EstadoVisita, id: string | null) =>
  e.planta.recintos.find((r) => r.id === id)?.nombre ?? '';

export function verPunto(e: EstadoVisita, id: string | null): PuntoVisto | null {
  const plan = e.plan.find((x) => x.id === id);
  if (!plan) return null;
  const base = new Map(e.base.map((x) => [x.id, x]));
  const reparaciones = new Map(e.reparaciones.map((r) => [r.hallazgo.id, r]));
  return {
    plan,
    indicacion: indicacionDe(plan, base, reparaciones),
    revision: base.get(plan.punto ?? '') ?? null,
    reparacion: reparaciones.get(plan.reparacion ?? '') ?? null,
    lugar: e.planta.elementos.find((x) => x.id === plan.elemento)?.nombre ?? nombreRecinto(e, plan.recinto),
  };
}

/** Los hallazgos de esta visita, sin los que se descartaron. */
export const encontrados = (e: EstadoVisita): Hallazgo[] => e.hallazgos.filter((h) => h.estado !== 'descartado');

const enSuLugar = ({ id, x, y, severidad }: Hallazgo) => ({ id, x, y, tono: severidad });

/**
 * Lo que se marca en la planta. En una reinspección, cada reparación va con su número de siempre; un
 * problema nuevo todavía no tiene.
 */
export function pinesDe(e: EstadoVisita): Pin[] {
  const propios = encontrados(e);
  const numeros = esReinspeccion(e) ? null : numerar(propios);
  return [
    ...e.reparaciones.map((r): Pin => {
      const estado = e.plan.find((x) => x.reparacion === r.hallazgo.id)?.estado ?? 'pendiente';
      return {
        ...enSuLugar(r.hallazgo),
        marca: r.numero ?? '•',
        titulo: `${r.hallazgo.titulo}: ${NOMBRE_ESTADO_REPARACION[estado].toLowerCase()}`,
        hueco: estado === 'pendiente',
        ...(estado === 'conforme' && { tono: 'bien' }),
      };
    }),
    ...propios.map(
      (h): Pin => ({
        ...enSuLugar(h),
        marca: numeros ? (numeros.get(h.id) ?? '?') : '+',
        titulo: numeros ? h.titulo : `Nuevo: ${h.titulo}`,
        hueco: h.estado === 'propuesto' || h.estado === 'por_confirmar',
      }),
    ),
  ];
}
