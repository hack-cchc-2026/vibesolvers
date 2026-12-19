// Lo que vive en D1 (binding DB): los edificios y departamentos del modo producción y la tabla de
// permisos. AgendaDO lo lee al despertar y después de cada cambio (por CatalogoVivo), y las
// acciones de /api/edificios y /api/permisos pasan por aquí.

import { accionEdificios, type Edificio } from "../dominio/edificios.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import { cargarPermisos, editarPermisos } from "../dominio/permisos.ts";
import type { Almacen } from "../dominio/tipos.ts";
import { EdificiosD1 } from "./edificios-d1.ts";
import { conPermisos, type ResultadoAccion } from "./operacion.ts";
import { PermisosD1 } from "./permisos-d1.ts";

/** Las áreas de POST /api/<área> que se guardan en D1. */
export const AREAS_D1: readonly string[] = ["edificios", "permisos"];

/** Lee los edificios y, de paso, carga en el servidor la tabla de permisos guardada. */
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
