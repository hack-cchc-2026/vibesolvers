import { enPesos, UNIDADES } from '../dominio/costos.ts';
import { evaluarMedicion } from '../dominio/medicion.ts';
import { NOMBRE_AGENTE } from '../dominio/nombres.ts';
import type {
  Decision,
  Desenlace,
  Entrada,
  Evento,
  NombreAgente,
  Rol,
  Tramo,
} from '../dominio/tipos.ts';
import type { Puertos } from './puertos.ts';

/**
 * Cómo se llegó a cada cosa: qué decidió un agente, con qué datos, cuánto tardó y costó, y qué hizo
 * después una persona.
 */

type P = Pick<Puertos, 'almacen'>;

export interface Quien {
  id: string;
  nombre: string;
  clase: 'agente' | 'regla' | 'persona' | 'contraparte';
}

const REGLA: Quien = { id: 'sistema', nombre: 'La regla', clase: 'regla' };

/** Le pone nombre a quien hizo algo, también si después salió del proyecto. */
export function nombrar({ almacen }: P): (id: string) => Quien {
  const vistos = new Map<string, Quien>();
  const buscar = (id: string): Quien => {
    if (id in NOMBRE_AGENTE) return { id, nombre: NOMBRE_AGENTE[id as NombreAgente], clase: 'agente' };
    if (id === REGLA.id) return REGLA;
    const contraparte = almacen.leer('contrapartes', id);
    if (contraparte) return { id, nombre: contraparte.nombre, clase: 'contraparte' };
    const enlace = almacen.leer('enlaces', id);
    if (enlace) return { id, nombre: enlace.para, clase: enlace.tipo === 'contraparte' ? 'contraparte' : 'persona' };
    const persona =
      almacen.leer('personas', id) ??
      (almacen.eventos({ tabla: 'personas', id }).at(-1)?.antes as { nombre: string } | null | undefined);
    return { id, nombre: persona?.nombre ?? id, clase: 'persona' };
  };
  return (id) => {
    const quien = vistos.get(id) ?? buscar(id);
    vistos.set(id, quien);
    return quien;
  };
}

// ─── Lo que pasó con cada decisión

export type Resultado = Desenlace['resultado'];

/** Una decisión puede proponer varias cosas. Pesa más lo que se corrigió que lo que se aceptó. */
export function resultadoDe(desenlaces: Pick<Desenlace, 'resultado'>[]): Resultado | null {
  const hay = (r: Resultado) => desenlaces.some((d) => d.resultado === r);
  return (['descartado', 'corregido', 'pendiente', 'confirmado'] as const).find(hay) ?? null;
}

export interface DecisionEnLista
  extends Pick<
    Decision,
    | 'id'
    | 'cuando'
    | 'agente'
    | 'paso'
    | 'caso'
    | 'conclusion'
    | 'confianza'
    | 'primeraPalabraMs'
    | 'duracionMs'
    | 'fin'
    | 'error'
  > {
  /** En dólares. */
  costo: number;
  resultado: Resultado | null;
}

export interface FiltroTraza {
  agente?: NombreAgente;
  unidad?: string;
  resultado?: Resultado;
  limite: number;
}

const enLista = ({ almacen }: P, d: Decision): DecisionEnLista => {
  const { id, cuando, agente, paso, caso, conclusion, confianza, primeraPalabraMs, duracionMs, fin, error } = d;
  return {
    ...{ id, cuando, agente, paso, caso, conclusion, confianza, primeraPalabraMs, duracionMs, fin, error },
    costo: d.costoModelo + d.costoServicios,
    resultado: resultadoDe(almacen.buscar('desenlaces', { decision: id })),
  };
};

/** Las decisiones más recientes primero. */
export function verDecisiones(p: P, { agente, unidad, resultado, limite }: FiltroTraza): DecisionEnLista[] {
  const filtro = { ...(agente && { agente }), ...(unidad && { 'caso.unidad': unidad }) };
  const orden = { orden: 'id', descendente: true } as const;
  // El resultado no está en la fila: se busca entre todas y se corta después.
  return p.almacen
    .buscar('decisiones', filtro, resultado ? orden : { ...orden, limite })
    .map((d) => enLista(p, d))
    .filter((d) => !resultado || d.resultado === resultado)
    .slice(0, limite);
}

// ─── Una decisión por dentro

/** Algo que leyó el agente, con lo necesario para abrirlo. */
export interface Fuente extends Entrada {
  /** Si dice haberlo usado. */
  citada: boolean;
  texto: string | null;
  /** Dónde está guardada la imagen. */
  clave: string | null;
}

export interface DecisionAbierta {
  decision: Decision;
  fuentes: Fuente[];
  desenlaces: (Desenlace & { de: Quien | null })[];
  /** El video de la visita, para ver el segundo que se cita. */
  tramos: Tramo[];
}

function abrirFuente({ almacen }: P, e: Entrada): Pick<Fuente, 'texto' | 'clave'> {
  const nada = { texto: null, clave: null };
  switch (e.tipo) {
    case 'captura':
      return { ...nada, clave: almacen.leer('capturas', e.ref)?.clave ?? null };
    case 'cuadro':
      return { ...nada, clave: almacen.leer('cuadros', e.ref)?.clave ?? null };
    case 'turno':
      return { ...nada, texto: almacen.leer('turnos', e.ref)?.texto ?? null };
    case 'mensaje': {
      const [id, n] = e.ref.split('/');
      const m = almacen.leer('mensajes', id!);
      if (!n) return { ...nada, texto: m?.texto ?? null };
      // Uno de sus archivos: la imagen se muestra, y de un audio se lee lo que dice.
      const a = m?.adjuntos[Number(n) - 1];
      return { texto: a?.transcripcion ?? null, clave: a?.tipo.startsWith('image/') ? a.clave : null };
    }
    case 'hallazgo':
      return { ...nada, texto: almacen.leer('hallazgos', e.ref)?.descripcion ?? null };
    case 'punto': {
      const punto = almacen.leer('puntos', e.ref);
      const tolerancia = punto?.medicion?.tolerancia;
      const limite = tolerancia ? ` Tolerancia: ${tolerancia.maximo} mm/m (${tolerancia.fuente}).` : '';
      return { ...nada, texto: punto && `${punto.queRevisar}.${limite}` };
    }
    case 'medicion': {
      const m = almacen.leer('mediciones', e.ref);
      const tolerancia = m && m.tolerancia !== null ? { maximo: m.tolerancia } : null;
      return { ...nada, texto: m && evaluarMedicion(m.valor, m.margen, tolerancia).texto };
    }
    case 'costo': {
      const c = almacen.leer('costos', e.ref);
      const texto = c && `${enPesos(c.unitario)} por ${UNIDADES[c.unidad]}. ${c.fuente.nombre} (${c.fuente.codigos.join(', ')}).`;
      return { ...nada, texto };
    }
    default:
      return nada;
  }
}

export function abrirDecision(p: P, id: string): DecisionAbierta {
  const { almacen } = p;
  const decision = almacen.exigir('decisiones', id);
  const quien = nombrar(p);
  const { inspeccion } = decision.caso;
  return {
    decision,
    fuentes: decision.entradas.map((e) => ({ ...e, citada: decision.citas.includes(e.ref), ...abrirFuente(p, e) })),
    desenlaces: almacen.buscar('desenlaces', { decision: id }).map((d) => ({ ...d, de: d.quien ? quien(d.quien) : null })),
    tramos: inspeccion ? almacen.buscar('tramos', { inspeccion }) : [],
  };
}

// ─── La historia de un caso

export interface CampoCambiado {
  campo: string;
  antes: unknown;
  despues: unknown;
}

export type PasoTraza =
  | { tipo: 'decision'; cuando: string; decision: DecisionEnLista; desenlaces: Desenlace[] }
  | { tipo: 'cambio'; cuando: string; n: number; quien: Quien; tabla: string; que: string; cambios: CampoCambiado[] };

/** Cambian siempre junto con otra cosa, y no dicen nada por sí solos. */
const SIN_INTERES = new Set(['id', 'actualizado', 'hallazgo', 'unidad', 'inspeccion']);

/** Quien sea que las pida, estas cuentas las hace siempre una regla. */
const CUENTAS = new Set(['calcular cantidad', 'estimar']);

function diferencias({ tabla, antes, despues }: Evento): CampoCambiado[] {
  // De un hallazgo recién creado ya se cuenta quién lo propuso y con qué datos.
  if (!despues || (!antes && tabla === 'hallazgos')) return [];
  const [a, b] = [antes ?? {}, despues] as [Record<string, unknown>, Record<string, unknown>];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .map((campo) => ({ campo, antes: a[campo] ?? null, despues: b[campo] ?? null }))
    .filter((c) => !SIN_INTERES.has(c.campo) && JSON.stringify(c.antes) !== JSON.stringify(c.despues));
}

const pasoDe = (e: Evento, quien: (id: string) => Quien): PasoTraza => ({
  tipo: 'cambio',
  cuando: e.cuando,
  n: e.n,
  quien: CUENTAS.has(e.que) ? REGLA : quien(e.quien),
  tabla: e.tabla,
  que: e.que,
  cambios: diferencias(e),
});

/** Cada decisión y cada cambio sobre lo mismo, en orden. */
function historia(p: P, decisiones: Iterable<string>, propios: (d: Desenlace) => boolean, eventos: Evento[]): PasoTraza[] {
  const { almacen } = p;
  const quien = nombrar(p);
  const pasos = [...new Set(decisiones)].map((id): PasoTraza => {
    const d = almacen.exigir('decisiones', id);
    const desenlaces = almacen.buscar('desenlaces', { decision: id }).filter(propios);
    // En la historia de un hallazgo importa qué pasó con él, no con los demás de la misma decisión.
    return { tipo: 'decision', cuando: d.cuando, decision: { ...enLista(p, d), resultado: resultadoDe(desenlaces) }, desenlaces };
  });
  return [...pasos, ...eventos.map((e) => pasoDe(e, quien))].sort((a, b) => a.cuando.localeCompare(b.cuando));
}

export function historiaDeHallazgo(p: P, id: string): PasoTraza[] {
  const { almacen } = p;
  almacen.exigir('hallazgos', id);
  const propuestas = almacen.buscar('desenlaces', { hallazgo: id }).flatMap((d) => d.decision ?? []);
  const directas = almacen.buscar('decisiones', { 'caso.hallazgo': id }).map((d) => d.id);
  const relacionadas = (['estimaciones', 'compromisos'] as const).flatMap((tabla) =>
    almacen.buscar(tabla, { hallazgo: id }).flatMap((fila) => almacen.eventos({ tabla, id: fila.id })),
  );
  return historia(p, [...propuestas, ...directas], (d) => d.hallazgo === id, [
    ...almacen.eventos({ tabla: 'hallazgos', id }),
    ...relacionadas,
  ]);
}

// ─── Cómo le va a cada agente

export interface ResumenPaso {
  agente: NombreAgente;
  paso: string;
  decisiones: number;
  fallidas: number;
  duracionMs: number;
  /** Cuánto esperó la persona hasta oír la primera palabra. Solo en el Guía. */
  primeraPalabraMs: number | null;
  costo: number;
}

type Cuenta = Record<Resultado, number>;

export interface ResumenCampo extends Cuenta {
  agente: NombreAgente;
  campo: string;
}

export interface ResumenPunto {
  punto: string;
  titulo: string;
  hallazgos: number;
  descartados: number;
}

export interface ResumenTraza {
  decisiones: number;
  costo: number;
  pasos: ResumenPaso[];
  /** Qué tipo de cosa se le corrige más. */
  campos: ResumenCampo[];
  puntos: ResumenPunto[];
}

const promedio = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;

export function resumirTraza({ almacen }: P): ResumenTraza {
  const decisiones = almacen.buscar('decisiones').filter((d) => d.fin !== 'en_curso');
  const pasos = new Map<string, Decision[]>();
  for (const d of decisiones) {
    // Después de la coma va qué parte del trabajo fue: «segunda pasada, tramo 2 de 5».
    const clave = `${d.agente}|${d.paso.split(',')[0]}`;
    pasos.set(clave, [...(pasos.get(clave) ?? []), d]);
  }
  const agenteDe = new Map(decisiones.map((d) => [d.id, d.agente]));
  const campos = new Map<string, ResumenCampo>();
  for (const d of almacen.buscar('desenlaces')) {
    const agente = d.decision && agenteDe.get(d.decision);
    if (!agente) continue;
    const clave = `${agente}|${d.campo}`;
    const cuenta = campos.get(clave) ?? { agente, campo: d.campo, pendiente: 0, confirmado: 0, corregido: 0, descartado: 0 };
    cuenta[d.resultado] += 1;
    campos.set(clave, cuenta);
  }
  const hallazgos = almacen.buscar('hallazgos').filter((h) => h.estado !== 'propuesto');
  const costoDe = (d: Decision) => d.costoModelo + d.costoServicios;
  const orden = Object.keys(NOMBRE_AGENTE);
  const porAgente = (a: { agente: string }, b: { agente: string }) => orden.indexOf(a.agente) - orden.indexOf(b.agente);
  return {
    decisiones: decisiones.length,
    costo: decisiones.reduce((n, d) => n + costoDe(d), 0),
    pasos: [...pasos.values()]
      .map((grupo): ResumenPaso => {
        const primeras = grupo.flatMap((d) => d.primeraPalabraMs ?? []);
        return {
          agente: grupo[0]!.agente,
          paso: grupo[0]!.paso.split(',')[0]!,
          decisiones: grupo.length,
          fallidas: grupo.filter((d) => d.fin !== 'ok').length,
          duracionMs: promedio(grupo.map((d) => d.duracionMs)),
          primeraPalabraMs: primeras.length > 0 ? promedio(primeras) : null,
          costo: promedio(grupo.map(costoDe)),
        };
      })
      .sort((a, b) => porAgente(a, b) || b.decisiones - a.decisiones),
    campos: [...campos.values()].sort((a, b) => porAgente(a, b) || b.corregido + b.descartado - a.corregido - a.descartado),
    puntos: almacen
      .buscar('puntos')
      .map(({ id, titulo }): ResumenPunto => {
        const suyos = hallazgos.filter((h) => h.punto === id);
        const descartados = suyos.filter((h) => h.estado === 'descartado').length;
        return { punto: id, titulo, hallazgos: suyos.length, descartados };
      })
      .filter((x) => x.hallazgos > 0)
      .sort((a, b) => b.hallazgos - a.hallazgos),
  };
}

// ─── Quién abrió qué

export interface AccesoVisto {
  id: string;
  cuando: string;
  quien: Quien;
  rol: Rol;
  recurso: string;
}

export function verAccesos(p: P, limite = 200): AccesoVisto[] {
  const quien = nombrar(p);
  return p.almacen
    .buscar('accesos', {}, { descendente: true, limite })
    .map(({ id, cuando, quien: de, rol, recurso }) => ({ id, cuando, quien: quien(de), rol, recurso }));
}
