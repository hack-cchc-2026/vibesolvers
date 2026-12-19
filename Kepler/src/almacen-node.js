// Almacén del estado en disco, para correr con Node. En Cloudflare lo reemplaza el del
// Durable Object (worker/). El estado no sabe dónde se guarda: ver usarAlmacen() en estado.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dirRuntime = path.join(raiz, 'data', 'runtime');

/** Devuelve null si la persistencia está desactivada (HOLGURA_PERSISTENCIA=0). */
export function almacenNode(dir = dirRuntime) {
  if (process.env.HOLGURA_PERSISTENCIA === '0') return null;
  const archivoEstado = path.join(dir, 'estado.json');
  const archivoBitacora = path.join(dir, 'bitacora.jsonl');
  return {
    leer() {
      return fs.existsSync(archivoEstado) ? JSON.parse(fs.readFileSync(archivoEstado, 'utf8')) : null;
    },
    guardar(estado) {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = archivoEstado + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(estado));
      fs.renameSync(tmp, archivoEstado); // escritura atómica: nunca queda un archivo a medias
    },
    anexar(fila) {
      fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(archivoBitacora, JSON.stringify(fila) + '\n');
    },
  };
}
