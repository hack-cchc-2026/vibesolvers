// Reintentos de las llamadas al Durable Object. Si el DO se reinicia (un deploy a mitad de la
// llamada, o Cloudflare lo mueve), la llamada RPC en curso falla con un error marcado
// `retryable`; se reintenta con un stub nuevo, como recomienda Cloudflare. Reintentar es seguro
// porque las tools son idempotentes (ver docs/robustez.md).

interface Opciones {
  intentos?: number;
  esperaMs?: number;
  esperar?: (ms: number) => Promise<void>;
  alReintentar?: (e: unknown, intento: number) => void;
}

const dormir = (ms: number) =>
  new Promise<void>((r) => {
    setTimeout(r, ms);
  });

/** Cloudflare marca `retryable` los errores transitorios del DO; `overloaded` no se reintenta. */
export function esReintentable(e: unknown): boolean {
  if (typeof e !== "object" || e === null) return false;
  return Reflect.get(e, "retryable") === true && Reflect.get(e, "overloaded") !== true;
}

/** Corre `fn` y la repite (con espera creciente) mientras falle con un error reintentable. */
export async function conReintentos<T>(fn: () => Promise<T>, opciones: Opciones = {}): Promise<T> {
  const { intentos = 3, esperaMs = 150, esperar = dormir, alReintentar } = opciones;
  for (let intento = 1; ; intento++) {
    try {
      return await fn();
    } catch (e) {
      if (intento >= intentos || !esReintentable(e)) throw e;
      alReintentar?.(e, intento);
      await esperar(esperaMs * 2 ** (intento - 1));
    }
  }
}

/**
 * Un stub del Durable Object cuyos métodos se reintentan solos; después de un error se crea un
 * stub nuevo (uno que ya falló puede quedar roto).
 */
export function stubConReintentos<T extends object>(crear: () => T, opciones: Opciones = {}): T {
  let stub = crear();
  const manejador: ProxyHandler<T> = {
    get(_destino, prop) {
      // Que nadie lo confunda con una promesa (await stub).
      if (prop === "then") return undefined;
      return (...args: unknown[]) =>
        conReintentos(
          () => {
            const metodo: unknown = Reflect.get(stub, prop);
            if (typeof metodo !== "function") throw new Error(`El DO no tiene ${String(prop)}`);
            return Promise.resolve(Reflect.apply(metodo, stub, args) as unknown);
          },
          {
            ...opciones,
            alReintentar: (e, intento) => {
              stub = crear();
              opciones.alReintentar?.(e, intento);
            },
          },
        );
    },
  };
  return new Proxy(stub, manejador);
}
