// El juez de troleo con Claude Sonnet: lee la conversación con cada frase de quien llama y decide
// si es troleo, fuera de tema o normal. El prompt y la lectura están en src/dominio/juez-llamada.ts.
// Corre en segundo plano: la respuesta al celular no espera a Claude.
// Solo corre si existe el secreto ANTHROPIC_API_KEY; sin él, la defensa usa las reglas fijas.

import { leerJuicio, promptJuez, type Juicio } from "../dominio/juez-llamada.ts";
import type { Mensaje } from "../dominio/llamada.ts";
import { pedirClaude } from "./claude-mensajes.ts";
import { claveAnthropic } from "./entorno.ts";

export const MODELO_JUEZ = "claude-sonnet-5-5";

/** Lo máximo que se espera al juez. Pasado el plazo, la frase se revisa con las reglas fijas. */
const PLAZO_JUEZ_MS = 15_000;

/** Lanza un error si Claude no responde o no se entiende el veredicto. */
export async function juzgarConClaude(
  clave: string,
  mensajes: readonly Mensaje[],
  pedir: typeof fetch = fetch,
  plazoMs = PLAZO_JUEZ_MS,
): Promise<Juicio> {
  const { sistema, usuario } = promptJuez(mensajes);
  const texto = await pedirClaude(
    clave,
    {
      model: MODELO_JUEZ,
      // Atención: lo que piensa el modelo cuenta dentro de max_tokens.
      max_tokens: 2000,
      // Motivo: Sonnet piensa antes de decidir. Con esfuerzo bajo, decide en pocos segundos.
      thinking: { type: "adaptive" },
      output_config: { effort: "low" },
      system: sistema,
      messages: [{ role: "user", content: usuario }],
    },
    pedir,
    plazoMs,
  );
  const juicio = leerJuicio(texto);
  if (!juicio) throw new Error("El juez no devolvió un veredicto");
  return juicio;
}

/** El juez si hay ANTHROPIC_API_KEY; si no, null (la defensa usa las reglas fijas). */
export function juezLlamada(env: Env): ((mensajes: readonly Mensaje[]) => Promise<Juicio>) | null {
  const clave = claveAnthropic(env);
  return clave ? (mensajes) => juzgarConClaude(clave, mensajes) : null;
}
