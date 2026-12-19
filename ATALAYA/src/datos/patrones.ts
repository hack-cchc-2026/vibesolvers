// Las reglas de la memoria de patrones (src/dominio/patrones.ts) como datos: los umbrales y cómo
// se lee cada partida (rubro, especialidad, qué revisar y qué llevar). Cambiar un número aquí
// cambia las recomendaciones de /panel y los antecedentes de la ficha del técnico.

import type { ConfigPatrones, RubroPartida } from "../dominio/patrones.ts";
import { DATOS_GARANTIA } from "./garantias.ts";

/** Por id de partida (src/datos/garantias.ts). */
const POR_PARTIDA: Record<string, Omit<RubroPartida, "partida">> = {
  griferia_sanitarios: {
    rubro: "agua y humedad",
    especialidad: "gasfíter",
    revisar: "llaves de paso, sellos y desagües de los artefactos",
    llevar: "sellos, flexibles y llave de paso de repuesto",
  },
  agua_desagues: {
    rubro: "agua y humedad",
    especialidad: "gasfíter",
    revisar: "el shaft sanitario y la montante de la vertical",
    llevar: "cámara de inspección, medidor de humedad y llaves para abrir el shaft",
  },
  impermeabilizacion: {
    rubro: "agua y humedad",
    especialidad: "impermeabilizador",
    revisar: "terrazas, sellos de ventanas y losa del piso de arriba",
    llevar: "medidor de humedad, sellante y fotos del piso de arriba",
  },
  electrico: {
    rubro: "electricidad",
    especialidad: "electricista",
    revisar: "el tablero, los diferenciales y la carga de los circuitos",
    llevar: "pinza amperimétrica, diferenciales y automáticos de repuesto",
  },
  gas_calefaccion: {
    rubro: "gas y calefacción",
    especialidad: "técnico de gas (SEC)",
    revisar: "el calefont, la ventilación y la presión de la red",
    llevar: "detector de fugas y repuestos del calefont",
  },
  ventanas_aluminios: {
    rubro: "ventanas",
    especialidad: "maestro de aluminio",
    revisar: "rieles, carros y sellos perimetrales",
    llevar: "carros, felpas y silicona neutra",
  },
  puertas_quincalleria: {
    rubro: "terminaciones",
    especialidad: "carpintero",
    revisar: "bisagras, chapas y marcos",
    llevar: "bisagras, chapas y cepillo",
  },
  pinturas_revestimientos: {
    rubro: "terminaciones",
    especialidad: "maestro de terminaciones",
    revisar: "juntas de dilatación y humedad detrás de la mancha",
    llevar: "pasta, pintura del proyecto y medidor de humedad",
  },
  pisos: {
    rubro: "terminaciones",
    especialidad: "maestro de pisos",
    revisar: "nivel, humedad del radier y juntas",
    llevar: "palmetas de repuesto y medidor de humedad",
  },
  muebles: {
    rubro: "terminaciones",
    especialidad: "carpintero",
    revisar: "bisagras, correderas y humedad bajo el lavaplatos",
    llevar: "bisagras y correderas de repuesto",
  },
  estructura: {
    rubro: "estructura",
    especialidad: "ingeniero estructural",
    revisar: "fisuras en elementos estructurales y su evolución",
    llevar: "fisurómetro y planos de estructura",
  },
};

export const CONFIG_PATRONES: ConfigPatrones = {
  umbrales: {
    ventanaDias: 30,
    focoCasos: 4,
    focoDias: 45,
    focoPisos: 5,
    repetidaCasos: 2,
    repetidaDias: 90,
    concentracion: 0.45,
    concentracionMinimo: 6,
    tendenciaFactor: 2,
    tendenciaMinimo: 5,
    dotacionSemanas: 8,
    horasPorVisita: 2.5,
    horasJornada: 8,
  },
  rubros: DATOS_GARANTIA.partidas.flatMap((p) => {
    const r = POR_PARTIDA[p.id];
    return r ? [{ partida: p.nombre, ...r }] : [];
  }),
};
