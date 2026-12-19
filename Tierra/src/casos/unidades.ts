import { type EstadoUnidad, estadoUnidad, puedeQuedarApta, visitaQueToca, type VisitaQueToca } from '../dominio/cierre.ts';
import { recintoEn } from '../dominio/geometria.ts';
import { motivosDeRevision, numerar, ordenarHallazgos } from '../dominio/hallazgos.ts';
import { cobertura, type Cobertura } from '../dominio/plan.ts';
import type { Comprobacion } from '../dominio/reinspeccion.ts';
import type {
  Aviso,
  Captura,
  Compromiso,
  Contraparte,
  Cuadro,
  Estimacion,
  Evidencia,
  Expediente,
  FilaCosto,
  Hallazgo,
  Inspeccion,
  Medicion,
  Planta,
  Proyecto,
  PuntoRevision,
  Tramo,
  Unidad,
} from '../dominio/tipos.ts';
import { comprobacionesDe } from './comprobaciones.ts';
import { compromisoDe } from './compromisos.ts';
import { proyectoDe } from './datos.ts';
import { Rechazo } from './errores.ts';
import type { Puertos } from './puertos.ts';

type P = Pick<Puertos, 'almacen'>;

// ─── El expediente de una unidad, con todo lo que se puede abrir desde él

export interface VistaHallazgo extends Hallazgo {
  /** Nulo si se descartó antes de aprobar el expediente. */
  numero: number | null;
  /** Por qué mirarlo con cuidado: lo que anotó quien lo hizo y lo que dicen las reglas. */
  motivos: string[];
  evidencias: Evidencia[];
  estimacion: Estimacion | null;
  compromiso: Compromiso | null;
  /** Cada vez que se volvió a mirar si quedó reparado. */
  comprobaciones: Comprobacion[];
  /** El caso en que se le envió a quien repara. */
  envio: string | null;
}

/** Un archivo que mandó quien repara y que muestra cómo quedó. */
export interface AdjuntoCitado {
  /** Como se cita: el mensaje y su lugar en él. */
  ref: string;
  tipo: string;
  cuando: string;
}

export interface VistaUnidad {
  ahora: string;
  proyecto: Pick<Proyecto, 'id' | 'nombre' | 'organizacion' | 'pagaReparaciones'>;
  unidad: Unidad;
  estado: EstadoUnidad;
  apta: { puede: boolean; motivo: string | null };
  /** Qué visita se puede programar ahora. */
  toca: VisitaQueToca;
  planta: Planta;
  inspecciones: (Inspeccion & { cobertura: Cobertura })[];
  /** El vigente. Los anteriores quedan en la traza. */
  expediente: Expediente | null;
  hallazgos: VistaHallazgo[];
  /** Lo que espera una decisión sobre algo ya enviado a reparar. */
  avisos: Aviso[];
  capturas: Captura[];
  /** Solo los cuadros que respaldan un hallazgo. */
  cuadros: Cuadro[];
  mediciones: Medicion[];
  tramos: Tramo[];
  adjuntos: AdjuntoCitado[];
  puntos: PuntoRevision[];
  contrapartes: Contraparte[];
  costos: FilaCosto[];
}

/** Con cuánta seguridad lo propuso el agente. Nulo si lo registró una persona. */
function confianzaDe(p: P, hallazgo: string) {
  const propuesta = p.almacen.uno('desenlaces', { hallazgo, campo: 'hallazgo' });
  return (propuesta?.decision && p.almacen.leer('decisiones', propuesta.decision)?.confianza) || null;
}

function adjuntoDe({ almacen }: P, ref: string): AdjuntoCitado[] {
  const [mensaje, n] = ref.split('/');
  const m = almacen.leer('mensajes', mensaje!);
  const adjunto = m?.adjuntos[Number(n) - 1];
  return adjunto?.clave ? [{ ref, tipo: adjunto.tipo, cuando: m!.cuando }] : [];
}

function verHallazgo(p: P, h: Hallazgo, planta: Planta, numero: number | null): Omit<VistaHallazgo, 'envio'> {
  const { almacen } = p;
  const evidencias = almacen.buscar('evidencias', { hallazgo: h.id });
  const estimacion = almacen.uno('estimaciones', { hallazgo: h.id });
  const medicion = almacen.buscar('mediciones', { hallazgo: h.id, inspeccion: h.inspeccion }).at(-1);
  const reglas = motivosDeRevision({
    hallazgo: h,
    evidencias: evidencias.filter((e) => ['captura', 'cuadro', 'medicion'].includes(e.tipo)).length,
    ubicado: recintoEn(planta, h) !== null,
    confianza: confianzaDe(p, h.id),
    sinPrecio: estimacion?.estado === 'sin_precio',
    medicionNoConcluyente: medicion?.resultado === 'no_concluyente',
  });
  return {
    ...h,
    numero,
    motivos: [...new Set([...h.revisar, ...reglas])],
    evidencias,
    estimacion,
    compromiso: compromisoDe(p, h.id),
    comprobaciones: comprobacionesDe(p, h.id),
  };
}

/** Todo lo que hay de una unidad para deducir en qué está. */
export function situacionDe(p: P, unidad: Unidad) {
  const propias = { unidad: unidad.id };
  const inspecciones = p.almacen.buscar('inspecciones', propias);
  const expedientes = p.almacen.buscar('expedientes', propias);
  const hallazgos = p.almacen.buscar('hallazgos', propias);
  const situacion = { unidad, inspecciones, expedientes, hallazgos };
  return { ...situacion, estado: estadoUnidad(situacion), toca: visitaQueToca(situacion) };
}

/**
 * El número de cada hallazgo de una unidad. Los de un expediente aprobado no cambian más: es como los
 * nombra quien repara.
 */
export function numerosDe(p: P, unidad: string): Map<string, number> {
  const fijos = p.almacen.buscar('expedientes', { unidad }).flatMap((e) => e.orden);
  return numerar(p.almacen.buscar('hallazgos', { unidad }), fijos);
}

export function verUnidad(p: P, id: string): VistaUnidad {
  const { almacen } = p;
  const unidad = almacen.exigir('unidades', id);
  const planta = almacen.exigir('plantas', unidad.planta);
  const { inspecciones, expedientes, hallazgos, estado, toca } = situacionDe(p, unidad);
  const numeros = numerosDe(p, id);
  const envios = almacen.buscar('envios').filter((e) => e.unidad === id);
  const vistas = ordenarHallazgos(hallazgos).map((h) => ({
    ...verHallazgo(p, h, planta, numeros.get(h.id) ?? null),
    envio: envios.find((e) => e.hallazgos.includes(h.id))?.id ?? null,
  }));
  const deLaVisita = { inspeccion: inspecciones.map((i) => i.id) };
  const citados = (tipo: Evidencia['tipo']) => [
    ...new Set(vistas.flatMap((h) => h.evidencias.filter((e) => e.tipo === tipo).map((e) => e.ref))),
  ];
  const { nombre, organizacion, pagaReparaciones, id: proyecto } = proyectoDe(p);
  return {
    ahora: almacen.ahora().toISOString(),
    proyecto: { id: proyecto, nombre, organizacion, pagaReparaciones },
    unidad,
    estado,
    apta: puedeQuedarApta({ estado, hallazgos }),
    toca,
    planta,
    inspecciones: inspecciones.map((i) => ({
      ...i,
      cobertura: cobertura(almacen.buscar('plan', { inspeccion: i.id }), planta.recorrido),
    })),
    expediente: expedientes.at(-1) ?? null,
    hallazgos: vistas.sort((a, b) => (a.numero ?? Infinity) - (b.numero ?? Infinity)),
    avisos: almacen.buscar('avisos', { resuelto: null }).filter((a) => a.caso.unidad === id),
    capturas: almacen.buscar('capturas', deLaVisita),
    cuadros: citados('cuadro').map((c) => almacen.exigir('cuadros', c)),
    mediciones: almacen.buscar('mediciones', deLaVisita),
    tramos: almacen.buscar('tramos', deLaVisita),
    adjuntos: citados('mensaje').flatMap((ref) => adjuntoDe(p, ref)),
    puntos: almacen.buscar('puntos'),
    contrapartes: almacen.buscar('contrapartes'),
    costos: pagaReparaciones ? almacen.buscar('costos') : [],
  };
}

// ─── Lo que decide el responsable sobre la unidad

export function fijarEntrega(p: P, id: string, entregaEl: string | null, quien: string): Unidad {
  return p.almacen.cambiar('unidades', id, { entregaEl }, quien, 'fijar entrega');
}

/** Nadie más que una persona la da por apta (D12). Lo que quede sin reparar se nombra en la nota. */
export function darPorApta(p: P, id: string, nota: string, quien: string): Unidad {
  const unidad = p.almacen.exigir('unidades', id);
  const { estado, hallazgos } = situacionDe(p, unidad);
  const { puede, motivo } = puedeQuedarApta({ estado, hallazgos });
  if (!puede) throw new Rechazo(motivo!);
  const apta = { por: quien, cuando: p.almacen.ahora().toISOString(), nota };
  return p.almacen.guardar('unidades', { ...unidad, apta }, quien, 'dar por apta');
}

export function quitarApta(p: P, id: string, quien: string): Unidad {
  return p.almacen.cambiar('unidades', id, { apta: null }, quien, 'quitar apta');
}
