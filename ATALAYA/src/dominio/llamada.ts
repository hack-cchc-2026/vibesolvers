// Las llamadas en vivo. Cada celular (/llamada) manda cada frase de su conversación.
// La agenda muestra cada llamada con la ficha que llena la IA. Hay varias llamadas a la vez.
// El id de la llamada es el conversation_id de la traza.
// Con ese id, la agenda une cada llamada a su reclamo.

import type { AccionLlamada, EstadoControl } from "./control-llamada.ts";
import type { Crisis } from "./crisis.ts";
import { texto } from "./texto.ts";
import type { Almacen } from "./tipos.ts";

type Fuente = "ai" | "user";

export interface Mensaje {
  fuente: Fuente;
  texto: string;
  t: string;
}

export const CAMPOS_NOTAS = [
  "cliente",
  "proyecto",
  "unidad",
  "problema",
  "revisado",
  "urgencia",
  "animo",
] as const;
export type CampoNota = (typeof CAMPOS_NOTAS)[number];
export type Notas = Partial<Record<CampoNota, string>>;

export interface Llamada {
  id: string;
  estado: "sonando" | "en_curso" | "terminada";
  inicio: string; // cuando contestó (o cuando empezó a sonar, hasta que conteste)
  fin: string | null;
  prueba: boolean;
  mensajes: Mensaje[];
  notas: Notas;
  notasBasadasEn: number; // cuántos mensajes había cuando se sacaron las notas
  /** Cuándo falló (o no respondió) la IA de las notas por última vez; null si la última vez anduvo. */
  notasFallaron?: string | null;
  /** El número del último evento que llegó del celular: uno repetido (un reintento) se ignora. */
  ultimoN?: number;
  /** El protocolo de crisis que se activó en esta llamada (src/dominio/crisis.ts). */
  crisis?: Crisis | null;
  /** Lo que lleva contado la defensa contra loops (src/dominio/control-llamada.ts). */
  control?: EstadoControl;
  /** Por qué el servidor cortó la llamada, si la cortó. */
  corte?: string | null;
  /**
   * Lo último que el servidor le pidió a /llamada. Un reintento de la misma frase recibe esto.
   * Motivo: la frase repetida no vuelve a pasar por los protocolos.
   */
  ultimoControl?: AccionLlamada | null;
  /**
   * Un aviso o corte del juez de troleo que el celular todavía no recibió.
   * Motivo: el juez decide en segundo plano. El aviso va en la próxima respuesta o consulta.
   */
  pendiente?: AccionLlamada | null;
  /** El último evento que llegó del navegador (frase, silencio, conexión). */
  ultimaActividad?: string;
}

const MAX_MENSAJES = 200;
const MAX_TEXTO = 1000;

// Lo que los modelos ponen a veces cuando no saben un dato (incluidas las etiquetas del prompt).
const VACIOS = new Set([
  "",
  "-",
  "—",
  "null",
  "undefined",
  "desconocido",
  "no especificado",
  "no dijo",
  "n/a",
  "ninguno",
  "cliente",
  "el cliente",
  "agente",
]);

/** Deja solo los campos conocidos, como texto corto; descarta los vacíos. */
export function limpiarNotas(crudo: unknown): Notas {
  const notas: Notas = {};
  if (typeof crudo !== "object" || crudo === null) return notas;
  const datos = crudo as Record<string, unknown>;
  for (const campo of CAMPOS_NOTAS) {
    const valor = typeof datos[campo] === "string" ? texto(datos[campo], 140) : "";
    if (!VACIOS.has(valor.toLowerCase())) notas[campo] = valor;
  }
  if (notas.urgencia) {
    const u = notas.urgencia.toLowerCase();
    notas.urgencia = u.includes("alta") ? "alta" : u.includes("baja") ? "baja" : "media";
  }
  return notas;
}

function raices(valor: string): Set<string> {
  return new Set(
    valor
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9ñ]+/)
      .filter((p) => p.length > 3)
      .map((p) => p.slice(0, 5)),
  );
}

/** Si dos valores dicen casi lo mismo: la mitad de las raíces de palabra en común. */
function mismaIdea(a: string, b: string): boolean {
  // Atención: un número distinto es un dato distinto. «Depto 1104» y «Depto 802» no son lo mismo.
  const numeros = (v: string) => (v.match(/\d+/g) ?? []).sort().join(" ");
  if (numeros(a) !== numeros(b)) return false;
  const A = raices(a);
  const B = raices(b);
  if (!A.size || !B.size) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const comunes = [...A].filter((p) => B.has(p)).length;
  return comunes / Math.min(A.size, B.size) >= 0.5;
}

/**
 * Junta las notas nuevas con las anteriores. Un campo que el modelo solo redactó de otra forma
 * queda como estaba.
 * Motivo: /agenda escribe con el cursor cada campo que cambia. Una nueva redacción de lo mismo
 * no es un dato nuevo.
 * Atención: la urgencia sí cambia siempre. Es una de tres palabras, no una redacción.
 */
export function fusionarNotas(antes: Notas, nuevas: Notas): Notas {
  const juntas: Notas = { ...antes };
  for (const [campo, valor] of Object.entries(nuevas) as [keyof Notas, string][]) {
    const previo = antes[campo];
    if (campo !== "urgencia" && previo && mismaIdea(previo, valor)) continue;
    juntas[campo] = valor;
  }
  return juntas;
}

export type Resultado =
  | {
      ok: true;
      llamada: Llamada;
      extraer: boolean;
      control?: AccionLlamada | null;
      /** La frase ya había llegado: es un reintento del navegador. */
      repetido?: boolean;
      /** Una frase nueva de quien llama que el juez de troleo tiene que revisar. */
      juzgar?: Mensaje;
    }
  | { ok: false; error: string };

/** Cuánto sigue a la vista una llamada terminada, y cuántas se guardan como máximo. */
const VIGENCIA_TERMINADA_MS = 10 * 60_000;
/**
 * Una llamada sin eventos del navegador en 3 minutos se da por terminada (se cerró la pestaña
 * sin colgar).
 * Motivo: con la página abierta, el navegador avisa cada 25 s de silencio. ElevenLabs corta a
 * los 75 s sin que la persona hable. Así ninguna llamada queda «en curso» por horas.
 */
const SIN_SENAL_MS = 3 * 60_000;

/** La llamada como se ve a esta hora: sin señal hace rato, queda terminada. */
function vista(l: Llamada, t: number): Llamada {
  if (l.estado === "terminada") return l;
  const ultima = l.ultimaActividad ?? l.mensajes.at(-1)?.t ?? l.inicio;
  if (t - Date.parse(ultima) < SIN_SENAL_MS) return l;
  return { ...l, estado: "terminada", fin: ultima, corte: l.corte ?? "sin señal del navegador" };
}
const MAX_LLAMADAS = 12;

type Mapa = Record<string, Llamada>;

const porInicio = (a: Llamada, b: Llamada) => a.inicio.localeCompare(b.inicio);

/**
 * Las llamadas en vivo, guardadas en un mapa por id. Cada una tiene su conversación y su ficha.
 * Motivo: con una sola clave, una llamada nueva borra la llamada en curso.
 * Una llamada terminada queda a la vista 10 minutos. Después se poda.
 */
export class LlamadaEnVivo {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  private async mapa(): Promise<Mapa> {
    const mapa = await this.almacen.get<Mapa>("llamadas");
    if (mapa) return mapa;
    // Antes se guardaba una sola llamada en «llamada»: se lee como el mapa de una.
    const vieja = await this.almacen.get<Llamada | null>("llamada");
    return vieja ? { [vieja.id]: vieja } : {};
  }

  /** Guarda una llamada y poda las que ya no sirven (terminadas viejas y vivas abandonadas). */
  private async guardar(llamada: Llamada, ahora: Date): Promise<void> {
    const mapa = { ...(await this.mapa()), [llamada.id]: llamada };
    const t = ahora.getTime();
    const vigentes = Object.values(mapa)
      .map((l) => (l.id === llamada.id ? l : vista(l, t)))
      .filter(
        (l) =>
          l.estado !== "terminada" ||
          t - Date.parse(l.fin ?? l.inicio) < VIGENCIA_TERMINADA_MS ||
          l.id === llamada.id,
      );
    // Si son demasiadas, se van primero las terminadas más antiguas.
    const orden = vigentes.sort(
      (a, b) =>
        Number(a.estado !== "terminada") - Number(b.estado !== "terminada") || porInicio(a, b),
    );
    const quedan = orden.slice(Math.max(0, orden.length - MAX_LLAMADAS));
    await this.almacen.put("llamadas", Object.fromEntries(quedan.map((l) => [l.id, l])));
    await this.almacen.put("llamada", null);
  }

  /**
   * Todas las llamadas a la vista: las vivas y las terminadas recientes, por hora de inicio.
   * Con `ahora`, una llamada sin señal hace 3 minutos se ve terminada.
   */
  async todas(ahora?: Date): Promise<Llamada[]> {
    const todas = Object.values(await this.mapa()).sort(porInicio);
    return ahora ? todas.map((l) => vista(l, ahora.getTime())) : todas;
  }

  async deId(id: string): Promise<Llamada | null> {
    return (await this.mapa())[id] ?? null;
  }

  /**
   * La llamada viva más reciente. Sin llamadas vivas, la última que hubo.
   * Atención: con varias llamadas a la vez, usa deId(id). actual() da solo la más reciente.
   */
  async actual(): Promise<Llamada | null> {
    const todas = await this.todas();
    return todas.findLast((l) => l.estado !== "terminada") ?? todas.at(-1) ?? null;
  }

  async evento(body: Record<string, unknown>, ahora: Date): Promise<Resultado> {
    const id = texto(body.llamada_id, 64);
    const tipo = texto(body.tipo, 20);
    if (!id) return { ok: false, error: "Falta llamada_id" };

    if (tipo === "inicio") {
      // Un «inicio» repetido (el celular reintentó) no borra la llamada que ya empezó.
      const ya = await this.deId(id);
      if (ya) return { ok: true, llamada: ya, extraer: false };
      const llamada: Llamada = {
        id,
        estado: "sonando",
        inicio: ahora.toISOString(),
        fin: null,
        prueba: body.prueba === true,
        mensajes: [],
        notas: {},
        notasBasadasEn: 0,
      };
      await this.guardar(llamada, ahora);
      return { ok: true, llamada, extraer: false };
    }

    const llamada = await this.deId(id);
    if (!llamada) return { ok: false, error: "No es una llamada en curso" };
    llamada.ultimaActividad = ahora.toISOString();

    // El navegador avisa que nadie habla hace 25 s: AgendaDO lo pasa por la defensa de silencio.
    if (tipo === "silencio") {
      if (llamada.estado === "terminada") return { ok: false, error: "La llamada ya terminó" };
      await this.guardar(llamada, ahora);
      return { ok: true, llamada, extraer: false };
    }

    if (tipo === "conectada") {
      if (llamada.estado === "sonando") {
        llamada.estado = "en_curso";
        llamada.inicio = ahora.toISOString();
        await this.guardar(llamada, ahora);
      }
      return { ok: true, llamada, extraer: false };
    }

    if (tipo === "mensaje") {
      if (llamada.estado === "terminada") return { ok: false, error: "La llamada ya terminó" };
      const fuente: Fuente = body.fuente === "user" ? "user" : "ai";
      const t = texto(body.texto, MAX_TEXTO);
      if (!t) return { ok: false, error: "Mensaje vacío" };
      const n = typeof body.n === "number" ? body.n : null;
      if (n !== null && n <= (llamada.ultimoN ?? 0))
        return { ok: true, llamada, extraer: false, repetido: true };
      if (n !== null) llamada.ultimoN = n;
      if (llamada.estado === "sonando") {
        llamada.estado = "en_curso";
        llamada.inicio = ahora.toISOString();
      }
      llamada.mensajes = [...llamada.mensajes, { fuente, texto: t, t: ahora.toISOString() }].slice(
        -MAX_MENSAJES,
      );
      await this.guardar(llamada, ahora);
      return { ok: true, llamada, extraer: true };
    }

    if (tipo === "fin") {
      if (llamada.estado !== "terminada") {
        llamada.estado = "terminada";
        llamada.fin = ahora.toISOString();
        await this.guardar(llamada, ahora);
      }
      return { ok: true, llamada, extraer: false };
    }

    return { ok: false, error: `Evento desconocido: ${tipo}` };
  }

  /**
   * Guarda las notas que sacó la IA. Si llegan desordenadas, gana la que leyó más
   * mensajes; un campo que la IA dejó vacío conserva lo que ya se sabía.
   */
  async guardarNotas(
    id: string,
    basadoEn: number,
    notas: Notas,
    ahora = new Date(),
  ): Promise<boolean> {
    const llamada = await this.deId(id);
    if (!llamada || basadoEn <= llamada.notasBasadasEn) return false;
    llamada.notas = fusionarNotas(llamada.notas, notas);
    llamada.notasBasadasEn = basadoEn;
    llamada.notasFallaron = null;
    await this.guardar(llamada, ahora);
    return true;
  }

  /** La IA de las notas falló: la ficha lo muestra y se queda con lo confirmado en las tools. */
  async notasFallaron(id: string, ahora: Date): Promise<void> {
    const llamada = await this.deId(id);
    if (!llamada) return;
    llamada.notasFallaron = ahora.toISOString();
    await this.guardar(llamada, ahora);
  }

  /** Anota en la llamada la crisis, el conteo de la defensa contra loops o el corte. */
  async marcar(
    id: string,
    cambios: Partial<Pick<Llamada, "crisis" | "control" | "corte" | "ultimoControl" | "pendiente">>,
    ahora: Date,
  ): Promise<void> {
    const llamada = await this.deId(id);
    if (llamada) await this.guardar({ ...llamada, ...cambios }, ahora);
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put("llamadas", {});
    await this.almacen.put("llamada", null);
  }
}
