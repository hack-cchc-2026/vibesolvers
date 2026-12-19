import { diaEnPalabras, esHabil, habilDesde, sumarHabiles } from './tiempo.ts';
import type { Compromiso, Hallazgo, Partida } from './tipos.ts';

/**
 * En qué orden trabajan las especialidades dentro de un mismo recinto: primero lo que abre muros,
 * después lo que los cierra y al final lo que se ve.
 */
export const ORDEN_PARTIDA: Record<Partida, number> = {
  gasfiteria: 1,
  electricidad: 1,
  impermeabilizacion: 2,
  yeso: 3,
  ventanas: 3,
  ceramica: 4,
  puertas: 4,
  pintura: 5,
  pisos: 6,
};

/** «miércoles 23 de diciembre, en la mañana» */
export const cuandoVa = ({ fecha, bloque }: Pick<Compromiso, 'fecha' | 'bloque'>) =>
  `${diaEnPalabras(fecha)}${{ manana: ', en la mañana', tarde: ', en la tarde', dia: '' }[bloque]}`;

export interface Tope {
  tipo: 'mismo_dia' | 'orden' | 'no_habil' | 'despues_de_entrega';
  /** Compromisos que habría que mover. */
  mover: string[];
  contraparte: string;
  hallazgos: string[];
  /** Qué pasa, para quien mira el calendario. */
  texto: string;
  /** Por qué ese día no sirve, dicho a quien lo propuso. */
  motivo: string;
}

type Vigente = Pick<
  Compromiso,
  'id' | 'hallazgo' | 'contraparte' | 'fecha' | 'bloque' | 'estado' | 'unidad'
>;
type Reparable = Pick<Hallazgo, 'id' | 'recinto' | 'partida' | 'titulo'>;

const seTopan = (a: Vigente['bloque'], b: Vigente['bloque']) => a === 'dia' || b === 'dia' || a === b;

/** Topes de una unidad. Todos los compromisos que recibe son de la misma. */
export function revisarCalendario(
  compromisos: Vigente[],
  hallazgos: Reparable[],
  nombres: Record<string, string>,
  entregaEl: string | null,
): Tope[] {
  const vigentes = compromisos
    .filter((c) => c.estado === 'vigente')
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const hallazgo = new Map(hallazgos.map((h) => [h.id, h]));
  const topes: Tope[] = [];
  const agregar = (tope: Omit<Tope, 'mover' | 'hallazgos'>, compromiso: Vigente) => {
    const igual = topes.find((t) => t.tipo === tope.tipo && t.texto === tope.texto);
    if (igual) {
      igual.mover.push(compromiso.id);
      igual.hallazgos.push(compromiso.hallazgo);
    } else {
      topes.push({ ...tope, mover: [compromiso.id], hallazgos: [compromiso.hallazgo] });
    }
  };
  const nombre = (id: string) => nombres[id] ?? id;

  for (const c of vigentes) {
    if (!esHabil(c.fecha)) {
      agregar(
        {
          tipo: 'no_habil',
          contraparte: c.contraparte,
          texto: `${nombre(c.contraparte)} comprometió el ${diaEnPalabras(c.fecha)}, que no es hábil`,
          motivo: `el ${diaEnPalabras(c.fecha)} no es hábil`,
        },
        c,
      );
    }
    if (entregaEl && c.fecha > entregaEl) {
      agregar(
        {
          tipo: 'despues_de_entrega',
          contraparte: c.contraparte,
          texto: `${nombre(c.contraparte)} comprometió el ${diaEnPalabras(c.fecha)}, después de la entrega (${diaEnPalabras(entregaEl)})`,
          motivo: `la vivienda se entrega el ${diaEnPalabras(entregaEl)}`,
        },
        c,
      );
    }
  }

  for (const despues of vigentes) {
    const hd = hallazgo.get(despues.hallazgo);
    if (!hd) continue;
    // Otra especialidad, de otra contraparte, que tenía que pasar antes por el mismo recinto.
    const previo = vigentes.find((antes) => {
      const ha = hallazgo.get(antes.hallazgo);
      return (
        ha !== undefined &&
        antes.contraparte !== despues.contraparte &&
        ha.recinto === hd.recinto &&
        ORDEN_PARTIDA[ha.partida] < ORDEN_PARTIDA[hd.partida] &&
        antes.fecha >= despues.fecha
      );
    });
    if (previo) {
      agregar(
        {
          tipo: 'orden',
          contraparte: despues.contraparte,
          texto: `${nombre(despues.contraparte)} iría el ${diaEnPalabras(despues.fecha)}, pero antes tiene que terminar ${nombre(previo.contraparte)} (${diaEnPalabras(previo.fecha)})`,
          motivo: `antes tiene que terminar ${nombre(previo.contraparte)}, que va el ${diaEnPalabras(previo.fecha)}`,
        },
        despues,
      );
      continue;
    }
    const coincide = vigentes.find(
      (otro) =>
        otro.contraparte !== despues.contraparte &&
        otro.fecha === despues.fecha &&
        seTopan(otro.bloque, despues.bloque) &&
        // Se mueve uno solo de los dos: el de la especialidad que va después, o el último en comprometerse.
        orden(hallazgo.get(otro.hallazgo), otro) < orden(hd, despues),
    );
    if (coincide) {
      agregar(
        {
          tipo: 'mismo_dia',
          contraparte: despues.contraparte,
          texto: `${nombre(despues.contraparte)} y ${nombre(coincide.contraparte)} coinciden en la unidad el ${diaEnPalabras(despues.fecha)}`,
          motivo: `el ${diaEnPalabras(despues.fecha)} la vivienda la ocupa ${nombre(coincide.contraparte)}`,
        },
        despues,
      );
    }
  }
  return topes;
}

const orden = (h: Reparable | undefined, c: Vigente) =>
  `${h ? ORDEN_PARTIDA[h.partida] : 9}-${c.contraparte}`;

export interface Propuesta {
  contraparte: string;
  hallazgos: string[];
  compromisos: string[];
  desde: string;
  fecha: string;
  motivo: string;
}

/**
 * Fecha nueva para cada contraparte afectada por un tope: el primer día hábil en que la unidad está
 * libre y las especialidades anteriores ya terminaron.
 */
export function proponerFechas(
  topes: Tope[],
  compromisos: Vigente[],
  hallazgos: Reparable[],
  hoy: string,
): Propuesta[] {
  const hallazgo = new Map(hallazgos.map((h) => [h.id, h]));
  const agenda = compromisos.filter((c) => c.estado === 'vigente').map((c) => ({ ...c }));
  const porContraparte = new Map<string, { ids: Set<string>; motivos: Set<string> }>();
  for (const tope of topes) {
    // Pasarse de la entrega no se arregla proponiendo otra fecha posterior: lo ve el responsable.
    if (tope.tipo === 'despues_de_entrega') continue;
    const grupo = porContraparte.get(tope.contraparte) ?? { ids: new Set(), motivos: new Set() };
    for (const id of tope.mover) grupo.ids.add(id);
    grupo.motivos.add(tope.motivo);
    porContraparte.set(tope.contraparte, grupo);
  }
  const ordenDe = (ids: Set<string>) =>
    Math.min(
      ...agenda
        .filter((c) => ids.has(c.id))
        .map((c) => ORDEN_PARTIDA[hallazgo.get(c.hallazgo)?.partida ?? 'pisos']),
    );
  const propuestas: Propuesta[] = [];
  const enOrden = [...porContraparte].sort((a, b) => ordenDe(a[1].ids) - ordenDe(b[1].ids));
  for (const [contraparte, { ids, motivos }] of enOrden) {
    const mios = agenda.filter((c) => ids.has(c.id));
    const primero = mios[0];
    if (!primero) continue;
    let fecha = habilDesde(sumarHabiles(hoy, 1));
    for (const mio of mios) {
      const h = hallazgo.get(mio.hallazgo);
      if (!h) continue;
      for (const otro of agenda) {
        const ho = hallazgo.get(otro.hallazgo);
        if (!ho || otro.contraparte === contraparte || ho.recinto !== h.recinto) continue;
        if (ORDEN_PARTIDA[ho.partida] < ORDEN_PARTIDA[h.partida] && otro.fecha >= fecha) {
          fecha = sumarHabiles(otro.fecha, 1);
        }
      }
    }
    if (primero.fecha > fecha && esHabil(primero.fecha)) fecha = primero.fecha;
    const ocupado = (dia: string) =>
      agenda.some((c) => c.contraparte !== contraparte && c.fecha === dia);
    while (ocupado(fecha)) fecha = sumarHabiles(fecha, 1);
    const desde = primero.fecha;
    for (const mio of mios) mio.fecha = fecha;
    if (fecha === desde) continue;
    propuestas.push({
      contraparte,
      hallazgos: mios.map((c) => c.hallazgo),
      compromisos: mios.map((c) => c.id),
      desde,
      fecha,
      motivo: [...motivos].join(', y '),
    });
  }
  return propuestas;
}
