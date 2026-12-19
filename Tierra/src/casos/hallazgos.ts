import { contrapartePara } from '../dominio/contrapartes.ts';
import { centroide, recintoEn } from '../dominio/geometria.ts';
import { type AccionHallazgo, cambiarEstado } from '../dominio/hallazgos.ts';
import { verificacionesPorHallazgo } from '../dominio/plan.ts';
import { bloquea, plazoObjetivo } from '../dominio/prioridad.ts';
import { diaDe } from '../dominio/tiempo.ts';
import type {
  Evidencia,
  Hallazgo,
  Inspeccion,
  OrigenHallazgo,
  Partida,
  Punto2D,
  PuntoPlan,
  Severidad,
} from '../dominio/tipos.ts';
import { descartarPropuesta, resolverCampo } from './desenlaces.ts';
import { Rechazo } from './errores.ts';
import { proyectoDe, type SoloDatos } from './datos.ts';

type P = SoloDatos;

export interface DatosHallazgo {
  puntoPlan: string | null;
  recinto: string;
  elemento: string | null;
  titulo: string;
  descripcion: string;
  justificacion: string;
  partida: Partida;
  severidad: Severidad;
  /** Dónde va el pin. Si no se indica, donde está el elemento. */
  lugar: Punto2D | null;
  ms: number | null;
}

/** Lo que las reglas deducen de la partida y la severidad. Se recalcula cada vez que cambian. */
export function clasificar(
  p: P,
  de: Pick<Hallazgo, 'unidad' | 'punto' | 'partida' | 'severidad'>,
): Pick<Hallazgo, 'bloqueaEntrega' | 'contraparte' | 'plazoObjetivo'> {
  const punto = de.punto ? p.almacen.leer('puntos', de.punto) : null;
  const bloqueaEntrega = bloquea(de.severidad, punto);
  return {
    bloqueaEntrega,
    contraparte: contrapartePara(de.partida, p.almacen.buscar('contrapartes'))?.id ?? null,
    plazoObjetivo: plazoObjetivo(
      de.severidad,
      bloqueaEntrega,
      diaDe(p.almacen.ahora()),
      p.almacen.exigir('unidades', de.unidad).entregaEl,
      proyectoDe(p).plazos,
    ),
  };
}

/**
 * Guarda un hallazgo nuevo, o reescribe el que el agente había propuesto para el mismo punto y que
 * nadie ha respondido. Si no es de un punto del plan, se reconoce por su elemento.
 */
export function anotarHallazgo(
  p: P,
  inspeccion: Inspeccion,
  datos: DatosHallazgo,
  de: { origen: OrigenHallazgo; estado: 'propuesto' | 'por_confirmar' | 'confirmado'; quien: string },
): Hallazgo {
  const unidad = p.almacen.exigir('unidades', inspeccion.unidad);
  const planta = p.almacen.exigir('plantas', unidad.planta);
  const recinto = planta.recintos.find((r) => r.id === datos.recinto);
  if (!recinto) throw new Rechazo(`No existe el recinto «${datos.recinto}»`);
  const elemento = datos.elemento
    ? planta.elementos.find((e) => e.id === datos.elemento && e.recinto === recinto.id)
    : null;
  if (elemento === undefined) throw new Rechazo(`«${datos.elemento}» no está en ${recinto.nombre}`);
  const puntoPlan = datos.puntoPlan ? p.almacen.exigir('plan', datos.puntoPlan) : null;
  if (puntoPlan && puntoPlan.inspeccion !== inspeccion.id) {
    throw new Rechazo(`${puntoPlan.id} es de otra inspección`);
  }
  if (puntoPlan?.reparacion) {
    throw new Rechazo(
      `Ahí se comprueba ${puntoPlan.reparacion}. Si no quedó bien se marca en el punto; si es otro daño, regístralo sin punto`,
    );
  }
  const iguales = p.almacen
    .buscar('hallazgos', { inspeccion: inspeccion.id })
    .filter((h) =>
      puntoPlan
        ? h.puntoPlan === puntoPlan.id && h.estado !== 'descartado'
        : !h.puntoPlan && h.elemento === datos.elemento && h.estado === 'propuesto',
    );
  const registrado = iguales.find((h) => h.estado !== 'propuesto');
  if (registrado) {
    throw new Rechazo(
      `Ese punto ya tiene ${registrado.id}: ${registrado.titulo}. Si es otro daño, regístralo sin punto`,
    );
  }
  const previo = iguales[0];
  const ahora = p.almacen.ahora().toISOString();
  const propios = {
    unidad: unidad.id,
    punto: puntoPlan?.punto ?? null,
    partida: datos.partida,
    severidad: datos.severidad,
  };
  const lugar = datos.lugar ?? elemento ?? centroide(recinto.poligono);
  const hallazgo: Hallazgo = {
    id: previo?.id ?? p.almacen.siguienteId('HAL'),
    ...propios,
    inspeccion: inspeccion.id,
    puntoPlan: puntoPlan?.id ?? null,
    recinto: recinto.id,
    elemento: elemento?.id ?? null,
    x: Math.round(lugar.x),
    y: Math.round(lugar.y),
    titulo: datos.titulo,
    descripcion: datos.descripcion,
    justificacion: datos.justificacion,
    ...clasificar(p, propios),
    cantidad: null,
    unidadCantidad: null,
    origenCantidad: null,
    origen: de.origen,
    redactadoPor: de.origen === 'segunda_pasada' ? 'revisor' : de.origen,
    estado: de.estado,
    revisar: [],
    motivoDescarte: null,
    reincidencias: 0,
    ms: datos.ms,
    creado: previo?.creado ?? ahora,
    actualizado: ahora,
  };
  return p.almacen.guardar('hallazgos', hallazgo, de.quien, previo ? 'corregir' : 'registrar');
}

/** Cambia el estado de un hallazgo por el único camino permitido. */
export function moverHallazgo(
  p: P,
  id: string,
  accion: AccionHallazgo,
  quien: string,
  cambios: Partial<Hallazgo> = {},
): Hallazgo {
  const h = p.almacen.exigir('hallazgos', id);
  const estado = cambiarEstado(h.estado, accion);
  if (!estado) {
    throw new Rechazo(`${id} está ${h.estado.replaceAll('_', ' ')}: no se puede ${accion.replaceAll('_', ' ')}`);
  }
  const actualizado = p.almacen.ahora().toISOString();
  return p.almacen.guardar('hallazgos', { ...h, ...cambios, estado, actualizado }, quien, accion);
}

/** Le deja al responsable por qué tiene que mirar este hallazgo con cuidado. */
export function marcarParaRevisar(p: P, id: string, motivos: string[], quien: string): void {
  const h = p.almacen.exigir('hallazgos', id);
  const nuevos = motivos.filter((m) => !h.revisar.includes(m));
  if (nuevos.length === 0) return;
  p.almacen.guardar('hallazgos', { ...h, revisar: [...h.revisar, ...nuevos] }, quien, 'marcar para revisar');
}

/** Suma un respaldo a un hallazgo. Repetirlo no lo duplica. */
export function respaldar(
  p: P,
  hallazgo: string,
  respaldo: Pick<Evidencia, 'tipo' | 'ref'> & Partial<Evidencia>,
  quien: string,
): void {
  const ya = p.almacen
    .buscar('evidencias', { hallazgo })
    .some((e) => e.tipo === respaldo.tipo && e.ref === respaldo.ref);
  if (ya) return;
  p.almacen.guardar(
    'evidencias',
    {
      desdeMs: null,
      hastaMs: null,
      etapa: 'antes',
      ...respaldo,
      id: p.almacen.siguienteId('EVI', 5),
      hallazgo,
    },
    quien,
    'respaldar',
  );
}

/** Cuánto video alrededor de un hallazgo se guarda como respaldo. */
const ANTES_MS = 12_000;
const DESPUES_MS = 6_000;

/** Le suma a un hallazgo lo que ya había en la visita sobre ese punto: video, fotos y medición. */
export function respaldarConLaVisita(p: P, h: Hallazgo, cuadro: string | null, quien: string): void {
  if (h.ms !== null) {
    respaldar(
      p,
      h.id,
      {
        tipo: 'tramo',
        ref: h.inspeccion,
        desdeMs: Math.max(0, h.ms - ANTES_MS),
        hastaMs: h.ms + DESPUES_MS,
      },
      quien,
    );
  }
  if (cuadro) respaldar(p, h.id, { tipo: 'cuadro', ref: cuadro }, quien);
  if (!h.puntoPlan) return;
  for (const captura of p.almacen.buscar('capturas', { inspeccion: h.inspeccion })) {
    if (captura.puntoPlan !== h.puntoPlan || captura.hallazgo) continue;
    p.almacen.guardar('capturas', { ...captura, hallazgo: h.id }, quien, 'asociar');
    respaldar(p, h.id, { tipo: 'captura', ref: captura.id }, quien);
  }
  const medicion = p.almacen
    .buscar('mediciones', { inspeccion: h.inspeccion })
    .findLast((m) => m.puntoPlan === h.puntoPlan);
  if (medicion) {
    p.almacen.guardar('mediciones', { ...medicion, hallazgo: h.id }, quien, 'asociar');
    respaldar(p, h.id, { tipo: 'medicion', ref: medicion.id }, quien);
  }
}

/** Qué más hay que mirar por este hallazgo, sin guardarlo todavía. */
export function verificacionesDe(
  p: P,
  h: Pick<Hallazgo, 'id' | 'punto' | 'recinto' | 'unidad' | 'inspeccion'>,
  plan: PuntoPlan[] = p.almacen.buscar('plan', { inspeccion: h.inspeccion }),
): PuntoPlan[] {
  const base = p.almacen.buscar('puntos');
  const punto = base.find((x) => x.id === h.punto);
  if (!punto) return [];
  const unidad = p.almacen.exigir('unidades', h.unidad);
  const planta = p.almacen.exigir('plantas', unidad.planta);
  const { adelantar, agregar } = verificacionesPorHallazgo(
    { hallazgo: h.id, punto, recinto: h.recinto },
    plan,
    planta,
    base,
  );
  return [...adelantar, ...agregar];
}

/**
 * Lo que respondió una persona sobre un hallazgo propuesto: el inspector en la visita, o el responsable
 * después. Al aceptarlo durante la visita se suman al plan las verificaciones que trae. Al descartarlo,
 * el punto queda conforme, salvo que la medición diga otra cosa.
 */
export function responderHallazgo(
  p: P,
  id: string,
  acepta: boolean,
  de: { quien: string; ms: number; motivo: string | null },
): { hallazgo: Hallazgo; verificaciones: PuntoPlan[] } {
  const antes = p.almacen.exigir('hallazgos', id);
  // La pantalla y la voz pueden mandar la misma respuesta.
  if (antes.estado === (acepta ? 'confirmado' : 'descartado')) return { hallazgo: antes, verificaciones: [] };
  return p.almacen.transaccion(() => {
    const hallazgo = moverHallazgo(p, id, acepta ? 'confirmar' : 'descartar', de.quien, {
      motivoDescarte: acepta ? null : (de.motivo ?? 'El inspector dijo que no'),
    });
    if (acepta) resolverCampo(p, { hallazgo: id }, 'hallazgo', 'sí', de.quien);
    else descartarPropuesta(p, { hallazgo: id }, de.quien, de.motivo);

    const punto = hallazgo.puntoPlan ? p.almacen.leer('plan', hallazgo.puntoPlan) : null;
    if (!acepta) {
      if (punto) {
        const fuera = p.almacen
          .buscar('mediciones', { hallazgo: id })
          .some((m) => m.resultado === 'fuera');
        p.almacen.guardar(
          'plan',
          {
            ...punto,
            estado: fuera ? 'no_revisado' : 'conforme',
            motivo: fuera ? 'La medición está fuera de tolerancia, pero se descartó el hallazgo' : null,
            ms: de.ms,
          },
          de.quien,
          'resolver',
        );
      }
      return { hallazgo, verificaciones: [] };
    }
    if (punto) {
      p.almacen.guardar('plan', { ...punto, estado: 'hallazgo', motivo: null, ms: de.ms }, de.quien, 'resolver');
    }
    const { estado } = p.almacen.exigir('inspecciones', hallazgo.inspeccion);
    const verificaciones = estado === 'en_curso' ? verificacionesDe(p, hallazgo) : [];
    for (const v of verificaciones) p.almacen.guardar('plan', v, 'sistema', 'verificar por hallazgo');
    return { hallazgo, verificaciones };
  });
}

/** Mueve el pin. Si cae en otro recinto, el hallazgo se va con él. */
export function ubicarHallazgo(p: P, id: string, lugar: Punto2D, quien: string): Hallazgo {
  const h = p.almacen.exigir('hallazgos', id);
  const unidad = p.almacen.exigir('unidades', h.unidad);
  const planta = p.almacen.exigir('plantas', unidad.planta);
  const recinto = recintoEn(planta, lugar);
  if (!recinto) throw new Rechazo('Ese lugar está fuera de la planta');
  const cambioRecinto = recinto.id !== h.recinto;
  return p.almacen.guardar(
    'hallazgos',
    {
      ...h,
      x: Math.round(lugar.x),
      y: Math.round(lugar.y),
      recinto: recinto.id,
      elemento: cambioRecinto ? null : h.elemento,
      actualizado: p.almacen.ahora().toISOString(),
    },
    quien,
    'ubicar',
  );
}
