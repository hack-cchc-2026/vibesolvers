// Datos inventados de garantía: las partidas de una vivienda con su tipo de garantía legal, y por
// proyecto la constructora, la fecha de recepción definitiva, la de inscripción en el Conservador de cada unidad (campo `entrega`) y el
// subcontratista que ejecutó cada partida. Empresas, personas y teléfonos son ficticios.
// Las reglas que usan estos datos están en src/dominio/garantias.ts (art. 18 LGUC).
//
// Fechas pensadas para el demo (hoy: diciembre de 2026):
//   - Mirador Ñuñoa: recibido en 2023 → instalaciones vigentes; las terminaciones también,
//     salvo el depto 803, que se entregó antes (mayo de 2023). El contrato del impermeabilizador
//     ya terminó.
//   - Los Robles: recibido en 2019 → solo sigue vigente la estructura (10 años).
//   - Parque Providencia: recibido en 2025 → todo vigente; el subcontratista de pisos ya no opera.

import type { DatosGarantia, Partida, ProyectoGarantia } from "../dominio/garantias.ts";

const PARTIDAS: Partida[] = [
  {
    id: "griferia_sanitarios",
    nombre: "Grifería y artefactos sanitarios",
    tipo: "instalaciones",
    palabras: [
      "griferia",
      "llave",
      "grifo",
      "lavamanos",
      "inodoro",
      "wc",
      "excusado",
      "estanque",
      "ducha",
      "tina",
      "lavaplatos",
      "monomando",
      "sifon",
    ],
    malUso: ["intervencion_propietario", "dano_accidental", "falta_mantencion"],
    mantencion: "limpiar los aireadores y renovar los sellos de silicona cada seis meses",
    cadaMeses: 6,
  },
  {
    id: "agua_desagues",
    nombre: "Red de agua potable y desagües",
    tipo: "instalaciones",
    palabras: [
      "cañeria",
      "desague",
      "alcantarillado",
      "fuga de agua",
      "presion del agua",
      "sin agua",
      "medidor de agua",
    ],
    malUso: ["intervencion_propietario", "dano_accidental", "falta_mantencion"],
    mantencion: "no botar grasa ni toallitas por los desagües y limpiar los sifones",
    cadaMeses: 6,
  },
  {
    id: "electrico",
    nombre: "Instalación eléctrica",
    tipo: "instalaciones",
    palabras: [
      "enchufe",
      "electric",
      "automatico",
      "tablero",
      "luz",
      "luces",
      "interruptor",
      "cortocircuito",
      "chispa",
      "timbre",
    ],
    malUso: ["intervencion_propietario", "dano_accidental"],
  },
  {
    id: "gas_calefaccion",
    nombre: "Gas, agua caliente y calefacción",
    tipo: "instalaciones",
    palabras: [
      "calefon",
      "caldera",
      "llave de gas",
      "olor a gas",
      "fuga de gas",
      "gas licuado",
      "gas natural",
      "calefaccion",
      "radiador",
      "agua caliente",
      "losa radiante",
    ],
    malUso: ["intervencion_propietario", "falta_mantencion"],
    mantencion: "hacer la mantención anual del calefón o la caldera con un técnico certificado SEC",
    cadaMeses: 12,
  },
  {
    id: "ventanas_aluminios",
    nombre: "Ventanas y aluminios",
    tipo: "instalaciones",
    palabras: ["ventana", "vidrio", "ventanal", "aluminio", "termopanel", "corredera", "burlete"],
    malUso: ["no_ventila", "falta_mantencion", "dano_accidental", "intervencion_propietario"],
    mantencion: "limpiar los rieles y las perforaciones de desagüe de las correderas",
    cadaMeses: 6,
  },
  {
    id: "puertas_quincalleria",
    nombre: "Puertas, chapas y quincallería",
    tipo: "terminaciones",
    palabras: ["puerta", "chapa", "cerradura", "bisagra", "manilla", "quincalleria", "picaporte"],
    malUso: ["dano_accidental", "intervencion_propietario", "falta_mantencion"],
    mantencion: "lubricar bisagras y chapas una vez al año",
    cadaMeses: 12,
  },
  {
    id: "pinturas_revestimientos",
    nombre: "Pinturas, yeso y revestimientos",
    tipo: "terminaciones",
    palabras: [
      "pintura",
      "mancha",
      "yeso",
      "fisura",
      "papel mural",
      "cielo",
      "descascar",
      "hongo",
      "moho",
      "condensacion",
      "revestimiento",
    ],
    malUso: ["no_ventila", "dano_accidental", "intervencion_propietario", "falta_mantencion"],
    mantencion: "repintar las zonas húmedas como baño y cocina cada dos o tres años",
    cadaMeses: 24,
  },
  {
    id: "pisos",
    nombre: "Pisos",
    tipo: "terminaciones",
    palabras: [
      "piso",
      "ceramica",
      "porcelanato",
      "flotante",
      "alfombra",
      "fragüe",
      "baldosa",
      "parquet",
      "guardapolvo",
    ],
    malUso: ["dano_accidental", "intervencion_propietario", "falta_mantencion"],
    mantencion: "limpiar el piso flotante con un paño apenas húmedo, sin baldes de agua",
  },
  {
    id: "muebles",
    nombre: "Muebles de cocina y closets",
    tipo: "terminaciones",
    palabras: ["mueble", "closet", "cajon", "cubierta", "repisa", "despensa"],
    malUso: ["dano_accidental", "intervencion_propietario"],
  },
  {
    id: "impermeabilizacion",
    nombre: "Impermeabilización y techumbre",
    tipo: "instalaciones",
    palabras: [
      "techo",
      "techumbre",
      "teja",
      "terraza",
      "impermeabiliz",
      "canaleta",
      "bajada de agua",
      "lluvia",
      "gotera",
    ],
    malUso: ["falta_mantencion", "intervencion_propietario"],
    mantencion: "limpiar las canaletas, bajadas y desagües de la terraza antes del invierno",
    mes: 4,
  },
  {
    id: "estructura",
    nombre: "Estructura y obra gruesa",
    tipo: "obra_gruesa",
    palabras: [
      "estructural",
      "losa",
      "viga",
      "pilar",
      "muro estructural",
      "hormigon",
      "asentamiento",
      "grieta en la losa",
    ],
    malUso: ["intervencion_propietario"],
  },
];

const CONSTRUCTORA = {
  nombre: "Constructora Cordillera Azul",
  contacto: { nombre: "Carolina Muñoz", telefono: "+56 9 5550 1000" },
};

/** Las partidas que hizo cada subcontratista en los tres proyectos (la estructura, las puertas y los muebles los hizo la constructora). */
const SUBCONTRATOS_BASE = [
  { partida: "griferia_sanitarios", subcontratista: "aromos" },
  { partida: "agua_desagues", subcontratista: "aromos" },
  { partida: "electrico", subcontratista: "quillay" },
  { partida: "gas_calefaccion", subcontratista: "tolhuaca" },
  { partida: "ventanas_aluminios", subcontratista: "cumbre" },
  { partida: "pinturas_revestimientos", subcontratista: "llaima" },
];

const PROYECTOS_GARANTIA: ProyectoGarantia[] = [
  {
    proyecto: "Edificio Mirador Ñuñoa",
    constructora: CONSTRUCTORA,
    recepcion: "2023-03-10",
    entrega: "2024-01-15",
    unidades: [
      { numero: "1204", entrega: "2024-01-15" },
      { numero: "1501", entrega: "2024-03-08" },
      { numero: "803", entrega: "2023-05-12" },
    ],
    subcontratos: [
      ...SUBCONTRATOS_BASE,
      { partida: "pisos", subcontratista: "llaima" },
      // El contrato con el impermeabilizador cubría dos años desde la recepción.
      { partida: "impermeabilizacion", subcontratista: "puelche", hasta: "2025-03-10" },
    ],
  },
  {
    proyecto: "Condominio Los Robles, Chicureo",
    constructora: CONSTRUCTORA,
    recepcion: "2019-08-20",
    entrega: "2019-10-01",
    unidades: [
      { numero: "12", entrega: "2019-10-01" },
      { numero: "27", entrega: "2019-11-15" },
    ],
    subcontratos: [
      ...SUBCONTRATOS_BASE,
      { partida: "impermeabilizacion", subcontratista: "puelche" },
    ],
  },
  {
    proyecto: "Edificio Parque Providencia",
    constructora: CONSTRUCTORA,
    recepcion: "2025-06-30",
    entrega: "2025-08-20",
    unidades: [
      { numero: "304", entrega: "2025-11-03" },
      { numero: "1102", entrega: "2025-08-20" },
    ],
    subcontratos: [
      ...SUBCONTRATOS_BASE,
      { partida: "impermeabilizacion", subcontratista: "puelche" },
      { partida: "pisos", subcontratista: "calafate" },
    ],
  },
];

export const DATOS_GARANTIA: DatosGarantia = {
  partidas: PARTIDAS,
  subcontratistas: [
    {
      id: "aromos",
      empresa: "Gasfitería Los Aromos",
      contacto: { nombre: "Rodrigo Salas", telefono: "+56 9 5550 2101" },
      tecnico_id: "rodrigo",
      activo: true,
    },
    {
      id: "quillay",
      empresa: "Electro Quillay",
      contacto: { nombre: "Daniela Fuentes", telefono: "+56 9 5550 2102" },
      tecnico_id: "daniela",
      activo: true,
    },
    {
      id: "tolhuaca",
      empresa: "Termo Tolhuaca",
      contacto: { nombre: "Patricia Vidal", telefono: "+56 9 5550 2103" },
      tecnico_id: "patricia",
      activo: true,
    },
    {
      id: "cumbre",
      empresa: "Ventanas Cumbre Alta",
      contacto: { nombre: "Marcelo Soto", telefono: "+56 9 5550 2104" },
      tecnico_id: "marcelo",
      activo: true,
    },
    {
      id: "llaima",
      empresa: "Terminaciones Llaima",
      contacto: { nombre: "Ana Contreras", telefono: "+56 9 5550 2105" },
      tecnico_id: "ana",
      activo: true,
    },
    {
      id: "puelche",
      empresa: "Impermeabilizaciones Puelche",
      contacto: { nombre: "Luis Araya", telefono: "+56 9 5550 2106" },
      tecnico_id: "luis",
      activo: true,
    },
    {
      id: "calafate",
      empresa: "Pisos Calafate",
      contacto: { nombre: "Héctor Lagos", telefono: "+56 9 5550 2107" },
      activo: false, // dejó de operar en 2026
    },
  ],
  proyectos: PROYECTOS_GARANTIA,
  porCategoria: {
    humedad: "pinturas_revestimientos",
    filtracion: "impermeabilizacion",
    electrico: "electrico",
    gasfiteria: "griferia_sanitarios",
    terminaciones: "pinturas_revestimientos",
    ventanas_puertas: "ventanas_aluminios",
  },
};
