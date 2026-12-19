/**
 * Sube al Worker las claves que estén escritas en .dev.vars, como secretos.
 *
 *   npm run claves
 *
 * Necesita `npx wrangler login` (FALTA.md, A1). Muestra los nombres, nunca los valores.
 */
import { spawnSync } from 'node:child_process';
import { claves, salir } from './apoyo.mjs';

// MODO_LOCAL muestra enlaces de ingreso en pantalla: es solo para un computador.
const { MODO_LOCAL: _, ...todas } = claves();
if (!todas.SECRETO_FIRMA || todas.SECRETO_FIRMA.length < 32) {
  salir('SECRETO_FIRMA tiene que tener 32 caracteres o más.');
}
console.log(`Subiendo: ${Object.keys(todas).join(', ')}`);
const { status } = spawnSync('npx wrangler secret bulk', {
  shell: true,
  input: JSON.stringify(todas),
  stdio: ['pipe', 'inherit', 'inherit'],
});
process.exit(status ?? 1);
