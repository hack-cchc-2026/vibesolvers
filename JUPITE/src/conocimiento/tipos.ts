// Tipos de la base de conocimiento del manual del propietario y las fuentes de donde sale.
//
// Las fichas son texto propio, parafraseado: no copian el manual (tiene derechos de autor).
// Cada una dice de qué documento público, sección y página sale lo que recomienda, para que
// quien la lea pueda ir a verificarlo. La ley sí se cita textual.

import type { TipoGarantia } from "../dominio/garantias.ts";
import type { Categoria } from "../dominio/tipos.ts";

export const FUENTES = {
  "cchc-2022": {
    titulo: "Manual de uso y mantención de la vivienda, versión 2022",
    autor:
      "Cámara Chilena de la Construcción (Grupo de Calidad y Postventa del Comité Inmobiliario y Corporación de Desarrollo Tecnológico)",
    fecha: "junio de 2022",
    url: "https://cchc.cl/centro-de-informacion/publicaciones/publicaciones-manuales-tecnicos/manual-de-uso-y-mantencion-de-la-vivienda-41",
    copia:
      "https://ebco.cl/assets/pages/inmobiliaria/manual-de-uso-y-mantencion-de-la-vivienda.pdf",
  },
  "cchc-2012": {
    titulo: "Manual de uso y mantención de la vivienda, 8.ª edición",
    autor: "Cámara Chilena de la Construcción",
    fecha: "julio de 2012",
    url: "https://www.aitue.cl/wp-content/uploads/2021/05/manual-de-uso-y-mantencion-de-la-vivenda-2012.pdf",
    copia: "",
  },
  lguc: {
    titulo: "Ley General de Urbanismo y Construcciones (DFL 458 de 1975, MINVU)",
    autor: "Biblioteca del Congreso Nacional de Chile, texto actualizado",
    fecha: "consultado en diciembre de 2026",
    url: "https://www.bcn.cl/leychile/navegar?idNorma=13560",
    copia: "",
  },
  oguc: {
    titulo: "Ordenanza General de Urbanismo y Construcciones (DS 47 de 1992, MINVU)",
    autor: "Biblioteca del Congreso Nacional de Chile, texto actualizado",
    fecha: "consultado en diciembre de 2026",
    url: "https://www.bcn.cl/leychile/navegar?idNorma=8201",
    copia: "",
  },
} as const;
type IdFuente = keyof typeof FUENTES;

/**
 * Partida de la vivienda a la que apunta la ficha (los mismos ids que src/datos/garantias.ts) y
 * su tipo de garantía legal (LGUC art. 18). Si está cubierto y quién responde lo deciden las
 * reglas de src/dominio/garantias.ts, no la ficha; aquí solo sirve para decir el plazo.
 */
export const TIPO_DE_PARTIDA = {
  estructura: "obra_gruesa",
  impermeabilizacion: "instalaciones",
  agua_desagues: "instalaciones",
  griferia_sanitarios: "instalaciones",
  electrico: "instalaciones",
  gas_calefaccion: "instalaciones",
  ventanas_aluminios: "instalaciones",
  puertas_quincalleria: "terminaciones",
  pinturas_revestimientos: "terminaciones",
  pisos: "terminaciones",
  muebles: "terminaciones",
  general: null,
} as const satisfies Record<string, TipoGarantia | null>;
type Partida = keyof typeof TIPO_DE_PARTIDA;

/**
 * Lo típico, no lo que se decide: «uso» se resuelve cambiando un hábito, «mantencion» es tarea
 * periódica del propietario, «falla» apunta a un defecto que va a visita, «informacion» es una
 * pregunta (plazos, permisos).
 */
type TipoFicha = "uso" | "mantencion" | "falla" | "informacion";

export interface Ficha {
  id: string;
  titulo: string;
  /** Cómo lo dice el cliente por teléfono: síntomas y palabras clave. */
  claves: string[];
  /** Por qué pasa, en una frase para decir sin tono de reto. */
  explicacion: string;
  /** Preguntas de primera escucha, sin juicio. */
  preguntar: string[];
  /** Qué puede hacer la persona ahora, en la llamada. */
  hacer: string;
  /** Cuándo sí corresponde visita técnica. */
  agendar_si: string;
  tipo: TipoFicha;
  partida: Partida;
  /** Categoría de registrar_reclamo si termina en reclamo. */
  categoria: Categoria;
  /** Si suena a esto, la urgencia es alta aunque se resuelva (gas, electricidad, agua corriendo). */
  urgente?: boolean;
  fuente: { doc: IdFuente; seccion: string; pagina?: string };
  /** A lo más una cita corta (la ley textual; del manual, menos de 15 palabras). */
  cita?: string;
}
