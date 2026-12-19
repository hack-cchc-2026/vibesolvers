import { programar } from '../../almacen/tareas.ts';
import { cuandoVa } from '../../dominio/calendario.ts';
import type { Compromiso, Envio, Hallazgo, Mensaje } from '../../dominio/tipos.ts';
import { resolverAvisosDe } from '../avisos.ts';
import { descartarPropuesta, resolverCampo } from '../desenlaces.ts';
import { Rechazo } from '../errores.ts';
import { moverHallazgo } from '../hallazgos.ts';
import type { Puertos } from '../puertos.ts';
import { decidirHallazgo, type DecisionHallazgo } from '../revision.ts';
import { nombrarPuntos } from './cartas.ts';
import { casoDe, espera, type PuntoDeCaso } from './caso.ts';
import { comprometer, informarReparacion, ponerAlDia, rechazar, soltar } from './respuestas.ts';
import { escribir } from './salida.ts';
import { insistirAhora } from './seguimiento.ts';

/** Lo que decide una persona sobre un caso ya enviado. */

type P = Pick<Puertos, 'almacen'>;

// ─── Sobre un hallazgo

export type DecisionEnviado =
  /** Se mantiene: el agente le manda el respaldo. */
  | { accion: 'insistir'; nota: string | null }
  /** Le corresponde a otra contraparte. */
  | { accion: 'reasignar'; contraparte: string; motivo: string }
  /** No hay nada que reparar. */
  | { accion: 'descartar'; motivo: string };

export function envioDe({ almacen }: P, h: Pick<Hallazgo, 'id' | 'unidad'>): Envio | null {
  return almacen.buscar('envios').find((e) => e.unidad === h.unidad && e.hallazgos.includes(h.id)) ?? null;
}

/** Si ya le habíamos escrito, hay que decirle que ese punto salió de su lista. */
function avisarRetiro({ almacen }: P, envio: Envio, hallazgo: string): void {
  if (!envio.ultimoContacto) return;
  programar(almacen, 'escribir', `${envio.id}:retirar:${hallazgo}`, almacen.ahora(), {
    envio: envio.id,
    motivo: 'retirar',
    hallazgos: [hallazgo],
  });
}

/** Antes de aprobar se revisa el hallazgo; después, lo que se hace con él lo sabe también quien repara. */
export function decidir(p: P, id: string, d: DecisionHallazgo | DecisionEnviado, quien: string): Hallazgo {
  const { inspeccion } = p.almacen.exigir('hallazgos', id);
  const aprobado = p.almacen.uno('expedientes', { inspeccion })?.estado === 'aprobado';
  if (d.accion === 'insistir' || d.accion === 'reasignar') return decidirEnviado(p, id, d, quien);
  if (d.accion === 'descartar' && aprobado) return decidirEnviado(p, id, d, quien);
  return decidirHallazgo(p, id, d, quien);
}

function decidirEnviado(p: P, id: string, d: DecisionEnviado, quien: string): Hallazgo {
  const { almacen } = p;
  const h = almacen.exigir('hallazgos', id);
  const envio = envioDe(p, h);
  if (!envio) throw new Rechazo(`${id} todavía no se ha enviado a nadie`);
  const sobre = { envio: envio.id, hallazgo: id, mensaje: null, quien };
  return almacen.transaccion(() => {
    const cerrarAviso = (como: string) =>
      resolverAvisosDe(p, { unidad: h.unidad, envio: envio.id, hallazgo: id }, ['rechazo'], quien, como);
    if (d.accion === 'insistir') {
      const vuelto = moverHallazgo(p, id, 'insistir', quien);
      cerrarAviso('Decidió mantenerlo');
      programar(almacen, 'escribir', `${envio.id}:sostener:${id}`, almacen.ahora(), {
        envio: envio.id,
        motivo: 'sostener',
        hallazgos: [id],
        nota: d.nota,
      });
      return vuelto;
    }
    soltar(p, sobre);
    if (d.accion === 'descartar') {
      const { motivo } = d;
      moverHallazgo(p, id, 'descartar', quien, { motivoDescarte: motivo });
      descartarPropuesta(p, { hallazgo: id }, quien, motivo);
      cerrarAviso('Lo descartó');
    } else {
      const nueva = almacen.exigir('contrapartes', d.contraparte);
      if (nueva.id === envio.contraparte) throw new Rechazo(`Ya lo tiene ${nueva.nombre}`);
      moverHallazgo(p, id, 'reasignar', quien, { contraparte: nueva.id });
      const actual = almacen.exigir('envios', envio.id);
      const hallazgos = actual.hallazgos.filter((x) => x !== id);
      almacen.guardar('envios', { ...actual, hallazgos }, quien, 'reasignar');
      programar(almacen, 'repartir', envio.expediente, almacen.ahora());
      cerrarAviso(`Se lo pasó a ${nueva.nombre}. ${d.motivo}`);
    }
    avisarRetiro(p, envio, id);
    ponerAlDia(p, envio.id, quien, false);
    return almacen.exigir('hallazgos', id);
  });
}

// ─── Sobre un caso

/** Le escribe de nuevo ahora, sin esperar el plazo. Si el último mensaje no salió, lo reintenta. */
export async function escribirleAhora(p: Puertos, envio: string, quien: string): Promise<void> {
  const caso = casoDe(p, envio);
  const fallido = p.almacen.buscar('mensajes', { envio, estado: 'fallido' }, { orden: 'id' }).at(-1);
  if (fallido) return reintentar(p, fallido.id, quien);
  if (!espera(caso)) throw new Rechazo('No hay nada pendiente de respuesta');
  await insistirAhora(p, envio, quien);
}

/** Vuelve a mandar un mensaje que no salió, por todos los canales. */
export function reintentar(p: P, id: string, quien: string): void {
  const { almacen } = p;
  const m = almacen.exigir('mensajes', id);
  if (m.estado !== 'fallido') throw new Rechazo('Ese mensaje no falló');
  almacen.transaccion(() => {
    almacen.guardar('mensajes', { ...m, estado: 'por_enviar', descartados: [], error: null }, quien, 'reintentar');
    programar(almacen, 'mandar', id, almacen.ahora());
  });
}

/** El responsable le escribe con sus palabras. */
export async function escribirAMano(
  p: Puertos,
  envio: string,
  { texto, fotosDe }: { texto: string; fotosDe: string[] },
  quien: string,
): Promise<Mensaje> {
  const suyos = p.almacen.exigir('envios', envio).hallazgos;
  const ajeno = fotosDe.find((h) => !suyos.includes(h));
  if (ajeno) throw new Rechazo(`${ajeno} no es de este caso`);
  const mensaje = await escribir(
    p,
    envio,
    { motivo: 'responder', cuerpo: texto, fotosDe, redactadoPor: 'persona', decision: null },
    quien,
  );
  return mensaje!;
}

// ─── Sobre un mensaje que espera a una persona

const cerrarAvisos = (p: P, m: Mensaje, quien: string, como: string) => {
  const unidad = m.envio ? p.almacen.exigir('envios', m.envio).unidad : undefined;
  resolverAvisosDe(p, { mensaje: m.id }, ['sin_asignar'], quien, como);
  if (unidad) resolverAvisosDe(p, { unidad, envio: m.envio!, mensaje: m.id }, ['ambiguo'], quien, como);
};

/** Dice de qué caso es un mensaje. El agente lo lee como si hubiera llegado bien. */
export function asignarMensaje(p: P, id: string, envio: string, quien: string): void {
  const { almacen } = p;
  const m = almacen.exigir('mensajes', id);
  if (m.estado !== 'sin_asignar') throw new Rechazo('Ese mensaje ya se asignó');
  const { contraparte } = almacen.exigir('envios', envio);
  almacen.transaccion(() => {
    cerrarAvisos(p, m, quien, 'Lo asignó a su caso');
    almacen.guardar('mensajes', { ...m, envio, contraparte, estado: 'por_leer', entendido: null }, quien, 'asignar');
    programar(almacen, 'leer', envio, almacen.ahora());
  });
}

/** No era una respuesta, o ya se resolvió de otra forma. */
export function cerrarMensaje(p: P, id: string, quien: string): void {
  const { almacen } = p;
  const m = almacen.exigir('mensajes', id);
  if (m.estado !== 'sin_asignar' && m.estado !== 'ambiguo') throw new Rechazo('Ese mensaje no espera nada');
  almacen.transaccion(() => {
    cerrarAvisos(p, m, quien, 'No cambia nada');
    almacen.guardar('mensajes', { ...m, estado: 'leido' }, quien, 'cerrar');
    if (m.estado === 'ambiguo') ponerAlDia(p, m.envio!, quien);
  });
}

/** Lo que contestó por un punto, anotado por una persona: lo leyó, o se lo dijeron por teléfono. */
export type RespuestaAMano = { hallazgo: string } & (
  | { respuesta: 'acepta'; fecha: string; bloque: Compromiso['bloque'] }
  | { respuesta: 'rechaza'; motivo: string }
  | { respuesta: 'reparado' }
);

function anotarUna(p: P, envio: string, mensaje: string | null, punto: PuntoDeCaso, r: RespuestaAMano, quien: string): string {
  const sobre = { envio, hallazgo: r.hallazgo, mensaje, quien };
  const calificar = (campo: string, valor: string) => {
    // Si el agente había propuesto algo al leer ese mensaje, aquí se sabe si acertó.
    if (mensaje) resolverCampo(p, { hallazgo: r.hallazgo, mensaje }, campo, valor, quien);
  };
  const cual = nombrarPuntos([punto]);
  if (r.respuesta === 'acepta') {
    comprometer(p, sobre, r);
    calificar('respuesta', 'acepta');
    calificar('fecha', r.fecha);
    return `va por ${cual} el ${cuandoVa(r)}`;
  }
  if (r.respuesta === 'rechaza') {
    rechazar(p, sobre, r.motivo);
    calificar('respuesta', 'rechaza');
    return `rechaza ${cual}: ${r.motivo}`;
  }
  informarReparacion(p, sobre, []);
  return `ya reparó ${cual}`;
}

export function anotarAMano(
  p: P,
  envio: string,
  { mensaje, respuestas }: { mensaje: string | null; respuestas: RespuestaAMano[] },
  quien: string,
): void {
  const { almacen } = p;
  const m = mensaje ? almacen.exigir('mensajes', mensaje) : null;
  if (m && m.envio !== envio) throw new Rechazo('Ese mensaje es de otro caso');
  almacen.transaccion(() => {
    const { puntos } = casoDe(p, envio);
    const dichas = respuestas.map((r) => {
      const punto = puntos.find((x) => x.hallazgo.id === r.hallazgo);
      if (!punto) throw new Rechazo(`${r.hallazgo} no es de este caso`);
      return anotarUna(p, envio, mensaje, punto, r, quien);
    });
    if (m) {
      const entendido = `Lo anotó una persona: ${dichas.join('; ')}`;
      almacen.guardar('mensajes', { ...m, estado: 'leido', entendido }, quien, 'anotar');
      cerrarAvisos(p, m, quien, 'Anotó lo que respondió');
    }
    ponerAlDia(p, envio, quien);
  });
}
