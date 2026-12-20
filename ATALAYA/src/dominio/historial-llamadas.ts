// El historial de llamadas: cada llamada queda guardada con su transcripción completa en D1.
// Una llamada por /llamada se guarda con cada frase y al colgar; el DO la poda 10 minutos después.
// Una llamada que entra directo a ElevenLabs (por teléfono) se guarda con el webhook post-llamada.
// Motivo: la llamada es el registro del caso. Sin historial, una llamada que no llegó a reclamo
// no deja rastro, y la jefatura no puede revisar qué pasó.
// Atención: la transcripción tiene datos personales. Solo la leen las rutas de operación (/api/*),
// que van detrás de Cloudflare Access cuando está configurado.

import type { Llamada, LlamadaEnVivo } from "./llamada.ts";
import type { PostLlamada } from "./postllamada.ts";
import type { NuevoEvento } from "./traza.ts";

export interface FraseGuardada {
  fuente: "cliente" | "agente";
  texto: string;
  /** La hora de la frase (ISO), o los segundos desde el inicio si ElevenLabs no da la hora. */
  t: string;
}

export interface LlamadaGuardada {
  /** El id de /llamada, o el id de ElevenLabs si la llamada no pasó por /llamada. */
  id: string;
  origen: "pagina" | "elevenlabs";
  /** El id de ElevenLabs, si se conoce: une la fila con el webhook post-llamada. */
  conversacion_id: string | null;
  inicio: string;
  fin: string | null;
  reclamo_id: string | null;
  prueba: boolean;
  transcripcion: FraseGuardada[];
  resumen: string;
  crisis: string | null;
  motivo_corte: string | null;
  actualizado: string;
}

/** Una fila de la lista: sin la transcripción, con cuántas frases tiene. */
export type ResumenLlamada = Omit<LlamadaGuardada, "transcripcion"> & { frases: number };

export interface RepositorioHistorial {
  /** Inserta o reemplaza por id. */
  guardar(l: LlamadaGuardada): Promise<void>;
  deId(id: string): Promise<LlamadaGuardada | null>;
  porConversacion(conversacionId: string): Promise<LlamadaGuardada | null>;
  ultimas(cuantas: number): Promise<ResumenLlamada[]>;
}

/** Lo que la traza sabe de una conversación (src/dominio/traza.ts). */
export interface VinculosLlamada {
  propia(conversacionId: string): Promise<string>;
  aliasDe(propia: string): Promise<string | null>;
  reclamoDeConversacion(conversacionId: string): Promise<string | null>;
}

/**
 * Una llamada en vivo puede traer `crisis` y `corte` (los protocolos de la llamada).
 * Se leen como texto corto sin depender de su forma exacta.
 */
type ConProtocolos = Llamada & { crisis?: unknown; corte?: unknown };

function textoProtocolo(v: unknown): string | null {
  if (typeof v === "string") return v.slice(0, 300) || null;
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const partes = [o.tipo, o.motivo, o.frase].filter((x) => typeof x === "string" && x);
  return partes.length ? partes.join(": ").slice(0, 300) : "sí";
}

/** Lo que /llamada sabe de una llamada, en curso o terminada. */
function desdeLlamadaEnVivo(
  l: ConProtocolos,
  conversacion_id: string | null,
  reclamo_id: string | null,
  ahora: Date,
): LlamadaGuardada {
  return {
    id: l.id,
    origen: "pagina",
    conversacion_id,
    inicio: l.inicio,
    fin: l.estado === "terminada" ? (l.fin ?? ahora.toISOString()) : null,
    reclamo_id,
    prueba: l.prueba,
    transcripcion: l.mensajes.map((m) => ({
      fuente: m.fuente === "user" ? "cliente" : "agente",
      texto: m.texto,
      t: m.t,
    })),
    resumen: "",
    crisis: textoProtocolo(l.crisis),
    motivo_corte: textoProtocolo(l.corte),
    actualizado: ahora.toISOString(),
  };
}

/** Lo que trae el webhook post-llamada de ElevenLabs. */
function desdePostLlamada(d: PostLlamada, crisis: string | null, ahora: Date): LlamadaGuardada {
  const inicio = d.inicio ?? new Date(ahora.getTime() - d.duracion_s * 1000).toISOString();
  return {
    id: d.conversacion_id,
    origen: "elevenlabs",
    conversacion_id: d.conversacion_id,
    inicio,
    fin: new Date(Date.parse(inicio) + d.duracion_s * 1000).toISOString(),
    reclamo_id: d.reclamos.at(-1) ?? null,
    prueba: false,
    transcripcion: d.turnos.map((t) => ({
      fuente: t.rol,
      texto: t.texto,
      t: t.segundo === undefined ? "" : `${String(t.segundo)} s`,
    })),
    resumen: d.resumen,
    crisis,
    motivo_corte: null,
    actualizado: ahora.toISOString(),
  };
}

/**
 * Guarda las llamadas en el repositorio. Cada método devuelve el error como texto en vez de
 * lanzarlo.
 * Motivo: si D1 falla, la llamada sigue igual. El error queda en la traza (AgendaDO lo anota).
 */
export class HistorialLlamadas {
  private readonly repo: RepositorioHistorial;
  private readonly vinculos: VinculosLlamada;

  constructor(repo: RepositorioHistorial, vinculos: VinculosLlamada) {
    this.repo = repo;
    this.vinculos = vinculos;
  }

  /**
   * Guarda la llamada de /llamada con la transcripción hasta ahora y su reclamo.
   * Motivo: se guarda con cada frase y al terminar. Una pestaña cerrada sin «fin» no pierde la
   * conversación.
   */
  async guardarEnVivo(l: Llamada, ahora: Date): Promise<string | null> {
    return this.sinRomper(async () => {
      const previa = await this.repo.deId(l.id);
      const nueva = desdeLlamadaEnVivo(
        l,
        (await this.vinculos.aliasDe(l.id)) ?? previa?.conversacion_id ?? null,
        await this.vinculos.reclamoDeConversacion(l.id),
        ahora,
      );
      // Si el webhook llegó antes, su resumen se conserva.
      await this.repo.guardar({
        ...nueva,
        resumen: previa?.resumen ?? "",
        crisis: nueva.crisis ?? previa?.crisis ?? null,
        motivo_corte: nueva.motivo_corte ?? previa?.motivo_corte ?? null,
      });
    });
  }

  /**
   * El webhook post-llamada. Si la llamada pasó por /llamada, completa esa fila con el id de
   * ElevenLabs y el resumen. Si no (widget o teléfono), guarda la transcripción de ElevenLabs.
   * `crisis` es la crisis de esa conversación, si el protocolo se activó.
   */
  async alRecibirPostLlamada(
    d: PostLlamada,
    ahora: Date,
    crisis: string | null = null,
  ): Promise<string | null> {
    return this.sinRomper(async () => {
      const propia = await this.vinculos.propia(d.conversacion_id);
      const previa =
        (propia !== d.conversacion_id ? await this.repo.deId(propia) : null) ??
        (await this.repo.porConversacion(d.conversacion_id));
      if (previa && previa.origen === "pagina") {
        await this.repo.guardar({
          ...previa,
          conversacion_id: d.conversacion_id,
          resumen: d.resumen || previa.resumen,
          reclamo_id: previa.reclamo_id ?? d.reclamos.at(-1) ?? null,
          crisis: previa.crisis ?? crisis,
          actualizado: ahora.toISOString(),
        });
        return;
      }
      const nueva = desdePostLlamada(d, crisis, ahora);
      const reclamo =
        nueva.reclamo_id ?? (await this.vinculos.reclamoDeConversacion(d.conversacion_id));
      await this.repo.guardar({ ...nueva, reclamo_id: reclamo });
    });
  }

  async ultimas(cuantas: number): Promise<ResumenLlamada[]> {
    return this.repo.ultimas(cuantas);
  }

  async deId(id: string): Promise<LlamadaGuardada | null> {
    return this.repo.deId(id);
  }

  private async sinRomper(f: () => Promise<void>): Promise<string | null> {
    try {
      await f();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  }
}

type EstadoConversacion = Llamada["estado"];

/** Una conversación de la lista de /conversaciones: viva (del DO) o guardada (de D1). */
export interface FilaConversacion extends ResumenLlamada {
  estado: EstadoConversacion;
}

/** Una conversación con su transcripción, para el panel de /conversaciones. */
export interface Conversacion extends LlamadaGuardada {
  estado: EstadoConversacion;
}

export interface DepsConversaciones {
  historial: HistorialLlamadas;
  vivo: LlamadaEnVivo;
  /** El reclamo de una llamada en vivo (la traza lo une por la conversación). */
  reclamoDe: (llamadaId: string) => Promise<string | null>;
  /** Donde queda anotado que D1 falló. */
  trazador: { evento(nuevo: NuevoEvento, ahora: Date): Promise<unknown> };
}

/**
 * Todas las conversaciones: las vivas del DO y las guardadas en D1, sin repetir por id.
 * Motivo: una llamada en curso se lee del DO, al día. Una terminada se lee de D1, aunque el DO
 * ya la haya podado.
 */
export class Conversaciones {
  private readonly d: DepsConversaciones;

  constructor(d: DepsConversaciones) {
    this.d = d;
  }

  /**
   * Llega un evento de /llamada (mensaje o fin): guarda la llamada en D1.
   * Atención: relee la llamada en vivo, que pudo cambiar después del evento (crisis, corte).
   */
  async guardar(l: Llamada, ahora: Date): Promise<void> {
    const actual = (await this.d.vivo.deId(l.id)) ?? l;
    const error = await this.d.historial.guardarEnVivo(actual, ahora);
    if (error) await this.anotarError(error);
  }

  /** El webhook post-llamada de ElevenLabs. */
  async postLlamada(
    datos: PostLlamada,
    ahora: Date,
    protocolo?: { revisarTranscripcion(d: PostLlamada, ahora: Date): Promise<string | null> },
  ): Promise<void> {
    // La crisis de la transcripción va primero: su alerta no espera a D1.
    const crisis = protocolo ? await protocolo.revisarTranscripcion(datos, ahora) : null;
    const error = await this.d.historial.alRecibirPostLlamada(datos, ahora, crisis);
    if (error) await this.anotarError(error);
  }

  /** GET /api/historial: con id, una conversación; sin id, la lista. */
  async ver(id: string | null, ahora: Date) {
    return id ? { conversacion: await this.una(id, ahora) } : { llamadas: await this.lista(ahora) };
  }

  async lista(ahora: Date, cuantas = 30): Promise<FilaConversacion[]> {
    const vivas = await Promise.all(
      (await this.d.vivo.todas(ahora)).map(async (l) => this.deVivo(l, ahora)),
    );
    const ids = new Set(vivas.map((v) => v.id));
    let guardadas: ResumenLlamada[] = [];
    try {
      guardadas = await this.d.historial.ultimas(cuantas);
    } catch (e) {
      await this.anotarError(e instanceof Error ? e.message : String(e));
    }
    const filas: FilaConversacion[] = [
      ...vivas.map(({ transcripcion, ...v }) => ({ ...v, frases: transcripcion.length })),
      ...guardadas
        .filter((g) => !ids.has(g.id))
        .map((g) => ({ ...g, estado: "terminada" as const })),
    ];
    return filas.sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, cuantas);
  }

  /** Una conversación: del DO si sigue viva; si no, de D1. */
  async una(id: string, ahora: Date): Promise<Conversacion | null> {
    const viva = (await this.d.vivo.todas(ahora)).find((l) => l.id === id) ?? null;
    if (viva && viva.estado !== "terminada") return this.deVivo(viva, ahora);
    const guardada = await this.d.historial.deId(id);
    if (guardada) return { ...guardada, estado: "terminada" };
    return viva ? this.deVivo(viva, ahora) : null;
  }

  private async anotarError(error: string): Promise<void> {
    await this.d.trazador.evento(
      { actor: "sistema", tipo: "error", resumen: `Llamada sin guardar en D1: ${error}` },
      new Date(),
    );
  }

  private async deVivo(l: Llamada, ahora: Date): Promise<Conversacion> {
    return {
      ...desdeLlamadaEnVivo(l, null, await this.d.reclamoDe(l.id), ahora),
      estado: l.estado,
    };
  }
}
