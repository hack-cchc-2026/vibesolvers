// La etiqueta del tipo de costo de una traza: medido, estimado o desconocido (src/dominio/traza.ts).
// Un costo sin medir lo dice en vez de presentarse como medido.

import type { TipoCosto } from "../dominio/traza.ts";

export const ESTILOS_INDICADORES = `
  .tipo-costo { font-size: .78125rem; font-weight: 600; white-space: nowrap; }
  .tipo-costo.medido { color: var(--ok); }
  .tipo-costo.estimado { color: var(--aviso); }
  .tipo-costo.desconocido { color: var(--tinta-2); }
`;

const ETIQUETA_COSTO: Record<TipoCosto, string> = {
  medido: "medido",
  estimado: "estimado",
  desconocido: "desconocido",
};

export function etiquetaCosto(tipo: TipoCosto): string {
  return `<span class="tipo-costo ${tipo}">${ETIQUETA_COSTO[tipo]}</span>`;
}
