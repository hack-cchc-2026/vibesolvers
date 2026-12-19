import { bloqueos } from './cierre.ts';
import { diaDe, diaEnPalabras, habilesEntre } from './tiempo.ts';
import type { Compromiso, Contraparte, Estimacion, Hallazgo, Partida, PuntoRevision, Unidad } from './tipos.ts';

/** Lo que se ve al mirar todas las unidades juntas. Cuenta solo hallazgos que alguien confirmó. */

const SIN_CONFIRMAR: Hallazgo['estado'][] = ['propuesto', 'por_confirmar', 'descartado'];
export const confirmados = (hallazgos: Hallazgo[]) => hallazgos.filter((h) => !SIN_CONFIRMAR.includes(h.estado));

function agrupar<T>(filas: T[], clave: (x: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const x of filas) {
    const grupo = grupos.get(clave(x));
    if (grupo) grupo.push(x);
    else grupos.set(clave(x), [x]);
  }
  return grupos;
}

const unidadesDe = (hallazgos: Hallazgo[]) => new Set(hallazgos.map((h) => h.unidad)).size;
const promedio = (n: number[]) => (n.length > 0 ? n.reduce((a, b) => a + b, 0) / n.length : null);

export interface Repetida {
  partida: Partida;
  contraparte: string | null;
  hallazgos: number;
  unidades: number;
  graves: number;
}

/** Qué falla más, y de quién es. */
export const fallasRepetidas = (hallazgos: Hallazgo[]): Repetida[] =>
  [...agrupar(hallazgos, (h) => `${h.partida}|${h.contraparte}`).values()]
    .map((grupo) => ({
      partida: grupo[0]!.partida,
      contraparte: grupo[0]!.contraparte,
      hallazgos: grupo.length,
      unidades: unidadesDe(grupo),
      graves: grupo.filter((h) => h.severidad === 'grave').length,
    }))
    .sort((a, b) => b.hallazgos - a.hallazgos || a.partida.localeCompare(b.partida));

export interface PuntoRepetido {
  punto: string;
  titulo: string;
  hallazgos: number;
  unidades: number;
}

/** El mismo punto de la base fallando en más de una unidad: se corrige en obra, no casa por casa. */
export const puntosRepetidos = (hallazgos: Hallazgo[], base: PuntoRevision[]): PuntoRepetido[] =>
  [...agrupar(hallazgos.filter((h) => h.punto), (h) => h.punto!)]
    .map(([punto, grupo]) => ({
      punto,
      titulo: base.find((b) => b.id === punto)?.titulo ?? punto,
      hallazgos: grupo.length,
      unidades: unidadesDe(grupo),
    }))
    .filter((x) => x.unidades > 1)
    .sort((a, b) => b.unidades - a.unidades || b.hallazgos - a.hallazgos);

/** Un cambio de estado de un hallazgo, sacado del registro de eventos. */
export interface Movimiento {
  hallazgo: string;
  que: string;
  cuando: string;
}

export interface Respuesta {
  contraparte: string;
  nombre: string;
  enviados: number;
  reparados: number;
  /** Días hábiles desde que se le envió hasta que avisó que estaba reparado. */
  dias: number | null;
  atrasados: number;
  /** Veces que una reparación suya no pasó la reinspección. */
  reincidencias: number;
}

export function comoResponden(datos: {
  contrapartes: Contraparte[];
  hallazgos: Hallazgo[];
  movimientos: Movimiento[];
  compromisos: Pick<Compromiso, 'contraparte' | 'estado'>[];
}): Respuesta[] {
  const { hallazgos, movimientos, compromisos } = datos;
  const primero = (id: string, que: string) => movimientos.find((m) => m.hallazgo === id && m.que === que);
  return datos.contrapartes
    .map(({ id, nombre }) => {
      const suyos = hallazgos.filter((h) => h.contraparte === id);
      const enviados = suyos.filter((h) => primero(h.id, 'enviar'));
      const dias = enviados.flatMap((h) => {
        const fin = primero(h.id, 'informar_reparacion');
        const inicio = primero(h.id, 'enviar')!;
        return fin ? [habilesEntre(diaDe(new Date(inicio.cuando)), diaDe(new Date(fin.cuando)))] : [];
      });
      return {
        contraparte: id,
        nombre,
        enviados: enviados.length,
        reparados: dias.length,
        dias: promedio(dias),
        atrasados: compromisos.filter((c) => c.contraparte === id && c.estado === 'atrasado').length,
        reincidencias: suyos.reduce((n, h) => n + h.reincidencias, 0),
      };
    })
    .sort((a, b) => b.enviados - a.enviados || a.nombre.localeCompare(b.nombre));
}

export interface CostoPartida {
  partida: Partida;
  hallazgos: number;
  estimado: number;
  /** Hallazgos sin un costo comparable: el total no los incluye. */
  sinPrecio: number;
  /** Solo de los que ya se sabe cuánto costaron: lo que se había estimado y lo que fue. */
  conocidos: { hallazgos: number; estimado: number; real: number } | null;
}

export function costosPorPartida(hallazgos: Hallazgo[], estimaciones: Estimacion[]): CostoPartida[] {
  const de = new Map(estimaciones.map((e) => [e.hallazgo, e]));
  return [...agrupar(hallazgos, (h) => h.partida)]
    .map(([partida, grupo]) => {
      const filas = grupo.flatMap((h) => de.get(h.id) ?? []);
      const reales = filas.filter((e) => e.costoReal !== null);
      const sumar = (lista: Estimacion[], campo: 'total' | 'costoReal') => lista.reduce((n, e) => n + (e[campo] ?? 0), 0);
      return {
        partida: partida as Partida,
        hallazgos: grupo.length,
        estimado: sumar(filas, 'total'),
        sinPrecio: filas.filter((e) => e.estado === 'sin_precio').length,
        conocidos:
          reales.length > 0
            ? { hallazgos: reales.length, estimado: sumar(reales, 'total'), real: sumar(reales, 'costoReal') }
            : null,
      };
    })
    .sort((a, b) => b.estimado - a.estimado);
}

export interface Entrega {
  unidad: string;
  nombre: string;
  entregaEl: string;
  /** `null` si todavía no hay cómo saberlo. */
  llega: boolean | null;
  motivo: string;
}

/** Si lo que bloquea la entrega estará reparado a tiempo, según las fechas que dio cada contraparte. */
export function llegaALaEntrega(
  unidad: Pick<Unidad, 'id' | 'nombre' | 'entregaEl' | 'apta'>,
  hallazgos: Hallazgo[],
  compromisos: Pick<Compromiso, 'hallazgo' | 'fecha' | 'estado'>[],
  hoy: string,
  inspeccionada: boolean,
): Entrega | null {
  const { entregaEl } = unidad;
  if (!entregaEl) return null;
  const fila = { unidad: unidad.id, nombre: unidad.nombre, entregaEl };
  if (unidad.apta) return { ...fila, llega: true, motivo: 'Ya está apta' };
  if (hoy > entregaEl) return { ...fila, llega: false, motivo: 'La fecha ya pasó y no está apta' };
  const fechas = new Map(compromisos.filter((c) => c.estado === 'vigente').map((c) => [c.hallazgo, c.fecha]));
  const detienen = bloqueos(hallazgos).filter((h) => h.estado !== 'por_verificar');
  const tarde = detienen.filter((h) => (fechas.get(h.id) ?? '') > entregaEl);
  if (tarde.length > 0) {
    const ultima = tarde.map((h) => fechas.get(h.id)!).sort().at(-1)!;
    return { ...fila, llega: false, motivo: `Hay reparaciones que bloquean comprometidas hasta el ${diaEnPalabras(ultima)}` };
  }
  const sinFecha = detienen.filter((h) => !fechas.has(h.id)).length;
  if (sinFecha > 0) {
    const cuales = sinFecha === 1 ? '1 hallazgo que bloquea no tiene' : `${sinFecha} hallazgos que bloquean no tienen`;
    return { ...fila, llega: null, motivo: `${cuales} fecha de reparación` };
  }
  if (!inspeccionada) return { ...fila, llega: null, motivo: 'Falta terminar la inspección' };
  return { ...fila, llega: true, motivo: detienen.length > 0 ? 'Todo lo que bloquea tiene fecha a tiempo' : 'Nada bloquea la entrega' };
}
