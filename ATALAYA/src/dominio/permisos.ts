// La tabla de permisos editable de /gobernanza.
// La tabla dice qué actor puede hacer cada acción y qué acción pide motivo.
// D1 guarda la tabla (src/transporte/permisos-d1.ts).
// Este archivo tiene las reglas puras, probadas en Node.
// Solo la jefatura cambia la tabla. Cada cambio pide motivo y queda en el registro de gobernanza.
// La jefatura nunca pierde editar_permisos.
// Motivo: sin ese permiso, nadie puede volver a cambiar la tabla.

import { ErrorDeDatos } from "./agenda.ts";
import {
  ACTORES,
  exigirPermiso,
  fijarPermisos,
  NOMBRE_ACTOR,
  PERMISOS,
  permisosVigentes,
  type Accion,
  type ActorGobernanza,
  type Gobernanza,
  type MatrizPermisos,
} from "./gobernanza.ts";
import { aTexto } from "./texto.ts";

/** Lo guardado: cada acción conocida al guardar (con su motivo) y quién puede hacerla. */
export interface PermisosGuardados {
  acciones: readonly { accion: string; motivo: boolean }[];
  puede: readonly { accion: string; actor: string }[];
}

/** Dónde se guardan: D1 en el Worker, una variable en las pruebas. */
export interface RepositorioPermisos {
  /** null si nunca se guardó: rigen los permisos del código. */
  leer(): Promise<PermisosGuardados | null>;
  guardar(p: PermisosGuardados): Promise<void>;
}

const ACCIONES = Object.keys(PERMISOS) as Accion[];

function esAccion(v: string): v is Accion {
  return (ACCIONES as string[]).includes(v);
}

function esActor(v: string): v is ActorGobernanza {
  return (ACTORES as readonly string[]).includes(v);
}

/** Los actores en el orden de las columnas, sin repetidos. */
function ordenar(actores: Iterable<string>): ActorGobernanza[] {
  const set = new Set(actores);
  return ACTORES.filter((a) => set.has(a));
}

/**
 * Agrega la jefatura a editar_permisos y deja esa acción con motivo obligatorio.
 * Motivo: la matriz de D1 nunca deja la tabla sin nadie que la pueda editar.
 */
function conCandado(
  m: Record<Accion, { actores: ActorGobernanza[]; motivo: boolean }>,
): MatrizPermisos {
  m.editar_permisos = {
    actores: ordenar([...m.editar_permisos.actores, "jefatura"]),
    motivo: true,
  };
  return m;
}

/**
 * Arma la matriz desde lo guardado. Sin nada guardado (null), devuelve PERMISOS del código.
 * Una acción nueva del código, sin fila en D1, usa sus permisos del código.
 * Una acción guardada que ya no existe en el código no entra en la matriz.
 */
export function matrizDe(guardados: PermisosGuardados | null): MatrizPermisos {
  const m = Object.fromEntries(
    ACCIONES.map((a) => [a, { actores: [...PERMISOS[a].actores], motivo: PERMISOS[a].motivo }]),
  ) as Record<Accion, { actores: ActorGobernanza[]; motivo: boolean }>;
  for (const { accion, motivo } of guardados?.acciones ?? []) {
    if (!esAccion(accion)) continue;
    const actores = (guardados?.puede ?? []).filter((p) => p.accion === accion).map((p) => p.actor);
    m[accion] = { actores: ordenar(actores), motivo };
  }
  return conCandado(m);
}

function guardadosDe(m: MatrizPermisos): PermisosGuardados {
  return {
    acciones: ACCIONES.map((accion) => ({ accion, motivo: m[accion].motivo })),
    puede: ACCIONES.flatMap((accion) => m[accion].actores.map((actor) => ({ accion, actor }))),
  };
}

/** Carga la matriz de D1 como matriz vigente. Sin filas en D1, carga PERMISOS del código. */
export async function cargarPermisos(repo: RepositorioPermisos): Promise<void> {
  fijarPermisos(matrizDe(await repo.leer()));
}

function lista(v: unknown): string[] {
  return Array.isArray(v) ? v.map(aTexto) : [];
}

const nombre = (a: Accion) => a.replaceAll("_", " ");

/** Lo que cambió, en texto para el registro: «ejecutivo + pausar global; con motivo: aprobar accion». */
function diferencias(antes: MatrizPermisos, despues: MatrizPermisos): string[] {
  const cambios: string[] = [];
  for (const a of ACCIONES) {
    for (const actor of ACTORES) {
      const tenia = antes[a].actores.includes(actor);
      const tiene = despues[a].actores.includes(actor);
      if (tenia !== tiene) cambios.push(`${NOMBRE_ACTOR[actor]} ${tiene ? "+" : "−"} ${nombre(a)}`);
    }
    if (antes[a].motivo !== despues[a].motivo)
      cambios.push(`${nombre(a)} ${despues[a].motivo ? "pide" : "ya no pide"} motivo`);
  }
  return cambios;
}

/**
 * Guarda la tabla completa que manda /gobernanza.
 * `puede` llega como «accion:actor» y `con_motivo` como lista de acciones.
 * Exige editar_permisos con motivo. Rechaza una tabla sin la jefatura en editar_permisos.
 * Guarda en D1, cambia la matriz vigente y anota cada diferencia en el registro de gobernanza.
 */
export async function editarPermisos(
  repo: RepositorioPermisos,
  gobernanza: Gobernanza,
  actor: unknown,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<{ cambios: string[] }> {
  const quien = exigirPermiso(actor, "editar_permisos", body.motivo);
  const pares = lista(body.puede).map((p) => {
    const [accion = "", quienPuede = ""] = p.split(":");
    if (!esAccion(accion) || !esActor(quienPuede))
      throw new ErrorDeDatos(`Permiso desconocido: ${p}.`);
    return { accion, actor: quienPuede };
  });
  const conMotivo = lista(body.con_motivo);
  for (const a of conMotivo) if (!esAccion(a)) throw new ErrorDeDatos(`Acción desconocida: ${a}.`);
  if (!pares.some((p) => p.accion === "editar_permisos" && p.actor === "jefatura"))
    throw new ErrorDeDatos(
      "No se puede quitar a la jefatura el permiso de editar permisos: nadie podría volver a cambiarlos.",
    );
  const nueva = matrizDe({
    acciones: ACCIONES.map((accion) => ({ accion, motivo: conMotivo.includes(accion) })),
    puede: pares,
  });
  const cambios = diferencias(permisosVigentes(), nueva);
  if (!cambios.length) throw new ErrorDeDatos("No cambiaste ningún permiso.");
  await repo.guardar(guardadosDe(nueva));
  fijarPermisos(nueva);
  await gobernanza.registrar(
    {
      autor: quien.actor,
      accion: "editar_permisos",
      detalle: cambios.join("; ").slice(0, 600),
      motivo: quien.motivo,
    },
    ahora,
  );
  return { cambios };
}
