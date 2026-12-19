/** Lo que contestó el servidor cuando algo no salió. Su mensaje se muestra tal cual. */
export class ErrorApi extends Error {
  /** Código HTTP, o 0 si no se pudo llegar al servidor. */
  readonly estado: number;
  /** Punto de FALTA.md que lo resuelve, si falta una cuenta o una clave. */
  readonly falta: string | null;

  constructor(mensaje: string, estado: number, falta: string | null = null) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
    this.falta = falta;
  }

  /** Conviene intentarlo de nuevo: la red se cortó o el servidor está ocupado. */
  get pasajero(): boolean {
    return this.estado === 0 || this.estado >= 500 || [408, 425, 429].includes(this.estado);
  }

  get sinAcceso(): boolean {
    return this.estado === 401 || this.estado === 403;
  }
}

async function errorDe(r: Response): Promise<ErrorApi> {
  const cuerpo = (await r.json().catch(() => null)) as { error?: string; falta?: string } | null;
  return new ErrorApi(cuerpo?.error ?? `El servidor respondió ${r.status}`, r.status, cuerpo?.falta ?? null);
}

export interface Pedido {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  datos?: unknown;
  archivo?: { bytes: ArrayBuffer; tipo: string };
  senal?: AbortSignal;
}

/** Pide algo al servidor. Si no sale, siempre lanza un `ErrorApi`. */
export async function pedirCrudo(camino: string, { metodo, datos, archivo, senal }: Pedido = {}): Promise<Response> {
  const conCuerpo = datos !== undefined || archivo;
  let r: Response;
  try {
    r = await fetch(`/api${camino}`, {
      method: metodo ?? (conCuerpo ? 'POST' : 'GET'),
      ...(datos !== undefined && {
        body: JSON.stringify(datos),
        headers: { 'content-type': 'application/json' },
      }),
      ...(archivo && { body: archivo.bytes, headers: { 'content-type': archivo.tipo } }),
      ...(senal && { signal: senal }),
    });
  } catch (e) {
    if (senal?.aborted) throw e;
    throw new ErrorApi('No hay conexión con el servidor', 0);
  }
  if (!r.ok) throw await errorDe(r);
  return r;
}

export async function pedir<T>(camino: string, pedido?: Pedido): Promise<T> {
  const r = await pedirCrudo(camino, pedido);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

/** Lee una respuesta que llega por partes (`data: {…}`), y entrega cada una apenas llega. */
export async function* porPartes<T>(r: Response): AsyncGenerator<T> {
  const lector = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let resto = '';
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return;
    resto += value;
    const bloques = resto.split('\n\n');
    resto = bloques.pop()!;
    for (const bloque of bloques) {
      if (bloque.startsWith('data: ') && bloque !== 'data: [DONE]') yield JSON.parse(bloque.slice(6)) as T;
    }
  }
}
