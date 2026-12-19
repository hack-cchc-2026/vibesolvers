import { cobertura, type Cobertura, proximosPuntos } from '../dominio/plan.ts';
import { ordenarHallazgos } from '../dominio/hallazgos.ts';
import type {
  Captura,
  Hallazgo,
  Inspeccion,
  Medicion,
  Planta,
  PuntoPlan,
  PuntoRevision,
  Turno,
} from '../dominio/tipos.ts';
import { proyectoDe, type Puertos } from './puertos.ts';
import { visitaDe } from './visita.ts';

/** Si algo funciona y, si no, por qué y qué punto de FALTA.md lo resuelve. */
export interface Disponible {
  disponible: boolean;
  motivo: string | null;
  falta: string | null;
}

export interface EstadoVisita {
  /** Hora del servidor, para que el celular cuente los segundos igual que nosotros. */
  ahora: string;
  proyecto: { id: string; nombre: string; organizacion: string };
  inspeccion: Inspeccion;
  unidad: { id: string; nombre: string; entregaEl: string | null };
  planta: Planta;
  base: PuntoRevision[];
  plan: PuntoPlan[];
  cobertura: Cobertura;
  /** El punto actual y los que vienen. */
  proximos: string[];
  hallazgos: Hallazgo[];
  mediciones: Medicion[];
  capturas: Captura[];
  turnos: Turno[];
  guia: Disponible;
  voz: Disponible;
}

const disponible = (falta: { message: string; falta: string } | null): Disponible => ({
  disponible: falta === null,
  motivo: falta?.message ?? null,
  falta: falta?.falta ?? null,
});

/** Todo lo que necesita el celular para seguir la visita, también sin señal. */
export function verVisita(p: Puertos, id: string): EstadoVisita {
  const { inspeccion, unidad, planta, base, plan } = visitaDe(p, id);
  const { almacen } = p;
  const proyecto = proyectoDe(p);
  const usados = new Set(plan.map((x) => x.punto));
  const actual = plan.find((x) => x.id === inspeccion.puntoActual);
  const proximos = proximosPuntos(
    plan.filter((x) => x.id !== actual?.id),
    planta.recorrido,
    inspeccion.recintoActual,
    4,
  ).map((x) => x.id);
  return {
    ahora: almacen.ahora().toISOString(),
    proyecto: { id: proyecto.id, nombre: proyecto.nombre, organizacion: proyecto.organizacion },
    inspeccion,
    unidad: { id: unidad.id, nombre: unidad.nombre, entregaEl: unidad.entregaEl },
    planta,
    base: [...base.values()].filter((x) => usados.has(x.id)),
    plan,
    cobertura: cobertura(plan, planta.recorrido),
    proximos: actual ? [actual.id, ...proximos] : proximos,
    hallazgos: ordenarHallazgos(almacen.buscar('hallazgos', { inspeccion: id })),
    mediciones: almacen.buscar('mediciones', { inspeccion: id }),
    capturas: almacen.buscar('capturas', { inspeccion: id }),
    turnos: almacen.buscar('turnos', { inspeccion: id }),
    guia: disponible(p.arnes.falta),
    voz: disponible(p.voz.falta),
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

export function exportarSesion(p: Puertos, id: string): Sesion {
  const { almacen } = p;
  const propias = { inspeccion: id };
  const nombres = new Map(
    almacen.buscar('plan', propias).map((x) => [x.id, `${x.punto}@${x.elemento}`] as const),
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
