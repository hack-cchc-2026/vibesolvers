/** Lo mínimo que el almacén le pide a SQLite. Lo cumplen el Durable Object y, en las pruebas, Node. */
export type Valor = string | number | null;

export interface Sql {
  todo<T = Record<string, Valor>>(consulta: string, ...valores: Valor[]): T[];
  /** Todo o nada. Se puede anidar. */
  transaccion<T>(f: () => T): T;
}

export const sqlDurable = (storage: DurableObjectStorage): Sql => ({
  todo: <T>(consulta: string, ...valores: Valor[]) =>
    storage.sql.exec(consulta, ...valores).toArray() as T[],
  transaccion: (f) => storage.transactionSync(f),
});
