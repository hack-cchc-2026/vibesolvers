import { ESCRITOR, FORMA_MENSAJE, PEDIDOS } from '../../agentes/coordinador.ts';
import type { Bloque } from '../../agentes/fuentes.ts';
import { reparoDeTexto, sinContestar } from '../../dominio/mensajes.ts';
import { diaDe, diaEnPalabras } from '../../dominio/tiempo.ts';
import type { Envio, Mensaje, NombreCanal } from '../../dominio/tipos.ts';
import { avisarFallo } from '../avisos.ts';
import type { Puertos } from '../puertos.ts';
import { type Detalles, type Iniciativa, plantilla } from './cartas.ts';
import { type CasoEnvio, casoDe, type PuntoDeCaso, puntosDe } from './caso.ts';
import { bloquesDelCaso, bloquesDeRespaldo, conversacion } from './contexto.ts';
import { escribir } from './salida.ts';

/**
 * Los mensajes que parten del servidor: el primero, la insistencia, el recordatorio. Los redacta el
 * agente con los datos del caso. Si no puede, sale la plantilla: un caso no se detiene por eso.
 */

export interface Pedido {
  envio: string;
  motivo: Iniciativa;
  /** De qué puntos trata. Sin indicarlos, los que correspondan según el motivo. */
  hallazgos?: string[];
  fecha?: string | null;
  nota?: string | null;
  canal?: NombreCanal;
}

/** A qué puntos todavía les corresponde cada mensaje. Entre que se programa y se escribe pueden cambiar. */
const CORRESPONDE: Record<Iniciativa, (x: PuntoDeCaso, envio: Envio, pedido: Pedido) => boolean> = {
  primero: ({ hallazgo }) => hallazgo.estado === 'confirmado',
  insistir: (x, { propuesta }) => sinContestar(x) || !!propuesta?.hallazgos.includes(x.hallazgo.id),
  sostener: ({ hallazgo }) => hallazgo.estado === 'enviado',
  reabrir: ({ hallazgo }) => hallazgo.estado === 'enviado',
  retirar: () => true,
  proponer: ({ compromiso }) => compromiso?.estado === 'vigente',
  recordar: ({ hallazgo, compromiso }, _, { fecha }) =>
    hallazgo.estado === 'comprometido' && compromiso?.estado === 'vigente' && compromiso.fecha === fecha,
  atraso: ({ hallazgo, compromiso }, _, { fecha }) =>
    hallazgo.estado === 'comprometido' && compromiso?.estado === 'vigente' && compromiso.fecha === fecha,
};

function puntosPara(p: Puertos, caso: CasoEnvio, pedido: Pedido): PuntoDeCaso[] {
  const puntos = pedido.hallazgos ? puntosDe(p, caso, pedido.hallazgos) : caso.puntos;
  return puntos.filter((x) => CORRESPONDE[pedido.motivo](x, caso.envio, pedido));
}

/** Los que se listan debajo del texto, y los que además llevan su respaldo. */
const LISTA: Iniciativa[] = ['primero', 'insistir', 'sostener', 'proponer', 'recordar', 'atraso', 'reabrir'];
const CON_FOTOS: Iniciativa[] = ['sostener', 'reabrir'];

interface Redactado {
  cuerpo: string;
  redactadoPor: 'agente' | 'plantilla';
  decision: string | null;
}

async function redactar(p: Puertos, caso: CasoEnvio, pedido: Pedido, detalles: Detalles): Promise<Redactado> {
  const { motivo } = pedido;
  const { puntos, fecha, nota } = detalles;
  const dePlantilla = { cuerpo: plantilla(caso, motivo, detalles), redactadoPor: 'plantilla', decision: null } as const;
  if (p.arnes.falta) {
    avisarFallo(p, { error: p.arnes.falta.message, falta: p.arnes.falta.falta }, '', {});
    return dePlantilla;
  }
  const respaldo = CON_FOTOS.includes(motivo)
    ? (await Promise.all(puntos.map((x) => bloquesDeRespaldo(p, x)))).flat()
    : [];
  const bloques: Bloque[] = [
    ...bloquesDelCaso(caso, puntos),
    ...respaldo,
    ...conversacion(p, caso),
    { texto: 'LO QUE TIENES QUE ESCRIBIR' },
    ...(nota ? [{ texto: `${motivo === 'proponer' ? 'Por qué no calza' : 'Nota del responsable'}: ${nota}` }] : []),
    { texto: PEDIDOS[motivo] },
  ];
  const hoy = diaDe(p.almacen.ahora());
  const r = await p.arnes.correr(ESCRITOR, {
    paso: 'escribir a la contraparte',
    caso: { unidad: caso.unidad.id, envio: caso.envio.id },
    bloques,
    estado: [`Hoy es ${diaEnPalabras(hoy)}.`, fecha && `El día del que se habla es el ${diaEnPalabras(fecha)}.`]
      .filter(Boolean)
      .join(' '),
    contexto: undefined,
    forma: FORMA_MENSAJE,
    resumir: ({ texto }) => ({ conclusion: `Escribió: «${texto}»` }),
  });
  const cuerpo = r.datos?.texto.trim() ?? '';
  const reparo = r.datos ? reparoDeTexto(cuerpo, caso.expediente.incluirCostos) : r.error;
  if (r.falta) avisarFallo(p, r, '', {});
  if (reparo) {
    console.error('coordinador: sale la plantilla.', reparo);
    return dePlantilla;
  }
  return { cuerpo, redactadoPor: 'agente', decision: r.decision.id };
}

/**
 * Redacta un mensaje y lo deja en la fila de salida. `junto` guarda lo que cambia al escribirlo, en la
 * misma transacción. Devuelve `null` si ya no correspondía.
 */
export async function iniciar(
  p: Puertos,
  pedido: Pedido,
  junto: (envio: Envio, puntos: PuntoDeCaso[]) => void = () => {},
): Promise<Mensaje | null> {
  const { almacen } = p;
  const caso = casoDe(p, pedido.envio);
  const puntos = puntosPara(p, caso, pedido);
  if (puntos.length === 0) return null;
  const { motivo, fecha, nota, canal } = pedido;
  const seguido = caso.envio.ultimoContacto !== null;
  const redactado = await redactar(p, caso, pedido, { puntos, fecha, nota, seguido });
  const ids = puntos.map((x) => x.hallazgo.id);
  return escribir(
    p,
    pedido.envio,
    {
      ...redactado,
      motivo,
      canal,
      lista: LISTA.includes(motivo) ? ids : [],
      propuesta: motivo === 'proponer' ? fecha : null,
      fotosDe: CON_FOTOS.includes(motivo) ? ids : [],
    },
    'coordinador',
    () => {
      // Mientras se redactaba pudo llegar una respuesta, o decidir otra cosa el responsable.
      const ahora = puntosPara(p, casoDe(p, pedido.envio), pedido);
      if (ids.some((id) => !ahora.some((x) => x.hallazgo.id === id))) return false;
      junto(almacen.exigir('envios', pedido.envio), ahora);
      return true;
    },
  );
}
