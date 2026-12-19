/**
 * Enlace de ingreso para el primer administrador, o para cualquiera cuando todavía no hay correo.
 *
 *   npm run enlace -- persona@ejemplo.cl "Nombre Apellido"
 *   npm run enlace -- persona@ejemplo.cl "Nombre Apellido" --url https://tierra.ejemplo.workers.dev
 *
 * Firma con el SECRETO_FIRMA de .dev.vars. Para producción, ese valor tiene que ser el mismo que se
 * guardó con `wrangler secret put SECRETO_FIRMA`, o se pasa en la variable de entorno SECRETO_FIRMA.
 */
import { parseArgs } from 'node:util';
import { alAzar, firmar } from '../src/acceso/firmas.ts';
import { PROYECTO_DEMO } from '../src/datos/proyecto.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: 'string', default: 'http://localhost:8787' },
    proyecto: { type: 'string', default: PROYECTO_DEMO.id },
  },
});
const [correo, nombre] = positionals;
if (!correo?.includes('@') || !nombre) {
  console.error('Uso: npm run enlace -- correo@ejemplo.cl "Nombre Apellido" [--url https://…]');
  process.exit(1);
}
if (!process.env.SECRETO_FIRMA) {
  try {
    process.loadEnvFile('.dev.vars');
  } catch {
    console.error('No encontré .dev.vars. Cópialo desde .dev.vars.example y pon SECRETO_FIRMA.');
    process.exit(1);
  }
}
const vence = new Date(Date.now() + 24 * 3_600_000);
const codigo = await firmar(
  process.env.SECRETO_FIRMA ?? '',
  'ingreso',
  { id: alAzar(), correo: correo.toLowerCase(), fundar: { proyecto: values.proyecto, nombre } },
  vence,
);
console.log(`\nÁbrelo una vez antes de mañana a esta hora. Entra como administrador:\n\n${values.url}/entrar#${codigo}\n`);
