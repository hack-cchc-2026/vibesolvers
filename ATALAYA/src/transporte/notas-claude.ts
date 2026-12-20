// La ficha en vivo: Claude saca las notas de la transcripción con cada frase de /llamada.
// El prompt y la lectura están en src/dominio/notas-ia.ts.
// Motivo: Workers AI cortaba al gastar la cuota diaria del plan gratis (error 4006) y la ficha quedaba vacía.
// Solo corre si existe el secreto ANTHROPIC_API_KEY; sin él, la ficha sigue con lo confirmado.

import type { Mensaje, Notas } from "../dominio/llamada.ts";
import { leerRespuesta, promptNotas } from "../dominio/notas-ia.ts";
import { pedirClaude } from "./claude-mensajes.ts";
import { claveAnthropic } from "./entorno.ts";

/** El modelo más rápido de Claude: la ficha se actualiza con cada frase. */
export const MODELO_NOTAS_CLAUDE = "claude-haiku-5-5";

/** Lo máximo que se espera a Claude. Pasado el plazo, la próxima frase vuelve a intentar. */
const PLAZO_NOTAS_CLAUDE_MS = 8_000;

export async function notasConClaude(
  clave: string,
  mensajes: Mensaje[],
  actuales: Notas = {},
  pedir: typeof fetch = fetch,
  plazoMs = PLAZO_NOTAS_CLAUDE_MS,
): Promise<Notas> {
  const [sistema, conversacion] = promptNotas(mensajes, actuales);
  const texto = await pedirClaude(
    clave,
    {
      model: MODELO_NOTAS_CLAUDE,
      max_tokens: 300,
      // Motivo: una extracción corta no necesita pensar, y sin pensar responde antes. Haiku 5.5 rechaza temperature.
      thinking: { type: "disabled" },
      system: sistema?.content ?? "",
      messages: [{ role: "user", content: conversacion?.content ?? "" }],
    },
    pedir,
    plazoMs,
  );
  return leerRespuesta(texto);
}

/** El extractor si hay ANTHROPIC_API_KEY; si no, null (la ficha sigue con lo confirmado). */
export function extractorNotas(
  env: Env,
): ((mensajes: Mensaje[], actuales: Notas) => Promise<Notas>) | null {
  const clave = claveAnthropic(env);
  return clave ? (mensajes, actuales) => notasConClaude(clave, mensajes, actuales) : null;
}
