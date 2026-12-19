// Los edificios y departamentos propios de la inmobiliaria, para el modo producción. Se guardan en
// D1 (src/transporte/edificios-d1.ts); aquí van las reglas, puras y probadas en Node: qué datos
// valen, quién puede cambiarlos y cómo se vuelven el catálogo con que trabaja el agente.

import { ErrorDeDatos } from "./agenda.ts";
import { exigirPermiso } from "./gobernanza.ts";
import { aTexto, texto } from "./texto.ts";
import type { Catalogo } from "./tipos.ts";

export interface Departamento {
  id: number;
  numero: number;
  /** AAAA-MM-DD, o "" si no se sabe. */
  entrega: string;
}

export interface Edificio {
  id: number;
  nombre: string;
  direccion: string;
  departamentos: Departamento[];
}

/** Dónde se guardan: D1 en el Worker, un arreglo en las pruebas. */
export interface RepositorioEdificios {
  listar(): Promise<Edificio[]>;
  crearEdificio(nombre: string, direccion: string, ahora: Date): Promise<void>;
  borrarEdificio(id: number): Promise<void>;
  crearDepartamentos(edificioId: number, numeros: number[], entrega: string): Promise<void>;
  borrarDepartamento(id: number): Promise<void>;
}

const ACCIONES = [
  "crear_edificio",
  "borrar_edificio",
  "crear_departamentos",
  "borrar_departamento",
] as const;

function id(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ErrorDeDatos("Falta indicar cuál.");
  return n;
}

/**
 * «101-104, 201, 305» → [101, 102, 103, 104, 201, 305]. Un rango sirve para cargar un piso de una
 * vez; más de 500 departamentos en un envío es casi seguro un error de tipeo.
 */
export function leerNumeros(entrada: string): number[] {
  const numeros = new Set<number>();
  for (const parte of entrada.split(/[,\s]+/).filter(Boolean)) {
    const rango = /^(\d{1,5})-(\d{1,5})$/.exec(parte);
    const [desde, hasta] = rango
      ? [Number(rango[1]), Number(rango[2])]
      : [Number(parte), Number(parte)];
    if (!Number.isInteger(desde) || !Number.isInteger(hasta) || desde <= 0 || hasta < desde)
      throw new ErrorDeDatos(
        `«${parte}» no es un número de departamento ni un rango como 101-110.`,
      );
    for (let n = desde; n <= hasta; n++) numeros.add(n);
    if (numeros.size > 500) throw new ErrorDeDatos("Son más de 500 departamentos de una vez.");
  }
  if (!numeros.size) throw new ErrorDeDatos("Escribe al menos un número de departamento.");
  return [...numeros].sort((a, b) => a - b);
}

/** Aplica una acción del mantenedor. Solo la jefatura cambia los edificios. */
export async function accionEdificios(
  repo: RepositorioEdificios,
  actor: unknown,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<void> {
  const accion = aTexto(body.accion);
  if (!(ACCIONES as readonly string[]).includes(accion))
    throw new ErrorDeDatos(`Acción desconocida: ${accion}.`);
  exigirPermiso(actor, "editar_edificios");
  if (accion === "crear_edificio") {
    const nombre = texto(body.nombre, 80);
    if (!nombre) throw new ErrorDeDatos("El edificio necesita un nombre.");
    if ((await repo.listar()).some((e) => e.nombre.toLowerCase() === nombre.toLowerCase()))
      throw new ErrorDeDatos(`Ya existe ${nombre}.`);
    return repo.crearEdificio(nombre, texto(body.direccion, 160), ahora);
  }
  if (accion === "borrar_edificio") return repo.borrarEdificio(id(body.id));
  if (accion === "borrar_departamento") return repo.borrarDepartamento(id(body.id));
  const entrega = texto(body.entrega, 10);
  if (entrega && !/^\d{4}-\d{2}-\d{2}$/.test(entrega))
    throw new ErrorDeDatos("La entrega va como fecha: AAAA-MM-DD.");
  return repo.crearDepartamentos(id(body.edificio_id), leerNumeros(aTexto(body.numeros)), entrega);
}

/**
 * Arma el catálogo de producción. Edificios, direcciones y departamentos salen de D1.
 * El equipo y la garantía (subcontratos, constructora) salen de lo importado en /activacion.
 * Sin edificios en D1, devuelve lo importado. Sin nada importado, devuelve un catálogo vacío.
 * Motivo: así ningún dato ficticio del demo llega a un cliente real.
 */
export function catalogoDeEdificios(
  edificios: readonly Edificio[],
  importado: Catalogo | null,
): Catalogo {
  const base: Catalogo = importado ?? { equipo: [], proyectos: [], direcciones: {} };
  if (!edificios.length) return base;
  return {
    ...base,
    proyectos: edificios.map((e) => e.nombre),
    direcciones: Object.fromEntries(edificios.map((e) => [e.nombre, e.direccion])),
    unidades: Object.fromEntries(
      edificios.map((e) => [e.nombre, e.departamentos.map((d) => d.numero)]),
    ),
  };
}
