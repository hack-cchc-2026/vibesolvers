// Aprendizaje de los cierres: cada visita cerrada deja una lección (qué contó la persona, qué
// partida dijo el agente y cuál confirmó quien fue). Cuando llega un reclamo parecido, se compara
// la partida que dijo el agente con lo que confirmaron los cierres parecidos.
//
// Atención: la lección no cambia la decisión de garantía. La partida queda como la dijo el agente
// y las reglas deciden; la lección va como antecedente a la ficha del técnico, a la traza y a
// /cierre. Motivo: una persona confirma la partida en la visita, y su corrección manda.

import { NOMBRE_CAUSA, type Causa, type Cierre } from "./cierre.ts";
import { normalizar } from "./tiempo.ts";
import type { Reclamo } from "./tipos.ts";

export interface Leccion {
  /** El cierre que la dejó (o el id del ejemplo inicial). */
  origen: string;
  /** Lo que contó la persona y lo que se revisó en la llamada. */
  relato: string;
  /** La partida que dijo el agente (nombre); null si no la identificó. */
  partida_agente: string | null;
  /** La partida que confirmó quien fue a la visita. */
  partida_real: { id: string; nombre: string };
  causa: Causa;
  /** Quien fue a la visita cambió la partida. */
  corrigio: boolean;
}

export interface Contraste {
  tipo: "coincide" | "difiere";
  /** La partida que confirmaron los cierres parecidos (la más repetida). */
  partida: string;
  casos: number;
  origenes: string[];
  /** Lo que se escribe en la ficha del técnico y en la traza. */
  frase: string;
  regla: { id: string; texto: string };
}

/** Lo que el contraste lee de la decisión de garantía del reclamo. */
type ReclamoLeido = Reclamo & { decision?: { partida: { id: string; nombre: string } } | null };

export const REGLA_APRENDIZAJE = {
  id: "aprendizaje_cierres",
  /** Cuántas palabras con significado tienen que compartir dos relatos para ser parecidos. */
  palabras_min: 2,
  /** Cuántas lecciones se guardan, de las más nuevas. */
  max_lecciones: 40,
  texto:
    "Un reclamo se compara con los cierres cuyo relato comparte al menos 2 palabras con significado; la lección no cambia la garantía, solo va como antecedente",
} as const;

/** Palabras que no distinguen un problema de otro. */
const VACIAS = new Set(
  "algo esta este esto esa ese eso unos unas como cuando donde desde hasta pero porque tiene tienen hace hacen dice dijo sale salio hay muy mas menos otra otro otros todo toda todos todas cada sobre entre tambien nada nunca siempre ahora casa depto departamento piso pieza vivienda problema reclamo vecino vecina".split(
    " ",
  ),
);

/** Las raíces de las palabras con significado de un relato (5 letras: «manchas» = «mancha»). */
export function raices(relato: string): Set<string> {
  return new Set(
    normalizar(relato)
      .split(/[^a-z0-9ñ]+/)
      .filter((p) => p.length >= 4 && !VACIAS.has(p))
      .map((p) => p.slice(0, 5)),
  );
}

function comunes(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n;
}

/** Las lecciones de los cierres en vivo: una por reclamo (el último cierre manda), con partida. */
export function leccionesDeCierres(
  reclamos: readonly ReclamoLeido[],
  cierres: readonly Cierre[],
): Leccion[] {
  const ultimos = new Map<string, Cierre>();
  for (const c of cierres) ultimos.set(c.reclamo_id, c);
  const lecciones: Leccion[] = [];
  for (const [id, c] of ultimos) {
    const r = reclamos.find((x) => x.id === id);
    if (!r || !c.partida) continue;
    const agente = r.decision?.partida ?? null;
    lecciones.push({
      origen: c.id,
      relato: `${r.descripcion} ${r.diagnostico ?? ""}`.trim(),
      partida_agente: agente?.nombre ?? null,
      partida_real: c.partida,
      causa: c.causa,
      corrigio: c.partida.id !== agente?.id,
    });
  }
  return lecciones.slice(-REGLA_APRENDIZAJE.max_lecciones);
}

const plural = (n: number, uno: string, varios: string) => `${String(n)} ${n === 1 ? uno : varios}`;

/**
 * Compara un reclamo nuevo con las lecciones. Mandan los cierres más parecidos (los que comparten
 * más palabras). «difiere»: alguno de ellos corrigió la partida a otra distinta de la que dijo el
 * agente ahora. «coincide»: confirmaron la misma partida. null: no hay cierres parecidos, no
 * calzan con la partida o el agente no dijo partida.
 */
export function contrastar(
  relato: string,
  partida: { id: string; nombre: string } | null,
  lecciones: readonly Leccion[],
): Contraste | null {
  if (!partida) return null;
  const propias = raices(relato);
  const puntaje = (l: Leccion) => comunes(propias, raices(l.relato));
  const parecidas = lecciones.filter((l) => puntaje(l) >= REGLA_APRENDIZAJE.palabras_min);
  const mejor = Math.max(0, ...parecidas.map(puntaje));
  const top = parecidas.filter((l) => puntaje(l) === mejor);
  if (!top.length) return null;
  const regla = { id: REGLA_APRENDIZAJE.id, texto: REGLA_APRENDIZAJE.texto };
  const corregida = top.find((l) => l.corrigio && l.partida_real.id !== partida.id);
  if (corregida) {
    const real = corregida.partida_real;
    const casos = parecidas.filter((l) => l.corrigio && l.partida_real.id === real.id);
    return {
      tipo: "difiere",
      partida: real.nombre,
      casos: casos.length,
      origenes: casos.map((l) => l.origen),
      frase: `En ${plural(casos.length, "cierre parecido", "cierres parecidos")}, quien fue a la visita corrigió la partida a «${real.nombre}», por ${NOMBRE_CAUSA[corregida.causa]}. El agente dijo «${partida.nombre}»: revísalo antes de mandar a la empresa de esa partida.`,
      regla,
    };
  }
  if (!top.some((l) => l.partida_real.id === partida.id)) return null;
  const iguales = parecidas.filter((l) => l.partida_real.id === partida.id);
  return {
    tipo: "coincide",
    partida: partida.nombre,
    casos: iguales.length,
    origenes: iguales.map((l) => l.origen),
    frase: `${plural(iguales.length, "cierre parecido confirmó", "cierres parecidos confirmaron")} la partida «${partida.nombre}».`,
    regla,
  };
}
