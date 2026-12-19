import { diaDe, diaEnPalabras, esDia, sumarDias } from '../../dominio/tiempo.ts';
import type { Compromiso } from '../../dominio/tipos.ts';
import { avisar, resolverAvisosDe } from '../avisos.ts';
import { compromisoDe } from '../compromisos.ts';
import { Rechazo } from '../errores.ts';
import { moverHallazgo, respaldar } from '../hallazgos.ts';
import type { Puertos } from '../puertos.ts';
import { sumarReparacion } from '../reinspeccion.ts';
import { agendarSeguimiento, revisarAgenda, soltarSeguimiento } from './agenda.ts';
import { casoDe, espera } from './caso.ts';
import { esperarRespuesta } from './salida.ts';

/** Lo que contesta quien repara sobre un punto. Lo anota el agente al leerlo, o el responsable a mano. */

type P = Pick<Puertos, 'almacen'>;

interface Sobre {
  envio: string;
  hallazgo: string;
  /** El mensaje en que lo dijo, si quedó en uno. */
  mensaje: string | null;
  quien: string;
}

/** El punto sale de las manos de esta contraparte: ni su día ni lo que se le propuso siguen valiendo. */
export function soltar(p: P, sobre: Sobre): void {
  soltarCompromiso(p, sobre, 'reemplazado');
  contestarPropuesta(p, sobre);
}

/** El día que había dado deja de valer. */
function soltarCompromiso(p: P, { hallazgo, quien }: Sobre, estado: 'reemplazado' | 'cumplido'): void {
  const previo = compromisoDe(p, hallazgo);
  // El que no cumplió queda como atrasado: así se sabe cuántas veces pasó.
  if (!previo || previo.estado === 'atrasado') return;
  p.almacen.guardar('compromisos', { ...previo, estado }, quien, estado === 'cumplido' ? 'cumplir' : 'reemplazar');
  soltarSeguimiento(p, previo.envio, previo.fecha);
}

/** Contestó por un punto de la fecha que se le había propuesto. */
function contestarPropuesta(p: P, { envio, hallazgo, quien }: Sobre): void {
  const fila = p.almacen.exigir('envios', envio);
  if (!fila.propuesta?.hallazgos.includes(hallazgo)) return;
  const hallazgos = fila.propuesta.hallazgos.filter((h) => h !== hallazgo);
  const propuesta = hallazgos.length > 0 ? { ...fila.propuesta, hallazgos } : null;
  p.almacen.guardar('envios', { ...fila, propuesta }, quien, 'contestar propuesta');
}

/** Si lo había rechazado y se arrepintió, el responsable ya no tiene nada que decidir. */
function yaNoRechaza(p: P, { envio, hallazgo, quien }: Sobre, como: string): void {
  const { unidad } = p.almacen.exigir('envios', envio);
  resolverAvisosDe(p, { unidad, envio, hallazgo }, ['rechazo'], quien, como);
}

const PLAZO_MAXIMO = 365;

function revisarFecha(p: P, fecha: string): void {
  const hoy = diaDe(p.almacen.ahora());
  if (!esDia(fecha)) throw new Rechazo(`«${fecha}» no es un día. Va como AAAA-MM-DD`);
  if (fecha < hoy) throw new Rechazo(`El ${diaEnPalabras(fecha)} ya pasó. Hoy es ${diaEnPalabras(hoy)}`);
  if (fecha > sumarDias(hoy, PLAZO_MAXIMO)) throw new Rechazo(`El ${fecha} queda a más de un año`);
}

/** Va a reparar un punto ese día. Repetir lo mismo no cambia nada. */
export function comprometer(
  p: P,
  sobre: Sobre,
  { fecha, bloque }: Pick<Compromiso, 'fecha' | 'bloque'>,
): Compromiso {
  const { almacen } = p;
  const { envio, hallazgo, mensaje, quien } = sobre;
  revisarFecha(p, fecha);
  const previo = compromisoDe(p, hallazgo);
  if (previo?.estado === 'vigente' && previo.fecha === fecha && previo.bloque === bloque) {
    contestarPropuesta(p, sobre);
    return previo;
  }
  return almacen.transaccion(() => {
    const { contraparte, unidad } = almacen.exigir('envios', envio);
    moverHallazgo(p, hallazgo, 'comprometer', quien);
    soltarCompromiso(p, sobre, 'reemplazado');
    const compromiso = almacen.guardar(
      'compromisos',
      {
        id: almacen.siguienteId('COM'),
        hallazgo,
        envio,
        contraparte,
        unidad,
        fecha,
        bloque,
        estado: 'vigente',
        mensaje,
        creado: almacen.ahora().toISOString(),
      },
      quien,
      'comprometer',
    );
    contestarPropuesta(p, sobre);
    yaNoRechaza(p, sobre, 'Dio una fecha');
    agendarSeguimiento(p, envio, fecha);
    return compromiso;
  });
}

/** Dice que no le corresponde. Quién tiene razón no lo discute el agente: lo decide el responsable. */
export function rechazar(p: P, sobre: Sobre, motivo: string): void {
  const { almacen } = p;
  const { envio, hallazgo, quien } = sobre;
  almacen.transaccion(() => {
    const caso = casoDe(p, envio);
    const punto = caso.puntos.find((x) => x.hallazgo.id === hallazgo);
    if (!punto) throw new Rechazo(`${hallazgo} no es de este caso`);
    if (punto.hallazgo.estado !== 'rechazado') moverHallazgo(p, hallazgo, 'rechazar', quien);
    soltar(p, sobre);
    avisar(p, {
      tipo: 'rechazo',
      titulo: `${caso.contraparte.nombre} rechaza el punto ${punto.numero} de ${caso.unidad.nombre}`,
      detalle: `${punto.hallazgo.titulo}. ${motivo}`,
      caso: { unidad: caso.unidad.id, envio, hallazgo },
    });
  });
}

/** Avisó que lo reparó. No se cierra hasta que alguien lo mire en terreno. */
export function informarReparacion(p: P, sobre: Sobre, evidencias: string[]): void {
  const { hallazgo, quien } = sobre;
  p.almacen.transaccion(() => {
    moverHallazgo(p, hallazgo, 'informar_reparacion', quien);
    soltarCompromiso(p, sobre, 'cumplido');
    contestarPropuesta(p, sobre);
    yaNoRechaza(p, sobre, 'Avisó que lo reparó');
    for (const ref of evidencias) respaldar(p, hallazgo, { tipo: 'mensaje', ref, etapa: 'despues' }, quien);
    sumarReparacion(p, hallazgo, quien);
  });
}

/**
 * Deja el caso como quedó después de una respuesta o de una decisión del responsable, y mira si las
 * fechas de la unidad calzan. Si la contraparte no ha respondido, el plazo sigue corriendo igual.
 */
export function ponerAlDia(p: P, envio: string, quien: string, respondio = true): void {
  const { almacen } = p;
  almacen.transaccion(() => {
    const caso = casoDe(p, envio);
    const falta = espera(caso) || caso.puntos.some((x) => x.hallazgo.estado === 'rechazado');
    if (respondio || !falta) {
      const estado = falta ? 'respondido' : 'completo';
      almacen.guardar('envios', { ...caso.envio, estado, insistencias: 0 }, quien, 'poner al día');
      const como = respondio ? 'Respondió' : 'Ya no queda nada por responder';
      const avisado = { unidad: caso.unidad.id, envio };
      resolverAvisosDe(p, avisado, ['sin_respuesta', 'atraso'], quien, como);
      // Ya no le queda ningún punto: da lo mismo si el mensaje no pudo salir.
      if (caso.puntos.length === 0) resolverAvisosDe(p, avisado, ['envio_fallido'], quien, como);
      esperarRespuesta(p, envio);
    }
    revisarAgenda(p, caso.unidad.id);
  });
}
