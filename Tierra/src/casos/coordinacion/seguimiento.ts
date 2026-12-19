import { programar } from '../../almacen/tareas.ts';
import { siguienteInsistencia } from '../../dominio/insistencia.ts';
import { diaEnPalabras } from '../../dominio/tiempo.ts';
import { avisar, resolverAvisosDe } from '../avisos.ts';
import type { Puertos } from '../puertos.ts';
import { nombrarPuntos } from './cartas.ts';
import { casoDe, espera } from './caso.ts';
import { iniciar, type Pedido } from './redaccion.ts';

/** Lo que el servidor hace solo con un caso cuando llega la hora: insistir, recordar y preguntar. */

const porLeer = (p: Pick<Puertos, 'almacen'>, envio: string) =>
  p.almacen.contar('mensajes', { envio, estado: 'por_leer' }) > 0;

/** Un mensaje que otra parte dejó encargado. */
export async function escribirEncargo(p: Puertos, pedido: Pedido): Promise<void> {
  await iniciar(p, pedido, (envio, puntos) => {
    if (pedido.motivo !== 'proponer') return;
    const propuesta = {
      fecha: pedido.fecha!,
      hallazgos: puntos.map((x) => x.hallazgo.id),
      motivo: pedido.nota ?? '',
    };
    p.almacen.guardar(
      'envios',
      { ...envio, propuesta, propuestas: envio.propuestas + 1 },
      'coordinador',
      'proponer fecha',
    );
  });
}

/** Se cumplió el plazo sin respuesta. */
export async function insistir(p: Puertos, envio: string): Promise<void> {
  const { almacen } = p;
  const caso = casoDe(p, envio);
  // Si llegó algo y falta leerlo, lo que sigue se decide al leerlo.
  if (!espera(caso) || porLeer(p, envio)) return;
  const { contraparte, unidad, proyecto } = caso;
  const paso = siguienteInsistencia(caso.envio, contraparte, proyecto.plazos);
  if (paso.accion === 'escalar') {
    almacen.transaccion(() => {
      almacen.guardar('envios', { ...caso.envio, estado: 'escalado' }, 'sistema', 'escalar');
      avisar(p, {
        tipo: 'sin_respuesta',
        titulo: `${contraparte.nombre} no responde por ${unidad.nombre}`,
        detalle: paso.motivo,
        caso: { unidad: unidad.id, envio },
      });
    });
    return;
  }
  const { canal, numero } = paso;
  await iniciar(p, { envio, motivo: 'insistir', canal }, (actual) => {
    almacen.guardar('envios', { ...actual, insistencias: numero, canal }, 'coordinador', 'insistir');
  });
}

/** El día hábil anterior al que comprometió. */
export async function recordar(p: Puertos, envio: string, fecha: string): Promise<void> {
  await iniciar(p, { envio, motivo: 'recordar', fecha });
}

const RATO = 5 * 60_000;

/**
 * Pasó el día y no avisó. La primera vez se le pregunta y se le pide otro; si se repite, lo ve el
 * responsable.
 */
export async function preguntarPorAtraso(p: Puertos, envio: string, fecha: string): Promise<void> {
  const { almacen } = p;
  if (porLeer(p, envio)) {
    programar(almacen, 'atraso', `${envio}:${fecha}`, new Date(almacen.ahora().getTime() + RATO), { envio, fecha });
    return;
  }
  const caso = casoDe(p, envio);
  const atrasados = caso.puntos.filter(
    ({ hallazgo, compromiso: c }) =>
      hallazgo.estado === 'comprometido' && c?.estado === 'vigente' && c.envio === envio && c.fecha === fecha,
  );
  const marcar = () => {
    for (const { compromiso } of atrasados) {
      almacen.guardar('compromisos', { ...compromiso!, estado: 'atrasado' }, 'sistema', 'atrasar');
    }
  };
  const yaFallo = (hallazgo: string) => almacen.contar('compromisos', { hallazgo, estado: 'atrasado' }) > 0;
  const repite = atrasados.filter((x) => yaFallo(x.hallazgo.id));
  if (repite.length > 0) {
    almacen.transaccion(() => {
      marcar();
      avisar(p, {
        tipo: 'atraso',
        titulo: `${caso.contraparte.nombre} volvió a faltar en ${caso.unidad.nombre}`,
        detalle: `No avisó si reparó ${nombrarPuntos(repite)}. Tenía que ir el ${diaEnPalabras(fecha)}, y ya había faltado antes`,
        caso: { unidad: caso.unidad.id, envio },
      });
    });
    return;
  }
  await iniciar(p, { envio, motivo: 'atraso', fecha }, (actual) => {
    marcar();
    almacen.guardar('envios', { ...actual, insistencias: 0 }, 'coordinador', 'preguntar por el atraso');
  });
}

/** Escribirle ahora, sin esperar el plazo. Lo pide el responsable. */
export async function insistirAhora(p: Puertos, envio: string, quien: string): Promise<void> {
  const { almacen } = p;
  almacen.transaccion(() => {
    const actual = almacen.cambiar('envios', envio, { insistencias: 0 }, quien, 'pedir que insista');
    const caso = { unidad: actual.unidad, envio };
    resolverAvisosDe(p, caso, ['sin_respuesta', 'atraso'], quien, 'Pidió escribirle de nuevo');
    programar(almacen, 'insistir', envio, almacen.ahora(), { envio });
  });
}
