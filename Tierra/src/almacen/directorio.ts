import type { Sql } from './sql.ts';

export interface Destino {
  proyecto: string;
  contraparte: string;
}

/**
 * Índice entre proyectos. Un correo entrante o alguien que quiere entrar llegan antes de saber de
 * qué proyecto son; aquí se averigua. También recuerda qué enlaces de un solo uso ya se usaron.
 */
export class Directorio {
  readonly #sql: Sql;
  readonly #reloj: () => Date;

  constructor(sql: Sql, reloj: () => Date = () => new Date()) {
    this.#sql = sql;
    this.#reloj = reloj;
    for (const tabla of [
      'direcciones (direccion TEXT, proyecto TEXT, contraparte TEXT, PRIMARY KEY (direccion, proyecto, contraparte))',
      'codigos (codigo TEXT PRIMARY KEY, proyecto TEXT NOT NULL)',
      'personas (correo TEXT, proyecto TEXT, PRIMARY KEY (correo, proyecto))',
      'usados (id TEXT PRIMARY KEY, vence TEXT NOT NULL)',
    ]) {
      sql.todo(`CREATE TABLE IF NOT EXISTS ${tabla}`);
    }
  }

  /** Deja a una contraparte solo con estas direcciones (correo y teléfono). */
  anotarContraparte(proyecto: string, contraparte: string, direcciones: string[]): void {
    this.#sql.transaccion(() => {
      this.#sql.todo(
        'DELETE FROM direcciones WHERE proyecto = ? AND contraparte = ?',
        proyecto,
        contraparte,
      );
      for (const direccion of new Set(direcciones)) {
        this.#sql.todo(
          'INSERT INTO direcciones (direccion, proyecto, contraparte) VALUES (?, ?, ?)',
          direccion,
          proyecto,
          contraparte,
        );
      }
    });
  }

  destinosDe(direccion: string): Destino[] {
    return this.#sql.todo<Destino>(
      'SELECT proyecto, contraparte FROM direcciones WHERE direccion = ? ORDER BY proyecto, contraparte',
      direccion,
    );
  }

  /** Reserva un código de caso. `false` si ya lo usa otro. */
  anotarCodigo(codigo: string, proyecto: string): boolean {
    const puestos = this.#sql.todo(
      'INSERT INTO codigos (codigo, proyecto) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING codigo',
      codigo,
      proyecto,
    );
    return puestos.length === 1;
  }

  proyectoDeCodigo(codigo: string): string | null {
    const [fila] = this.#sql.todo<{ proyecto: string }>(
      'SELECT proyecto FROM codigos WHERE codigo = ?',
      codigo,
    );
    return fila?.proyecto ?? null;
  }

  /** Deja a un proyecto solo con estas personas. */
  anotarPersonas(proyecto: string, correos: string[]): void {
    this.#sql.transaccion(() => {
      this.#sql.todo('DELETE FROM personas WHERE proyecto = ?', proyecto);
      for (const correo of new Set(correos)) {
        this.#sql.todo('INSERT INTO personas (correo, proyecto) VALUES (?, ?)', correo, proyecto);
      }
    });
  }

  proyectosDe(correo: string): string[] {
    return this.#sql
      .todo<{ proyecto: string }>(
        'SELECT proyecto FROM personas WHERE correo = ? ORDER BY proyecto',
        correo,
      )
      .map((f) => f.proyecto);
  }

  /** Marca un enlace como usado. `false` si ya lo estaba. */
  usar(id: string, vence: string): boolean {
    this.#sql.todo('DELETE FROM usados WHERE vence < ?', this.#reloj().toISOString());
    return (
      this.#sql.todo(
        'INSERT INTO usados (id, vence) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING id',
        id,
        vence,
      ).length === 1
    );
  }
}

type Remoto<C> = {
  [K in keyof C]: C[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<R> : never;
};

/** El directorio visto desde otro objeto: lo mismo, pero hay que esperarlo. */
export type DirectorioRemoto = Remoto<
  Pick<
    Directorio,
    | 'anotarContraparte'
    | 'destinosDe'
    | 'anotarCodigo'
    | 'proyectoDeCodigo'
    | 'anotarPersonas'
    | 'proyectosDe'
    | 'usar'
  >
>;
