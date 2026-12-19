// Clima: una lectura por proyecto (proveedor, hora de consulta, vigencia, zona, pronóstico y
// observación por separado) y la decisión de qué hacer con ella. Antes de una lluvia relevante se
// genera UNA tarea preventiva para administración (fachadas y cubiertas expuestas, con los
// antecedentes de filtraciones); después de una lluvia observada se proponen seguimientos solo a
// las unidades con antecedentes. Una predicción aislada no genera reclamos, visitas ni llamadas.
// Con datos vencidos o el proveedor caído, la automatización se suspende y se muestra la causa.

import { cuandoHablado } from "./tiempo.ts";

interface VentanaLluvia {
  desde: string;
  hasta: string;
  mm: number;
  /** Probabilidad en %, solo en el pronóstico. */
  probabilidad?: number;
}

export interface LecturaClima {
  proveedor: string;
  zona: string;
  consultado: string;
  vigente_hasta: string;
  pronostico: VentanaLluvia[];
  observado: VentanaLluvia[];
}

/** La fuente: el adaptador real (apagado sin autorización) o los datos de prueba. */
interface FuenteClima {
  nombre: string;
  leer(
    zona: { latitud: number; longitud: number; nombre: string },
    ahora: Date,
  ): Promise<LecturaClima>;
}

export interface UmbralClima {
  mm_relevante: number;
  probabilidad_min: number;
  horas_anticipacion: number;
}

export interface DecisionClima {
  proyecto: string;
  estado: "suspendido" | "sin_accion" | "preventiva" | "seguimiento";
  causa: string;
  /** La tarea preventiva para administración (una por proyecto y lluvia). */
  tarea: { clave: string; texto: string; vence: string } | null;
  /** Unidades con antecedentes a las que se propone seguimiento (propuesta, no envío). */
  seguimiento: { unidad: string; porque: string }[];
}

const HORA = 3_600_000;

/**
 * La decisión para un proyecto. `lectura` null = el proveedor no respondió. `exposicion` son las
 * fachadas y cubiertas expuestas del proyecto; `antecedentes`, las unidades con filtraciones o
 * humedad registradas (unidad → descripción breve).
 */
export function decidirClima(
  proyecto: string,
  lectura: LecturaClima | null,
  error: string | null,
  umbral: UmbralClima,
  exposicion: readonly string[],
  antecedentes: ReadonlyMap<string, string>,
  ahora: Date,
): DecisionClima {
  const base = { proyecto, tarea: null, seguimiento: [] };
  if (!lectura)
    return { ...base, estado: "suspendido", causa: `Proveedor caído: ${error ?? "sin respuesta"}` };
  if (Date.parse(lectura.vigente_hasta) < ahora.getTime())
    return {
      ...base,
      estado: "suspendido",
      causa: `Datos vencidos: la lectura de ${lectura.proveedor} valía hasta ${cuandoHablado(new Date(lectura.vigente_hasta), ahora)}`,
    };
  const limite = ahora.getTime() + umbral.horas_anticipacion * HORA;
  const lluvia = lectura.pronostico.find(
    (v) =>
      Date.parse(v.desde) >= ahora.getTime() &&
      Date.parse(v.desde) <= limite &&
      v.mm >= umbral.mm_relevante &&
      (v.probabilidad ?? 0) >= umbral.probabilidad_min,
  );
  const observada = lectura.observado.find(
    (v) =>
      Date.parse(v.hasta) <= ahora.getTime() &&
      Date.parse(v.hasta) >= ahora.getTime() - 24 * HORA &&
      v.mm >= umbral.mm_relevante,
  );
  if (observada) {
    const seguimiento = [...antecedentes].map(([unidad, porque]) => ({ unidad, porque }));
    return {
      ...base,
      estado: "seguimiento",
      causa: `Lluvia observada de ${String(observada.mm)} mm (${lectura.proveedor}). Se propone seguimiento solo a ${String(seguimiento.length)} unidad${seguimiento.length === 1 ? "" : "es"} con antecedentes`,
      seguimiento,
    };
  }
  if (lluvia)
    return {
      ...base,
      estado: "preventiva",
      causa: `Pronóstico de ${String(lluvia.mm)} mm con ${String(lluvia.probabilidad ?? 0)} % desde ${cuandoHablado(new Date(lluvia.desde), ahora)} (${lectura.proveedor}). Solo una tarea para administración: sin reclamos, visitas ni llamadas`,
      tarea: {
        clave: `clima:${proyecto}:${lluvia.desde.slice(0, 10)}`,
        texto: `Antes de la lluvia: revisar ${exposicion.join("; ") || "fachadas y cubiertas"}${antecedentes.size ? `. Antecedentes de filtraciones en ${[...antecedentes.keys()].join(", ")}` : ""}`,
        vence: lluvia.desde,
      },
    };
  return { ...base, estado: "sin_accion", causa: "Sin lluvia relevante en la ventana configurada" };
}

/**
 * El adaptador real (Open-Meteo: sin clave, precipitación horaria pronosticada y del día
 * anterior). Solo se usa con una autorización expresa; por defecto la fuente es la de prueba.
 */
export class FuenteOpenMeteo implements FuenteClima {
  readonly nombre = "Open-Meteo";
  private readonly pedir: (url: string) => Promise<unknown>;
  private readonly vigenciaHoras: number;

  constructor(pedir: (url: string) => Promise<unknown>, vigenciaHoras = 3) {
    this.pedir = pedir;
    this.vigenciaHoras = vigenciaHoras;
  }

  async leer(
    zona: { latitud: number; longitud: number; nombre: string },
    ahora: Date,
  ): Promise<LecturaClima> {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${String(zona.latitud)}&longitude=${String(zona.longitud)}&hourly=precipitation,precipitation_probability&past_days=1&forecast_days=2&timezone=UTC`;
    return lecturaOpenMeteo(await this.pedir(url), zona.nombre, ahora, this.vigenciaHoras);
  }
}

/** Convierte la respuesta de Open-Meteo en una lectura (lo pasado es observado; lo futuro, pronóstico). */
export function lecturaOpenMeteo(
  json: unknown,
  zona: string,
  ahora: Date,
  vigenciaHoras: number,
): LecturaClima {
  const h = (
    json as {
      hourly?: { time?: unknown; precipitation?: unknown; precipitation_probability?: unknown };
    } | null
  )?.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.precipitation))
    throw new Error("Respuesta de Open-Meteo sin datos horarios");
  const prob = Array.isArray(h.precipitation_probability)
    ? (h.precipitation_probability as unknown[])
    : [];
  const horas = (h.time as unknown[]).map((t, i) => ({
    desde: new Date(`${String(t)}Z`).toISOString(),
    hasta: new Date(Date.parse(`${String(t)}Z`) + HORA).toISOString(),
    mm: Number((h.precipitation as unknown[])[i]) || 0,
    probabilidad: Number(prob[i]) || 0,
  }));
  const pasado = horas.filter((x) => Date.parse(x.hasta) <= ahora.getTime());
  const futuro = horas.filter((x) => Date.parse(x.desde) >= ahora.getTime());
  return {
    proveedor: "Open-Meteo",
    zona,
    consultado: ahora.toISOString(),
    vigente_hasta: new Date(ahora.getTime() + vigenciaHoras * HORA).toISOString(),
    pronostico: agrupar(futuro, true),
    observado: agrupar(pasado, false),
  };
}

/** Suma las horas en ventanas de 12 h (la probabilidad es la máxima de la ventana). */
function agrupar(horas: VentanaLluvia[], conProbabilidad: boolean): VentanaLluvia[] {
  const ventanas: VentanaLluvia[] = [];
  for (let i = 0; i < horas.length; i += 12) {
    const tramo = horas.slice(i, i + 12);
    const [primera] = tramo;
    const ultima = tramo.at(-1);
    if (!primera || !ultima) continue;
    ventanas.push({
      desde: primera.desde,
      hasta: ultima.hasta,
      mm: Math.round(tramo.reduce((s, x) => s + x.mm, 0) * 10) / 10,
      ...(conProbabilidad
        ? { probabilidad: Math.max(...tramo.map((x) => x.probabilidad ?? 0)) }
        : {}),
    });
  }
  return ventanas;
}
