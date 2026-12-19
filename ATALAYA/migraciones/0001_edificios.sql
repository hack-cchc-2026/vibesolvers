-- Edificios y departamentos de la inmobiliaria en producción (el mantenedor de /gobernanza).
-- En modo demo no se usan: el demo trabaja con los edificios ficticios de src/datos/demo.ts.
CREATE TABLE IF NOT EXISTS edificios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  direccion TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS departamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  edificio_id INTEGER NOT NULL REFERENCES edificios (id) ON DELETE CASCADE,
  numero INTEGER NOT NULL,
  -- Fecha de entrega (AAAA-MM-DD), para el plazo de garantía; vacía si no se sabe.
  entrega TEXT NOT NULL DEFAULT '',
  UNIQUE (edificio_id, numero)
);
