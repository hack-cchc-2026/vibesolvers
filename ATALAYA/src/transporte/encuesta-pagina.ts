// La nota del 1 al 7 que la persona marca con los botones de /llamada al colgar, si no quedó por
// voz. Queda unida a su conversación y a su reclamo, y en la traza.

import { type Encuestas, eventoEncuesta } from "../dominio/encuesta.ts";
import type { Trazador } from "../dominio/trazador.ts";

export async function encuestaDePagina(
  encuestas: Encuestas,
  trazador: Trazador,
  donde: { conversacion: string | null; reclamo: string | null },
  body: Record<string, unknown>,
  ahora: Date,
) {
  if (!donde.conversacion) return { ok: false as const, error: "Falta llamada_id" };
  const r = await encuestas.guardar(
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
  await trazador.traza.registrar(eventoEncuesta(r.encuesta), ahora);
  return { ok: true as const, encuesta: r.encuesta };
}
