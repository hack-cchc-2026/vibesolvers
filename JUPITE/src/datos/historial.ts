// Historial inventado para que el panel de la constructora (/panel) tenga sentido desde el primer
// momento: reclamos pasados de los proyectos del demo, de junio a diciembre de 2026. Hasta
// octubre llegaban por correo (primera respuesta en días); desde noviembre los atiende el agente
// de voz. Empresas, proyectos y casos son ficticios. Los reclamos de la demo en vivo se suman a esto.

import { evaluarGarantia } from "../dominio/garantias.ts";
import { ejecutorDe } from "../dominio/panel.ts";
import type { CasoPatron } from "../dominio/patrones.ts";
import { PROYECTOS } from "./demo.ts";
import { DATOS_GARANTIA } from "./garantias.ts";

/** Las partidas del historial, con su id en el catálogo de garantías (src/datos/garantias.ts). */
const PARTIDA = {
  griferia: "griferia_sanitarios",
  agua: "agua_desagues",
  impermeabilizacion: "impermeabilizacion",
  ventanas: "ventanas_aluminios",
  yeso: "pinturas_revestimientos",
  electrico: "electrico",
  puertas: "puertas_quincalleria",
} as const;

/**
 * Qué pasó con cada reclamo. L: resuelto en la llamada explicando algo básico (apretar una llave,
 * ventilar, subir el automático). F: falla de construcción. M: mal uso. T: falta de mantención
 * (p. ej. la fisura del yeso en una junta de dilatación). A: visita pendiente. Si la garantía
 * seguía vigente se calcula con las mismas reglas que usa el agente (evaluarGarantia). Con «c», el técnico corrigió al agente al cerrar.
 */
type Resultado = "L" | "F" | "Fc" | "M" | "Mc" | "T" | "Tc" | "A";

type Fila = readonly [
  fecha: string,
  proyecto: 0 | 1 | 2,
  partida: keyof typeof PARTIDA,
  canal: "c" | "v",
  minutos: number,
  resultado: Resultado,
  /** El depto (piso × 100 + n) o la casa: ubica los focos por piso y las unidades repetidas. */
  unidad: string,
];

const DIA = 1440;

const FILAS: readonly Fila[] = [
  // Por correo: la primera respuesta tardaba días y nadie revisaba nada antes de la visita.
  ["06-04", 0, "griferia", "c", 2 * DIA, "F", "302"],
  ["06-11", 2, "griferia", "c", 3 * DIA, "F", "204"],
  ["06-18", 0, "impermeabilizacion", "c", 4 * DIA, "F", "1602"],
  ["06-25", 1, "ventanas", "c", 1.5 * DIA, "T", "12"],
  ["07-02", 2, "yeso", "c", 5 * DIA, "T", "1004"],
  ["07-09", 0, "electrico", "c", DIA, "F", "1507"],
  ["07-16", 1, "puertas", "c", 3 * DIA, "F", "27"],
  ["07-23", 0, "griferia", "c", 2.5 * DIA, "F", "401"],
  ["07-30", 2, "ventanas", "c", 2 * DIA, "M", "1302"],
  ["08-06", 1, "yeso", "c", 3.5 * DIA, "T", "5"],
  ["08-13", 0, "impermeabilizacion", "c", 3 * DIA, "F", "1803"],
  ["08-20", 1, "griferia", "c", 2 * DIA, "F", "41"],
  ["08-27", 2, "puertas", "c", DIA, "F", "603"],
  ["09-03", 0, "yeso", "c", 4.5 * DIA, "F", "2008"],
  ["09-10", 2, "griferia", "c", 3 * DIA, "F", "1501"],
  ["09-17", 1, "impermeabilizacion", "c", 2 * DIA, "M", "33"],
  ["09-24", 0, "ventanas", "c", 2.5 * DIA, "T", "203"],
  ["10-01", 1, "electrico", "c", 1.5 * DIA, "M", "18"],
  ["10-08", 2, "yeso", "c", 3 * DIA, "T", "406"],
  ["10-15", 0, "puertas", "c", 2 * DIA, "F", "1406"],
  // Con el agente de voz: contesta al tiro y la mitad se resuelve en la misma llamada.
  ["11-03", 0, "griferia", "v", 0, "L", "1701"],
  ["11-05", 1, "electrico", "v", 0, "L", "52"],
  ["11-06", 2, "griferia", "v", 0, "Fc", "802"],
  ["11-09", 0, "impermeabilizacion", "v", 0, "F", "505"],
  ["11-11", 1, "ventanas", "v", 0, "L", "9"],
  ["11-12", 2, "impermeabilizacion", "v", 0, "L", "1306"],
  ["11-16", 0, "yeso", "v", 0, "T", "1908"],
  ["11-18", 1, "ventanas", "v", 0, "M", "36"],
  ["11-19", 2, "electrico", "v", 0, "L", "201"],
  ["11-20", 0, "griferia", "v", 0, "F", "306"],
  ["11-23", 1, "impermeabilizacion", "v", 0, "L", "24"],
  ["11-24", 2, "yeso", "v", 0, "Tc", "1405"],
  ["11-25", 0, "ventanas", "v", 0, "Mc", "1504"],
  ["11-26", 1, "griferia", "v", 0, "L", "47"],
  ["11-27", 0, "electrico", "v", 0, "L", "602"],
  ["11-30", 2, "griferia", "v", 0, "Fc", "1101"],
  ["12-01", 1, "yeso", "v", 0, "L", "3"],
  ["12-02", 0, "impermeabilizacion", "v", 0, "F", "1805"],
  ["12-03", 2, "ventanas", "v", 0, "L", "104"],
  ["12-03", 0, "ventanas", "v", 0, "T", "207"],
  ["12-04", 1, "electrico", "v", 0, "Mc", "58"],
  ["12-07", 0, "griferia", "v", 0, "L", "1403"],
  ["12-08", 1, "ventanas", "v", 0, "F", "15"],
  ["12-09", 2, "puertas", "v", 0, "L", "1502"],
  ["12-10", 0, "yeso", "v", 0, "L", "1903"],
  ["12-11", 1, "puertas", "v", 0, "F", "30"],
  ["12-14", 2, "impermeabilizacion", "v", 0, "L", "405"],
  ["12-15", 0, "electrico", "v", 0, "F", "108"],
  ["12-15", 1, "griferia", "v", 0, "L", "21"],
  ["12-16", 2, "yeso", "v", 0, "A", "701"],
  ["12-17", 0, "griferia", "v", 0, "A", "1606"],
  ["12-17", 1, "ventanas", "v", 0, "L", "44"],
  // Patrones que tiene que encontrar la memoria por proyecto (src/dominio/patrones.ts): en Mirador,
  // agua y humedad en la vertical de los deptos 04, pisos 8 a 11 (el 1104 dos veces); en Parque
  // Providencia, electricidad al alza (el 1206 dos veces). Solo L y A: no cambian las alertas del panel.
  ["11-21", 0, "agua", "v", 0, "A", "804"],
  ["11-27", 0, "impermeabilizacion", "v", 0, "L", "904"],
  ["12-04", 0, "agua", "v", 0, "A", "1004"],
  ["12-10", 0, "agua", "v", 0, "L", "1104"],
  ["12-16", 0, "impermeabilizacion", "v", 0, "A", "1104"],
  ["11-10", 2, "electrico", "v", 0, "L", "1103"],
  ["11-17", 2, "electrico", "v", 0, "A", "705"],
  ["11-25", 2, "electrico", "v", 0, "L", "906"],
  ["12-02", 2, "electrico", "v", 0, "L", "1206"],
  ["12-09", 2, "electrico", "v", 0, "A", "301"],
  ["12-12", 2, "electrico", "v", 0, "A", "1206"],
  ["12-16", 2, "electrico", "v", 0, "L", "502"],
];

const CAUSA = { F: "falla_construccion", M: "mal_uso", T: "mantencion" } as const;

/**
 * La nota que puso cada cliente en la encuesta (solo desde que atiende el agente). Inventada pero
 * con sentido: quien se resolvió en la llamada queda más contento; si el técnico tuvo que
 * corregir o era mal uso, menos. Uno de cada cinco no contestó.
 */
const NOTA_BASE: Record<Resultado, number> = {
  L: 6,
  F: 5,
  Fc: 4,
  M: 4,
  Mc: 3,
  T: 5,
  Tc: 4,
  A: 5,
};

function notaInventada(resultado: Resultado, i: number): number | null {
  if (i % 5 === 0) return null;
  return Math.min(7, NOTA_BASE[resultado] + (i % 3 === 0 ? 1 : 0));
}

function caso([fecha, p, clave, canal, minutos, resultado, unidad]: Fila, i: number): CasoPatron {
  const letra = resultado.charAt(0) as "L" | "F" | "M" | "T" | "A";
  const causa = letra === "L" || letra === "A" ? null : CAUSA[letra];
  const proyecto = PROYECTOS[p] ?? "";
  const creado = `2026-${fecha}T15:00:00.000Z`;
  const decision = evaluarGarantia(
    { proyecto, unidad, descripcion: "", partida: PARTIDA[clave] },
    DATOS_GARANTIA,
    new Date(creado),
  );
  return {
    id: `H-${String(i + 1).padStart(3, "0")}`,
    creado,
    proyecto,
    unidad,
    partida: decision?.partida.nombre ?? PARTIDA[clave],
    subcontratista: ejecutorDe(DATOS_GARANTIA, proyecto, PARTIDA[clave]),
    canal: canal === "v" ? "voz" : "correo",
    primera_respuesta_min: minutos,
    resuelto_en_llamada: letra === "L",
    causa,
    // Por correo no había diagnóstico del agente que corregir.
    corregido: causa === null || canal === "c" ? null : resultado.endsWith("c"),
    vigente: decision?.vigente ?? true,
    nota: canal === "v" ? notaInventada(resultado, i) : null,
  };
}

export const HISTORIAL: readonly CasoPatron[] = FILAS.map(caso);
