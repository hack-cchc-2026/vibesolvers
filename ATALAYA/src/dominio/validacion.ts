// Validación de los datos que dicta el cliente y transcribe la voz: el teléfono chileno y que la
// unidad exista en el proyecto. Si no calzan, el agente los vuelve a preguntar (ErrorDeDatos).

import type { Catalogo } from "./tipos.ts";

/**
 * Un teléfono chileno normalizado («+56 9 8765 4321», «+56 2 2345 6789»), o null si no lo es:
 * 9 dígitos (celular que empieza con 9, o fijo con su código de área), con o sin el 56 adelante.
 */
export function normalizarTelefono(valor: string): string | null {
  let d = valor.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("56")) d = d.slice(2);
  if (d.length !== 9 || d.startsWith("0") || d.startsWith("1")) return null;
  if (d.startsWith("9") || d.startsWith("2"))
    return `+56 ${d.slice(0, 1)} ${d.slice(1, 5)} ${d.slice(5)}`;
  return `+56 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
}

export const PEDIR_TELEFONO =
  "no parece un teléfono chileno: son 9 dígitos, por ejemplo 9 8765 4321 para un celular. " +
  "Pídelo de nuevo y léelo de vuelta dígito por dígito antes de usarlo.";

/**
 * Si el catálogo trae las unidades del proyecto y el número dicho no está, el texto con el rango
 * válido para volver a preguntar; null si la unidad existe o el proyecto no trae la lista.
 */
export function unidadInexistente(
  catalogo: Pick<Catalogo, "unidades">,
  proyecto: string,
  unidad: string,
): string | null {
  const validas = catalogo.unidades?.[proyecto];
  const numero = Number(unidad.replace(/\D/g, ""));
  if (!validas?.length || validas.includes(numero)) return null;
  const min = Math.min(...validas);
  const max = Math.max(...validas);
  return (
    `En ${proyecto} no existe la unidad ${String(numero)} (las unidades van del ${String(min)} al ${String(max)}). ` +
    "Seguramente se entendió mal: pregunta de nuevo el número del depto o casa y confírmalo dígito por dígito."
  );
}
