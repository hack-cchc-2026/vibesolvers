import {
  type Archivos,
  largoDe,
  leerRango,
  respuestaDeArchivo,
} from '../../src/almacen/archivos.ts';

/** Depósito en memoria, con la misma respuesta por rangos que el de verdad. */
export function archivosEnMemoria(): Archivos & { claves(): string[] } {
  const guardados = new Map<string, { bytes: Uint8Array; tipo: string }>();
  return {
    claves: () => [...guardados.keys()],
    async guardar(clave, cuerpo, tipo) {
      const bytes =
        typeof cuerpo === 'string' ? new TextEncoder().encode(cuerpo) : new Uint8Array(cuerpo);
      guardados.set(clave, { bytes, tipo });
      return largoDe(cuerpo);
    },
    leer: async (clave) => guardados.get(clave) ?? null,
    async servir(clave, cabecera) {
      const archivo = guardados.get(clave);
      if (!archivo) return null;
      const total = archivo.bytes.length;
      const rango = leerRango(cabecera, total);
      const parte =
        rango && rango !== 'fuera' ? archivo.bytes.slice(rango.desde, rango.hasta + 1) : archivo.bytes;
      return respuestaDeArchivo(rango === 'fuera' ? null : (parte as Uint8Array<ArrayBuffer>), archivo.tipo, total, rango);
    },
  };
}
