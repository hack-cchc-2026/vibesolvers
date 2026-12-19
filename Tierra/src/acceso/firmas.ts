/**
 * Enlaces y sesiones: un contenido corto con vencimiento, firmado con HMAC-SHA256. El contenido se
 * puede leer pero no cambiar, y solo sirve para lo que dice su tipo.
 */

interface Contenidos {
  /** Enlace al correo para entrar. De un solo uso. `fundar` crea al primer administrador. */
  ingreso: { id: string; correo: string; fundar?: { proyecto: string; nombre: string } };
  sesion: { correo: string };
  /** Enlace de una inspección, para quien no tiene cuenta. */
  inspector: { proyecto: string; inspeccion: string; enlace: string };
  /** Lo que queda en el celular después de abrir ese enlace. */
  celular: { proyecto: string; inspeccion: string; enlace: string; dispositivo: string };
  contraparte: { proyecto: string; envio: string; enlace: string };
  /** Identifica la inspección en cada turno que manda el servicio de voz. */
  voz: { proyecto: string; inspeccion: string; quien: string };
}

export type TipoFirma = keyof Contenidos;
export type Firmado<T extends TipoFirma> = Contenidos[T] & { vence: string };

const codificar = new TextEncoder();

const aBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');

function deBase64(texto: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[\w-]+$/.test(texto)) return null;
  try {
    return Uint8Array.from(atob(texto.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    );
  } catch {
    return null;
  }
}

function llave(secreto: string, uso: 'sign' | 'verify') {
  if (!secreto || secreto.length < 32) {
    throw new Error('Falta SECRETO_FIRMA, o tiene menos de 32 caracteres');
  }
  return crypto.subtle.importKey(
    'raw',
    codificar.encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [uso],
  );
}

export async function firmar<T extends TipoFirma>(
  secreto: string,
  tipo: T,
  contenido: Contenidos[T],
  vence: Date,
): Promise<string> {
  const cuerpo = aBase64(
    codificar.encode(JSON.stringify({ t: tipo, v: vence.toISOString(), c: contenido })),
  );
  const firma = await crypto.subtle.sign(
    'HMAC',
    await llave(secreto, 'sign'),
    codificar.encode(cuerpo),
  );
  return `${cuerpo}.${aBase64(new Uint8Array(firma))}`;
}

/** El contenido, o `null` si la firma no es nuestra, es de otro tipo o ya venció. */
export async function abrir<T extends TipoFirma>(
  secreto: string,
  tipo: T,
  texto: string | null | undefined,
  ahora: Date = new Date(),
): Promise<Firmado<T> | null> {
  const [cuerpo, firma, sobra] = (texto ?? '').split('.');
  const bytes = firma && deBase64(firma);
  const datos = cuerpo && deBase64(cuerpo);
  if (!cuerpo || !bytes || !datos || sobra !== undefined) return null;
  const valida = await crypto.subtle.verify(
    'HMAC',
    await llave(secreto, 'verify'),
    bytes,
    codificar.encode(cuerpo),
  );
  if (!valida) return null;
  const { t, v, c } = JSON.parse(new TextDecoder().decode(datos));
  if (t !== tipo || !(new Date(v) > ahora)) return null;
  return { ...c, vence: v };
}

/** Compara sin revelar por el tiempo cuánto calza. */
export function iguales(a: string, b: string): boolean {
  const x = codificar.encode(a);
  const y = codificar.encode(b);
  let distinto = x.length ^ y.length;
  for (let i = 0; i < x.length; i++) distinto |= x[i]! ^ (y[i % (y.length || 1)] ?? 0);
  return distinto === 0;
}

/** Identificador imposible de adivinar. */
export const alAzar = () => aBase64(crypto.getRandomValues(new Uint8Array(18)));
