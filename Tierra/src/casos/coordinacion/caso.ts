import { firmar } from '../../acceso/firmas.ts';
import { esperaRespuesta } from '../../dominio/mensajes.ts';
import type {
  Compromiso,
  Contraparte,
  Enlace,
  Envio,
  Expediente,
  Hallazgo,
  Planta,
  Proyecto,
  Unidad,
} from '../../dominio/tipos.ts';
import { compromisoDe } from '../compromisos.ts';
import { proyectoDe } from '../datos.ts';
import type { Puertos } from '../puertos.ts';
import { numerosDe } from '../unidades.ts';

type P = Pick<Puertos, 'almacen'>;

/** Un hallazgo como lo conoce quien lo repara: por su número y dónde está. */
export interface PuntoDeCaso {
  numero: number;
  hallazgo: Hallazgo;
  lugar: string;
  compromiso: Compromiso | null;
}

/** Lo que se conversa con una contraparte sobre una unidad, a partir de un expediente aprobado. */
export interface CasoEnvio {
  envio: Envio;
  proyecto: Proyecto;
  unidad: Unidad;
  expediente: Expediente;
  contraparte: Contraparte;
  puntos: PuntoDeCaso[];
}

export function lugarEn(planta: Planta, h: Pick<Hallazgo, 'recinto' | 'elemento'>): string {
  const recinto = planta.recintos.find((r) => r.id === h.recinto)?.nombre;
  const elemento = planta.elementos.find((e) => e.id === h.elemento)?.nombre;
  // «Puerta del baño» ya dice dónde está.
  if (recinto && elemento?.toLowerCase().includes(recinto.toLowerCase())) return elemento;
  return [recinto, elemento?.toLowerCase()].filter(Boolean).join(', ');
}

/** Puntos de una unidad, en el orden en que los conoce quien repara. */
function puntosEn(p: P, unidad: Unidad, hallazgos: string[]): PuntoDeCaso[] {
  const planta = p.almacen.exigir('plantas', unidad.planta);
  const numeros = numerosDe(p, unidad.id);
  return hallazgos
    .map((id): PuntoDeCaso => {
      const hallazgo = p.almacen.exigir('hallazgos', id);
      const lugar = lugarEn(planta, hallazgo);
      return { numero: numeros.get(id) ?? 0, hallazgo, lugar, compromiso: compromisoDe(p, id) };
    })
    .sort((a, b) => a.numero - b.numero);
}

export function casoDe(p: P, id: string): CasoEnvio {
  const { almacen } = p;
  const envio = almacen.exigir('envios', id);
  const unidad = almacen.exigir('unidades', envio.unidad);
  return {
    envio,
    proyecto: proyectoDe(p),
    unidad,
    expediente: almacen.exigir('expedientes', envio.expediente),
    contraparte: almacen.exigir('contrapartes', envio.contraparte),
    puntos: puntosEn(p, unidad, envio.hallazgos),
  };
}

export const espera = ({ envio, puntos }: CasoEnvio) => esperaRespuesta(envio, puntos);

/** Algunos puntos de la unidad, aunque ya no sean de este caso: al reasignar uno hay que nombrarlo. */
export const puntosDe = (p: P, caso: CasoEnvio, hallazgos: string[]) => puntosEn(p, caso.unidad, hallazgos);

// ─── El enlace con que una contraparte abre su parte

const DIA = 24 * 3_600_000;
const VIGENCIA = 30 * DIA;
/** Si le queda menos que esto, se hace uno nuevo: el mensaje puede leerse varios días después. */
const MINIMO = 7 * DIA;

export interface EnlaceDeCaso {
  enlace: Enlace;
  /** Lo que se abre en el navegador. */
  url: string;
  /** Va en la dirección de cada archivo del caso, que así se puede bajar sin cookies. */
  codigo: string;
}

/** El mismo enlace en todos los mensajes de un caso, mientras sirva. */
export async function enlaceDe(p: Pick<Puertos, 'almacen' | 'ajustes'>, envio: string): Promise<EnlaceDeCaso> {
  const { almacen, ajustes } = p;
  const ahora = almacen.ahora().getTime();
  const { contraparte } = almacen.exigir('envios', envio);
  const enlace =
    almacen
      .buscar('enlaces', { tipo: 'contraparte', alcance: envio, revocado: false })
      .find((e) => new Date(e.vence).getTime() - ahora > MINIMO) ??
    almacen.guardar(
      'enlaces',
      {
        id: almacen.siguienteId('ENL'),
        tipo: 'contraparte',
        alcance: envio,
        para: almacen.exigir('contrapartes', contraparte).nombre,
        vence: new Date(ahora + VIGENCIA).toISOString(),
        revocado: false,
        dispositivo: null,
        abierto: null,
      },
      'sistema',
      'crear',
    );
  const codigo = await firmar(
    ajustes.secreto,
    'contraparte',
    { proyecto: proyectoDe(p).id, envio, enlace: enlace.id },
    new Date(enlace.vence),
  );
  return { enlace, codigo, url: `${ajustes.urlPublica}/c#${codigo}` };
}
