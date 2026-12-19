import type { Tope } from '../../dominio/calendario.ts';
import { estaEnviado } from '../../dominio/hallazgos.ts';
import { sinContestar } from '../../dominio/mensajes.ts';
import { lugarEn } from '../../dominio/nombres.ts';
import { diaDe, sumarHabiles } from '../../dominio/tiempo.ts';
import type { Aviso, Compromiso, Contraparte, Envio, Hallazgo, Mensaje, Unidad } from '../../dominio/tipos.ts';
import type { Puertos } from '../puertos.ts';
import { numerosDe } from '../unidades.ts';
import { agendaDe } from './agenda.ts';
import { casoDe, type PuntoDeCaso } from './caso.ts';

/** Lo que muestra el panel sobre lo conversado con las contrapartes y los días que dieron. */

type P = Pick<Puertos, 'almacen'>;

// ─── Conversaciones

export interface ResumenCaso {
  envio: Envio;
  unidad: Pick<Unidad, 'id' | 'nombre'>;
  contraparte: Pick<Contraparte, 'id' | 'nombre'>;
  /** Puntos a su cargo, y en cuántos falta que diga qué día va. */
  puntos: number;
  sinFecha: number;
  ultimo: Mensaje | null;
  /** Lo que espera a una persona. */
  avisos: Aviso[];
}

export interface VistaMensajes {
  ahora: string;
  casos: ResumenCaso[];
  /** Llegaron y no se sabe de qué caso son. */
  sueltos: Mensaje[];
}

const cuandoFue = ({ ultimo, envio }: ResumenCaso) => ultimo?.cuando ?? envio.creado;

/** Primero las que esperan a una persona; después, las más recientes. */
export function verConversaciones(p: P): VistaMensajes {
  const { almacen } = p;
  const avisos = almacen.buscar('avisos', { resuelto: null });
  const casos = almacen.buscar('envios').map((envio): ResumenCaso => {
    const { unidad, contraparte, puntos } = casoDe(p, envio.id);
    return {
      envio,
      unidad: { id: unidad.id, nombre: unidad.nombre },
      contraparte: { id: contraparte.id, nombre: contraparte.nombre },
      puntos: puntos.length,
      sinFecha: puntos.filter(sinContestar).length,
      ultimo: almacen.uno('mensajes', { envio: envio.id }, { orden: 'id', descendente: true }),
      avisos: avisos.filter((a) => a.caso.envio === envio.id),
    };
  });
  return {
    ahora: almacen.ahora().toISOString(),
    casos: casos.sort(
      (a, b) =>
        Number(b.avisos.length > 0) - Number(a.avisos.length > 0) || cuandoFue(b).localeCompare(cuandoFue(a)),
    ),
    sueltos: almacen.buscar('mensajes', { estado: 'sin_asignar' }, { orden: 'id', descendente: true }),
  };
}

export interface VistaCaso {
  ahora: string;
  envio: Envio;
  unidad: Unidad;
  contraparte: Contraparte;
  puntos: PuntoDeCaso[];
  mensajes: Mensaje[];
  avisos: Aviso[];
  /** Cuándo se le vuelve a escribir si no contesta. */
  insistirEl: string | null;
  /** La primera vez que abrió su enlace. */
  abierto: string | null;
}

export function verCaso(p: P, id: string): VistaCaso {
  const { almacen } = p;
  const { envio, unidad, contraparte, puntos } = casoDe(p, id);
  const insistir = almacen.leer('tareas', `insistir:${id}`);
  const abiertos = almacen.buscar('enlaces', { tipo: 'contraparte', alcance: id }).flatMap((e) => e.abierto ?? []);
  return {
    ahora: almacen.ahora().toISOString(),
    envio,
    unidad,
    contraparte,
    puntos,
    mensajes: almacen.buscar('mensajes', { envio: id }, { orden: 'id' }),
    avisos: almacen.buscar('avisos', { resuelto: null }).filter((a) => a.caso.envio === id),
    insistirEl: insistir?.estado === 'pendiente' ? insistir.cuando : null,
    abierto: abiertos.sort()[0] ?? null,
  };
}

// ─── Calendario

/** Un punto con el día en que lo van a reparar. */
export interface DiaDeReparacion {
  compromiso: Compromiso;
  contraparte: string;
  numero: number;
  hallazgo: Pick<Hallazgo, 'id' | 'titulo' | 'partida' | 'estado' | 'bloqueaEntrega'>;
  lugar: string;
}

export interface SinDia extends Pick<DiaDeReparacion, 'contraparte' | 'numero' | 'hallazgo' | 'lugar'> {
  envio: string;
}

export interface CalendarioDeUnidad {
  unidad: Unidad;
  dias: DiaDeReparacion[];
  topes: Tope[];
  /** Enviados a reparar que todavía no tienen día. */
  sinDia: SinDia[];
}

export interface VistaCalendario {
  ahora: string;
  unidades: CalendarioDeUnidad[];
}

function calendarioDe(p: P, unidad: Unidad): CalendarioDeUnidad {
  const { almacen } = p;
  const planta = almacen.exigir('plantas', unidad.planta);
  const numeros = numerosDe(p, unidad.id);
  const ver = (id: string, contraparte: string) => {
    const hallazgo = almacen.exigir('hallazgos', id);
    const { titulo, partida, estado, bloqueaEntrega } = hallazgo;
    return {
      contraparte: almacen.exigir('contrapartes', contraparte).nombre,
      numero: numeros.get(id) ?? 0,
      hallazgo: { id, titulo, partida, estado, bloqueaEntrega },
      lugar: lugarEn(planta, hallazgo),
    };
  };
  const dias = almacen
    .buscar('compromisos', { unidad: unidad.id })
    .filter((c) => c.estado !== 'reemplazado')
    .map((compromiso): DiaDeReparacion => ({ compromiso, ...ver(compromiso.hallazgo, compromiso.contraparte) }));
  const sinDia = almacen.buscar('envios').flatMap((envio) =>
    envio.unidad === unidad.id
      ? casoDe(p, envio.id)
          .puntos.filter((x) => sinContestar(x) || x.hallazgo.estado === 'rechazado')
          .map((x): SinDia => ({ envio: envio.id, ...ver(x.hallazgo.id, envio.contraparte) }))
      : [],
  );
  return {
    unidad,
    dias: dias.sort((a, b) => a.compromiso.fecha.localeCompare(b.compromiso.fecha) || a.numero - b.numero),
    topes: agendaDe(p, unidad.id).topes,
    sinDia: sinDia.sort((a, b) => a.numero - b.numero),
  };
}

/** Las unidades con algo enviado a reparar, por fecha de entrega. */
export function verCalendario(p: P): VistaCalendario {
  const { almacen } = p;
  const enviados = new Set(almacen.buscar('hallazgos').filter(estaEnviado).map((h) => h.unidad));
  return {
    ahora: almacen.ahora().toISOString(),
    unidades: almacen
      .buscar('unidades')
      .filter((u) => enviados.has(u.id))
      .sort((a, b) => (a.entregaEl ?? '9999').localeCompare(b.entregaEl ?? '9999') || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
      .map((u) => calendarioDe(p, u)),
  };
}

/** Alguien va a reparar hoy o el próximo día hábil: hay que abrirle la vivienda. */
export interface PorAbrir extends Pick<Compromiso, 'envio' | 'fecha' | 'bloque'> {
  unidad: Pick<Unidad, 'id' | 'nombre'>;
  contraparte: string;
  puntos: number[];
}

export function viviendasPorAbrir(p: P): PorAbrir[] {
  const { almacen } = p;
  const hoy = diaDe(almacen.ahora());
  const hasta = sumarHabiles(hoy, 1);
  const porAbrir = new Map<string, PorAbrir>();
  for (const { envio, fecha, bloque, unidad, contraparte, hallazgo } of almacen.buscar('compromisos', { estado: 'vigente' })) {
    if (fecha < hoy || fecha > hasta) continue;
    const numero = numerosDe(p, unidad).get(hallazgo) ?? 0;
    const clave = `${envio}:${fecha}:${bloque}`;
    const previo = porAbrir.get(clave);
    if (previo) previo.puntos.push(numero);
    else {
      const { nombre } = almacen.exigir('unidades', unidad);
      porAbrir.set(clave, {
        ...{ envio, fecha, bloque },
        unidad: { id: unidad, nombre },
        contraparte: almacen.exigir('contrapartes', contraparte).nombre,
        puntos: [numero],
      });
    }
  }
  return [...porAbrir.values()]
    .map((x) => ({ ...x, puntos: x.puntos.sort((a, b) => a - b) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}
