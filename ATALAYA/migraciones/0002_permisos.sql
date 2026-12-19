-- La tabla de permisos que edita la jefatura en /gobernanza. Vacía, rigen los permisos del código
-- (PERMISOS en src/dominio/gobernanza.ts). Cada acción guardada tiene su fila en permisos_acciones
-- (con si pide motivo), y una fila en permisos por cada actor que puede hacerla.
CREATE TABLE IF NOT EXISTS permisos_acciones (
  accion TEXT PRIMARY KEY,
  motivo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS permisos (
  accion TEXT NOT NULL REFERENCES permisos_acciones (accion) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  PRIMARY KEY (accion, actor)
);
