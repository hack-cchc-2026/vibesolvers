// Lecciones iniciales del demo: cierres pasados (inventados) en que quien fue a la visita confirmó
// o corrigió la partida que dijo el agente. Se suman a las lecciones de los cierres en vivo
// (src/dominio/aprendizaje.ts). Fuera del modo demo solo cuentan los cierres reales.

import type { Leccion } from "../dominio/aprendizaje.ts";

const AGUA = { id: "agua_desagues", nombre: "Red de agua potable y desagües" };
const PINTURAS = { id: "pinturas_revestimientos", nombre: "Pinturas, yeso y revestimientos" };
const GRIFERIA = { id: "griferia_sanitarios", nombre: "Grifería y artefactos sanitarios" };
const IMPERMEABILIZACION = { id: "impermeabilizacion", nombre: "Impermeabilización y techumbre" };

export const LECCIONES_DEMO: readonly Leccion[] = [
  {
    origen: "CIE-612",
    relato:
      "Mancha de humedad en el muro del dormitorio que da al baño, a media altura; no se va ventilando",
    partida_agente: PINTURAS.nombre,
    partida_real: AGUA,
    causa: "falla_construccion",
    corrigio: true,
  },
  {
    origen: "CIE-618",
    relato:
      "Hongos negros en la esquina del techo de la pieza, en el muro frío que da a la calle; ventilan poco",
    partida_agente: AGUA.nombre,
    partida_real: PINTURAS,
    causa: "mal_uso",
    corrigio: true,
  },
  {
    origen: "CIE-631",
    relato: "Gotea la llave del lavaplatos por la base aunque se cierre firme",
    partida_agente: GRIFERIA.nombre,
    partida_real: GRIFERIA,
    causa: "falla_construccion",
    corrigio: false,
  },
  {
    origen: "CIE-640",
    relato:
      "Entra agua por la ventana del living cuando llueve y se moja el piso; el riel está limpio",
    partida_agente: "Ventanas y aluminios",
    partida_real: IMPERMEABILIZACION,
    causa: "falla_construccion",
    corrigio: true,
  },
];
