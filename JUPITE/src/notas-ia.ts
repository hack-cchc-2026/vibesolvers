// Saca la ficha del reclamo (cliente, proyecto, unidad, problema, revisado, urgencia, ánimo) de la
// transcripción, con un modelo de Workers AI.

import { limpiarNotas, type Mensaje, type Notas } from "./llamada.ts";

// Elegido comparando modelos de Workers AI con una conversación real: el más rápido
// (~1,5 s) que llenó bien todos los campos sin inventar.
export const MODELO_NOTAS = "@cf/mistralai/mistral-small-3.1-24b-instruct";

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

export function promptNotas(mensajes: Mensaje[]): { role: string; content: string }[] {
  const conversacion = mensajes
    .slice(-40)
    .map((m) => `${m.fuente === "ai" ? "Agente" : "Cliente"}: ${m.texto}`)
    .join("\n");
  return [
    { role: "system", content: INSTRUCCIONES },
    { role: "user", content: conversacion },
  ];
}

/** Lee la respuesta del modelo, venga como objeto o como texto con JSON adentro. */
export function leerRespuesta(respuesta: unknown): Notas {
  let valor: unknown = respuesta;
  if (typeof valor === "object" && valor !== null && "response" in valor)
    valor = (valor as { response: unknown }).response;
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

export async function extraerNotas(ai: Ai, mensajes: Mensaje[]): Promise<Notas> {
  const respuesta = await ai.run(MODELO_NOTAS, {
    // Este modelo no tiene modo JSON; el prompt pide solo JSON y leerRespuesta lo saca del texto.
    messages: promptNotas(mensajes),
    max_tokens: 300,
    temperature: 0.1,
  });
  return leerRespuesta(respuesta);
}
