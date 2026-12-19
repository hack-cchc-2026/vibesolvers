// Los tipos del dominio: reclamos, equipo, visitas y contactos, y lo que el dominio recibe de
// afuera (el almacén y el catálogo con los datos de la inmobiliaria).

import type { DatosGarantia } from "./garantias.ts";
import type { Leccion } from "./aprendizaje.ts";
import type { Patrones } from "./patrones.ts";

export const CATEGORIAS = [
  "humedad",
  "filtracion",
  "electrico",
  "gasfiteria",
  "terminaciones",
  "ventanas_puertas",
  "otro",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const URGENCIAS = ["alta", "media", "baja"] as const;
export type Urgencia = (typeof URGENCIAS)[number];

export interface Tecnico {
  id: string;
  nombre: string;
  cargo: string;
  especialidades: Categoria[];
  dias: number[]; // 0 = domingo
  color: string; // para la agenda
  /** La empresa subcontratista a la que pertenece; sin empresa, es del equipo de postventa de la constructora. */
  empresa?: string;
  /** Adonde va su orden de trabajo. Sale de la columna «correo» del equipo importado. */
  correo?: string;
}

export interface Reclamo {
  id: string;
  creado: string;
  nombre_cliente: string;
  telefono_contacto: string | null;
  proyecto: string;
  unidad: string;
  categoria: Categoria;
  descripcion: string;
  urgencia: Urgencia;
  /** Lo que se revisó o probó con la persona en la llamada, para que el técnico llegue sabiendo. */
  diagnostico: string | null;
  /** Se arregló en la llamada (p. ej. apretar una llave): no necesita visita. */
  resuelto_en_llamada: boolean;
  /** La conversación de ElevenLabs que lo registró: un reintento de la tool no crea otro reclamo. */
  conversacion?: string | null;
}

/** Un técnico llama a la persona dentro del plazo para coordinar (cuando no le sirve ninguna hora). */
export interface Contacto {
  id: string;
  reclamo_id: string;
  tecnico_id: string;
  telefono: string;
  motivo: string;
  creado: string;
  plazo: string;
  /** Escalado a la jefatura: ningún técnico pudo confirmar una hora. */
  escalado?: boolean;
}

export interface Visita {
  id: string;
  reclamo_id: string;
  tecnico_id: string;
  inicio: string;
  fin: string;
  creado: string;
}

export interface Opcion {
  tecnico_id: string;
  tecnico: string;
  cargo: string;
  inicio: string;
  cuando: string;
}

/** Qué pasó con el día que pidió la persona. */
export interface DiaPedido {
  cuando: string;
  hay_horas: boolean;
  motivo?: string;
}

/** Lo mínimo que necesita la agenda para guardar datos (el Durable Object, o un Map en las pruebas). */
export interface Almacen {
  get<T>(clave: string): Promise<T | undefined>;
  put(clave: string, valor: unknown): Promise<void>;
  /**
   * Guarda varias claves en una sola escritura atómica (todas o ninguna), como
   * `storage.put({ ... })` del Durable Object. Si falta, se guardan una por una.
   */
  guardar?(entradas: Record<string, unknown>): Promise<void>;
}

/** Guarda varias claves juntas: atómico si el almacén lo permite (el Durable Object sí). */
export async function guardarJuntas(
  almacen: Almacen,
  entradas: Record<string, unknown>,
): Promise<void> {
  if (almacen.guardar) {
    await almacen.guardar(entradas);
    return;
  }
  for (const [clave, valor] of Object.entries(entradas)) await almacen.put(clave, valor);
}

/** Los datos de la inmobiliaria: el dominio los recibe, nunca nombra a nadie en particular. */
export interface Catalogo {
  equipo: readonly Tecnico[];
  /** Los nombres oficiales de los proyectos, como se registran en el reclamo. */
  proyectos: readonly string[];
  /** Dirección de cada proyecto, para la ficha del técnico. */
  direcciones: Readonly<Record<string, string>>;
  /** Los números de unidad (depto o casa) de cada proyecto; sin lista, se acepta cualquier número. */
  unidades?: Readonly<Record<string, readonly number[]>>;
  /** Quién recibe los casos escalados (el id de alguien del equipo, p. ej. la supervisora). */
  jefatura?: string;
  /** Partidas, entregas y subcontratistas para decidir la garantía de cada reclamo. */
  garantias?: DatosGarantia;
  /** La memoria de patrones del historial (focos, unidades repetidas…), si la hay. */
  patrones?: Patrones;
  /** Las lecciones de los cierres (qué partida confirmó quien fue a la visita), si las hay. */
  lecciones?: readonly Leccion[];
}

/** Un valor de una respuesta JSON. */
type ValorJson = string | number | boolean | null | object;

/** Lo que devuelve una tool al agente: un objeto JSON, normalmente con `ok` y `para_decir`. */
export type RespuestaTool = Record<string, ValorJson>;
