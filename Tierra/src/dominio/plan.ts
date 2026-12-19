import { contrapartePara } from './contrapartes.ts';
import { recintosContiguos } from './geometria.ts';
import { type Antecedentes, calcularRiesgo } from './riesgo.ts';
import type { Contraparte, Planta, PuntoPlan, PuntoRevision } from './tipos.ts';

interface DatosPlan {
  inspeccion: string;
  planta: Planta;
  base: PuntoRevision[];
  contrapartes: Contraparte[];
  antecedentes: Antecedentes;
}

/** Número del punto dentro de su inspección: INS-0003-012 es el punto 12 de la inspección 3. */
export const codigo = (inspeccion: string, n: number) => `${inspeccion}-${String(n).padStart(3, '0')}`;

/**
 * Arma el recorrido: los recintos en el orden de la planta y, dentro de cada uno, los elementos
 * del más riesgoso al menos. Los puntos de un mismo elemento van juntos, para que el inspector
 * no cruce la pieza tres veces por la misma puerta.
 */
export function armarPlan(datos: DatosPlan): PuntoPlan[] {
  const plan: PuntoPlan[] = [];
  for (const recinto of datos.planta.recorrido) {
    const grupos = datos.planta.elementos
      .filter((e) => e.recinto === recinto)
      .map((elemento) => ({
        elemento,
        puntos: datos.base
          .filter(
            (p) =>
              p.elementos.includes(elemento.tipo) && (!p.recintos || p.recintos.includes(recinto)),
          )
          .map((punto) => {
            const contraparte = contrapartePara(punto.partida, datos.contrapartes);
            return { punto, ...calcularRiesgo(punto, datos.antecedentes, contraparte?.id ?? null) };
          })
          .sort((a, b) => b.riesgo - a.riesgo),
      }))
      .filter((g) => g.puntos.length > 0)
      .sort((a, b) => b.puntos[0]!.riesgo - a.puntos[0]!.riesgo);
    for (const { elemento, puntos } of grupos) {
      for (const { punto, riesgo, detalle } of puntos) {
        plan.push({
          id: codigo(datos.inspeccion, plan.length + 1),
          inspeccion: datos.inspeccion,
          punto: punto.id,
          recinto,
          elemento: elemento.id,
          x: elemento.x,
          y: elemento.y,
          orden: plan.length + 1,
          riesgo,
          riesgoDetalle: detalle,
          estado: 'pendiente',
          aplazado: false,
          motivo: null,
          ms: null,
          porHallazgo: null,
          reparacion: null,
        });
      }
    }
  }
  return plan;
}

/**
 * El próximo punto: primero lo que falta en el recinto donde está el inspector, después los demás
 * recintos en orden, y al final lo que dejó para después. Lo que agregó un hallazgo va primero.
 */
export function siguientePunto(
  plan: PuntoPlan[],
  recorrido: string[],
  recintoActual: string | null,
): PuntoPlan | null {
  const recintos = [
    ...(recintoActual ? [recintoActual] : []),
    ...recorrido.filter((r) => r !== recintoActual),
  ];
  const enOrden = [...plan].sort(
    (a, b) => Number(b.porHallazgo !== null) - Number(a.porHallazgo !== null) || a.orden - b.orden,
  );
  for (const aplazado of [false, true]) {
    for (const recinto of recintos) {
      const punto = enOrden.find(
        (p) => p.estado === 'pendiente' && p.aplazado === aplazado && p.recinto === recinto,
      );
      if (punto) return punto;
    }
  }
  return null;
}

/** Los próximos puntos, en el orden en que se van a pedir si cada uno se resuelve. */
export function proximosPuntos(
  plan: PuntoPlan[],
  recorrido: string[],
  recintoActual: string | null,
  cuantos: number,
): PuntoPlan[] {
  const proximos: PuntoPlan[] = [];
  let resto = plan;
  let recinto = recintoActual;
  while (proximos.length < cuantos) {
    const punto = siguientePunto(resto, recorrido, recinto);
    if (!punto) break;
    proximos.push(punto);
    recinto = punto.recinto;
    resto = resto.filter((p) => p.id !== punto.id);
  }
  return proximos;
}

export interface Cobertura {
  total: number;
  conformes: number;
  hallazgos: number;
  noRevisados: number;
  pendientes: number;
  completa: boolean;
  porRecinto: {
    recinto: string;
    total: number;
    pendientes: number;
    hallazgos: number;
    /** Se miraron todos sus puntos: ni quedan pendientes ni se dejó alguno sin revisar. */
    revisado: boolean;
  }[];
}

export function cobertura(plan: PuntoPlan[], recorrido: string[]): Cobertura {
  const contar = (lista: PuntoPlan[], estado: PuntoPlan['estado']) =>
    lista.filter((p) => p.estado === estado).length;
  const pendientes = contar(plan, 'pendiente');
  return {
    total: plan.length,
    conformes: contar(plan, 'conforme'),
    hallazgos: contar(plan, 'hallazgo'),
    noRevisados: contar(plan, 'no_revisado'),
    pendientes,
    completa: pendientes === 0,
    porRecinto: recorrido.map((recinto) => {
      const propios = plan.filter((p) => p.recinto === recinto);
      const pendientes = contar(propios, 'pendiente');
      return {
        recinto,
        total: propios.length,
        pendientes,
        hallazgos: contar(propios, 'hallazgo'),
        revisado: propios.length > 0 && pendientes + contar(propios, 'no_revisado') === 0,
      };
    }),
  };
}

/**
 * «Lo demás está bien»: puntos del recinto que se pueden dar por conformes de una vez. Los que se
 * miden quedan fuera, porque ahí decide el número; las reparaciones también, porque se miran una a una.
 */
export function restoConforme(
  plan: PuntoPlan[],
  recinto: string,
  base: PuntoRevision[],
): PuntoPlan[] {
  const metodo = new Map(base.map((p) => [p.id, p.metodo]));
  return plan.filter(
    (p) =>
      p.recinto === recinto &&
      p.estado === 'pendiente' &&
      !p.reparacion &&
      metodo.get(p.punto ?? '') !== 'medicion',
  );
}

/**
 * Qué más hay que mirar porque falló un punto. Una humedad, por ejemplo, obliga a ver al otro lado
 * del muro. Si la verificación ya estaba pendiente, se adelanta; si ya se había dado por conforme,
 * se vuelve a pedir.
 */
export function verificacionesPorHallazgo(
  origen: { hallazgo: string; punto: PuntoRevision; recinto: string },
  plan: PuntoPlan[],
  planta: Planta,
  base: PuntoRevision[],
): { adelantar: PuntoPlan[]; agregar: PuntoPlan[] } {
  const adelantar: PuntoPlan[] = [];
  const agregar: PuntoPlan[] = [];
  const inspeccion = plan[0]?.inspeccion ?? '';
  let ultimo = Math.max(0, ...plan.map((p) => Number(p.id.slice(-3))));
  for (const regla of origen.punto.siFalla ?? []) {
    const punto = base.find((p) => p.id === regla.punto);
    if (!punto) continue;
    const recintos =
      regla.donde === 'mismo_recinto'
        ? [origen.recinto]
        : recintosContiguos(planta, origen.recinto);
    for (const recinto of recintos) {
      const elementos = planta.elementos.filter(
        (e) =>
          e.recinto === recinto &&
          punto.elementos.includes(e.tipo) &&
          (!punto.recintos || punto.recintos.includes(recinto)),
      );
      for (const elemento of elementos) {
        const iguales = plan.filter((p) => p.punto === punto.id && p.elemento === elemento.id);
        const pendiente = iguales.find((p) => p.estado === 'pendiente');
        if (pendiente) {
          if (!pendiente.porHallazgo) {
            adelantar.push({ ...pendiente, porHallazgo: origen.hallazgo, aplazado: false });
          }
          continue;
        }
        // Ya es hallazgo, o ya se volvió a pedir por esta misma causa: no hay nada que agregar.
        if (iguales.some((p) => p.estado === 'hallazgo' || p.porHallazgo === origen.hallazgo)) {
          continue;
        }
        ultimo += 1;
        agregar.push({
          id: codigo(inspeccion, ultimo),
          inspeccion,
          punto: punto.id,
          recinto,
          elemento: elemento.id,
          x: elemento.x,
          y: elemento.y,
          orden: ultimo,
          riesgo: punto.frecuencia,
          riesgoDetalle: `agregado por ${origen.hallazgo}`,
          estado: 'pendiente',
          aplazado: false,
          motivo: null,
          ms: null,
          porHallazgo: origen.hallazgo,
          reparacion: null,
        });
      }
    }
  }
  return { adelantar, agregar };
}

/** Reconoce el recinto que nombró el inspector: «vuelve al living», «vamos a la pieza chica». */
export function recintoNombrado(texto: string, planta: Planta): string | null {
  const limpio = (t: string) =>
    ` ${t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()} `;
  const dicho = limpio(texto);
  let mejor: { id: string; largo: number } | null = null;
  for (const recinto of planta.recintos) {
    for (const nombre of [recinto.id.replaceAll('-', ' '), recinto.nombre, ...recinto.alias]) {
      const buscado = limpio(nombre);
      if (dicho.includes(buscado) && buscado.length > (mejor?.largo ?? 0)) {
        mejor = { id: recinto.id, largo: buscado.length };
      }
    }
  }
  return mejor?.id ?? null;
}
