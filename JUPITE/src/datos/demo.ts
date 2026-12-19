// Los datos inventados del demo: el equipo, los proyectos y lo que dice el guion de
// /llamada?prueba. La lógica (src/dominio/) no nombra a nadie: recibe esto como parámetro.
// Si cambias el guion, revisa que siga calzando con RECLAMO_PRUEBA y VISITA_DEL_GUION
// (test/datos.test.ts lo comprueba).

import type { Catalogo, Categoria, Tecnico, Urgencia } from "../dominio/tipos.ts";
import { type ReclamoConGarantia, evaluarGarantia } from "../dominio/garantias.ts";
import { DATOS_GARANTIA } from "./garantias.ts";

export const EQUIPO: Tecnico[] = [
  {
    id: "carolina",
    nombre: "Carolina Muñoz",
    cargo: "supervisora de postventa",
    especialidades: ["terminaciones", "ventanas_puertas", "otro"],
    dias: [1, 2, 3, 4, 5],
    color: "#7c3aed",
  },
  {
    id: "jorge",
    nombre: "Jorge Pérez",
    cargo: "técnico de humedad y filtraciones",
    especialidades: ["humedad", "filtracion", "terminaciones"],
    dias: [1, 2, 3, 4, 5, 6],
    color: "#2563eb",
  },
  {
    id: "felipe",
    nombre: "Felipe Rojas",
    cargo: "técnico eléctrico y de gasfitería",
    especialidades: ["electrico", "gasfiteria", "filtracion"],
    dias: [1, 2, 3, 4, 5],
    color: "#ea580c",
  },
  // Las personas de los subcontratistas que van a terreno cuando la garantía es de su partida
  // (src/datos/garantias.ts). El agente las llama a ellas para confirmar la hora.
  {
    id: "rodrigo",
    nombre: "Rodrigo Salas",
    cargo: "maestro gasfíter",
    empresa: "Gasfitería Los Aromos",
    especialidades: ["gasfiteria", "filtracion", "humedad"],
    dias: [1, 2, 3, 4, 5, 6],
    color: "#0891b2",
  },
  {
    id: "daniela",
    nombre: "Daniela Fuentes",
    cargo: "técnica electricista",
    empresa: "Electro Quillay",
    especialidades: ["electrico"],
    dias: [1, 2, 3, 4, 5],
    color: "#ca8a04",
  },
  {
    id: "patricia",
    nombre: "Patricia Vidal",
    cargo: "técnica en gas y calefacción",
    empresa: "Termo Tolhuaca",
    especialidades: ["gasfiteria"],
    dias: [1, 2, 3, 4, 5],
    color: "#dc2626",
  },
  {
    id: "marcelo",
    nombre: "Marcelo Soto",
    cargo: "instalador de ventanas",
    empresa: "Ventanas Cumbre Alta",
    especialidades: ["ventanas_puertas"],
    dias: [1, 2, 3, 4, 5],
    color: "#4f46e5",
  },
  {
    id: "ana",
    nombre: "Ana Contreras",
    cargo: "maestra de terminaciones",
    empresa: "Terminaciones Llaima",
    especialidades: ["terminaciones", "humedad"],
    dias: [1, 2, 3, 4, 5, 6],
    color: "#db2777",
  },
  {
    id: "luis",
    nombre: "Luis Araya",
    cargo: "impermeabilizador",
    empresa: "Impermeabilizaciones Puelche",
    especialidades: ["filtracion", "humedad"],
    dias: [1, 2, 3, 4, 5],
    color: "#059669",
  },
];

/**
 * Correos inventados del equipo (dominio reservado .example): adonde iría la orden de trabajo. En
 * el demo no sale ningún correo; quedan en la bandeja (/api/bandeja).
 */
export const CORREOS_DEMO: Readonly<Record<string, string>> = {
  carolina: "supervision@postventa.example",
  jorge: "humedad@subcontratista.example",
  felipe: "electrico@subcontratista.example",
};

export const PROYECTOS = [
  "Edificio Mirador Ñuñoa",
  "Condominio Los Robles, Chicureo",
  "Edificio Parque Providencia",
];

/** Direcciones de los proyectos de prueba (inventadas para el demo). */
const DIRECCIONES: Record<string, string> = {
  "Edificio Mirador Ñuñoa": "Av. Irarrázaval 3450, Ñuñoa",
  "Condominio Los Robles, Chicureo": "Camino Los Robles 1200, Chicureo, Colina",
  "Edificio Parque Providencia": "Av. Pedro de Valdivia 870, Providencia",
};

/** Deptos de un edificio: piso y número (del 101 al 2008 con 20 pisos de 8 deptos). */
function deptos(pisos: number, porPiso: number): number[] {
  const lista: number[] = [];
  for (let piso = 1; piso <= pisos; piso++)
    for (let n = 1; n <= porPiso; n++) lista.push(piso * 100 + n);
  return lista;
}

/** Las unidades de cada proyecto (inventadas): sirven para detectar un número mal entendido. */
const UNIDADES: Record<string, number[]> = {
  "Edificio Mirador Ñuñoa": deptos(20, 8),
  "Condominio Los Robles, Chicureo": Array.from({ length: 60 }, (_, i) => i + 1),
  "Edificio Parque Providencia": deptos(15, 6),
};

export const CATALOGO: Catalogo = {
  equipo: EQUIPO,
  proyectos: PROYECTOS,
  direcciones: DIRECCIONES,
  unidades: UNIDADES,
  // La supervisora recibe los casos que ningún técnico pudo confirmar.
  jefatura: "carolina",
  garantias: DATOS_GARANTIA,
};

/** Los proyectos como se nombran en la página de inicio. */
export const PROYECTOS_EN_TEXTO =
  "Edificio Mirador Ñuñoa, Condominio Los Robles (Chicureo) y Edificio Parque Providencia";

// Lo que dice el cliente en /llamada?prueba; con esto se registra el reclamo de prueba.
export const RECLAMO_PRUEBA = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  // Lo que extrae la IA para las reglas de garantía: la partida y las señales que reconoció la persona.
  partida: "agua_desagues",
  mal_uso: "",
  riesgos: "riesgo_salud",
  descripcion:
    "Mancha de humedad en el dormitorio hace tres semanas, crece y huele a hongo; hay una guagua",
  urgencia: "alta",
  diagnostico:
    "Mancha en el muro que da al baño, a 1 metro del suelo; no gotea. Ventila a diario y no se le va. El vecino de al lado tuvo lo mismo.",
  datos_confirmados: true,
};

/** En el guion, el cliente pide «el miércoles, ojalá en la mañana» y elige las 11. */
export const VISITA_DEL_GUION = { fecha: "miércoles", preferencia: "mañana", hora: 11 };

/** La visita de ejemplo del botón «Llamada de prueba» de /tecnico: no está en la agenda. */
export const ID_PRUEBA = "PRUEBA";
/** La llamada de prueba de /tecnico propone el próximo día hábil a esta hora. */
export const HORA_LLAMADA_DE_PRUEBA = 11;

export function reclamoDePrueba(ahora: Date): ReclamoConGarantia {
  return {
    decision: evaluarGarantia(
      {
        ...RECLAMO_PRUEBA,
        categoria: RECLAMO_PRUEBA.categoria as Categoria,
        malUso: [],
        riesgos: [RECLAMO_PRUEBA.riesgos],
      },
      DATOS_GARANTIA,
      ahora,
    ),
    ...RECLAMO_PRUEBA,
    id: ID_PRUEBA,
    creado: ahora.toISOString(),
    telefono_contacto: "+56 9 8765 4321",
    categoria: RECLAMO_PRUEBA.categoria as Categoria,
    urgencia: RECLAMO_PRUEBA.urgencia as Urgencia,
    resuelto_en_llamada: false,
  };
}

/** Una frase del guion: quién habla, qué dice, qué hace el Worker y en qué caso va. */
export type FraseGuion = readonly [
  fuente: "ai" | "user",
  texto: string,
  accion?: "simular_reclamo" | "simular_visita" | null,
  caso?: "aceptada" | "otro",
];

// Diálogo de muestra para ?prueba (sin agente real). El tercer elemento pide al Worker
// que haga lo que haría el agente con sus tools (registrar el reclamo; agendar, que llama
// al técnico y espera). El cuarto dice en qué caso va la frase: si el técnico aceptó o no.
export const GUION: readonly FraseGuion[] = [
  ["ai", "Hola, buenas, te habla Javi, de postventa. Cuéntame, ¿qué pasó?"],
  ["user", "Oye, llevo tres semanas con una mancha de humedad en el dormitorio y nadie me pesca."],
  [
    "ai",
    "Uf, tres semanas… no, tienes toda la razón en estar molesto. ¿La mancha ha ido creciendo?",
  ],
  ["user", "Sí, y ahora huele a hongo. Tengo una guagua."],
  [
    "ai",
    "Ya, ya, eso es grave, lo vemos con prioridad. Oye, ¿la mancha está en un muro que da al baño o hacia afuera? ¿Está mojada?",
  ],
  ["user", "Da al baño, a la altura de la cama. Mojada no, pero está oscura."],
  ["ai", "Perfecto, eso le sirve harto al técnico. ¿Me das tu nombre y el número del depto?"],
  ["user", "Pedro, depto 1204 del Mirador Ñuñoa."],
  [
    "ai",
    "A ver, para confirmar: Pedro, Edificio Mirador Ñuñoa, depto uno dos cero cuatro, por una mancha de humedad que crece en el muro del baño. ¿Está todo bien?",
  ],
  ["user", "Sí, todo bien.", "simular_reclamo"],
  ["ai", "Listo, quedó registrado. ¿Qué día te acomoda que vaya el técnico?"],
  ["user", "El miércoles, ojalá en la mañana."],
  [
    "ai",
    "Esto está en garantía: lo más probable es una filtración de la cañería del baño, y eso lo ve Gasfitería Los Aromos, la empresa que la instaló. El miércoles va Rodrigo, a las 9 o a las 11. ¿Cuál prefieres?",
  ],
  ["user", "A las 11."],
  ["ai", "Entonces el miércoles a las 11, va Rodrigo, de Gasfitería Los Aromos. ¿Te queda bien?"],
  ["user", "Sí, perfecto."],
  [
    "ai",
    "Ya, dame unos segunditos que llamo a Rodrigo para confirmarle la hora…",
    "simular_visita",
  ],
  [
    "ai",
    "Listo, hablé con Rodrigo y me confirmó: va el miércoles entre las 11 y la 1, y ya sabe lo del muro del baño. ¿Algo más?",
    null,
    "aceptada",
  ],
  [
    "ai",
    "Uy, Rodrigo no me pudo confirmar esa hora. Puedo dejar registrada una solicitud para que un técnico te contacte y coordine otro horario, ¿te parece?",
    null,
    "otro",
  ],
  ["user", "Ya, dale.", null, "otro"],
  ["ai", "Listo. ¿Algo más en que te pueda ayudar?", null, "otro"],
  ["user", "No, eso. Gracias."],
  ["ai", "A ti, Pedro. Que estés bien, chao."],
];

/** Lo que llena «Usar ejemplo» en /cierre: el caso típico de humedad que era condensación. */
export const EJEMPLO_CIERRE = {
  causa: "mal_uso",
  resuelto: true,
  comentario:
    "Era condensación: el dormitorio no se ventila y se seca ropa adentro. Se limpió el hongo con cloro y se explicó cómo ventilar. El muro del baño está seco.",
};
