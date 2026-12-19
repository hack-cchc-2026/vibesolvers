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

/** Una visita tal como ocurrió, para volver a correrla por el mismo camino. */
export interface Sesion {
  version: 1;
  unidad: string;
  duracionMs: number;
  turnos: { ms: number; texto: string }[];
  acciones: { ms: number; clave: string; tipo: string; datos: unknown; creado: string | null }[];
  cuadros: { ms: number; clave: string; cambio: number }[];
  capturas: Pick<Captura, 'id' | 'clave' | 'ancho' | 'alto' | 'ms'>[];
}

export function exportarSesion(p: Puertos, id: string): Sesion {
  const i = p.almacen.exigir('inspecciones', id);
  const propias = { inspeccion: id };
  return {
    version: 1,
    unidad: i.unidad,
    duracionMs: i.inicio && i.fin ? new Date(i.fin).getTime() - new Date(i.inicio).getTime() : 0,
    turnos: p.almacen
      .buscar('turnos', propias)
      .filter((t) => t.quien !== 'agente')
      .map(({ ms, texto }) => ({ ms, texto })),
    acciones: p.almacen
      .buscar('acciones', propias)
      .map(({ ms, id: clave, tipo, datos, creado }) => ({ ms, clave, tipo, datos, creado })),
    cuadros: p.almacen.buscar('cuadros', propias).map(({ ms, clave, cambio }) => ({ ms, clave, cambio })),
    capturas: p.almacen
      .buscar('capturas', propias)
      .map(({ id: captura, clave, ancho, alto, ms }) => ({ id: captura, clave, ancho, alto, ms })),
  };
}
