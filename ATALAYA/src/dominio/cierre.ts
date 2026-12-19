// Cierre del ciclo: después de la visita, quien fue (técnico o subcontratista) confirma o corrige
// lo que dijo el agente (partida, causa) y dice si quedó resuelto. Cada cierre queda como un
// registro de auditoría (quién, cuándo, valor del agente → valor corregido) y lo corregido manda
// sobre lo que dijo la IA en todo lo que se muestra (agenda, panel). Si no quedó resuelto, el
// reclamo se reabre. Es la respuesta a «¿cómo se corrige?».

import { esVerdadero, texto } from "./texto.ts";
import { CATEGORIAS, type Almacen, type Categoria, type Reclamo, type Visita } from "./tipos.ts";
import { ErrorDeDatos } from "./agenda.ts";

/** La causa real que ve quien fue a la visita. */
export const CAUSAS = ["falla_construccion", "mal_uso", "mantencion"] as const;
export type Causa = (typeof CAUSAS)[number];

export const NOMBRE_CAUSA: Record<Causa, string> = {
  falla_construccion: "falla de construcción",
  mal_uso: "mal uso",
  mantencion: "falta de mantención",
};

export interface Partida {
  id: string;
  nombre: string;
}

/**
 * Lo que el cierre lee de la decisión de garantía que guarda el reclamo (src/dominio/garantias.ts).
 * Se pide solo lo mínimo para no depender de su forma completa.
 */
interface DecisionLeida {
  partida: Partida;
  responsable: { tipo: string; nombre: string };
}

/** Un reclamo, con la decisión de garantía y el antecedente de los cierres si los tiene. */
export type ReclamoConDecision = Reclamo & {
  decision?: DecisionLeida | null;
  aprendizaje?: { frase: string } | null;
};

/** Lo que cambió quien fue a la visita respecto de lo que dijo el agente. */
interface Correccion {
  campo: "categoria" | "partida" | "causa";
  agente: string | null;
  corregido: string;
}

export interface Cierre {
  id: string;
  reclamo_id: string;
  visita_id: string | null;
  /** Quién fue a la visita y cerró. */
  por: { tipo: "tecnico" | "subcontratista"; nombre: string };
  creado: string;
  categoria: Categoria;
  partida: Partida | null;
  causa: Causa;
  resuelto: boolean;
  comentario: string;
  /** Lo que se corrigió (vacío si el agente acertó). */
  correcciones: Correccion[];
  /** El agente acertó: categoría, partida y causa quedaron como las dijo. */
  acierto: boolean;
  /** Cerrado si quedó resuelto; reabierto si hay que volver. */
  estado: "cerrado" | "reabierto";
}

/**
 * La causa que supone el agente: un reclamo registrado se trata como falla de construcción
 * hasta que alguien que fue a ver diga otra cosa. Si la regla de garantía ya dejó al propietario
 * como responsable, el agente supuso mal uso.
 */
export function causaDelAgente(reclamo: ReclamoConDecision): Causa {
  return reclamo.decision?.responsable.tipo === "propietario" ? "mal_uso" : "falla_construccion";
}

function leerCausa(valor: unknown): Causa | null {
  const t = texto(valor).toLowerCase();
  return (CAUSAS as readonly string[]).includes(t) ? (t as Causa) : null;
}

function leerCategoria(valor: unknown, porDefecto: Categoria): Categoria {
  const t = texto(valor).toLowerCase();
  if (!t) return porDefecto;
  if (!(CATEGORIAS as readonly string[]).includes(t))
    throw new ErrorDeDatos(`La categoría «${t}» no existe. Usa una de: ${CATEGORIAS.join(", ")}.`);
  return t as Categoria;
}

function leerPartida(
  valor: unknown,
  porDefecto: Partida | null,
  partidas: readonly Partida[],
): Partida | null {
  const id = texto(valor, 80);
  if (!id) return porDefecto;
  const partida = partidas.find((p) => p.id === id);
  if (!partida) throw new ErrorDeDatos(`La partida «${id}» no existe en el catálogo.`);
  return partida;
}

/**
 * Arma el cierre de un reclamo con lo que llenó quien fue a la visita (sin guardarlo).
 * Lo que no viene en `datos` se queda como lo dijo el agente.
 */
export function armarCierre(
  reclamo: ReclamoConDecision,
  visita: Visita | null,
  datos: Record<string, unknown>,
  ahora: Date,
  opciones: { id: string; partidas: readonly Partida[] },
): Cierre {
  if (reclamo.resuelto_en_llamada)
    throw new ErrorDeDatos(
      `El reclamo ${reclamo.id} se resolvió en la llamada, sin visita: no hay visita que cerrar.`,
    );
  const nombre = texto(datos.por_nombre, 120);
  if (!nombre) throw new ErrorDeDatos("Falta quién fue a la visita (por_nombre).");
  const tipo = texto(datos.por_tipo) === "subcontratista" ? "subcontratista" : "tecnico";
  const causaAgente = causaDelAgente(reclamo);
  const causa = texto(datos.causa) ? leerCausa(datos.causa) : causaAgente;
  if (!causa) throw new ErrorDeDatos(`La causa debe ser una de: ${CAUSAS.join(", ")}.`);
  if (datos.resuelto === undefined)
    throw new ErrorDeDatos("Falta decir si quedó resuelto (resuelto: true o false).");
  const resuelto = esVerdadero(datos.resuelto);
  const categoria = leerCategoria(datos.categoria, reclamo.categoria);
  const partidaAgente = reclamo.decision?.partida ?? null;
  const partida = leerPartida(datos.partida_id, partidaAgente, opciones.partidas);

  const correcciones: Correccion[] = [];
  if (categoria !== reclamo.categoria)
    correcciones.push({ campo: "categoria", agente: reclamo.categoria, corregido: categoria });
  if (partida && partida.id !== partidaAgente?.id)
    correcciones.push({
      campo: "partida",
      agente: partidaAgente?.nombre ?? null,
      corregido: partida.nombre,
    });
  if (causa !== causaAgente)
    correcciones.push({
      campo: "causa",
      agente: NOMBRE_CAUSA[causaAgente],
      corregido: NOMBRE_CAUSA[causa],
    });

  return {
    id: opciones.id,
    reclamo_id: reclamo.id,
    visita_id: visita?.id ?? null,
    por: { tipo, nombre },
    creado: ahora.toISOString(),
    categoria,
    partida,
    causa,
    resuelto,
    comentario: texto(datos.comentario, 600),
    correcciones,
    acierto: correcciones.length === 0,
    estado: resuelto ? "cerrado" : "reabierto",
  };
}

/** El último cierre de cada reclamo: es el que manda. */
export function ultimosCierres(cierres: readonly Cierre[]): Map<string, Cierre> {
  const ultimos = new Map<string, Cierre>();
  for (const c of cierres) ultimos.set(c.reclamo_id, c);
  return ultimos;
}

/** El reclamo como se muestra: lo corregido en el cierre manda sobre lo que dijo el agente. */
export function aplicarCierre<R extends ReclamoConDecision>(
  reclamo: R,
  cierre: Cierre | undefined,
): R & { cierre: Cierre | null } {
  if (!cierre) return { ...reclamo, cierre: null };
  const decision = reclamo.decision
    ? { ...reclamo.decision, partida: cierre.partida ?? reclamo.decision.partida }
    : reclamo.decision;
  return { ...reclamo, categoria: cierre.categoria, decision, cierre };
}

/** Una visita en la página de cierre: el reclamo como se muestra, su visita y sus cierres. */
export interface FilaCierre {
  reclamo: ReclamoConDecision & { cierre: Cierre | null };
  visita: Visita | null;
  historial: Cierre[];
  pendiente: boolean;
}

/**
 * Las visitas que se pueden cerrar: reclamos con visita (o ya cerrados alguna vez) que no se
 * resolvieron en la llamada. Primero las pendientes (sin cierre o reabiertas), lo más nuevo arriba.
 */
export function visitasParaCerrar(
  reclamos: readonly ReclamoConDecision[],
  visitas: readonly Visita[],
  cierres: readonly Cierre[],
): FilaCierre[] {
  const ultimos = ultimosCierres(cierres);
  const filas = reclamos
    .filter((r) => !r.resuelto_en_llamada)
    .map((r) => {
      const cierre = ultimos.get(r.id);
      return {
        reclamo: aplicarCierre(r, cierre),
        visita: visitas.find((v) => v.reclamo_id === r.id) ?? null,
        historial: cierres.filter((c) => c.reclamo_id === r.id),
        pendiente: cierre?.estado !== "cerrado",
      };
    })
    .filter((f) => f.visita || f.historial.length);
  return filas.reverse().sort((a, b) => Number(b.pendiente) - Number(a.pendiente));
}

/** El registro de cierres en el almacén: solo se agrega, nunca se borra un cierre (auditoría). */
export class Cierres {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Cierre[]> {
    return (await this.almacen.get<Cierre[]>("cierres")) ?? [];
  }

  async registrar(
    reclamo: ReclamoConDecision,
    visita: Visita | null,
    datos: Record<string, unknown>,
    ahora: Date,
    partidas: readonly Partida[],
  ): Promise<Cierre> {
    const n = ((await this.almacen.get<number>("seq_cierre")) ?? 700) + 1;
    const cierre = armarCierre(reclamo, visita, datos, ahora, { id: `CIE-${n}`, partidas });
    await this.almacen.put("seq_cierre", n);
    await this.almacen.put("cierres", [...(await this.lista()), cierre]);
    return cierre;
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put("cierres", []);
    await this.almacen.put("seq_cierre", 700);
  }
}
