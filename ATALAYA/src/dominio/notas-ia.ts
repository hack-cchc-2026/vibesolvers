// El prompt y la lectura de la ficha en vivo (cliente, proyecto, unidad, problema, revisado, urgencia,
// ánimo). El modelo que la saca de la transcripción es Claude (src/transporte/notas-claude.ts).

import { limpiarNotas, type Mensaje, type Notas } from "./llamada.ts";

const INSTRUCCIONES = `Tomas notas de una llamada telefónica de postventa de una inmobiliaria chilena.
Lee la conversación y devuelve SOLO un objeto JSON con estos campos (texto en español):
- cliente: nombre de la persona que llama.
- proyecto: edificio o condominio (por ejemplo "Edificio Mirador Ñuñoa").
- unidad: departamento o casa (por ejemplo "Depto 1204").
- problema: resumen del problema en 4 a 10 palabras, con dónde ocurre.
- revisado: lo que el agente preguntó o le pidió revisar y lo que resultó, en 4 a 14 palabras (por ejemplo "muro que da al baño; no gotea; ventila a diario" o "apretó la llave y dejó de gotear").
- urgencia: "alta" (agua filtrando, sin luz, gas, riesgo, empeora rápido), "media" (humedad, un enchufe, una puerta) o "baja" (estético).
- animo: cómo está la persona en 1 a 3 palabras (por ejemplo "muy molesto", "preocupada", "tranquilo").
Usa "" en todo lo que la persona todavía no haya dicho (si no dijo su nombre, cliente es ""). No inventes datos.`;

export function promptNotas(
  mensajes: Mensaje[],
  actuales: Notas = {},
): { role: string; content: string }[] {
  const conversacion = mensajes
    .slice(-40)
    .map((m) => `${m.fuente === "ai" ? "Agente" : "Cliente"}: ${m.texto}`)
    .join("\n");
  // Motivo: sin las notas actuales, el modelo redacta cada campo distinto en cada frase y la ficha se reescribe sin parar.
  const anteriores = Object.keys(actuales).length
    ? `\n\nNotas actuales: ${JSON.stringify(actuales)}\nCopia cada valor actual tal cual. Cámbialo solo si la persona lo corrigió o dio un dato nuevo que lo cambia.`
    : "";
  return [
    { role: "system", content: INSTRUCCIONES },
    { role: "user", content: conversacion + anteriores },
  ];
}

/** Lee la respuesta del modelo, venga como objeto o como texto con JSON adentro. */
export function leerRespuesta(respuesta: unknown): Notas {
  let valor: unknown = respuesta;
  if (typeof valor === "object" && valor !== null && "response" in valor) valor = valor.response;
  if (typeof valor === "string") {
    const inicio = valor.indexOf("{");
    const fin = valor.lastIndexOf("}");
    if (inicio < 0 || fin <= inicio) return {};
    try {
      valor = JSON.parse(valor.slice(inicio, fin + 1));
    } catch {
      return {};
    }
  }
  return limpiarNotas(valor);
}
