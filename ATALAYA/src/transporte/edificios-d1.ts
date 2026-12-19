// Los edificios y departamentos de producción en D1 (binding DB, tablas en migraciones/).

import { accionEdificios } from "../dominio/edificios.ts";
import { conPermisos, type ResultadoAccion } from "./operacion.ts";
import type { Departamento, Edificio, RepositorioEdificios } from "../dominio/edificios.ts";

interface FilaEdificio {
  id: number;
  nombre: string;
  direccion: string;
}
interface FilaDepartamento extends Departamento {
  edificio_id: number;
}

export class EdificiosD1 implements RepositorioEdificios {
  private readonly db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async listar(): Promise<Edificio[]> {
    const [edificios, deptos] = await this.db.batch([
      this.db.prepare("SELECT id, nombre, direccion FROM edificios ORDER BY nombre"),
      this.db.prepare("SELECT id, edificio_id, numero, entrega FROM departamentos ORDER BY numero"),
    ]);
    const filas = (deptos?.results ?? []) as FilaDepartamento[];
    return ((edificios?.results ?? []) as FilaEdificio[]).map((e) => ({
      ...e,
      departamentos: filas
        .filter((d) => d.edificio_id === e.id)
        .map(({ id, numero, entrega }) => ({ id, numero, entrega })),
    }));
  }

  async crearEdificio(nombre: string, direccion: string, ahora: Date): Promise<void> {
    await this.db
      .prepare("INSERT INTO edificios (nombre, direccion, creado) VALUES (?, ?, ?)")
      .bind(nombre, direccion, ahora.toISOString())
      .run();
  }

  async borrarEdificio(id: number): Promise<void> {
    await this.db.batch([
      this.db.prepare("DELETE FROM departamentos WHERE edificio_id = ?").bind(id),
      this.db.prepare("DELETE FROM edificios WHERE id = ?").bind(id),
    ]);
  }

  async crearDepartamentos(edificioId: number, numeros: number[], entrega: string): Promise<void> {
    const insertar = this.db.prepare(
      "INSERT OR IGNORE INTO departamentos (edificio_id, numero, entrega) VALUES (?, ?, ?)",
    );
    await this.db.batch(numeros.map((n) => insertar.bind(edificioId, n, entrega)));
  }

  async borrarDepartamento(id: number): Promise<void> {
    await this.db.prepare("DELETE FROM departamentos WHERE id = ?").bind(id).run();
  }
}

/** POST /api/edificios: aplica la acción del mantenedor sobre D1 (solo la jefatura). */
export function accionEnD1(
  db: D1Database,
  actor: string,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<ResultadoAccion> {
  return conPermisos(() =>
    accionEdificios(new EdificiosD1(db), actor, body, ahora).then(() => ({})),
  );
}
