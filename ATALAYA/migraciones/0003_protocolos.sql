-- Los protocolos de la llamada que configura la jefatura en /gobernanza: el de crisis (a quién se
-- avisa, si se corta la llamada, frases propias) y la defensa contra loops (avisos antes de
-- cortar). Una sola fila (id = 1). Vacía, rigen PROTOCOLOS_INICIALES (src/dominio/protocolos.ts).
CREATE TABLE IF NOT EXISTS protocolos (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  responsable TEXT NOT NULL,
  destino TEXT NOT NULL DEFAULT '',
  cortar INTEGER NOT NULL DEFAULT 1,
  frases TEXT NOT NULL DEFAULT '[]',
  avisos_max INTEGER NOT NULL DEFAULT 2
);
