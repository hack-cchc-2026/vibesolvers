import { programar } from '../almacen/tareas.ts';
import { areaRealM2 } from '../dominio/geometria.ts';
import { evaluarMedicion, GIRO_MINIMO, type Lectura, medirPorInversion } from '../dominio/medicion.ts';
import { cobertura, type Cobertura, restoConforme, siguientePunto } from '../dominio/plan.ts';
import { type Indicacion, indicacionDe, type Reparacion } from '../dominio/reinspeccion.ts';
import type {
  Captura,
  Cuadro,
  Hallazgo,
  Inspeccion,
  Medicion,
  Orden,
  Planta,
  Punto2D,
  PuntoPlan,
  PuntoRevision,
  Tramo,
  Unidad,
} from '../dominio/tipos.ts';
import { Rechazo } from './errores.ts';
import { moverHallazgo, respaldar } from './hallazgos.ts';
import type { SoloDatos } from './datos.ts';

type P = SoloDatos;

/**
 * Lo que pasa durante una visita. El agente y la pantalla del celular usan estas mismas funciones:
 * si la voz falla, se sigue tocando, y el resultado queda igual.
 */

/** Quién actúa y en qué momento de la sesión. */
export interface Momento {
  quien: string;
  ms: number;
  /** Con qué clave lo mandó el celular, si se hizo tocando la pantalla. */
  clave?: string;
}

/** Todo lo que define a una visita, de una vez. */
export interface Visita {
  inspeccion: Inspeccion;
  unidad: Unidad;
  planta: Planta;
  base: Map<string, PuntoRevision>;
  plan: PuntoPlan[];
  /** Las reparaciones que se comprueban, por hallazgo. Vacío si no es una reinspección. */
  reparaciones: Map<string, Reparacion>;
}

/** Con la última medida que no cumplía, sin contar lo que se mida en esta visita. */
function reparacionDe(p: P, inspeccion: string, hallazgo: string): Reparacion {
  const medicion = p.almacen
    .buscar('mediciones', { hallazgo })
    .findLast((m) => m.resultado === 'fuera' && m.inspeccion !== inspeccion);
  return { hallazgo: p.almacen.exigir('hallazgos', hallazgo), medicion: medicion ?? null };
}

export function visitaDe(p: P, id: string): Visita {
  const inspeccion = p.almacen.exigir('inspecciones', id);
  const unidad = p.almacen.exigir('unidades', inspeccion.unidad);
  const plan = p.almacen.buscar('plan', { inspeccion: id });
  return {
    inspeccion,
    unidad,
    planta: p.almacen.exigir('plantas', unidad.planta),
    base: new Map(p.almacen.buscar('puntos').map((x) => [x.id, x])),
    plan,
    reparaciones: new Map(
      plan.flatMap(({ reparacion }) => (reparacion ? [[reparacion, reparacionDe(p, id, reparacion)] as const] : [])),
    ),
  };
}

/** Qué se hace en un punto: lo que dice la base o, si es una reparación, cómo se comprueba. */
export const indicacionEn = (v: Visita, punto: PuntoPlan): Indicacion =>
  indicacionDe(punto, v.base, v.reparaciones);

export function enCurso(p: P, id: string): Inspeccion {
  const inspeccion = p.almacen.exigir('inspecciones', id);
  if (inspeccion.estado === 'programada') throw new Rechazo('La visita todavía no empieza');
  if (inspeccion.estado !== 'en_curso') throw new Rechazo('La visita ya se cerró');
  return inspeccion;
}

/** En qué milisegundo de la sesión estamos, según el servidor. */
export const msDeSesion = (p: P, i: Inspeccion) =>
  i.inicio ? Math.max(0, p.almacen.ahora().getTime() - new Date(i.inicio).getTime()) : 0;

/** Cómo se nombra un punto del plan: «Cerradura, puerta del baño». */
export function nombrePunto(v: Visita, punto: PuntoPlan): string {
  const { elementos, recintos } = v.planta;
  const lugar =
    elementos.find((e) => e.id === punto.elemento)?.nombre ??
    recintos.find((r) => r.id === punto.recinto)?.nombre ??
    punto.recinto;
  return `${indicacionEn(v, punto).titulo}, ${lugar.toLowerCase()}`;
}

function puntoDe(p: P, inspeccion: string, id: string): PuntoPlan {
  const punto = p.almacen.exigir('plan', id);
  if (punto.inspeccion !== inspeccion) throw new Rechazo(`${id} es de otra visita`);
  return punto;
}

// ─── Recorrido

/** Empieza la visita. Sin señal, el celular la inicia solo y avisa después a qué hora fue. */
export function iniciarVisita(p: P, id: string, quien: string, cuando?: Date): Inspeccion {
  const { inspeccion, plan, planta } = visitaDe(p, id);
  if (inspeccion.estado === 'en_curso') return inspeccion;
  if (inspeccion.estado !== 'programada') throw new Rechazo('La visita ya se cerró');
  const ahora = p.almacen.ahora();
  const primero = siguientePunto(plan, planta.recorrido, null);
  return p.almacen.guardar(
    'inspecciones',
    {
      ...inspeccion,
      estado: 'en_curso',
      inicio: (cuando && cuando < ahora ? cuando : ahora).toISOString(),
      puntoActual: primero?.id ?? null,
      recintoActual: primero?.recinto ?? planta.recorrido[0] ?? null,
    },
    quien,
    'iniciar',
  );
}

/** Deja como actual el próximo punto según la regla. */
export function avanzar(p: P, id: string, quien: string): PuntoPlan | null {
  const { inspeccion, plan, planta } = visitaDe(p, id);
  const siguiente = siguientePunto(plan, planta.recorrido, inspeccion.recintoActual);
  p.almacen.guardar(
    'inspecciones',
    {
      ...inspeccion,
      puntoActual: siguiente?.id ?? null,
      recintoActual: siguiente?.recinto ?? inspeccion.recintoActual,
    },
    quien,
    'avanzar',
  );
  return siguiente;
}

/** Va a donde diga el inspector: a un recinto, o a un punto en particular. */
export function irA(
  p: P,
  id: string,
  destino: { recinto: string } | { puntoPlan: string },
  quien: string,
): PuntoPlan | null {
  enCurso(p, id);
  const { inspeccion, plan, planta } = visitaDe(p, id);
  let punto: PuntoPlan | null;
  let recinto: string;
  if ('puntoPlan' in destino) {
    punto = puntoDe(p, id, destino.puntoPlan);
    recinto = punto.recinto;
  } else {
    recinto = destino.recinto;
    if (!planta.recintos.some((r) => r.id === recinto)) throw new Rechazo(`No existe el recinto «${recinto}»`);
    const propios = plan.filter((x) => x.recinto === recinto);
    punto = siguientePunto(propios, [recinto], recinto);
    // Volver a un recinto es también volver a lo que había quedado para después.
    if (punto?.aplazado) punto = p.almacen.guardar('plan', { ...punto, aplazado: false }, quien, 'retomar');
  }
  p.almacen.guardar(
    'inspecciones',
    { ...inspeccion, recintoActual: recinto, puntoActual: punto?.id ?? null },
    quien,
    'ir',
  );
  return punto;
}

export type Resolucion =
  | { estado: 'conforme' }
  | { estado: 'no_revisado'; motivo: string }
  /** Se deja para después. */
  | { estado: 'pendiente'; motivo: string | null }
  /** La reparación no quedó bien. Un problema nuevo no va aquí: se registra como hallazgo. */
  | { estado: 'hallazgo'; motivo: string };

/** Cómo quedó una reparación, para ponerlo al lado de cómo estaba. */
function pedirFotoDeReparacion(p: P, id: string, punto: PuntoPlan, hallazgo: string, { quien, clave }: Momento): void {
  const hay = p.almacen.buscar('capturas', { inspeccion: id }).some((c) => c.hallazgo === hallazgo);
  if (hay) return;
  const { titulo } = p.almacen.exigir('hallazgos', hallazgo);
  ordenar(p, id, { tipo: 'capturar', puntoPlan: punto.id, hallazgo, medicion: null, texto: titulo }, quien, clave);
}

/**
 * Cierra un punto con lo que dijo el inspector. Un punto que se mide no queda conforme de palabra:
 * ahí decide el número.
 */
export function resolverPunto(
  p: P,
  id: string,
  puntoPlan: string,
  resolucion: Resolucion,
  momento: Momento,
): PuntoPlan {
  const { quien, ms } = momento;
  const inspeccion = enCurso(p, id);
  const punto = puntoDe(p, id, puntoPlan);
  if (resolucion.estado === 'hallazgo' && !punto.reparacion) {
    throw new Rechazo('Ese punto no es una reparación: un problema nuevo se registra como hallazgo');
  }
  const registrado = p.almacen
    .buscar('hallazgos', { inspeccion: id })
    .find((h) => h.puntoPlan === puntoPlan && h.estado !== 'descartado');
  if (registrado) {
    throw new Rechazo(
      registrado.estado === 'propuesto'
        ? `Falta que el inspector responda si se registra ${registrado.id}`
        : `Ese punto ya tiene un hallazgo registrado: ${registrado.id}`,
    );
  }
  if (resolucion.estado === 'conforme' && indicacionEn(visitaDe(p, id), punto).metodo === 'medicion') {
    const medicion = ultimaMedicion(p, id, puntoPlan);
    if (!medicion) throw new Rechazo('Ese punto se mide. Pide la medición, o déjalo sin revisar con su motivo');
    if (medicion.resultado === 'fuera') {
      throw new Rechazo(`${medicion.id} está fuera de tolerancia: no puede quedar conforme`);
    }
    if (medicion.resultado === 'no_concluyente') {
      throw new Rechazo(`${medicion.id} no fue concluyente: hay que repetirla`);
    }
  }
  const listo = p.almacen.guardar(
    'plan',
    {
      ...punto,
      estado: resolucion.estado,
      aplazado: resolucion.estado === 'pendiente',
      motivo: 'motivo' in resolucion ? resolucion.motivo : null,
      ms: resolucion.estado === 'pendiente' ? null : ms,
    },
    quien,
    resolucion.estado === 'pendiente' ? 'aplazar' : 'resolver',
  );
  if (punto.reparacion && (listo.estado === 'conforme' || listo.estado === 'hallazgo')) {
    pedirFotoDeReparacion(p, id, punto, punto.reparacion, momento);
  }
  if (inspeccion.puntoActual === puntoPlan) avanzar(p, id, quien);
  return listo;
}

/** «Lo demás está bien»: da por conforme lo que queda del recinto, salvo lo que hay que medir. */
export function conformeElResto(
  p: P,
  id: string,
  recinto: string,
  { quien, ms }: Momento,
): { conformes: PuntoPlan[]; porMedir: PuntoPlan[] } {
  enCurso(p, id);
  const { plan, base } = visitaDe(p, id);
  const conHallazgo = new Set(p.almacen.buscar('hallazgos', { inspeccion: id }).map((h) => h.puntoPlan));
  const conformes = restoConforme(plan, recinto, [...base.values()])
    .filter((x) => !conHallazgo.has(x.id))
    .map((x) =>
      p.almacen.guardar('plan', { ...x, estado: 'conforme', aplazado: false, motivo: null, ms }, quien, 'resolver'),
    );
  const listos = new Set(conformes.map((x) => x.id));
  avanzar(p, id, quien);
  return {
    conformes,
    porMedir: plan.filter((x) => x.recinto === recinto && x.estado === 'pendiente' && !listos.has(x.id)),
  };
}

// ─── Órdenes al celular

/**
 * Deja una orden. La última medición pedida reemplaza a la anterior: se mide de a una.
 * Si nace de algo hecho en el celular lleva su clave, para que se llame igual con y sin señal.
 */
export function ordenar(
  p: P,
  id: string,
  nueva: Omit<Orden, 'id' | 'de'>,
  quien: string,
  clave?: string,
): Orden {
  const inspeccion = enCurso(p, id);
  const orden: Orden = clave
    ? { id: `ORD-${clave}`, de: 'celular', ...nueva }
    : { id: p.almacen.siguienteId('ORD', 5), de: 'agente', ...nueva };
  const otras = inspeccion.ordenes.filter((o) =>
    nueva.tipo === 'medir'
      ? o.tipo !== 'medir'
      : o.tipo !== 'capturar' || o.puntoPlan !== nueva.puntoPlan || o.hallazgo !== nueva.hallazgo,
  );
  p.almacen.guardar('inspecciones', { ...inspeccion, ordenes: [...otras, orden] }, quien, 'ordenar');
  return orden;
}

/** Quita las órdenes que ya se cumplieron o que el inspector canceló. */
export function quitarOrdenes(p: P, id: string, cual: (o: Orden) => boolean, quien: string): void {
  const inspeccion = p.almacen.exigir('inspecciones', id);
  const ordenes = inspeccion.ordenes.filter((o) => !cual(o));
  p.almacen.guardar('inspecciones', { ...inspeccion, ordenes }, quien, 'cumplir orden');
}

/** Pide medir un punto del plan y lo deja como actual. */
export function pedirMedicion(p: P, id: string, puntoPlan: string, quien: string, clave?: string): Orden {
  enCurso(p, id);
  const v = visitaDe(p, id);
  const punto = puntoDe(p, id, puntoPlan);
  const { titulo, instruccion, medicion } = indicacionEn(v, punto);
  if (!medicion) {
    const medibles = v.plan.filter((x) => x.recinto === punto.recinto && indicacionEn(v, x).medicion);
    throw new Rechazo(
      `«${titulo}» no se mide. En este recinto se miden: ${
        medibles.map((x) => `${x.id} (${nombrePunto(v, x)})`).join('; ') || 'ninguno'
      }`,
    );
  }
  p.almacen.guardar(
    'inspecciones',
    { ...v.inspeccion, puntoActual: punto.id, recintoActual: punto.recinto },
    quien,
    'ir',
  );
  return ordenar(
    p,
    id,
    {
      tipo: 'medir',
      puntoPlan,
      hallazgo: null,
      medicion: medicion.tipo,
      texto: instruccion,
    },
    quien,
    clave,
  );
}

// ─── Mediciones

/** Después de tantas sin acuerdo, el punto queda pendiente y se pide un nivel. */
const INTENTOS_MEDICION = 3;

export function ultimaMedicion(p: P, inspeccion: string, puntoPlan: string): Medicion | null {
  return p.almacen.buscar('mediciones', { inspeccion }).findLast((m) => m.puntoPlan === puntoPlan) ?? null;
}

/** Calcula y guarda una medición. Si cumple, el punto queda conforme; si no, espera que se registre. */
export function anotarMedicion(
  p: P,
  id: string,
  datos: { puntoPlan: string; lecturas: [Lectura, Lectura]; giro: number | null },
  momento: Momento,
): { medicion: Medicion; texto: string } {
  const { quien, ms } = momento;
  const inspeccion = enCurso(p, id);
  const punto = puntoDe(p, id, datos.puntoPlan);
  const { titulo, medicion: mide } = indicacionEn(visitaDe(p, id), punto);
  if (!mide) throw new Rechazo(`«${titulo}» no se mide`);
  if (datos.giro !== null && datos.giro < GIRO_MINIMO) {
    throw new Rechazo('El celular no dio la media vuelta entre las dos lecturas. Hay que medir de nuevo');
  }
  const calculo = medirPorInversion(...datos.lecturas);
  if ('error' in calculo) {
    throw new Rechazo('Las dos lecturas no calzan. Entre una y otra hay que dar media vuelta al celular');
  }
  const { resultado, texto } = evaluarMedicion(calculo.valor, calculo.margen, mide.tolerancia);
  const medicion = p.almacen.guardar(
    'mediciones',
    {
      id: p.almacen.siguienteId('MED'),
      inspeccion: id,
      puntoPlan: punto.id,
      hallazgo: punto.reparacion ?? null,
      tipo: mide.tipo,
      ...calculo,
      giro: datos.giro === null ? null : Math.round(datos.giro),
      tolerancia: mide.tolerancia?.maximo ?? null,
      resultado,
      ms,
      cuando: p.almacen.ahora().toISOString(),
    },
    quien,
    'medir',
  );
  quitarOrdenes(p, id, (o) => o.tipo === 'medir', quien);
  if (resultado === 'dentro') {
    const propuesto = p.almacen
      .buscar('hallazgos', { inspeccion: id })
      .some((h) => h.puntoPlan === punto.id && h.estado !== 'descartado');
    if (!propuesto) resolverPunto(p, id, punto.id, { estado: 'conforme' }, momento);
  } else if (resultado === 'no_concluyente') {
    const intentos = p.almacen
      .buscar('mediciones', { inspeccion: id })
      .filter((m) => m.puntoPlan === punto.id && m.resultado === 'no_concluyente').length;
    const ultimo = intentos >= INTENTOS_MEDICION;
    p.almacen.guardar(
      'plan',
      {
        ...punto,
        motivo: ultimo ? 'Hay que medirlo con un nivel' : `Medición no concluyente, intento ${intentos}`,
        aplazado: ultimo,
      },
      quien,
      'medir',
    );
    if (ultimo && inspeccion.puntoActual === punto.id) avanzar(p, id, quien);
  }
  return { medicion, texto };
}

// ─── Fotos y video

/** De qué hallazgo es una foto: el que se indica o, si no, el de su punto. */
function hallazgoDeFoto(p: P, id: string, punto: PuntoPlan | null, indicado: string | null): Hallazgo | null {
  const propio = indicado ?? punto?.reparacion;
  if (propio) {
    const h = p.almacen.exigir('hallazgos', propio);
    const seComprueba = () => p.almacen.buscar('plan', { inspeccion: id }).some((x) => x.reparacion === h.id);
    if (h.inspeccion !== id && !seComprueba()) throw new Rechazo(`${h.id} es de otra visita`);
    return h;
  }
  if (!punto) return null;
  const deEste = p.almacen.buscar('hallazgos', { inspeccion: id }).filter((h) => h.puntoPlan === punto.id);
  return deEste.findLast((h) => h.estado !== 'descartado') ?? null;
}

/** Guarda una foto. Si es de una reparación que se está comprobando, muestra cómo quedó. */
export function anotarCaptura(
  p: P,
  id: string,
  datos: Pick<Captura, 'clave' | 'ancho' | 'alto'> & { puntoPlan: string | null; hallazgo: string | null },
  { quien, ms }: Momento,
): Captura {
  const punto = datos.puntoPlan ? puntoDe(p, id, datos.puntoPlan) : null;
  const hallazgo = hallazgoDeFoto(p, id, punto, datos.hallazgo);
  const propio = hallazgo?.inspeccion === id ? hallazgo.puntoPlan : null;
  const etapa = hallazgo && hallazgo.inspeccion !== id ? 'despues' : 'antes';
  const captura = p.almacen.guardar(
    'capturas',
    {
      id: p.almacen.siguienteId('CAP'),
      inspeccion: id,
      puntoPlan: punto?.id ?? propio,
      hallazgo: hallazgo?.id ?? null,
      clave: datos.clave,
      ancho: datos.ancho,
      alto: datos.alto,
      marca: null,
      tarjeta: null,
      areaM2: null,
      etapa,
      ms,
      cuando: p.almacen.ahora().toISOString(),
    },
    quien,
    'capturar',
  );
  if (hallazgo) {
    respaldar(p, hallazgo.id, { tipo: 'captura', ref: captura.id, etapa }, quien);
  }
  return captura;
}

/**
 * Guarda el contorno que dibujó el inspector. Con una tarjeta en la foto, el contorno se vuelve
 * superficie, y esa es la cantidad a reparar.
 */
export function marcarCaptura(
  p: P,
  id: string,
  marca: Punto2D[] | null,
  tarjeta: Punto2D[] | null,
  quien: string,
): Captura {
  const captura = p.almacen.exigir('capturas', id);
  const area = marca && tarjeta ? areaRealM2(marca, tarjeta) : null;
  const areaM2 = area === null ? null : Math.round(area * 1000) / 1000;
  const marcada = p.almacen.guardar('capturas', { ...captura, marca, tarjeta, areaM2 }, quien, 'marcar');
  if (areaM2 && captura.hallazgo && captura.etapa === 'antes') {
    const h = p.almacen.exigir('hallazgos', captura.hallazgo);
    if (h.origenCantidad !== 'responsable') {
      p.almacen.guardar(
        'hallazgos',
        { ...h, cantidad: areaM2, unidadCantidad: 'm2', origenCantidad: 'marca' },
        quien,
        'medir superficie',
      );
    }
  }
  return marcada;
}

/** Identificador que sale del segundo: subir dos veces lo mismo no lo duplica. */
const codigoDe = (tipo: 'CUA' | 'TRA', inspeccion: string, ms: number) =>
  `${tipo}-${inspeccion.replace(/^INS-/, '')}-${Math.round(ms)}`;

export function anotarCuadro(p: P, id: string, datos: Pick<Cuadro, 'ms' | 'clave' | 'cambio'>): Cuadro {
  const { recintoActual } = p.almacen.exigir('inspecciones', id);
  return p.almacen.guardar(
    'cuadros',
    { id: codigoDe('CUA', id, datos.ms), inspeccion: id, recinto: recintoActual, ...datos },
    'celular',
    'subir',
  );
}

export function anotarTramo(p: P, id: string, datos: Omit<Tramo, 'id' | 'inspeccion'>): Tramo {
  return p.almacen.guardar(
    'tramos',
    { id: codigoDe('TRA', id, datos.desdeMs), inspeccion: id, ...datos },
    'celular',
    'subir',
  );
}

// ─── Cierre

export interface Cierre {
  cerrada: boolean;
  cobertura: Cobertura;
  /** Lo que falta, si no se cerró por eso. */
  pendientes: PuntoPlan[];
}

/** Cuánto se espera a que el celular termine de subir, antes de revisar con lo que haya llegado. */
const ESPERA_ARCHIVOS = 10 * 60_000;
/** El último tramo de video sale del celular justo después de cerrar. */
const RESPIRO = 3000;

/** El celular ya no tiene nada por subir: no hace falta esperar más para revisar la visita. */
export function subidaCompleta(p: P, id: string): void {
  if (p.almacen.exigir('inspecciones', id).estado !== 'cerrada') return;
  const tarea = p.almacen.leer('tareas', `consolidar:${id}`);
  if (tarea?.estado !== 'pendiente' || tarea.intentos > 0) return;
  programar(p.almacen, 'consolidar', id, new Date(p.almacen.ahora().getTime() + RESPIRO));
}

/**
 * Cierra la visita. Si quedan puntos, los devuelve y no cierra, salvo que el inspector insista: ahí
 * quedan como no revisados, con el motivo a la vista del responsable.
 */
export function cerrarVisita(
  p: P,
  id: string,
  { aunqueFalte, motivo }: { aunqueFalte: boolean; motivo: string | null },
  { quien, ms }: Momento,
): Cierre {
  const inspeccion = p.almacen.exigir('inspecciones', id);
  const { plan, planta } = visitaDe(p, id);
  const pendientes = plan.filter((x) => x.estado === 'pendiente');
  const estaba = cobertura(plan, planta.recorrido);
  if (inspeccion.estado === 'cerrada' || inspeccion.estado === 'consolidada') {
    return { cerrada: true, cobertura: estaba, pendientes: [] };
  }
  enCurso(p, id);
  if (pendientes.length > 0 && !aunqueFalte) return { cerrada: false, cobertura: estaba, pendientes };
  return p.almacen.transaccion(() => {
    for (const punto of pendientes) {
      p.almacen.guardar(
        'plan',
        {
          ...punto,
          estado: 'no_revisado',
          motivo: punto.motivo ?? motivo ?? 'La visita se cerró sin revisarlo',
          ms,
        },
        quien,
        'resolver',
      );
    }
    // Lo que quedó sin respuesta del inspector lo decide el responsable.
    for (const h of p.almacen.buscar('hallazgos', { inspeccion: id, estado: 'propuesto' })) {
      dejarPorConfirmar(p, h, quien);
    }
    p.almacen.guardar(
      'inspecciones',
      {
        ...inspeccion,
        estado: 'cerrada',
        fin: p.almacen.ahora().toISOString(),
        puntoActual: null,
        ordenes: [],
      },
      quien,
      'cerrar',
    );
    programar(p.almacen, 'consolidar', id, new Date(p.almacen.ahora().getTime() + ESPERA_ARCHIVOS));
    return {
      cerrada: true,
      cobertura: cobertura(p.almacen.buscar('plan', { inspeccion: id }), planta.recorrido),
      pendientes: [],
    };
  });
}

function dejarPorConfirmar(p: P, h: Hallazgo, quien: string): void {
  moverHallazgo(p, h.id, 'dejar_pendiente', quien, {
    revisar: [...h.revisar, 'El inspector no alcanzó a responder si se registraba'],
  });
}
