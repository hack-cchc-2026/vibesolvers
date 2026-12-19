// La tabla de permisos en D1 (binding DB, tablas en migraciones/0002_permisos.sql).
// Sin filas en permisos_acciones, leer() devuelve null y rige PERMISOS del código.

import type { PermisosGuardados, RepositorioPermisos } from "../dominio/permisos.ts";

export class PermisosD1 implements RepositorioPermisos {
  private readonly db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async leer(): Promise<PermisosGuardados | null> {
    const [acciones, puede] = await this.db.batch([
      this.db.prepare("SELECT accion, motivo FROM permisos_acciones"),
      this.db.prepare("SELECT accion, actor FROM permisos"),
    ]);
    const filas = (acciones?.results ?? []) as { accion: string; motivo: number }[];
    if (!filas.length) return null;
    return {
      acciones: filas.map((f) => ({ accion: f.accion, motivo: f.motivo === 1 })),
      puede: (puede?.results ?? []) as { accion: string; actor: string }[],
    };
  }

  /** Reemplaza la tabla completa en un solo lote: o queda toda la nueva o nada. */
  async guardar(p: PermisosGuardados): Promise<void> {
    const accion = this.db.prepare("INSERT INTO permisos_acciones (accion, motivo) VALUES (?, ?)");
    const puede = this.db.prepare("INSERT INTO permisos (accion, actor) VALUES (?, ?)");
    await this.db.batch([
      this.db.prepare("DELETE FROM permisos"),
      this.db.prepare("DELETE FROM permisos_acciones"),
      ...p.acciones.map((a) => accion.bind(a.accion, a.motivo ? 1 : 0)),
      ...p.puede.map((x) => puede.bind(x.accion, x.actor)),
    ]);
  }
}
