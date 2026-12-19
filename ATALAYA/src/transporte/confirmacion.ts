// La traza del primer paso de agendar_visita: el intento de llamar al técnico y, si corresponde, la
// empresa a la que se llamó por la garantía y el antecedente del edificio que lleva la ficha.

import type { Consulta } from "../dominio/consultas.ts";
import type { Trazador } from "../dominio/trazador.ts";

export async function trazarConfirmacion(
  trazador: Trazador,
  body: Record<string, unknown>,
  r: { ok: true; consulta: Consulta } | { ok: false; error: string },
): Promise<void> {
  const reintento = await trazador.consulta(body, r, new Date());
  if (!r.ok) return;
  const c = r.consulta;
  // Si va un subcontratista, en la traza queda que se llamó a esa empresa por la garantía de su partida.
  if (c.empresa && !reintento)
    await trazador.evento(
      {
        actor: "agente_ia",
        tipo: "llamada_subcontratista",
        reclamo_id: c.reclamo_id,
        resumen: `Llama a ${c.empresa}, responsable de la partida en garantía, para confirmar la visita`,
        datos: { empresa: c.empresa, tecnico_id: c.tecnico_id, inicio: c.inicio },
      },
      new Date(),
    );
  // Si la ficha lleva un antecedente del edificio, queda en la traza qué regla lo puso.
  if (c.antecedente)
    await trazador.evento(
      {
        actor: "regla",
        tipo: "regla_aplicada",
        reclamo_id: c.reclamo_id,
        regla: c.antecedente.regla,
        resumen: `La ficha del técnico lleva un antecedente de la memoria de patrones: «${c.antecedente.frase}»`,
        datos: { uso: "ficha_tecnico", tecnico_id: c.tecnico_id },
      },
      new Date(),
    );
}
