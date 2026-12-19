import { puntoDeReparacion } from '../dominio/reinspeccion.ts';
import type { Inspeccion } from '../dominio/tipos.ts';
import { proyectoDe } from './datos.ts';
import { esImagen } from './coordinacion/adjuntos.ts';
import { respaldoOriginal } from './coordinacion/respaldo.ts';
import type { FotoParaComparar, ReparacionVista } from './estado-visita.ts';
import { cancelarInspeccion } from './inspecciones.ts';
import type { Puertos } from './puertos.ts';
import { numerosDe } from './unidades.ts';
import { avanzar, visitaDe } from './visita.ts';

/**
 * Qué reparaciones se van a comprobar en la visita que ya está programada, o que alguien está haciendo.
 * Si se avisa de otra mientras tanto se mira en esa misma ida, y la que deja de importar sale de ella.
 */

type P = Pick<Puertos, 'almacen'>;

const pendienteEn = ({ almacen }: P, unidad: string): Inspeccion | undefined =>
  almacen
    .buscar('inspecciones', { unidad, estado: ['programada', 'en_curso'] })
    .find((i) => i.tipo === 'reinspeccion');

export function sumarReparacion(p: P, hallazgo: string, quien: string): void {
  const { almacen } = p;
  const h = almacen.exigir('hallazgos', hallazgo);
  const visita = pendienteEn(p, h.unidad);
  if (!visita) return;
  const plan = almacen.buscar('plan', { inspeccion: visita.id });
  if (plan.some((x) => x.reparacion === h.id)) return;
  const ultimo = Math.max(0, ...plan.map((x) => x.orden));
  almacen.guardar('plan', puntoDeReparacion(visita.id, h, ultimo + 1), quien, 'planificar');
  if (visita.estado === 'en_curso' && !visita.puntoActual) avanzar(p, visita.id, quien);
}

export function quitarReparacion(p: P, hallazgo: string, quien: string): void {
  const { almacen } = p;
  const visita = pendienteEn(p, almacen.exigir('hallazgos', hallazgo).unidad);
  if (!visita) return;
  const plan = almacen.buscar('plan', { inspeccion: visita.id });
  const punto = plan.find((x) => x.reparacion === hallazgo && x.estado === 'pendiente');
  if (!punto) return;
  // Sin nada más que mirar, no hay para qué ir.
  if (visita.estado === 'programada' && plan.length === 1) return cancelarInspeccion(p, visita.id, quien);
  almacen.borrar('plan', punto.id, quien, 'quitar');
  if (visita.puntoActual === punto.id) avanzar(p, visita.id, quien);
}

// ─── Con qué se compara

function fotosDe({ almacen }: P, visita: string, hallazgo: string): FotoParaComparar[] {
  const deAntes = respaldoOriginal({ almacen }, hallazgo).fotos.map(({ fila }): FotoParaComparar => ({
    momento: 'antes',
    clave: fila.clave,
    captura: 'ancho' in fila ? { ancho: fila.ancho, alto: fila.alto, marca: fila.marca } : null,
  }));
  const deRegreso = almacen
    .buscar('capturas', { hallazgo, etapa: 'despues' })
    .filter((c) => c.inspeccion !== visita)
    .map(({ clave, ancho, alto, marca }): FotoParaComparar => ({ momento: 'regreso', clave, captura: { ancho, alto, marca } }));
  const deLaEmpresa = almacen.buscar('evidencias', { hallazgo, tipo: 'mensaje' }).flatMap((e): FotoParaComparar[] => {
    const [mensaje, n] = e.ref.split('/');
    const adjunto = almacen.leer('mensajes', mensaje!)?.adjuntos[Number(n) - 1];
    return adjunto?.clave && esImagen(adjunto.tipo) ? [{ momento: 'empresa', clave: adjunto.clave, captura: null }] : [];
  });
  return [...deAntes, ...deRegreso.slice(-1), ...deLaEmpresa.slice(-2)];
}

export function reparacionesDe(p: P, visita: string): ReparacionVista[] {
  const { inspeccion, reparaciones } = visitaDe(p, visita);
  if (reparaciones.size === 0) return [];
  const numeros = numerosDe(p, inspeccion.unidad);
  return [...reparaciones.values()].map((r) => {
    const { id, contraparte } = r.hallazgo;
    return {
      ...r,
      numero: numeros.get(id) ?? null,
      contraparte: (contraparte && p.almacen.leer('contrapartes', contraparte)?.nombre) || null,
      fotos: fotosDe(p, visita, id),
    };
  });
}

/** Dónde está guardada una foto, si es de las que se comparan en esa visita. */
export function fotoParaComparar(p: P, visita: string, camino: string): string | null {
  const clave = `${proyectoDe(p).id}/${camino}`;
  return reparacionesDe(p, visita).some((r) => r.fotos.some((f) => f.clave === clave)) ? clave : null;
}
