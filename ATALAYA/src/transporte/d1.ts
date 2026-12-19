// D1 (binding DB) guarda los edificios y departamentos de producción, la tabla de permisos y los
// protocolos de la llamada (crisis y defensa contra loops).
// AgendaDO lee D1 al despertar (por CatalogoVivo).
// AgendaDO relee D1 después de cada acción de gobernanza, activación, edificios, permisos o protocolos.
// Las acciones de /api/edificios, /api/permisos y /api/protocolos pasan por aquí.

import { accionEdificios, type Edificio } from "../dominio/edificios.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import { cargarPermisos, editarPermisos } from "../dominio/permisos.ts";
import { cargarProtocolos, editarProtocolos } from "../dominio/protocolos.ts";
import type { Almacen } from "../dominio/tipos.ts";
import { EdificiosD1 } from "./edificios-d1.ts";
import { conPermisos, type ResultadoAccion } from "./operacion.ts";
import { PermisosD1 } from "./permisos-d1.ts";
import { ProtocolosD1 } from "./protocolos-d1.ts";

/** Las áreas de POST /api/<área> que se guardan en D1. */
export const AREAS_D1: readonly string[] = ["edificios", "permisos", "protocolos"];

/**
 * Lee los edificios y carga de D1 la tabla de permisos y los protocolos de la llamada vigentes.
 * Motivo: una sola lectura deja al día el catálogo, los permisos y los protocolos a la vez.
 * Atención: si D1 falla, falla también la carga del catálogo.
 */
export async function leerD1(db: D1Database): Promise<Edificio[]> {
  const [edificios] = await Promise.all([
    new EdificiosD1(db).listar(),
    cargarPermisos(new PermisosD1(db)),
    cargarProtocolos(new ProtocolosD1(db)),
  ]);
  return edificios;
}

/** El mantenedor de edificios, la tabla de permisos y los protocolos: todo, solo la jefatura. */
export function accionD1(
  area: string,
  env: Env,
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  ahora = new Date(),
): Promise<ResultadoAccion> {
  const db = env.DB;
  return conPermisos(async () => {
    if (area === "permisos")
      return editarPermisos(new PermisosD1(db), new Gobernanza(almacen), actor, body, ahora);
    if (area === "protocolos")
      return editarProtocolos(new ProtocolosD1(db), new Gobernanza(almacen), actor, body, ahora);
    return accionEdificios(new EdificiosD1(db), actor, body, ahora).then(() => ({}));
  });
}
