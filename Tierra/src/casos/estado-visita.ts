import { cobertura, type Cobertura, proximosPuntos } from '../dominio/plan.ts';
import { ordenarHallazgos } from '../dominio/hallazgos.ts';
import type { Reparacion } from '../dominio/reinspeccion.ts';
import type {
  Captura,
  Hallazgo,
  Inspeccion,
  Medicion,
  Planta,
  Proyecto,
  PuntoPlan,
  PuntoRevision,
  Turno,
  Unidad,
} from '../dominio/tipos.ts';
import { proyectoDe, type SoloDatos } from './datos.ts';
import { visitaDe } from './visita.ts';

/** Si algo funciona y, si no, por qué y qué punto de FALTA.md lo resuelve. */
export interface Disponible {
  disponible: boolean;
  motivo: string | null;
  falta: string | null;
}

/** Una foto para comparar: cómo estaba, cómo se vio la última vez que se volvió, o la que mandó quien reparó. */
export interface FotoParaComparar {
  momento: 'antes' | 'regreso' | 'empresa';
  clave: string;
  /** Sus medidas y el daño marcado, si la tomó el inspector. */
  captura: Pick<Captura, 'ancho' | 'alto' | 'marca'> | null;
}

/** Una reparación por comprobar, con lo que hace falta para saber si quedó bien. */
export interface ReparacionVista extends Reparacion {
  /** Como se la nombra a quien repara: «punto 3». */
  numero: number | null;
  contraparte: string | null;
  fotos: FotoParaComparar[];
}

export interface EstadoVisita {
  /** Hora del servidor, para que el celular cuente los segundos igual que nosotros. */
  ahora: string;
  proyecto: Proyecto;
  inspeccion: Inspeccion;
  unidad: Unidad;
  planta: Planta;
  /** Completa: un hallazgo puede pedir verificaciones que no estaban en el plan. */
  base: PuntoRevision[];
  plan: PuntoPlan[];
  cobertura: Cobertura;
  /** El punto actual y los que vienen. */
  proximos: string[];
  hallazgos: Hallazgo[];
  mediciones: Medicion[];
  capturas: Captura[];
  turnos: Turno[];
  /** Lo que el celular ya subió: la clave de cada operación y lo que creó. */
  hechas: Record<string, string | null>;
  /** Vacío si no es una reinspección. */
  reparaciones: ReparacionVista[];
  guia: Disponible;
  voz: Disponible;
}

/** Lo que el celular no puede deducir solo: se lo queda de la última vez que habló con el servidor. */
export type DelServidor = Pick<EstadoVisita, 'guia' | 'voz' | 'reparaciones'>;

export const disponible = (falta: { message: string; falta: string } | null): Disponible => ({
  disponible: falta === null,
  motivo: falta?.message ?? null,
  falta: falta?.falta ?? null,
});

/** Todo lo que necesita el celular para seguir la visita, también sin señal. */
export function verVisita(p: SoloDatos, id: string, delServidor: DelServidor): EstadoVisita {
  const { inspeccion, unidad, planta, base, plan } = visitaDe(p, id);
  const { almacen } = p;
  const actual = plan.find((x) => x.id === inspeccion.puntoActual);
  const proximos = proximosPuntos(
    plan.filter((x) => x.id !== actual?.id),
    planta.recorrido,
    inspeccion.recintoActual,
    4,
  ).map((x) => x.id);
  return {
    ahora: almacen.ahora().toISOString(),
    proyecto: proyectoDe(p),
    inspeccion,
    unidad,
    planta,
    base: [...base.values()],
    plan,
    cobertura: cobertura(plan, planta.recorrido),
    proximos: actual ? [actual.id, ...proximos] : proximos,
    hallazgos: ordenarHallazgos(almacen.buscar('hallazgos', { inspeccion: id })),
    mediciones: almacen.buscar('mediciones', { inspeccion: id }),
    capturas: almacen.buscar('capturas', { inspeccion: id }),
    turnos: almacen.buscar('turnos', { inspeccion: id }),
    hechas: Object.fromEntries(
      almacen.buscar('acciones', { inspeccion: id }).map((a) => [a.id, a.creado] as const),
    ),
    ...delServidor,
  };
}

/**
 * Una visita tal como ocurrió, para volver a correrla por el mismo camino (`npm run repetir`).
 * Los puntos se nombran por su lugar, «PR-01@puerta-bano», porque los números cambian de una
 * inspección a otra.
 */
export interface Sesion {
  version: 1;
  turnos: { ms: number; texto: string }[];
  operaciones: { ms: number; operacion: { tipo: string } & Record<string, unknown> }[];
  cuadros: { ms: number; archivo: string; cambio: number }[];
  capturas: { ms: number; archivo: string; ancho: number; alto: number; punto: string | null }[];
}

export function exportarSesion(p: SoloDatos, id: string): Sesion {
  const { almacen } = p;
  const propias = { inspeccion: id };
  const nombres = new Map(
    almacen.buscar('plan', propias).map((x) => [x.id, x.reparacion ?? `${x.punto}@${x.elemento}`] as const),
  );
  for (const h of almacen.buscar('hallazgos', propias)) {
    nombres.set(h.id, (h.puntoPlan && nombres.get(h.puntoPlan)) || `@${h.elemento}`);
  }
  // Lo creado sin señal se conoce por la clave que le puso el celular.
  const acciones = almacen.buscar('acciones', propias);
  for (const a of acciones) {
    const nombre = a.creado && nombres.get(a.creado);
    if (nombre) nombres.set(a.id, nombre);
  }
  const porNombre = (datos: object) =>
    Object.fromEntries(
      Object.entries(datos).map(([k, v]) => [k, (typeof v === 'string' && nombres.get(v)) || v]),
    );
  const archivo = (clave: string) => clave.split('/').slice(2).join('/');
  // Cumplir una orden de medir o de sacar una foto depende de lo que el agente pida esta vez.
  const sinRepetir = ['captura', 'marca', 'cancelar_orden'];
  return {
    version: 1,
    turnos: almacen
      .buscar('turnos', propias)
      .filter((t) => t.quien !== 'agente')
      .map(({ ms, texto }) => ({ ms, texto })),
    operaciones: acciones
      .filter((a) => !sinRepetir.includes(a.tipo))
      .map(({ ms, tipo, datos }) => ({ ms, operacion: { tipo, ...porNombre(datos as object) } })),
    cuadros: almacen
      .buscar('cuadros', propias)
      .map(({ ms, clave, cambio }) => ({ ms, archivo: archivo(clave), cambio })),
    capturas: almacen.buscar('capturas', propias).map((c) => ({
      ms: c.ms,
      archivo: archivo(c.clave),
      ancho: c.ancho,
      alto: c.alto,
      punto: c.puntoPlan && (nombres.get(c.puntoPlan) ?? null),
    })),
  };
}
