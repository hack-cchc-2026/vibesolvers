import type { AdjuntoSaliente } from '../../canales/canal.ts';
import { enSuperficie } from '../../dominio/costos.ts';
import { textoMedicion } from '../../dominio/medicion.ts';
import { enFrase } from '../../dominio/nombres.ts';
import type { Comprobacion } from '../../dominio/reinspeccion.ts';
import { diaDe, diaEnPalabras, minutoSegundo } from '../../dominio/tiempo.ts';
import type { Captura, Cuadro, Evidencia, Medicion } from '../../dominio/tipos.ts';
import { comprobacionesDe } from '../comprobaciones.ts';
import { proyectoDe } from '../datos.ts';
import type { Puertos } from '../puertos.ts';
import type { PuntoDeCaso } from './caso.ts';

type P = Pick<Puertos, 'almacen'>;

/** Lo que muestra por qué un hallazgo sigue pendiente: es lo que se le manda a quien lo tiene que reparar. */
export interface Respaldo {
  /** La vez que se volvió y la reparación no estaba bien, si es de entonces. */
  deRegreso: Comprobacion | null;
  fotos: { de: 'captura' | 'cuadro'; fila: Captura | Cuadro }[];
  mediciones: Medicion[];
  /** Segundo de la visita en que se ve, si hay video. */
  videoMs: number | null;
}

const FOTOS = 2;

/** Cómo estaba cuando se encontró. */
export function respaldoOriginal(p: P, hallazgo: string): Respaldo {
  const { almacen } = p;
  const evidencias = almacen.buscar('evidencias', { hallazgo, etapa: 'antes' });
  const refs = (tipo: Evidencia['tipo']) => evidencias.filter((e) => e.tipo === tipo).map((e) => e.ref);
  const capturas = refs('captura').map((ref) => almacen.exigir('capturas', ref));
  // Un cuadro del video se ve peor que una foto: va solo si no hay ninguna.
  const cuadros = capturas.length > 0 ? [] : refs('cuadro').map((ref) => almacen.exigir('cuadros', ref));
  const tramo = evidencias.find((e) => e.tipo === 'tramo');
  const grabado = tramo && almacen.buscar('tramos', { inspeccion: tramo.ref }).length > 0;
  return {
    deRegreso: null,
    fotos: [
      ...capturas.map((fila) => ({ de: 'captura' as const, fila })),
      ...cuadros.map((fila) => ({ de: 'cuadro' as const, fila })),
    ].slice(0, FOTOS),
    mediciones: refs('medicion').map((ref) => almacen.exigir('mediciones', ref)),
    videoMs: grabado ? tramo.desdeMs : null,
  };
}

/** Si la reparación no quedó bien, lo que cuenta es lo que se vio al volver, no el problema original. */
export function respaldoDe(p: P, hallazgo: string): Respaldo {
  const deRegreso = comprobacionesDe(p, hallazgo).findLast((c) => c.resultado === 'sigue_mal');
  if (!deRegreso) return respaldoOriginal(p, hallazgo);
  const deEsaVez = { hallazgo, inspeccion: deRegreso.inspeccion };
  return {
    deRegreso,
    fotos: p.almacen
      .buscar('capturas', deEsaVez)
      .slice(-FOTOS)
      .map((fila) => ({ de: 'captura' as const, fila })),
    mediciones: p.almacen.buscar('mediciones', deEsaVez).slice(-1),
    videoMs: null,
  };
}

/** Qué se vio la vez que se volvió: «Volvimos el lunes 21 de diciembre y no quedó bien: la mancha se nota». */
export const loQueFalta = ({ cuando, motivo }: Comprobacion): string =>
  `Volvimos el ${diaEnPalabras(diaDe(new Date(cuando)))} y no quedó bien${motivo ? `: ${enFrase(motivo)}` : ''}.`;

/** Lo que falta, la medición, el tamaño y el minuto del video, escritos por la regla. */
export function enPalabras({ deRegreso, fotos, mediciones, videoMs }: Respaldo): string {
  const area = fotos.map(({ fila }) => ('areaM2' in fila && fila.areaM2) || 0).find((a) => a > 0);
  return [
    deRegreso && loQueFalta(deRegreso),
    ...mediciones.map((m) => `Medimos ${textoMedicion(m)}.`),
    area && `El daño mide ${enSuperficie(area)}.`,
    videoMs !== null && `Se ve en el video, desde el minuto ${minutoSegundo(videoMs)}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** La dirección de un archivo del caso, que se abre con el código del enlace y sin cookies. */
export function urlDeArchivo(p: Pick<Puertos, 'almacen' | 'ajustes'>, codigo: string, clave: string): string {
  const camino = clave.slice(proyectoDe(p).id.length + 1).split('/').map(encodeURIComponent).join('/');
  return `${p.ajustes.urlPublica}/api/c/${codigo}/caso/archivos/${camino}`;
}

const MAXIMO_FOTOS = 4;

/** Las fotos de estos puntos, listas para ir con el mensaje. */
export function fotosAdjuntas(
  p: Pick<Puertos, 'almacen' | 'archivos' | 'ajustes'>,
  puntos: PuntoDeCaso[],
  codigo: string,
): AdjuntoSaliente[] {
  return puntos
    .flatMap(({ numero, hallazgo }) =>
      respaldoDe(p, hallazgo.id).fotos.map(({ fila }, i) => ({
        nombre: `Punto ${numero}${i > 0 ? `, foto ${i + 1}` : ''}.jpg`,
        tipo: 'image/jpeg',
        url: urlDeArchivo(p, codigo, fila.clave),
        leer: async () => (await p.archivos.leer(fila.clave))?.bytes ?? null,
      })),
    )
    .slice(0, MAXIMO_FOTOS);
}
