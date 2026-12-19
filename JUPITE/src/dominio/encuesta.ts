// Encuesta al final de la llamada: «del 1 al 7, ¿qué tan útil te fue esta llamada?». La registra
// el agente con la tool registrar_encuesta o, si no alcanzó, la persona con los botones de /llamada.
// Hay una sola por conversación: registrarla de nuevo la corrige (idempotente). La nota va al
// panel de la constructora junto al reclamo de esa llamada.

import { esVerdadero, texto } from "./texto.ts";
import type { Almacen, RespuestaTool } from "./tipos.ts";
import type { NuevoEvento } from "./traza.ts";

export interface Encuesta {
  id: string;
  /** La conversación (el id de la llamada): la llave de idempotencia. */
  conversacion_id: string;
  reclamo_id: string | null;
  nota: number;
  comentario: string;
  /** Por dónde llegó: la dijo por voz o la marcó en la página al colgar. */
  canal: "voz" | "pagina";
  creado: string;
  actualizado: string;
}

/** La nota como entero de 1 a 7, o null si no lo es («5», 5 y 5.0 sirven; 0, 8 y 4,5 no). */
export function leerNota(valor: unknown): number | null {
  const n = typeof valor === "number" ? valor : Number(texto(valor, 10).replace(",", "."));
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : null;
}

const CLAVE = "encuestas";

export class Encuestas {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Encuesta[]> {
    return (await this.almacen.get<Encuesta[]>(CLAVE)) ?? [];
  }

  async de(conversacionId: string): Promise<Encuesta | null> {
    return (await this.lista()).find((e) => e.conversacion_id === conversacionId) ?? null;
  }

  /**
   * Guarda la nota de una conversación. Si ya tenía, la reemplaza (la última manda) y conserva el
   * id: un reintento de la tool no duplica nada. Devuelve null si la nota no es de 1 a 7.
   */
  async guardar(
    datos: {
      conversacion_id: string;
      reclamo_id: string | null;
      nota: unknown;
      comentario?: unknown;
      canal: Encuesta["canal"];
    },
    ahora: Date,
  ): Promise<{ encuesta: Encuesta; repetida: boolean } | null> {
    const nota = leerNota(datos.nota);
    if (nota === null || !datos.conversacion_id) return null;
    const lista = await this.lista();
    const previa = lista.find((e) => e.conversacion_id === datos.conversacion_id);
    const encuesta: Encuesta = {
      id: previa?.id ?? `ENC-${String(lista.length + 1)}`,
      conversacion_id: datos.conversacion_id,
      reclamo_id: datos.reclamo_id ?? previa?.reclamo_id ?? null,
      nota,
      comentario: texto(datos.comentario, 300) || (previa?.comentario ?? ""),
      canal: datos.canal,
      creado: previa?.creado ?? ahora.toISOString(),
      actualizado: ahora.toISOString(),
    };
    await this.almacen.put(CLAVE, [
      ...lista.filter((e) => e.conversacion_id !== datos.conversacion_id),
      encuesta,
    ]);
    return { encuesta, repetida: Boolean(previa) };
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put(CLAVE, []);
  }
}

/**
 * La tool registrar_encuesta. `conversacion` y `reclamo` ya vienen resueltos por quien llama
 * (el id propio de la llamada y su reclamo, si lo tiene). Si la persona no quiso contestar, no
 * se insiste.
 */
export async function registrarEncuesta(
  encuestas: Encuestas,
  body: Record<string, unknown>,
  ahora: Date,
  { conversacion, reclamo }: { conversacion: string | null; reclamo: string | null },
): Promise<RespuestaTool> {
  if (esVerdadero(body.no_quiso))
    return {
      ok: true,
      registrada: false,
      para_decir: "No pasa nada. Despídete con amabilidad, sin volver a preguntar.",
    };
  if (!conversacion)
    return {
      ok: false,
      error: "Falta el id de la conversación.",
      para_decir: "No se pudo guardar la nota; no importa. Despídete con amabilidad.",
    };
  const r = await encuestas.guardar(
    {
      conversacion_id: conversacion,
      reclamo_id: texto(body.reclamo_id, 40) || reclamo,
      nota: body.nota,
      comentario: body.comentario,
      canal: "voz",
    },
    ahora,
  );
  if (!r)
    return {
      ok: false,
      error: "La nota debe ser un número entero del 1 al 7.",
      para_decir:
        "No entendí la nota. Pregunta una sola vez más: «¿del 1 al 7, qué nota le pones?». " +
        "Si vuelve a no quedar claro o no quiere, no insistas y despídete.",
    };
  return {
    ok: true,
    registrada: true,
    nota: r.encuesta.nota,
    repetida: r.repetida,
    para_decir:
      r.encuesta.nota <= 4
        ? "Quedó registrada. Agradécele la sinceridad en una frase y despídete."
        : "Quedó registrada. Agradécele en una frase y despídete.",
  };
}

/** El evento de la traza: el cliente calificó la llamada (sin el comentario, que puede traer datos personales). */
export function eventoEncuesta(e: Encuesta): NuevoEvento {
  return {
    actor: "cliente",
    tipo: "encuesta",
    reclamo_id: e.reclamo_id,
    conversacion_id: e.conversacion_id,
    resumen: `El cliente calificó la llamada con ${String(e.nota)} de 7 (${e.canal === "voz" ? "por voz" : "en la página al colgar"})`,
    datos: { nota: e.nota, canal: e.canal, con_comentario: Boolean(e.comentario) },
  };
}
