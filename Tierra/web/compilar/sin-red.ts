import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Lo que el celular no usa: el panel es de escritorio y siempre se abre con señal. */
const SOLO_PANEL = /^assets\/Panel-/;

/**
 * Agrega al sitio compilado un `sw.js` con la lista de sus archivos, para que la visita se pueda
 * abrir sin señal. La versión sale del contenido: si nada cambió, el celular no baja nada.
 */
export function sinRed(): Plugin {
  return {
    name: 'tierra-sin-red',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opciones, paquete) {
      const propios = readdirSync('web/public').filter((f) => !f.startsWith('_'));
      const archivos = [...Object.keys(paquete), ...propios].filter((f) => !SOLO_PANEL.test(f)).sort();
      const huella = createHash('sha256');
      for (const f of archivos) {
        const pieza = paquete[f];
        huella.update(f);
        huella.update(pieza ? ('code' in pieza ? pieza.code : pieza.source) : readFileSync(`web/public/${f}`));
      }
      const plantilla = readFileSync('web/compilar/sw.js', 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: plantilla
          .replace('__VERSION__', JSON.stringify(huella.digest('hex').slice(0, 12)))
          // La página se pide como «/»: con su nombre, el servidor redirige, y eso no sirve sin señal.
          .replace('__ARCHIVOS__', JSON.stringify(archivos.map((f) => (f === 'index.html' ? '/' : `/${f}`)))),
      });
    },
  };
}
