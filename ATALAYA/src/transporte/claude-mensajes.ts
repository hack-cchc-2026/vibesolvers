// El pedido a la Messages API de Anthropic que comparten la ficha en vivo y el juez de troleo.
// Motivo: fetch directo, igual que src/transporte/vision-claude.ts. El Worker no carga el SDK.

const URL_MENSAJES = "https://api.anthropic.com/v1/messages";

/** El texto de la respuesta de la Messages API, o "" si no trae texto. */
function textoDe(respuesta: unknown): string {
  if (typeof respuesta !== "object" || respuesta === null || !("content" in respuesta)) return "";
  const bloques = respuesta.content;
  if (!Array.isArray(bloques)) return "";
  return bloques
    .map((b: unknown) =>
      typeof b === "object" &&
      b !== null &&
      "type" in b &&
      b.type === "text" &&
      "text" in b &&
      typeof b.text === "string"
        ? b.text
        : "",
    )
    .join("");
}

/**
 * Manda un pedido a Claude y devuelve el texto de la respuesta.
 * Lanza un error si Claude responde con un error HTTP o pasa el plazo.
 */
export async function pedirClaude(
  clave: string,
  cuerpo: Record<string, unknown>,
  pedir: typeof fetch,
  plazoMs: number,
): Promise<string> {
  const r = await pedir(URL_MENSAJES, {
    method: "POST",
    headers: {
      "x-api-key": clave,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(plazoMs),
  });
  if (!r.ok) throw new Error(`Claude respondió HTTP ${String(r.status)}`);
  return textoDe(await r.json());
}
