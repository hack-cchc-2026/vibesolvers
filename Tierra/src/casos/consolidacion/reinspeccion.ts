import { programar } from '../../almacen/tareas.ts';
import { enFrase } from '../../dominio/nombres.ts';
import type { Hallazgo } from '../../dominio/tipos.ts';
import { avisar, resolverAvisosDe } from '../avisos.ts';
import { envioDe } from '../coordinacion/caso.ts';
import { ponerAlDia } from '../coordinacion/respuestas.ts';
import { resolverCampo, resolverPendientes } from '../desenlaces.ts';
import { moverHallazgo, respaldar } from '../hallazgos.ts';
import type { Puertos } from '../puertos.ts';
import { ultimaMedicion, visitaDe } from '../visita.ts';

/**
 * Lo que se vio en terreno decide. Lo que quedó bien se cierra; lo que no, vuelve a quien lo reparó con
 * lo que falta y la foto nueva. Lo que no se alcanzó a mirar sigue esperando otra visita.
 */

type P = Pick<Puertos, 'almacen'>;

/** Desde la segunda vez que no queda bien, conviene que el responsable decida si sigue con la misma empresa. */
const VECES_PARA_AVISAR = 2;

/**
 * Lo que había dicho el Coordinador al ver las fotos se compara con lo que se vio. Solo se equivocó si
 * dio por reparado algo que no lo estaba: pedir una foto mejor nunca está de más.
 */
function calificarFotos({ almacen }: P, hallazgo: string, quedoBien: boolean, quien: string): void {
  const dichos = almacen.buscar('desenlaces', { hallazgo, resultado: 'pendiente' });
  for (const { campo, mensaje, propuesto } of dichos) {
    if (campo !== 'evidencia' || !mensaje) continue;
    const real = propuesto === 'sirve' && !quedoBien ? 'no estaba reparado' : propuesto;
    resolverCampo({ almacen }, { hallazgo, mensaje }, campo, real, quien);
  }
}

function cerrar(p: P, h: Hallazgo, envio: string | undefined, quien: string): void {
  moverHallazgo(p, h.id, 'aprobar_reparacion', quien);
  // Terminó bien y nadie lo corrigió: lo que se anotó en el camino estaba bien.
  resolverPendientes(p, { hallazgo: h.id }, 'confirmado', quien);
  resolverAvisosDe(p, { unidad: h.unidad, envio, hallazgo: h.id }, ['reincidencia'], quien, 'Quedó bien reparado');
}

function devolver(p: P, h: Hallazgo, motivo: string | null, envio: string | undefined, quien: string): void {
  const reincidencias = h.reincidencias + 1;
  moverHallazgo(p, h.id, 'reabrir', quien, { reincidencias });
  if (reincidencias < VECES_PARA_AVISAR) return;
  const { nombre } = p.almacen.exigir('unidades', h.unidad);
  const empresa = h.contraparte && p.almacen.leer('contrapartes', h.contraparte)?.nombre;
  avisar(p, {
    tipo: 'reincidencia',
    titulo: `${nombre}: ${enFrase(h.titulo)} no queda bien`,
    detalle: `Van ${reincidencias} reparaciones${empresa ? ` de ${empresa}` : ''} que no resultan.${motivo ? ` Esta vez: ${enFrase(motivo)}.` : ''}`,
    caso: { unidad: h.unidad, envio, hallazgo: h.id },
  });
}

/** Le pide a la empresa que vuelva. Lo que falta en cada punto va en el respaldo, con la foto nueva. */
function pedirQueVuelva({ almacen }: P, envio: string, hallazgos: string[], inspeccion: string, quien: string): void {
  // Vuelve a esperar una respuesta desde cero: ni las insistencias ni las aclaraciones de antes cuentan.
  almacen.cambiar('envios', envio, { estado: 'enviado', insistencias: 0, aclaraciones: 0 }, quien, 'reabrir');
  programar(almacen, 'escribir', `${envio}:reabrir:${inspeccion}`, almacen.ahora(), {
    envio,
    motivo: 'reabrir',
    hallazgos,
  });
}

/** Corre una sola vez por visita: si se reintenta, lo que se reabrió pudo avisarse de nuevo como listo. */
export function aplicarReinspeccion(p: P, id: string): void {
  const { almacen } = p;
  const { inspeccion, plan } = visitaDe(p, id);
  const quien = inspeccion.inspector.persona ?? inspeccion.inspector.nombre;
  almacen.unaVez(`reinspeccion:${id}`, () => {
    const casos = new Map<string, string[]>();
    for (const punto of plan) {
      const { estado, reparacion } = punto;
      if (!reparacion || (estado !== 'conforme' && estado !== 'hallazgo')) continue;
      const h = almacen.exigir('hallazgos', reparacion);
      // El responsable pudo decidir otra cosa mientras tanto.
      if (h.estado !== 'por_verificar') continue;
      const medicion = ultimaMedicion(p, id, punto.id);
      if (medicion) respaldar(p, h.id, { tipo: 'medicion', ref: medicion.id, etapa: 'despues' }, quien);
      const quedoBien = estado === 'conforme';
      const envio = envioDe(p, h)?.id;
      calificarFotos(p, h.id, quedoBien, quien);
      if (quedoBien) cerrar(p, h, envio, quien);
      else devolver(p, h, punto.motivo, envio, quien);
      if (!envio) continue;
      casos.set(envio, [...(casos.get(envio) ?? []), ...(quedoBien ? [] : [h.id])]);
    }
    for (const [envio, devueltos] of casos) {
      if (devueltos.length > 0) pedirQueVuelva(p, envio, devueltos, id, quien);
      ponerAlDia(p, envio, quien, false);
    }
  });
}
