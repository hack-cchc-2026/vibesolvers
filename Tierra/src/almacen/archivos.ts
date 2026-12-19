export type Cuerpo = ArrayBuffer | Uint8Array | string;

/** Depósito privado de video, cuadros, capturas, adjuntos y documentos. */
export interface Archivos {
  /** Devuelve cuántos bytes guardó. */
  guardar(clave: string, cuerpo: Cuerpo, tipo: string): Promise<number>;
  leer(clave: string): Promise<{ bytes: Uint8Array; tipo: string } | null>;
  /** Respuesta lista para el navegador. Con `rango` entrega solo esa parte, para saltar en el video. */
  servir(clave: string, rango: string | null): Promise<Response | null>;
}

export const largoDe = (cuerpo: Cuerpo): number =>
  typeof cuerpo === 'string' ? new TextEncoder().encode(cuerpo).length : cuerpo.byteLength;

export interface Rango {
  desde: number;
  hasta: number;
}

/**
 * Cabecera Range de un solo tramo. `null` si no hay o no se entiende (se entrega completo);
 * `'fuera'` si pide algo que no existe.
 */
export function leerRango(cabecera: string | null, total: number): Rango | null | 'fuera' {
  const partes = cabecera?.match(/^bytes=(\d*)-(\d*)$/);
  if (!partes || (!partes[1] && !partes[2])) return null;
  if (!partes[1]) {
    const ultimos = Math.min(Number(partes[2]), total);
    return ultimos === 0 ? 'fuera' : { desde: total - ultimos, hasta: total - 1 };
  }
  const desde = Number(partes[1]);
  const hasta = Math.min(partes[2] ? Number(partes[2]) : total - 1, total - 1);
  return desde >= total || hasta < desde ? 'fuera' : { desde, hasta };
}

export function respuestaDeArchivo(
  cuerpo: BodyInit | null,
  tipo: string,
  total: number,
  rango: Rango | null | 'fuera',
): Response {
  const cabeceras = new Headers({
    'content-type': tipo,
    'accept-ranges': 'bytes',
    'cache-control': 'private, max-age=3600',
    // Un adjunto lo manda alguien de fuera: que el navegador no lo interprete como página.
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src 'self'; sandbox",
  });
  if (rango === 'fuera') {
    cabeceras.set('content-range', `bytes */${total}`);
    return new Response(null, { status: 416, headers: cabeceras });
  }
  if (!rango) {
    cabeceras.set('content-length', String(total));
    return new Response(cuerpo, { headers: cabeceras });
  }
  cabeceras.set('content-length', String(rango.hasta - rango.desde + 1));
  cabeceras.set('content-range', `bytes ${rango.desde}-${rango.hasta}/${total}`);
  return new Response(cuerpo, { status: 206, headers: cabeceras });
}

const TIPO_DESCONOCIDO = 'application/octet-stream';

export function archivosR2(deposito: R2Bucket): Archivos {
  return {
    async guardar(clave, cuerpo, tipo) {
      await deposito.put(clave, cuerpo, { httpMetadata: { contentType: tipo } });
      return largoDe(cuerpo);
    },
    async leer(clave) {
      const objeto = await deposito.get(clave);
      if (!objeto) return null;
      return {
        bytes: new Uint8Array(await objeto.arrayBuffer()),
        tipo: objeto.httpMetadata?.contentType ?? TIPO_DESCONOCIDO,
      };
    },
    async servir(clave, cabecera) {
      const ficha = await deposito.head(clave);
      if (!ficha) return null;
      const tipo = ficha.httpMetadata?.contentType ?? TIPO_DESCONOCIDO;
      const rango = leerRango(cabecera, ficha.size);
      if (rango === 'fuera') return respuestaDeArchivo(null, tipo, ficha.size, rango);
      const objeto = await deposito.get(
        clave,
        rango ? { range: { offset: rango.desde, length: rango.hasta - rango.desde + 1 } } : {},
      );
      return objeto ? respuestaDeArchivo(objeto.body, tipo, ficha.size, rango) : null;
    },
  };
}
