import type {
  Acceso,
  Accion,
  Aviso,
  Captura,
  Caso,
  Compromiso,
  Contraparte,
  Cuadro,
  Decision,
  Desenlace,
  Enlace,
  Envio,
  Estimacion,
  Evento,
  Evidencia,
  Expediente,
  FilaCosto,
  Hallazgo,
  Inspeccion,
  Medicion,
  Mensaje,
  Persona,
  Planta,
  Proyecto,
  PuntoPlan,
  PuntoRevision,
  Tarea,
  Tramo,
  Turno,
  Unidad,
} from '../dominio/tipos.ts';
import type { Sql, Valor } from './sql.ts';

export interface Tablas {
  proyecto: Proyecto;
  personas: Persona;
  contrapartes: Contraparte;
  plantas: Planta;
  unidades: Unidad;
  puntos: PuntoRevision;
  costos: FilaCosto;
  inspecciones: Inspeccion;
  plan: PuntoPlan;
  mediciones: Medicion;
  capturas: Captura;
  cuadros: Cuadro;
  tramos: Tramo;
  turnos: Turno;
  acciones: Accion;
  hallazgos: Hallazgo;
  evidencias: Evidencia;
  estimaciones: Estimacion;
  expedientes: Expediente;
  envios: Envio;
  mensajes: Mensaje;
  compromisos: Compromiso;
  decisiones: Decision;
  desenlaces: Desenlace;
  enlaces: Enlace;
  accesos: Acceso;
  avisos: Aviso;
  tareas: Tarea;
}

export type NombreTabla = keyof Tablas;
type Campo<T extends NombreTabla> =
  | (keyof Tablas[T] & string)
  | (Tablas[T] extends { caso: Caso } ? `caso.${keyof Caso}` : never);

/** Campos por los que se busca en cada tabla. Cada uno lleva un índice. */
const INDICES: { [T in NombreTabla]: Campo<T>[] } = {
  proyecto: [],
  personas: ['correo'],
  contrapartes: [],
  plantas: [],
  unidades: [],
  puntos: [],
  costos: [],
  inspecciones: ['unidad', 'estado'],
  plan: ['inspeccion'],
  mediciones: ['inspeccion', 'hallazgo'],
  capturas: ['inspeccion', 'hallazgo'],
  cuadros: ['inspeccion'],
  tramos: ['inspeccion'],
  turnos: ['inspeccion'],
  acciones: ['inspeccion'],
  hallazgos: ['unidad', 'inspeccion', 'estado'],
  evidencias: ['hallazgo'],
  estimaciones: ['hallazgo'],
  expedientes: ['unidad', 'inspeccion'],
  envios: ['expediente', 'codigo', 'contraparte'],
  mensajes: ['envio', 'externo'],
  compromisos: ['hallazgo', 'envio', 'unidad'],
  decisiones: ['agente', 'caso.inspeccion', 'caso.hallazgo', 'caso.envio', 'caso.mensaje'],
  desenlaces: ['hallazgo', 'mensaje', 'decision'],
  enlaces: [],
  accesos: ['recurso'],
  avisos: [],
  tareas: ['estado'],
};

export const NOMBRES_TABLAS = Object.keys(INDICES) as NombreTabla[];

/** Súbela al cambiar los índices: los que falten se crean al abrir. */
const VERSION_ESQUEMA = 3;

export type Filtro<T extends NombreTabla> = {
  [C in Campo<T>]?: Valor | boolean | readonly (string | number)[];
};

export interface Opciones<T extends NombreTabla> {
  orden?: Campo<T>;
  descendente?: boolean;
  limite?: number;
}

export class NoExiste extends Error {
  readonly tabla: string;
  constructor(tabla: string, id: string) {
    super(`No existe ${id} en ${tabla}`);
    this.name = 'NoExiste';
    this.tabla = tabla;
  }
}

/**
 * Todo el estado de un proyecto. Cada fila es un JSON con su identificador, y toda escritura deja
 * un evento con el antes y el después: las tablas se pueden rehacer desde ahí (plan, I4).
 */
export class Almacen {
  readonly #sql: Sql;
  readonly #reloj: () => Date;
  readonly #observadores = new Set<(evento: Evento) => void>();
  #pendientes: Evento[] = [];
  #nivel = 0;

  constructor(sql: Sql, reloj: () => Date = () => new Date()) {
    this.#sql = sql;
    this.#reloj = reloj;
    this.#preparar();
  }

  #preparar() {
    this.#sql.todo('CREATE TABLE IF NOT EXISTS meta (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)');
    const [version] = this.#sql.todo<{ valor: string }>(
      "SELECT valor FROM meta WHERE clave = 'esquema'",
    );
    if (Number(version?.valor) === VERSION_ESQUEMA) return;
    this.#sql.transaccion(() => {
      for (const tabla of NOMBRES_TABLAS) {
        this.#sql.todo(
          `CREATE TABLE IF NOT EXISTS ${tabla} (id TEXT PRIMARY KEY, json TEXT NOT NULL)`,
        );
        for (const campo of INDICES[tabla]) {
          this.#sql.todo(
            `CREATE INDEX IF NOT EXISTS i_${tabla}_${campo.replace('.', '_')} ON ${tabla} (json_extract(json, '$.${campo}'))`,
          );
        }
      }
      this.#sql.todo(
        `CREATE TABLE IF NOT EXISTS eventos (
          n INTEGER PRIMARY KEY AUTOINCREMENT, cuando TEXT NOT NULL, quien TEXT NOT NULL,
          tabla TEXT NOT NULL, id TEXT NOT NULL, que TEXT NOT NULL, antes TEXT, despues TEXT)`,
      );
      this.#sql.todo('CREATE INDEX IF NOT EXISTS i_eventos_fila ON eventos (tabla, id)');
      this.#sql.todo(
        'CREATE TABLE IF NOT EXISTS contadores (prefijo TEXT PRIMARY KEY, n INTEGER NOT NULL)',
      );
      this.#sql.todo(
        `CREATE TABLE IF NOT EXISTS operaciones (
          clave TEXT PRIMARY KEY, respuesta TEXT NOT NULL, cuando TEXT NOT NULL)`,
      );
      this.#sql.todo(
        "INSERT OR REPLACE INTO meta (clave, valor) VALUES ('esquema', ?)",
        String(VERSION_ESQUEMA),
      );
    });
  }

  ahora(): Date {
    return this.#reloj();
  }

  leer<T extends NombreTabla>(tabla: T, id: string): Tablas[T] | null {
    const [fila] = this.#sql.todo<{ json: string }>(`SELECT json FROM ${tabla} WHERE id = ?`, id);
    return fila ? (JSON.parse(fila.json) as Tablas[T]) : null;
  }

  /** Como `leer`, para cuando no encontrarlo es un error. */
  exigir<T extends NombreTabla>(tabla: T, id: string): Tablas[T] {
    const fila = this.leer(tabla, id);
    if (!fila) throw new NoExiste(tabla, id);
    return fila;
  }

  #donde<T extends NombreTabla>(filtro: Filtro<T>): { sql: string; valores: Valor[] } {
    const partes: string[] = [];
    const valores: Valor[] = [];
    for (const [campo, valor] of Object.entries(filtro) as [string, Filtro<T>[Campo<T>]][]) {
      if (valor === undefined) continue;
      const expresion = `json_extract(json, '$.${campo}')`;
      if (valor === null) {
        partes.push(`${expresion} IS NULL`);
      } else if (Array.isArray(valor)) {
        if (valor.length === 0) {
          partes.push('0');
        } else {
          partes.push(`${expresion} IN (${valor.map(() => '?').join(', ')})`);
          valores.push(...valor);
        }
      } else {
        partes.push(`${expresion} = ?`);
        valores.push(typeof valor === 'boolean' ? Number(valor) : (valor as Valor));
      }
    }
    return { sql: partes.length ? ` WHERE ${partes.join(' AND ')}` : '', valores };
  }

  buscar<T extends NombreTabla>(
    tabla: T,
    filtro: Filtro<T> = {},
    { orden, descendente = false, limite }: Opciones<T> = {},
  ): Tablas[T][] {
    const donde = this.#donde(filtro);
    const sentido = descendente ? 'DESC' : 'ASC';
    const por = orden ? `json_extract(json, '$.${orden}') ${sentido}, ` : '';
    const tope = limite === undefined ? '' : ` LIMIT ${Math.max(0, Math.floor(limite))}`;
    return this.#sql
      .todo<{ json: string }>(
        `SELECT json FROM ${tabla}${donde.sql} ORDER BY ${por}rowid ${sentido}${tope}`,
        ...donde.valores,
      )
      .map((f) => JSON.parse(f.json) as Tablas[T]);
  }

  uno<T extends NombreTabla>(tabla: T, filtro: Filtro<T>, opciones: Opciones<T> = {}) {
    return this.buscar(tabla, filtro, { ...opciones, limite: 1 })[0] ?? null;
  }

  contar<T extends NombreTabla>(tabla: T, filtro: Filtro<T> = {}): number {
    const donde = this.#donde(filtro);
    const [fila] = this.#sql.todo<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${tabla}${donde.sql}`,
      ...donde.valores,
    );
    return fila?.n ?? 0;
  }

  /** Crea o reemplaza una fila. Si nada cambió, no escribe ni deja evento. */
  guardar<T extends NombreTabla>(tabla: T, fila: Tablas[T], quien: string, que: string): Tablas[T] {
    const antes = this.leer(tabla, fila.id);
    const json = JSON.stringify(fila);
    if (antes && JSON.stringify(antes) === json) return fila;
    this.transaccion(() => {
      this.#sql.todo(
        `INSERT INTO ${tabla} (id, json) VALUES (?, ?)
         ON CONFLICT (id) DO UPDATE SET json = excluded.json`,
        fila.id,
        json,
      );
      this.#anotar(tabla, fila.id, quien, que, antes, fila);
    });
    return fila;
  }

  cambiar<T extends NombreTabla>(
    tabla: T,
    id: string,
    cambios: Partial<Tablas[T]>,
    quien: string,
    que: string,
  ): Tablas[T] {
    return this.guardar(tabla, { ...this.exigir(tabla, id), ...cambios, id }, quien, que);
  }

  borrar<T extends NombreTabla>(tabla: T, id: string, quien: string, que: string): void {
    const antes = this.exigir(tabla, id);
    this.transaccion(() => {
      this.#sql.todo(`DELETE FROM ${tabla} WHERE id = ?`, id);
      this.#anotar(tabla, id, quien, que, antes, null);
    });
  }

  #anotar(tabla: string, id: string, quien: string, que: string, antes: unknown, despues: unknown) {
    const cuando = this.#reloj().toISOString();
    const [fila] = this.#sql.todo<{ n: number }>(
      `INSERT INTO eventos (cuando, quien, tabla, id, que, antes, despues)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING n`,
      cuando,
      quien,
      tabla,
      id,
      que,
      antes === null ? null : JSON.stringify(antes),
      despues === null ? null : JSON.stringify(despues),
    );
    this.#pendientes.push({ n: fila!.n, cuando, quien, tabla, id, que, antes, despues });
  }

  /** Todo o nada. Lo que se observa desde fuera ocurre solo si la transacción terminó bien. */
  transaccion<R>(f: () => R): R {
    const desde = this.#pendientes.length;
    this.#nivel++;
    try {
      return this.#sql.transaccion(f);
    } catch (e) {
      this.#pendientes.length = desde;
      throw e;
    } finally {
      this.#nivel--;
      if (this.#nivel === 0 && this.#pendientes.length > 0) {
        const listos = this.#pendientes;
        this.#pendientes = [];
        for (const evento of listos) for (const avisar of this.#observadores) avisar(evento);
      }
    }
  }

  observar(avisar: (evento: Evento) => void): () => void {
    this.#observadores.add(avisar);
    return () => this.#observadores.delete(avisar);
  }

  /** Identificadores legibles y correlativos: HAL-0001, HAL-0002… */
  siguienteId(prefijo: string, ancho = 4): string {
    const [fila] = this.#sql.todo<{ n: number }>(
      `INSERT INTO contadores (prefijo, n) VALUES (?, 1)
       ON CONFLICT (prefijo) DO UPDATE SET n = n + 1 RETURNING n`,
      prefijo,
    );
    return `${prefijo}-${String(fila!.n).padStart(ancho, '0')}`;
  }

  /** Deja el contador después de los identificadores que ya venían en los datos cargados. */
  contarDesde(prefijo: string, n: number): void {
    this.#sql.todo(
      `INSERT INTO contadores (prefijo, n) VALUES (?, ?)
       ON CONFLICT (prefijo) DO UPDATE SET n = MAX(n, excluded.n)`,
      prefijo,
      n,
    );
  }

  /**
   * Corre `f` una sola vez por clave; si la operación se repite, devuelve lo mismo que la primera
   * vez. El celular reintenta lo que no sabe si llegó, y eso no puede crear dos hallazgos.
   */
  unaVez<R>(clave: string, f: () => R): R {
    const [previa] = this.#sql.todo<{ respuesta: string }>(
      'SELECT respuesta FROM operaciones WHERE clave = ?',
      clave,
    );
    if (previa) return JSON.parse(previa.respuesta) as R;
    return this.transaccion(() => {
      const respuesta = f();
      this.#sql.todo(
        'INSERT INTO operaciones (clave, respuesta, cuando) VALUES (?, ?, ?)',
        clave,
        JSON.stringify(respuesta ?? null),
        this.#reloj().toISOString(),
      );
      return respuesta;
    });
  }

  eventos(
    filtro: { tabla?: string; id?: string; que?: string[]; desde?: number; limite?: number } = {},
  ): Evento[] {
    const partes: string[] = ['n > ?'];
    const valores: Valor[] = [filtro.desde ?? 0];
    if (filtro.tabla) {
      partes.push('tabla = ?');
      valores.push(filtro.tabla);
    }
    if (filtro.id) {
      partes.push('id = ?');
      valores.push(filtro.id);
    }
    if (filtro.que) {
      partes.push(`que IN (${filtro.que.map(() => '?').join(', ')})`);
      valores.push(...filtro.que);
    }
    const tope = filtro.limite ? ` LIMIT ${Math.floor(filtro.limite)}` : '';
    return this.#sql
      .todo<Record<'n' | 'cuando' | 'quien' | 'tabla' | 'id' | 'que' | 'antes' | 'despues', string>>(
        `SELECT * FROM eventos WHERE ${partes.join(' AND ')} ORDER BY n${tope}`,
        ...valores,
      )
      .map((f) => ({
        n: Number(f.n),
        cuando: f.cuando,
        quien: f.quien,
        tabla: f.tabla,
        id: f.id,
        que: f.que,
        antes: f.antes ? JSON.parse(f.antes) : null,
        despues: f.despues ? JSON.parse(f.despues) : null,
      }));
  }

  /**
   * Borra todo, también la historia. Solo lo usa el reinicio de la demo. Los números siguen donde
   * iban: un celular puede tener guardada la visita INS-0001 anterior, y no es la misma.
   */
  vaciar(): void {
    this.#sql.transaccion(() => {
      for (const tabla of [...NOMBRES_TABLAS, 'eventos', 'operaciones']) {
        this.#sql.todo(`DELETE FROM ${tabla}`);
      }
    });
  }
}

/**
 * Lo que un caso de uso necesita de un almacén. Lo cumplen este y el que lleva el celular en memoria
 * (`memoria.ts`), para que las mismas reglas corran con y sin señal.
 */
export type AlmacenBase = Pick<
  Almacen,
  'ahora' | 'leer' | 'exigir' | 'buscar' | 'uno' | 'contar' | 'guardar' | 'cambiar' | 'transaccion' | 'siguienteId' | 'unaVez'
>;

/** Rehace las tablas a partir de los eventos. */
export function reconstruir(eventos: Evento[]): Map<string, Map<string, unknown>> {
  const tablas = new Map<string, Map<string, unknown>>();
  for (const e of eventos) {
    const tabla = tablas.get(e.tabla) ?? new Map<string, unknown>();
    if (e.despues === null) tabla.delete(e.id);
    else tabla.set(e.id, e.despues);
    tablas.set(e.tabla, tabla);
  }
  return tablas;
}
