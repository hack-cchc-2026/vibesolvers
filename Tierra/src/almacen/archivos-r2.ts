import { type Archivos, largoDe, leerRango, respuestaDeArchivo } from './archivos.ts';

const TIPO_DESCONOCIDO = 'application/octet-stream';

/** El depósito privado, en R2. */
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
