-- El historial de llamadas: cada llamada con su transcripción completa (src/dominio/historial-llamadas.ts).
-- Una llamada por /llamada se guarda mientras ocurre y al terminar. Una llamada por el widget o
-- el teléfono de ElevenLabs se guarda con el webhook post-llamada. La transcripción tiene datos
-- personales: solo la leen las rutas de operación (/api/*).
CREATE TABLE IF NOT EXISTS llamadas (
  id TEXT PRIMARY KEY,
  origen TEXT NOT NULL CHECK (origen IN ('pagina', 'elevenlabs')),
  conversacion_id TEXT,
  inicio TEXT NOT NULL,
  fin TEXT,
  reclamo_id TEXT,
  prueba INTEGER NOT NULL DEFAULT 0,
  transcripcion TEXT NOT NULL DEFAULT '[]',
  resumen TEXT NOT NULL DEFAULT '',
  crisis TEXT,
  motivo_corte TEXT,
  actualizado TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS llamadas_inicio ON llamadas (inicio DESC);
CREATE INDEX IF NOT EXISTS llamadas_conversacion ON llamadas (conversacion_id);
