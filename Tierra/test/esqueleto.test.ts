import { expect, test } from 'vitest';

test('el entorno de pruebas trae SQLite', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  const fila = db.prepare(`SELECT json_extract('{"a":1}', '$.a') AS a`).get() as { a: number };
  expect(fila.a).toBe(1);
});
