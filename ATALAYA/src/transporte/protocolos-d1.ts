// Los protocolos de la llamada en D1 (binding DB, tabla en migraciones/0003_protocolos.sql).
// Una sola fila (id = 1). Sin fila, leer() devuelve null y rigen PROTOCOLOS_INICIALES.

import type { Protocolos, RepositorioProtocolos } from "../dominio/protocolos.ts";

interface Fila {
  responsable: string;
  destino: string;
  cortar: number;
  frases: string;
  avisos_max: number;
}

/** Las frases se guardan como JSON. Un JSON dañado se lee como sin frases propias. */
function frasesDe(texto: string): string[] {
  try {
    const v: unknown = JSON.parse(texto);
    return Array.isArray(v) ? v.filter((f): f is string => typeof f === "string") : [];
  } catch {
    return [];
  }
}

export class ProtocolosD1 implements RepositorioProtocolos {
  private readonly db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async leer(): Promise<Protocolos | null> {
    const f = await this.db
      .prepare(
        "SELECT responsable, destino, cortar, frases, avisos_max FROM protocolos WHERE id = 1",
      )
      .first<Fila>();
    if (!f) return null;
    return {
      responsable: f.responsable,
      destino: f.destino,
      cortar: f.cortar === 1,
      frases: frasesDe(f.frases),
      avisos_max: f.avisos_max,
    };
  }

  /** Reemplaza la única fila: o queda el protocolo nuevo entero o queda el anterior. */
  async guardar(p: Protocolos): Promise<void> {
    await this.db
      .prepare(
        "INSERT OR REPLACE INTO protocolos (id, responsable, destino, cortar, frases, avisos_max) VALUES (1, ?, ?, ?, ?, ?)",
      )
      .bind(p.responsable, p.destino, p.cortar ? 1 : 0, JSON.stringify(p.frases), p.avisos_max)
      .run();
  }
}
