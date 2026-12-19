import { DatabaseSync } from 'node:sqlite';
import type { Sql, Valor } from '../../src/almacen/sql.ts';

/** El SQLite de Node con la misma forma que el del Durable Object. */
export function sqlDeNode(): Sql {
  const db = new DatabaseSync(':memory:');
  let nivel = 0;
  return {
    todo: <T>(consulta: string, ...valores: Valor[]) => db.prepare(consulta).all(...valores) as T[],
    transaccion(f) {
      const punto = `p${++nivel}`;
      db.exec(`SAVEPOINT ${punto}`);
      try {
        const r = f();
        db.exec(`RELEASE ${punto}`);
        return r;
      } catch (e) {
        db.exec(`ROLLBACK TO ${punto}`);
        db.exec(`RELEASE ${punto}`);
        throw e;
      } finally {
        nivel--;
      }
    },
  };
}
