// La encuesta del 1 al 7 de una llamada: por voz (/tools/registrar-encuesta) o con los botones de
// /llamada al colgar. Cada nota queda unida a su conversación y su reclamo, y entra a la traza.

import { type Encuestas, eventoEncuesta, registrarEncuesta } from "../dominio/encuesta.ts";
import type { LlamadaEnVivo } from "../dominio/llamada.ts";
import { texto } from "../dominio/texto.ts";
import type { RespuestaTool } from "../dominio/tipos.ts";
import type { Traza } from "../dominio/traza.ts";

type Donde = { conversacion: string | null; reclamo: string | null };

export class EncuestasLlamada {
  private readonly encuestas: Encuestas;
  private readonly traza: Traza;
  private readonly vivo: LlamadaEnVivo;
  private readonly donde: (id: string) => Promise<Donde>;

  constructor(
    encuestas: Encuestas,
    traza: Traza,
    vivo: LlamadaEnVivo,
    donde: (id: string) => Promise<Donde>,
  ) {
    this.encuestas = encuestas;
    this.traza = traza;
    this.vivo = vivo;
    this.donde = donde;
  }

  /** /tools/registrar-encuesta: el agente registra la nota del 1 al 7 que dio el cliente. */
  async registrar(body: Record<string, unknown>): Promise<RespuestaTool> {
    const ahora = new Date();
    // Sin conversation_id, la llamada se adivina solo si hay una en curso. Con varias, la nota
    // queda sin llamada antes que en la llamada de otra persona.
    const enCurso = (await this.vivo.todas(ahora)).filter((l) => l.estado !== "terminada");
    const unica = enCurso.length === 1 ? enCurso[0] : undefined;
    const id = texto(body.conversation_id, 100) || (unica?.id ?? "");
    const donde = await this.donde(id);
    const r = await registrarEncuesta(this.encuestas, body, ahora, donde);
    const guardada = donde.conversacion ? await this.encuestas.de(donde.conversacion) : null;
    if (r.registrada === true && guardada)
      await this.traza.registrar(eventoEncuesta(guardada), ahora);
    return r;
  }

  /** /llamada al colgar: si la nota no quedó por voz, la persona la marca con los botones 1–7. */
  async pagina(body: Record<string, unknown>) {
    const ahora = new Date();
    const donde = await this.donde(texto(body.llamada_id, 100));
    if (!donde.conversacion) return { ok: false as const, error: "Falta llamada_id" };
    const r = await this.encuestas.guardar(
      {
        conversacion_id: donde.conversacion,
        reclamo_id: donde.reclamo,
        nota: body.nota,
        comentario: body.comentario,
        canal: "pagina",
      },
      ahora,
    );
    if (!r) return { ok: false as const, error: "La nota debe ser un entero del 1 al 7" };
    await this.traza.registrar(eventoEncuesta(r.encuesta), ahora);
    return { ok: true as const, encuesta: r.encuesta };
  }

  /** La encuesta de una llamada de /llamada, si ya la tiene (por voz o por la página). */
  async de(llamadaId: string) {
    const { conversacion } = await this.donde(llamadaId);
    return { encuesta: conversacion ? await this.encuestas.de(conversacion) : null };
  }
}
