import * as z from 'zod';
import { abrir, alAzar, iguales } from '../acceso/firmas.ts';
import type { Mundo } from './puerta.ts';
import { fallo, leerJson, respuestaDeError } from './ruta.ts';
import { formatoVoz } from './transmitir.ts';

/**
 * Por aquí entra el servicio de voz. Para él somos un modelo de chat cualquiera: manda la
 * conversación y espera la respuesta por partes. De todo eso se usa solo lo último que dijo el
 * inspector; el resto de la historia es la nuestra.
 */

const contenido = z.union([
  z.string(),
  z
    .array(z.object({ text: z.string().optional() }).loose())
    .transform((partes) => partes.map((x) => x.text ?? '').join('')),
  z.null().transform(() => ''),
]);

const pedido = z.object({
  messages: z.array(z.object({ role: z.string(), content: contenido.default('') }).loose()).min(1),
  tools: z
    .array(z.object({ function: z.object({ name: z.string() }).loose().optional() }).loose())
    .nullish(),
  elevenlabs_extra_body: z.object({ codigo: z.string(), conversacion: z.string().max(64) }).loose(),
});

/** El servicio pregunta de nuevo cuando hay silencio. Nadie habló: no se contesta nada. */
function callar(puedeOmitir: boolean, ahora: Date): Response {
  const { trozo, final } = formatoVoz(`tierra-${alAzar()}`, ahora);
  const cierre = final({ texto: '', turno: '', falta: null, fallo: false });
  if (!puedeOmitir) return new Response(trozo(' ') + cierre, { headers: { 'content-type': 'text/event-stream' } });
  const llamada = {
    index: 0,
    id: `omitir_${alAzar()}`,
    type: 'function',
    function: { name: 'skip_turn', arguments: '{"reason":"La persona está trabajando"}' },
  };
  const partes = [
    { delta: { role: 'assistant', tool_calls: [llamada] }, finish_reason: null },
    { delta: {}, finish_reason: 'tool_calls' },
  ].map(
    (choice) =>
      `data: ${JSON.stringify({
        id: llamada.id,
        object: 'chat.completion.chunk',
        created: Math.floor(ahora.getTime() / 1000),
        model: 'tierra-guia',
        choices: [{ index: 0, ...choice }],
      })}\n\n`,
  );
  return new Response(`${partes.join('')}data: [DONE]\n\n`, {
    headers: { 'content-type': 'text/event-stream' },
  });
}

/** Cabecera en que el servicio manda su identificador. La configura `npm run voz:crear`. */
const CONVERSACION = 'x-tierra-conversacion';

export async function atenderVoz(peticion: Request, m: Mundo): Promise<Response> {
  try {
    if (peticion.method !== 'POST') return fallo(405, 'Se esperaba POST');
    const credencial = peticion.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
    if (!m.secretoVoz || !iguales(credencial, m.secretoVoz)) {
      return fallo(401, 'Falta la clave del servicio de voz');
    }
    const { messages, tools, elevenlabs_extra_body: nuestro } = await leerJson(peticion, pedido);
    const visita = await abrir(m.secreto, 'voz', nuestro.codigo, m.ahora());
    if (!visita) return fallo(401, 'El código de la visita no sirve o ya venció');
    const ultimo = messages.at(-1)!;
    if (ultimo.role !== 'user' || !/[\p{L}\p{N}]/u.test(ultimo.content)) {
      return callar(tools?.some((t) => t.function?.name === 'skip_turn') ?? false, m.ahora());
    }
    const n = messages.filter((x) => x.role === 'user').length;
    // Con el identificador del servicio se le puede pedir después lo que costó.
    const suya = peticion.headers.get(CONVERSACION) ?? '';
    return await m.proyecto(visita.proyecto).conversar(visita, {
      texto: ultimo.content.slice(0, 4000),
      conversacion: /^conv_\w{1,80}$/.test(suya) ? suya : nuestro.conversacion,
      clave: `${nuestro.conversacion}:${n}:${ultimo.content.slice(0, 120)}`,
    });
  } catch (e) {
    return respuestaDeError(e);
  }
}
