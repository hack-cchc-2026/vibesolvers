// Mantenimiento de una instalación: la salud (para un monitor externo de disponibilidad, sin datos
// de nadie) y el respaldo completo del Durable Object en JSON (solo la jefatura). El respaldo es
// además de la recuperación a un punto en el tiempo (30 días) que Cloudflare guarda para los
// Durable Objects con SQLite: ver docs/producto.md, «Respaldos y recuperación».

import { exigirPermiso, Gobernanza } from "../dominio/gobernanza.ts";
import type { Almacen } from "../dominio/tipos.ts";

/** Lo que devuelve /salud: si responde, en qué modo está y con qué catálogo trabaja el agente. */
export interface Salud {
  ok: true;
  hora: string;
  modo: string;
  catalogo: "demo" | "importado";
  pausa_global: boolean;
  proxima_tarea: string | null;
}

export async function salud(
  almacen: Almacen,
  catalogo: "demo" | "importado",
  alarma: number | null,
  ahora: Date,
): Promise<Salud> {
  const g = await new Gobernanza(almacen).estado();
  return {
    ok: true,
    hora: ahora.toISOString(),
    modo: g.modo,
    catalogo,
    pausa_global: g.pausas.some((p) => p.alcance === "global"),
    proxima_tarea: alarma ? new Date(alarma).toISOString() : null,
  };
}

/** El respaldo: todas las claves del almacenamiento, con la hora y quién lo pidió. */
export interface Respaldo {
  formato: "atalaya-respaldo-v1";
  hora: string;
  por: string;
  claves: number;
  datos: Record<string, unknown>;
}

export function respaldo(
  actor: unknown,
  datos: Map<string, unknown>,
  ahora: Date,
): { ok: true; respaldo: Respaldo } | { ok: false; error: string } {
  let por: string;
  try {
    por = exigirPermiso(actor, "exportar_respaldo").actor;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  return {
    ok: true,
    respaldo: {
      formato: "atalaya-respaldo-v1",
      hora: ahora.toISOString(),
      por,
      claves: datos.size,
      datos: Object.fromEntries(datos),
    },
  };
}
