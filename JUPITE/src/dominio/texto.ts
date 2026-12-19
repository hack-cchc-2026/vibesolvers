// Cómo se leen los campos que llegan en un JSON (de las tools o de las páginas).

/** El valor como texto; null y undefined son "". */
export function aTexto(valor: unknown): string {
  // Llega de un JSON: texto, número o booleano. Un objeto queda como «[object Object]», que es
  // lo que hacía siempre y no calza con nada.
  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  return String(valor ?? "");
}

/** El valor como texto sin espacios en los bordes, cortado a `max` caracteres. */
export function texto(valor: unknown, max = 500): string {
  return aTexto(valor).trim().slice(0, max);
}

/** Un sí que puede llegar como booleano o como texto («true»). */
export function esVerdadero(valor: unknown): boolean {
  return valor === true || valor === "true";
}
