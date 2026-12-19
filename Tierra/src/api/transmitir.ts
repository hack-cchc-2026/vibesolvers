import type { Contestado } from '../casos/turno.ts';

/**
 * Manda la respuesta del Guía a medida que sale. Si quien escucha se va a la mitad, el turno termina
 * igual: lo que el agente registró no puede quedar a medias.
 */

interface Formato {
  trozo(texto: string): string;
  final(r: Contestado): string;
  error(mensaje: string): string;
}

const linea = (datos: unknown) => `data: ${JSON.stringify(datos)}\n\n`;

/** Para nuestra propia aplicación. */
export const FORMATO_APP: Formato = {
  trozo: (texto) => linea({ texto }),
  final: (r) => linea({ fin: true, ...r }),
  error: (error) => linea({ fin: true, texto: '', turno: '', falta: null, fallo: true, error }),
};

/** El que espera el servicio de voz: el de las respuestas de chat de OpenAI. */
export function formatoVoz(id: string, ahora: Date): Formato {
  const trozo = (delta: Record<string, unknown>, finish_reason: string | null = null) =>
    linea({
      id,
      object: 'chat.completion.chunk',
      created: Math.floor(ahora.getTime() / 1000),
      model: 'tierra-guia',
      choices: [{ index: 0, delta, finish_reason }],
    });
  const fin = `${trozo({}, 'stop')}data: [DONE]\n\n`;
  return {
    trozo: (content) => trozo({ content }),
    final: () => fin,
    error: (mensaje) => `${trozo({ content: mensaje })}${fin}`,
  };
}

const CABECERAS = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-store',
  // Que ningún intermediario junte los trozos antes de entregarlos.
  'x-accel-buffering': 'no',
};

export function transmitir(
  formato: Formato,
  correr: (decir: (trozo: string) => void) => Promise<Contestado>,
  enFondo: (trabajo: Promise<unknown>) => void,
  alFallar: (e: unknown) => string,
): Response {
  const codificar = new TextEncoder();
  let oyendo = true;
  const cuerpo = new ReadableStream<Uint8Array>({
    start(control) {
      const mandar = (texto: string) => {
        if (!oyendo) return;
        try {
          control.enqueue(codificar.encode(texto));
        } catch {
          oyendo = false;
        }
      };
      enFondo(
        correr((trozo) => mandar(formato.trozo(trozo)))
          .then((r) => mandar(formato.final(r)))
          .catch((e) => mandar(formato.error(alFallar(e))))
          .finally(() => {
            if (oyendo) control.close();
            oyendo = false;
          }),
      );
    },
    cancel() {
      oyendo = false;
    },
  });
  return new Response(cuerpo, { headers: CABECERAS });
}
