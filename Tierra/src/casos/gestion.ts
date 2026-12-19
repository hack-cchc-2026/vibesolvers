import {
  comoResponden,
  confirmados,
  type CostoPartida,
  costosPorPartida,
  type Entrega,
  fallasRepetidas,
  llegaALaEntrega,
  type PuntoRepetido,
  puntosRepetidos,
  type Repetida,
  type Respuesta,
} from '../dominio/gestion.ts';
import { diaDe } from '../dominio/tiempo.ts';
import { proyectoDe } from './datos.ts';
import type { Puertos } from './puertos.ts';

export interface Gestion {
  hallazgos: number;
  unidades: number;
  pagaReparaciones: boolean;
  repetidas: Repetida[];
  puntos: PuntoRepetido[];
  respuestas: Respuesta[];
  costos: CostoPartida[];
  entregas: Entrega[];
}

/** Las cinco vistas de la jefatura, sobre todas las unidades del proyecto. */
export function verGestion(p: Pick<Puertos, 'almacen'>): Gestion {
  const { almacen } = p;
  const todos = almacen.buscar('hallazgos');
  const hallazgos = confirmados(todos);
  const compromisos = almacen.buscar('compromisos');
  const { pagaReparaciones } = proyectoDe(p);
  const movimientos = almacen
    .eventos({ tabla: 'hallazgos', que: ['enviar', 'informar_reparacion'] })
    .map((e) => ({ hallazgo: e.id, que: e.que, cuando: e.cuando }));
  return {
    hallazgos: hallazgos.length,
    unidades: new Set(hallazgos.map((h) => h.unidad)).size,
    pagaReparaciones,
    repetidas: fallasRepetidas(hallazgos),
    puntos: puntosRepetidos(hallazgos, almacen.buscar('puntos')),
    respuestas: comoResponden({ contrapartes: almacen.buscar('contrapartes'), hallazgos, movimientos, compromisos }),
    costos: pagaReparaciones ? costosPorPartida(hallazgos, almacen.buscar('estimaciones')) : [],
    entregas: almacen.buscar('unidades').flatMap(
      (u) =>
        llegaALaEntrega(
          u,
          todos.filter((h) => h.unidad === u.id),
          compromisos,
          diaDe(almacen.ahora()),
          almacen.contar('expedientes', { unidad: u.id }) > 0,
        ) ?? [],
    ),
  };
}
