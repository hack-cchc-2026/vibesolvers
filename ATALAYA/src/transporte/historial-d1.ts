// El historial de llamadas en D1 (binding DB, tabla en migraciones/0004_llamadas.sql).

import type {
  FraseGuardada,
  LlamadaGuardada,
  RepositorioHistorial,
  ResumenLlamada,
} from "../dominio/historial-llamadas.ts";

interface Fila {
  id: string;
  origen: string;
  conversacion_id: string | null;
  inicio: string;
  fin: string | null;
  reclamo_id: string | null;
  prueba: number;
  resumen: string;
  crisis: string | null;
  motivo_corte: string | null;
  actualizado: string;
}

const COLUMNAS =
  "id, origen, conversacion_id, inicio, fin, reclamo_id, prueba, resumen, crisis, motivo_corte, actualizado";

function resumenDe(f: Fila & { frases?: number }): ResumenLlamada {
  return {
    id: f.id,
    origen: f.origen === "elevenlabs" ? "elevenlabs" : "pagina",
    conversacion_id: f.conversacion_id,
    inicio: f.inicio,
    fin: f.fin,
    reclamo_id: f.reclamo_id,
    prueba: f.prueba === 1,
    resumen: f.resumen,
    crisis: f.crisis,
    motivo_corte: f.motivo_corte,
    actualizado: f.actualizado,
    frases: f.frases ?? 0,
  };
}

function llamadaDe(f: Fila & { transcripcion: string }): LlamadaGuardada {
  let transcripcion: FraseGuardada[] = [];
  try {
    const t: unknown = JSON.parse(f.transcripcion);
    if (Array.isArray(t)) transcripcion = t as FraseGuardada[];
  } catch {
    // Una transcripción ilegible queda vacía: la fila sigue a la vista.
  }
  const { frases: _, ...resto } = resumenDe(f);
  return { ...resto, transcripcion };
}

export class HistorialD1 implements RepositorioHistorial {
  private readonly db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async guardar(l: LlamadaGuardada): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO llamadas (${COLUMNAS}, transcripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET origen = excluded.origen, conversacion_id = excluded.conversacion_id,
         inicio = excluded.inicio, fin = excluded.fin, reclamo_id = excluded.reclamo_id, prueba = excluded.prueba,
         resumen = excluded.resumen, crisis = excluded.crisis, motivo_corte = excluded.motivo_corte,
         actualizado = excluded.actualizado, transcripcion = excluded.transcripcion`,
      )
      .bind(
        l.id,
        l.origen,
        l.conversacion_id,
        l.inicio,
        l.fin,
        l.reclamo_id,
        l.prueba ? 1 : 0,
        l.resumen,
        l.crisis,
        l.motivo_corte,
        l.actualizado,
        JSON.stringify(l.transcripcion),
      )
      .run();
  }

  async deId(id: string): Promise<LlamadaGuardada | null> {
    const f = await this.db
      .prepare(`SELECT ${COLUMNAS}, transcripcion FROM llamadas WHERE id = ?`)
      .bind(id)
      .first<Fila & { transcripcion: string }>();
    return f ? llamadaDe(f) : null;
  }

  async porConversacion(conversacionId: string): Promise<LlamadaGuardada | null> {
    const f = await this.db
      .prepare(`SELECT ${COLUMNAS}, transcripcion FROM llamadas WHERE conversacion_id = ? LIMIT 1`)
      .bind(conversacionId)
      .first<Fila & { transcripcion: string }>();
    return f ? llamadaDe(f) : null;
  }

  async ultimas(cuantas: number): Promise<ResumenLlamada[]> {
    const { results } = await this.db
      .prepare(
        `SELECT ${COLUMNAS}, json_array_length(transcripcion) AS frases FROM llamadas ORDER BY inicio DESC LIMIT ?`,
      )
      .bind(cuantas)
      .all<Fila & { frases: number }>();
    return results.map(resumenDe);
  }
}
