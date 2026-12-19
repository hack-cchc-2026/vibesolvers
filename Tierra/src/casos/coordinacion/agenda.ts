import { cancelar, programar } from '../../almacen/tareas.ts';
import { type Propuesta, proponerFechas, revisarCalendario, type Tope } from '../../dominio/calendario.ts';
import { alAbrir, diaDe, habilAntes, sumarHabiles } from '../../dominio/tiempo.ts';
import type { Compromiso } from '../../dominio/tipos.ts';
import { avisar, resolverAvisosDe } from '../avisos.ts';
import type { Puertos } from '../puertos.ts';

type P = Pick<Puertos, 'almacen'>;

/** Los días comprometidos de una unidad, si alguno no sirve y cuál se podría proponer. */
export interface Agenda {
  compromisos: Compromiso[];
  topes: Tope[];
  propuestas: Propuesta[];
}

export function agendaDe({ almacen }: P, unidad: string): Agenda {
  const compromisos = almacen.buscar('compromisos', { unidad, estado: 'vigente' });
  const hallazgos = almacen.buscar('hallazgos', { unidad });
  const nombres = Object.fromEntries(almacen.buscar('contrapartes').map((c) => [c.id, c.nombre]));
  const { entregaEl } = almacen.exigir('unidades', unidad);
  const topes = revisarCalendario(compromisos, hallazgos, nombres, entregaEl);
  const propuestas = proponerFechas(topes, compromisos, hallazgos, diaDe(almacen.ahora()));
  return { compromisos, topes, propuestas };
}

/**
 * Mira si los días comprometidos calzan entre sí. A quien tiene que moverse se le propone otra fecha
 * una vez; si igual no calza, o queda después de la entrega, lo ve el responsable.
 */
export function revisarAgenda(p: P, unidad: string): void {
  const { almacen } = p;
  const { topes, propuestas } = agendaDe(p, unidad);
  const { nombre } = almacen.exigir('unidades', unidad);
  if (topes.length === 0) {
    // Se resolvió: si más adelante choca otra fecha, se le puede volver a proponer.
    for (const envio of almacen.buscar('envios').filter((e) => e.unidad === unidad && e.propuestas > 0 && !e.propuesta)) {
      almacen.guardar('envios', { ...envio, propuestas: 0 }, 'sistema', 'calzar fechas');
    }
  }
  const sinArreglo = topes.filter((t) => t.tipo === 'despues_de_entrega').map((t) => t.texto);
  for (const x of propuestas) {
    // Una misma contraparte puede tener dos casos en la unidad: a cada uno se le habla de lo suyo.
    const suyos = x.compromisos.map((c) => almacen.exigir('compromisos', c));
    for (const id of new Set(suyos.map((c) => c.envio))) {
      const envio = almacen.exigir('envios', id);
      const deEste = suyos.filter((c) => c.envio === id);
      if (envio.propuesta) continue;
      if (envio.propuestas > 0) {
        const sigue = topes.filter((t) => deEste.some((c) => t.mover.includes(c.id)));
        sinArreglo.push(...sigue.map((t) => t.texto));
        continue;
      }
      programar(almacen, 'escribir', `${id}:proponer`, almacen.ahora(), {
        envio: id,
        motivo: 'proponer',
        hallazgos: deEste.map((c) => c.hallazgo),
        fecha: x.fecha,
        nota: x.motivo,
      });
    }
  }
  if (sinArreglo.length > 0) {
    avisar(p, {
      tipo: 'tope',
      titulo: `Las fechas de ${nombre} no calzan`,
      detalle: [...new Set(sinArreglo)].join('. '),
      caso: { unidad },
    });
  } else {
    resolverAvisosDe(p, { unidad }, ['tope'], 'sistema', 'Las fechas ya calzan');
  }
}

/** Recordarlo el día hábil anterior y, si pasa el día sin noticias, preguntar. */
export function agendarSeguimiento({ almacen }: P, envio: string, fecha: string): void {
  const clave = `${envio}:${fecha}`;
  const aviso = alAbrir(habilAntes(fecha));
  if (aviso > almacen.ahora()) programar(almacen, 'recordar', clave, aviso, { envio, fecha });
  programar(almacen, 'atraso', clave, alAbrir(sumarHabiles(fecha, 1)), { envio, fecha });
}

/** Ya no queda nada comprometido para ese día. */
export function soltarSeguimiento({ almacen }: P, envio: string, fecha: string): void {
  const quedan = almacen.buscar('compromisos', { envio, estado: 'vigente' }).some((c) => c.fecha === fecha);
  if (quedan) return;
  cancelar(almacen, 'recordar', `${envio}:${fecha}`);
  cancelar(almacen, 'atraso', `${envio}:${fecha}`);
}
