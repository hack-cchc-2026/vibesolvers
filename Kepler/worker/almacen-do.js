// Almacén del estado sobre el SQLite de un Durable Object (ver usarAlmacen() en src/estado.js).
//
// - El estado, sin la bitácora, se guarda como JSON partido en trozos de 512 KB (una fila de
//   SQLite admite hasta 2 MB en la documentación antigua y 8 MB en la vigente: se deja margen).
//   Solo se escriben los trozos que cambiaron: el plan gratuito cuenta filas escritas por día.
// - La bitácora va fila por fila (anexar) y no se borra nunca, ni al reiniciar la demo: el
//   estado solo recuerda desde qué número es la bitácora vigente.

const TROZO = 512 * 1024;

export function almacenDO(storage) {
  const sql = storage.sql;
  sql.exec('CREATE TABLE IF NOT EXISTS estado_trozos (i INTEGER PRIMARY KEY, datos TEXT NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS bitacora (n INTEGER PRIMARY KEY, ts TEXT, fila TEXT NOT NULL)');
  let previos = sql.exec('SELECT datos FROM estado_trozos ORDER BY i').toArray().map((r) => r.datos);

  return {
    leer() {
      if (!previos.length) return null;
      const { bitacora_desde: desde, ...estado } = JSON.parse(previos.join(''));
      estado.bitacora = sql.exec('SELECT fila FROM bitacora WHERE n >= ? ORDER BY n', desde ?? 0).toArray().map((r) => JSON.parse(r.fila));
      return estado;
    },
    guardar(estado) {
      const { bitacora, ...resto } = estado;
      const texto = JSON.stringify({ ...resto, bitacora_desde: bitacora?.[0]?.n ?? (estado.cadena?.n ?? 0) + 1 });
      const trozos = [];
      for (let i = 0; i < texto.length; i += TROZO) trozos.push(texto.slice(i, i + TROZO));
      if (trozos.length === previos.length && trozos.every((t, i) => t === previos[i])) return; // nada cambió
      storage.transactionSync(() => {
        trozos.forEach((t, i) => {
          if (t !== previos[i]) sql.exec('INSERT OR REPLACE INTO estado_trozos (i, datos) VALUES (?, ?)', i, t);
        });
        if (previos.length > trozos.length) sql.exec('DELETE FROM estado_trozos WHERE i >= ?', trozos.length);
      });
      previos = trozos;
    },
    anexar(fila) {
      sql.exec('INSERT OR REPLACE INTO bitacora (n, ts, fila) VALUES (?, ?, ?)', fila.n, fila.ts, JSON.stringify(fila));
    },
  };
}
