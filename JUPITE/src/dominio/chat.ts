// El chat estilo WhatsApp de cada actor: el cliente (por reclamo), el técnico, el subcontratista y
// la constructora conversan con postventa por escrito, mandan fotos y reciben documentos (la ficha
// de la visita en Markdown y en vista imprimible). Todo queda en el almacén (el storage del Durable
// Object): un índice, una clave por conversación y una clave por foto.
//
// El asistente del chat es por reglas (src/dominio/asistente-chat.ts): no genera texto con IA ni
// promete nada; lo escrito queda para que lo lea una persona de postventa.

import { type AccionControl, LARGO_TECHO } from "./chat-limites.ts";
import { texto } from "./texto.ts";
import { partesLocales } from "./tiempo.ts";
import { type Almacen, guardarJuntas } from "./tipos.ts";
import type { ValidacionFoto } from "./vision.ts";

const ACTORES_CHAT = ["cliente", "tecnico", "subcontratista", "constructora"] as const;
export type ActorChat = (typeof ACTORES_CHAT)[number];

/** Quién escribe en una conversación: su dueño, la oficina, el asistente por reglas o el sistema. */
export type Autor = "persona" | "postventa" | "asistente" | "sistema";

/** Lo que puede mandar alguien desde una página: el asistente y el sistema los escribe el servidor. */
const AUTORES_DE_PAGINA: readonly Autor[] = ["persona", "postventa"];

const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"] as const;
type TipoFoto = (typeof TIPOS_FOTO)[number];

/**
 * Tope de la foto en base64. Un valor del Durable Object no puede pasar de 128 KiB: el navegador
 * la achica con canvas (máx. 1024 px, JPEG ~0,7) antes de subirla y aquí se rechaza lo que sobre.
 */
export const MAX_FOTO_BASE64 = 100_000;
/**
 * Corte duro al guardar. El largo permitido lo fija la regla `limites_conversacion` y lo exige
 * src/dominio/chat-flujo.ts (rechaza con aviso lo que se pase); esto solo asegura que nunca se
 * guarde texto ilimitado aunque alguien llame a `escribir` directo.
 */
const MAX_TEXTO = LARGO_TECHO;
/** Mensajes que se guardan por conversación (lo más antiguo se descarta; las fotos quedan aparte). */
const MAX_MENSAJES = 200;
/**
 * La conversación entera es un valor del Durable Object (máx. 128 KiB). En caracteres de JSON,
 * con margen para texto de dos bytes por carácter: sobre esto se descarta lo más antiguo.
 */
const MAX_JSON_CONVERSACION = 60_000;

interface FotoAdjunta {
  id: string;
  media_type: TipoFoto;
  /** Tamaño en base64, para mostrar y auditar el tope. */
  bytes_base64: number;
  ancho: number | null;
  alto: number | null;
  /** null mientras se valida; después, el resultado (siempre preliminar, para revisión humana). */
  validacion: ValidacionFoto | null;
}

export interface DocumentoAdjunto {
  tipo: "ficha";
  visita_id: string;
  reclamo_id: string;
  titulo: string;
  /** La ficha en Markdown para descargar y la vista para imprimir o guardar como PDF. */
  markdown: string;
  imprimible: string;
}

/** Un aviso de la salida controlada que llegó a este chat (src/dominio/chat-avisos.ts). */
export interface AvisoEnChat {
  /** El id del mensaje en la bandeja (MSJ-n): un aviso se publica una sola vez. */
  id: string;
  asunto: string;
  /** Por dónde salía o habría salido: SMS, WhatsApp o correo. */
  canal: string;
}

export interface Mensaje {
  id: string;
  n: number;
  hora: string;
  de: Autor;
  tipo: "texto" | "foto" | "documento" | "sistema";
  texto: string;
  foto?: FotoAdjunta;
  documento?: DocumentoAdjunto;
  aviso?: AvisoEnChat;
}

export interface Conversacion {
  id: string;
  actor: ActorChat;
  /** El reclamo (cliente), el id del técnico o subcontratista, o «general» (constructora). */
  ref: string;
  titulo: string;
  reclamo_id: string | null;
  creada: string;
  mensajes: Mensaje[];
  /** Ya se le pidió una foto a la persona (para no repetirlo en cada mensaje). */
  foto_pedida: boolean;
  /** Fotos recibidas en total (el hilo descarta mensajes antiguos; el tope cuenta todas). */
  fotos_recibidas?: number;
  /** Cuándo se anotó por última vez cada tope (src/dominio/chat-limites.ts), para no repetirlo. */
  controles?: Partial<Record<AccionControl, string>>;
}

export interface Resumen {
  id: string;
  actor: ActorChat;
  ref: string;
  titulo: string;
  reclamo_id: string | null;
  ultimo: string;
  hora: string;
  mensajes: number;
}

/** Un error con `status` es un tope (413 largo, 429 ráfaga o fotos); sin él, un dato inválido. */
export type Resultado<T> =
  { ok: true; valor: T } | { ok: false; error: string; status?: 413 | 429 };

const CLAVE_INDICE = "chat:indice";
const CLAVE_CONTADOR = "chat:contador";
/** Las revisiones con el proveedor de visión del día (no se borra al reiniciar el demo). */
const CLAVE_VALIDACIONES = "chat:validaciones_dia";
const clave = (id: string) => `chat:conv:${id}`;
const claveFoto = (id: string) => `chat:foto:${id}`;

/** «cliente:REC-1001», «tecnico:jorge»… null si no calza. */
export function leerIdConversacion(valor: unknown): { actor: ActorChat; ref: string } | null {
  const m = /^([a-z]+):([A-Za-z0-9_-]{1,40})$/.exec(texto(valor, 60));
  const actor = ACTORES_CHAT.find((a) => a === m?.[1]);
  return actor && m?.[2] ? { actor, ref: m[2] } : null;
}

/** Lo que muestra la lista: el último mensaje en una línea. */
function vistaPrevia(m: Mensaje | undefined): string {
  if (!m) return "";
  if (m.tipo === "foto") return m.texto ? `Foto: ${m.texto}` : "Foto";
  if (m.tipo === "documento") return `Documento: ${m.documento?.titulo ?? m.texto}`;
  if (m.aviso) return `${m.aviso.asunto}: ${m.texto}`.slice(0, 120);
  return m.texto.slice(0, 120);
}

/** El base64 sin el prefijo «data:…;base64,», o null si no es base64 válido. */
function limpiarBase64(valor: unknown): string | null {
  const crudo = typeof valor === "string" ? valor.replace(/^data:[^,]*,/, "") : "";
  if (!crudo || !/^[A-Za-z0-9+/]+={0,2}$/.test(crudo) || crudo.length % 4 !== 0) return null;
  return crudo;
}

function medida(valor: unknown): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n <= 10_000 ? n : null;
}

export interface FotoNueva {
  media_type: TipoFoto;
  datos: string;
  ancho: number | null;
  alto: number | null;
}

/** Valida una foto que llega de la página: tipo, base64 y el tope de tamaño. */
export function leerFoto(body: Record<string, unknown>): Resultado<FotoNueva> {
  const tipo = TIPOS_FOTO.find((t) => t === body.media_type);
  if (!tipo) return { ok: false, error: "La foto debe ser JPEG, PNG o WebP" };
  const datos = limpiarBase64(body.datos);
  if (!datos) return { ok: false, error: "La foto no viene en base64 válido" };
  if (datos.length > MAX_FOTO_BASE64)
    return {
      ok: false,
      error: `La foto pesa ${Math.ceil(datos.length / 1000)} KB en base64 y el máximo es ${MAX_FOTO_BASE64 / 1000} KB: achícala antes de subirla`,
    };
  return {
    ok: true,
    valor: { media_type: tipo, datos, ancho: medida(body.ancho), alto: medida(body.alto) },
  };
}

/** Las conversaciones del chat, guardadas en el almacén. */
export class Chats {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Resumen[]> {
    return (await this.almacen.get<Resumen[]>(CLAVE_INDICE)) ?? [];
  }

  async conversacion(id: string): Promise<Conversacion | null> {
    return (await this.almacen.get<Conversacion>(clave(id))) ?? null;
  }

  /** La foto guardada (base64 y tipo), o null. */
  async foto(id: string): Promise<{ media_type: TipoFoto; datos: string } | null> {
    if (!/^F-\d+$/.test(id)) return null;
    return (await this.almacen.get<{ media_type: TipoFoto; datos: string }>(claveFoto(id))) ?? null;
  }

  /** Abre la conversación si no existe; `bienvenida` arma los primeros mensajes del asistente. */
  async abrir(
    datos: { id: string; titulo: string; reclamo_id: string | null },
    ahora: Date,
    bienvenida: () => { textos: string[]; foto_pedida: boolean },
  ): Promise<Resultado<Conversacion>> {
    const leido = leerIdConversacion(datos.id);
    if (!leido) return { ok: false, error: "Conversación inválida" };
    const existente = await this.conversacion(datos.id);
    if (existente) return { ok: true, valor: existente };
    const inicio = bienvenida();
    const conversacion: Conversacion = {
      id: datos.id,
      actor: leido.actor,
      ref: leido.ref,
      titulo: texto(datos.titulo, 120) || datos.id,
      reclamo_id: datos.reclamo_id,
      creada: ahora.toISOString(),
      mensajes: [],
      foto_pedida: inicio.foto_pedida,
    };
    let n = await this.siguiente(inicio.textos.length);
    for (const t of inicio.textos)
      conversacion.mensajes.push(this.mensaje(n++, ahora, "asistente", "texto", t));
    await this.guardar(conversacion);
    return { ok: true, valor: conversacion };
  }

  /** Un mensaje de texto de la persona o de postventa. */
  async escribir(
    id: string,
    de: unknown,
    valor: unknown,
    ahora: Date,
  ): Promise<Resultado<Mensaje>> {
    const autor = AUTORES_DE_PAGINA.find((a) => a === de);
    if (!autor) return { ok: false, error: "Autor inválido" };
    const t = texto(valor, MAX_TEXTO);
    if (!t) return { ok: false, error: "El mensaje está vacío" };
    return this.agregar(id, (n) => this.mensaje(n, ahora, autor, "texto", t));
  }

  /** Un mensaje del asistente por reglas o del sistema (nunca llega desde una página). */
  async anotar(id: string, de: "asistente" | "sistema", t: string, ahora: Date) {
    return this.agregar(id, (n) =>
      this.mensaje(n, ahora, de, de === "sistema" ? "sistema" : "texto", t),
    );
  }

  /** Guarda la foto en su propia clave y deja el mensaje con la validación pendiente. */
  async subirFoto(
    id: string,
    de: unknown,
    foto: FotoNueva,
    pie: unknown,
    ahora: Date,
  ): Promise<Resultado<Mensaje>> {
    const autor = AUTORES_DE_PAGINA.find((a) => a === de);
    if (!autor) return { ok: false, error: "Autor inválido" };
    const conversacion = await this.conversacion(id);
    if (!conversacion) return { ok: false, error: "No existe esa conversación" };
    const n = await this.siguiente(1);
    const fotoId = `F-${String(n)}`;
    await this.almacen.put(claveFoto(fotoId), { media_type: foto.media_type, datos: foto.datos });
    const contar = (c: Conversacion) => {
      c.fotos_recibidas = (c.fotos_recibidas ?? c.mensajes.filter((m) => m.foto).length) + 1;
    };
    return this.agregar(
      id,
      () => ({
        ...this.mensaje(n, ahora, autor, "foto", texto(pie, MAX_TEXTO)),
        foto: {
          id: fotoId,
          media_type: foto.media_type,
          bytes_base64: foto.datos.length,
          ancho: foto.ancho,
          alto: foto.alto,
          validacion: null,
        },
      }),
      contar,
    );
  }

  /** Deja el resultado de la validación en el mensaje de la foto. */
  async validacion(id: string, mensajeId: string, v: ValidacionFoto): Promise<Mensaje | null> {
    const conversacion = await this.conversacion(id);
    const m = conversacion?.mensajes.find((x) => x.id === mensajeId);
    if (!conversacion || !m?.foto) return null;
    m.foto.validacion = v;
    await this.guardar(conversacion);
    return m;
  }

  async marcarFotoPedida(id: string): Promise<void> {
    const conversacion = await this.conversacion(id);
    if (!conversacion || conversacion.foto_pedida) return;
    conversacion.foto_pedida = true;
    await this.guardar(conversacion);
  }

  /** Anota la hora en que se aplicó un tope en la conversación (para avisarlo una vez). */
  async marcarControl(id: string, accion: AccionControl, ahora: Date): Promise<void> {
    const conversacion = await this.conversacion(id);
    if (!conversacion) return;
    conversacion.controles = { ...conversacion.controles, [accion]: ahora.toISOString() };
    await this.guardar(conversacion);
  }

  /**
   * Reserva una revisión con el proveedor de visión para hoy (día de Chile), si queda cupo.
   * Se cuenta antes de llamar: una llamada que falla igual gastó su cupo.
   */
  async reservarValidacion(ahora: Date, max: number): Promise<{ ok: boolean; usadas: number }> {
    const p = partesLocales(ahora);
    const dia = `${String(p.anio)}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
    const guardado = await this.almacen.get<{ dia: string; usadas: number }>(CLAVE_VALIDACIONES);
    const usadas = guardado?.dia === dia ? guardado.usadas : 0;
    if (usadas >= max) return { ok: false, usadas };
    await this.almacen.put(CLAVE_VALIDACIONES, { dia, usadas: usadas + 1 });
    return { ok: true, usadas: usadas + 1 };
  }

  /** Un documento (la ficha de una visita) que postventa manda a la conversación. */
  async documento(id: string, doc: DocumentoAdjunto, ahora: Date): Promise<Resultado<Mensaje>> {
    return this.agregar(id, (n) => ({
      ...this.mensaje(n, ahora, "postventa", "documento", `Ficha de la visita ${doc.visita_id}`),
      documento: doc,
    }));
  }

  /** Un aviso de postventa (visita confirmada, orden, solicitud…) que salió por la bandeja. */
  async aviso(id: string, a: AvisoEnChat, t: string, ahora: Date): Promise<Resultado<Mensaje>> {
    return this.agregar(id, (n) => ({
      ...this.mensaje(n, ahora, "postventa", "texto", texto(t, MAX_TEXTO)),
      aviso: a,
    }));
  }

  /** Borra todo el chat (el reinicio del demo): el índice, las conversaciones y las fotos. */
  async reiniciar(): Promise<void> {
    const claves: string[] = [];
    for (const r of await this.lista()) {
      const c = await this.conversacion(r.id);
      for (const m of c?.mensajes ?? []) if (m.foto) claves.push(claveFoto(m.foto.id));
      claves.push(clave(r.id));
    }
    // El Durable Object escribe hasta 128 claves por put: se borra por tandas.
    for (let i = 0; i < claves.length; i += 100)
      await guardarJuntas(
        this.almacen,
        Object.fromEntries(claves.slice(i, i + 100).map((k) => [k, null])),
      );
    await guardarJuntas(this.almacen, { [CLAVE_INDICE]: [], [CLAVE_CONTADOR]: 0 });
  }

  private mensaje(n: number, ahora: Date, de: Autor, tipo: Mensaje["tipo"], t: string): Mensaje {
    return { id: `M-${String(n)}`, n, hora: ahora.toISOString(), de, tipo, texto: t };
  }

  /** Reserva `cuantos` números correlativos (mensajes y fotos comparten el contador). */
  private async siguiente(cuantos: number): Promise<number> {
    const actual = (await this.almacen.get<number>(CLAVE_CONTADOR)) ?? 0;
    await this.almacen.put(CLAVE_CONTADOR, actual + cuantos);
    return actual + 1;
  }

  private async agregar(
    id: string,
    armar: (n: number) => Mensaje,
    alAgregar?: (c: Conversacion) => void,
  ): Promise<Resultado<Mensaje>> {
    const conversacion = await this.conversacion(id);
    if (!conversacion) return { ok: false, error: "No existe esa conversación" };
    const m = armar(await this.siguiente(1));
    alAgregar?.(conversacion);
    conversacion.mensajes.push(m);
    if (conversacion.mensajes.length > MAX_MENSAJES)
      conversacion.mensajes = conversacion.mensajes.slice(-MAX_MENSAJES);
    // Que la conversación siga cabiendo en un valor del Durable Object.
    while (
      conversacion.mensajes.length > 1 &&
      JSON.stringify(conversacion).length > MAX_JSON_CONVERSACION
    )
      conversacion.mensajes.shift();
    await this.guardar(conversacion);
    return { ok: true, valor: m };
  }

  private async guardar(c: Conversacion): Promise<void> {
    const ultimo = c.mensajes.at(-1);
    const resumen: Resumen = {
      id: c.id,
      actor: c.actor,
      ref: c.ref,
      titulo: c.titulo,
      reclamo_id: c.reclamo_id,
      ultimo: vistaPrevia(ultimo),
      hora: ultimo?.hora ?? c.creada,
      mensajes: c.mensajes.length,
    };
    const indice = (await this.lista()).filter((r) => r.id !== c.id);
    // Lo más reciente primero, como en WhatsApp.
    await guardarJuntas(this.almacen, { [clave(c.id)]: c, [CLAVE_INDICE]: [resumen, ...indice] });
  }
}
