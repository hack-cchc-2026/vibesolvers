/**
 * Un modelo con respuestas escritas, solo para las pruebas. Reemplaza la red y nada más: el SDK, la
 * transmisión y el arnés son los de verdad.
 */

export interface Paso {
  texto?: string;
  usar?: { nombre: string; entrada: unknown }[];
  /** Respuesta con esquema. */
  json?: unknown;
  /** Bloques tal cual, para los casos raros. */
  bloques?: Record<string, unknown>[];
  fin?: string;
  negativa?: string;
  modelo?: string;
  uso?: { entrada?: number; salida?: number; cacheLeida?: number; cacheEscrita?: number };
  intentos?: Record<string, unknown>[];
  /** Responde con un error HTTP. */
  estado?: number;
  mensaje?: string;
  demoraMs?: number;
}

export interface Pedido {
  cuerpo: any;
  cabeceras: Headers;
  url: string;
}

type Guion = Paso | ((pedido: Pedido) => Paso);

const evento = (datos: { type: string }) => `event: ${datos.type}\ndata: ${JSON.stringify(datos)}\n\n`;

function bloquesDe(paso: Paso, n: number): Record<string, unknown>[] {
  if (paso.bloques) return paso.bloques;
  const texto = paso.json === undefined ? paso.texto : JSON.stringify(paso.json);
  return [
    ...(texto ? [{ type: 'text', text: texto }] : []),
    ...(paso.usar ?? []).map((u, i) => ({
      type: 'tool_use',
      id: `toolu_${n}_${i}`,
      name: u.nombre,
      input: u.entrada,
    })),
  ];
}

/** Parte un texto en trozos, como llega de verdad. */
const trozos = (texto: string) => texto.match(/[\s\S]{1,12}/g) ?? [];

function transmitir(paso: Paso, n: number, modelo: string): string {
  const { entrada = 100, salida = 20, cacheLeida = 0, cacheEscrita = 0 } = paso.uso ?? {};
  const bloques = bloquesDe(paso, n);
  const uso = {
    input_tokens: entrada,
    output_tokens: 1,
    cache_read_input_tokens: cacheLeida,
    cache_creation_input_tokens: cacheEscrita,
  };
  const partes = [
    evento({
      type: 'message_start',
      message: {
        id: `msg_${n}`,
        type: 'message',
        role: 'assistant',
        model: paso.modelo ?? modelo,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: uso,
      },
    } as { type: string }),
  ];
  bloques.forEach((b, index) => {
    const vacio =
      b.type === 'text' ? { ...b, text: '' } : b.type === 'tool_use' ? { ...b, input: {} } : b;
    partes.push(evento({ type: 'content_block_start', index, content_block: vacio } as any));
    if (b.type === 'text') {
      for (const text of trozos(b.text as string)) {
        partes.push(
          evento({ type: 'content_block_delta', index, delta: { type: 'text_delta', text } } as any),
        );
      }
    }
    if (b.type === 'tool_use') {
      for (const partial_json of trozos(JSON.stringify(b.input))) {
        const delta = { type: 'input_json_delta', partial_json };
        partes.push(evento({ type: 'content_block_delta', index, delta } as any));
      }
    }
    partes.push(evento({ type: 'content_block_stop', index } as any));
  });
  const stop_reason =
    paso.fin ?? (paso.negativa ? 'refusal' : bloques.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn');
  partes.push(
    evento({
      type: 'message_delta',
      delta: {
        stop_reason,
        stop_sequence: null,
        stop_details: paso.negativa ? { type: 'refusal', category: paso.negativa } : null,
      },
      usage: { output_tokens: salida, ...(paso.intentos && { iterations: paso.intentos }) },
    } as any),
    evento({ type: 'message_stop' }),
  );
  return partes.join('');
}

export function modeloDePrueba(...guion: Guion[]) {
  const pedidos: Pedido[] = [];
  const responder: typeof fetch = async (url, init) => {
    const pedido = {
      url: String(url),
      cuerpo: JSON.parse(String(init?.body)),
      cabeceras: new Headers(init?.headers as HeadersInit),
    };
    pedidos.push(pedido);
    const siguiente = guion.shift() ?? { estado: 400, mensaje: 'no quedan respuestas escritas' };
    const paso = typeof siguiente === 'function' ? siguiente(pedido) : siguiente;
    if (paso.demoraMs) {
      await new Promise<void>((seguir, cortar) => {
        const espera = setTimeout(seguir, paso.demoraMs);
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(espera);
          cortar(new DOMException('cortado', 'AbortError'));
        });
      });
    }
    if (paso.estado) {
      return Response.json(
        { type: 'error', error: { type: 'api_error', message: paso.mensaje ?? 'falla de prueba' } },
        { status: paso.estado, headers: { 'retry-after-ms': '1' } },
      );
    }
    return new Response(transmitir(paso, pedidos.length, pedido.cuerpo.model), {
      headers: { 'content-type': 'text/event-stream' },
    });
  };
  return {
    fetch: responder,
    pedidos,
    agregar: (...pasos: Guion[]) => void guion.push(...pasos),
    /** Respuestas escritas que nadie pidió. */
    sobrantes: () => guion.length,
  };
}
