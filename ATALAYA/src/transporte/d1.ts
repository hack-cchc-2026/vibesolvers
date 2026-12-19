// D1 (binding DB) guarda los edificios y departamentos de producción y la tabla de permisos.
// AgendaDO lee D1 al despertar (por CatalogoVivo).
// AgendaDO relee D1 después de cada acción de gobernanza, activación, edificios o permisos.
// Las acciones de /api/edificios y /api/permisos pasan por aquí.

import { accionEdificios, type Edificio } from "../dominio/edificios.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import { cargarPermisos, editarPermisos } from "../dominio/permisos.ts";
import type { Almacen } from "../dominio/tipos.ts";
import { EdificiosD1 } from "./edificios-d1.ts";
import { conPermisos, type ResultadoAccion } from "./operacion.ts";
import { PermisosD1 } from "./permisos-d1.ts";

/** Las áreas de POST /api/<área> que se guardan en D1. */
export const AREAS_D1: readonly string[] = ["edificios", "permisos"];

/**
 * Lee los edificios y carga la tabla de permisos de D1 como matriz vigente.
 * Motivo: una sola lectura deja al día el catálogo y los permisos en el mismo momento.
 * Atención: si D1 falla, falla también la carga del catálogo.
 */
export async function leerD1(db: D1Database): Promise<Edificio[]> {
  const [edificios] = await Promise.all([
    new EdificiosD1(db).listar(),
    cargarPermisos(new PermisosD1(db)),
  ]);
  return edificios;
}

/** El mantenedor de edificios y la tabla de permisos: los dos, solo la jefatura. */
export function accionD1(
  area: string,
  env: Env,
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  ahora = new Date(),
): Promise<ResultadoAccion> {
  const db = env.DB;
  return conPermisos(async () =>
    area === "permisos"
      ? editarPermisos(new PermisosD1(db), new Gobernanza(almacen), actor, body, ahora)
      : accionEdificios(new EdificiosD1(db), actor, body, ahora).then(() => ({})),
  );
}
