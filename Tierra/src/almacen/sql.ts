/** Lo mínimo que el almacén le pide a SQLite. Lo cumplen el Durable Object y, en las pruebas, Node. */
export type Valor = string | number | null;

export interface Sql {
  todo<T = Record<string, Valor>>(consulta: string, ...valores: Valor[]): T[];
  /** Todo o nada. Se puede anidar. */
  transaccion<T>(f: () => T): T;
}
