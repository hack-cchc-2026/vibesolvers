// Historial inventado para que el panel de la constructora (/panel) tenga sentido desde el primer
// momento: reclamos pasados de los proyectos del demo, de junio a diciembre de 2026. Hasta
// octubre llegaban por correo (primera respuesta en días); desde noviembre los atiende el agente
// de voz. Empresas, proyectos y casos son ficticios. Los reclamos de la demo en vivo se suman a esto.

import type { CasoPanel } from "../dominio/panel.ts";
import { PROYECTOS } from "./demo.ts";

/** Cada partida del historial y quién la ejecutó en cada proyecto (null: la constructora). */
const PARTIDAS_HISTORIAL = {
  griferia: {
    nombre: "Grifería",
    sub: ["Sanitarios Quillay", "Gasfitería Tepa", "Sanitarios Quillay"],
  },
  impermeabilizacion: {
    nombre: "Impermeabilización",
    sub: ["Impermeabilizaciones Lenga", "Impermeabilizaciones Lenga", "Impermeabilizaciones Lenga"],
  },
  ventanas: {
    nombre: "Ventanas de aluminio",
    sub: ["Ventanas Raulí", "Ventanas Raulí", "Ventanas Raulí"],
  },
  yeso: {
    nombre: "Yeso y pintura",
    sub: ["Terminaciones Maitén", "Terminaciones Maitén", "Terminaciones Maitén"],
  },
  electrico: {
    nombre: "Instalación eléctrica",
    sub: ["Eléctrica Coihue", "Eléctrica Coihue", "Eléctrica Coihue"],
  },
  puertas: { nombre: "Puertas y quincallería", sub: [null, null, null] },
} as const;

/**
 * Qué pasó con cada reclamo. L: resuelto en la llamada explicando algo básico (apretar una llave,
 * ventilar, subir el automático). F: falla de construcción. M: mal uso. T: falta de mantención
 * (p. ej. la fisura del yeso en una junta de dilatación). X: falla, pero con la garantía vencida.
 * A: visita pendiente. Con «c», el técnico corrigió al agente al cerrar.
 */
type Resultado = "L" | "F" | "Fc" | "M" | "Mc" | "T" | "Tc" | "X" | "A";

type Fila = readonly [
  fecha: string,
  proyecto: 0 | 1 | 2,
  partida: keyof typeof PARTIDAS_HISTORIAL,
  canal: "c" | "v",
  minutos: number,
  resultado: Resultado,
];

const DIA = 1440;

const FILAS: readonly Fila[] = [
  // Por correo: la primera respuesta tardaba días y nadie revisaba nada antes de la visita.
  ["06-04", 0, "griferia", "c", 2 * DIA, "F"],
  ["06-11", 2, "griferia", "c", 3 * DIA, "F"],
  ["06-18", 0, "impermeabilizacion", "c", 4 * DIA, "F"],
  ["06-25", 1, "ventanas", "c", 1.5 * DIA, "T"],
  ["07-02", 2, "yeso", "c", 5 * DIA, "T"],
  ["07-09", 0, "electrico", "c", DIA, "F"],
  ["07-16", 1, "puertas", "c", 3 * DIA, "X"],
  ["07-23", 0, "griferia", "c", 2.5 * DIA, "F"],
  ["07-30", 2, "ventanas", "c", 2 * DIA, "M"],
  ["08-06", 1, "yeso", "c", 3.5 * DIA, "T"],
  ["08-13", 0, "impermeabilizacion", "c", 3 * DIA, "F"],
  ["08-20", 1, "griferia", "c", 2 * DIA, "F"],
  ["08-27", 2, "puertas", "c", DIA, "F"],
  ["09-03", 0, "yeso", "c", 4.5 * DIA, "F"],
  ["09-10", 2, "griferia", "c", 3 * DIA, "F"],
  ["09-17", 1, "impermeabilizacion", "c", 2 * DIA, "M"],
  ["09-24", 0, "ventanas", "c", 2.5 * DIA, "T"],
  ["10-01", 1, "electrico", "c", 1.5 * DIA, "M"],
  ["10-08", 2, "yeso", "c", 3 * DIA, "T"],
  ["10-15", 0, "puertas", "c", 2 * DIA, "F"],
  // Con el agente de voz: contesta al tiro y la mitad se resuelve en la misma llamada.
  ["11-03", 0, "griferia", "v", 0, "L"],
  ["11-05", 1, "electrico", "v", 0, "L"],
  ["11-06", 2, "griferia", "v", 0, "Fc"],
  ["11-09", 0, "impermeabilizacion", "v", 0, "F"],
  ["11-11", 1, "ventanas", "v", 0, "L"],
  ["11-12", 2, "impermeabilizacion", "v", 0, "L"],
  ["11-16", 0, "yeso", "v", 0, "T"],
  ["11-18", 1, "ventanas", "v", 0, "M"],
  ["11-19", 2, "electrico", "v", 0, "L"],
  ["11-20", 0, "griferia", "v", 0, "F"],
  ["11-23", 1, "impermeabilizacion", "v", 0, "L"],
  ["11-24", 2, "yeso", "v", 0, "Tc"],
  ["11-25", 0, "ventanas", "v", 0, "Mc"],
  ["11-26", 1, "griferia", "v", 0, "L"],
  ["11-27", 0, "electrico", "v", 0, "L"],
  ["11-30", 2, "griferia", "v", 0, "Fc"],
  ["12-01", 1, "yeso", "v", 0, "L"],
  ["12-02", 0, "impermeabilizacion", "v", 0, "F"],
  ["12-03", 2, "ventanas", "v", 0, "L"],
  ["12-03", 0, "ventanas", "v", 0, "T"],
  ["12-04", 1, "electrico", "v", 0, "Mc"],
  ["12-07", 0, "griferia", "v", 0, "L"],
  ["12-08", 1, "ventanas", "v", 0, "F"],
  ["12-09", 2, "puertas", "v", 0, "L"],
  ["12-10", 0, "yeso", "v", 0, "L"],
  ["12-11", 1, "puertas", "v", 0, "F"],
  ["12-14", 2, "impermeabilizacion", "v", 0, "L"],
  ["12-15", 0, "electrico", "v", 0, "F"],
  ["12-15", 1, "griferia", "v", 0, "L"],
  ["12-16", 2, "yeso", "v", 0, "A"],
  ["12-17", 0, "griferia", "v", 0, "A"],
  ["12-17", 1, "ventanas", "v", 0, "L"],
];

const CAUSA = {
  F: "falla_construccion",
  X: "falla_construccion",
  M: "mal_uso",
  T: "mantencion",
} as const;

function caso([fecha, p, partida, canal, minutos, resultado]: Fila, i: number): CasoPanel {
  const letra = resultado.charAt(0) as "L" | "F" | "M" | "T" | "X" | "A";
  const causa = letra === "L" || letra === "A" ? null : CAUSA[letra];
  const datos = PARTIDAS_HISTORIAL[partida];
  return {
    id: `H-${String(i + 1).padStart(3, "0")}`,
    creado: `2026-${fecha}T15:00:00.000Z`,
    proyecto: PROYECTOS[p] ?? "",
    partida: datos.nombre,
    subcontratista: datos.sub[p],
    canal: canal === "v" ? "voz" : "correo",
    primera_respuesta_min: minutos,
    resuelto_en_llamada: letra === "L",
    causa,
    // Por correo no había diagnóstico del agente que corregir.
    corregido: causa === null || canal === "c" ? null : resultado.endsWith("c"),
    vigente: letra !== "X",
  };
}

export const HISTORIAL: readonly CasoPanel[] = FILAS.map(caso);
