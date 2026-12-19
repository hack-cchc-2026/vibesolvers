import type { Sql, Valor } from './sql.ts';

export const sqlDurable = (storage: DurableObjectStorage): Sql => ({
  todo: <T>(consulta: string, ...valores: Valor[]) =>
    storage.sql.exec(consulta, ...valores).toArray() as T[],
  transaccion: (f) => storage.transactionSync(f),
});
