import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** Lo que comparten los comandos: claves de .dev.vars y valores de wrangler.jsonc. */

const CLAVES = '.dev.vars';
const AJUSTES = 'wrangler.jsonc';

export function salir(mensaje) {
  console.error(`\n${mensaje}\n`);
  process.exit(1);
}

/** Todo lo escrito en .dev.vars, sin lo que está vacío. */
export function claves() {
  if (!existsSync(CLAVES)) salir('No encontré .dev.vars. Cópialo desde .dev.vars.example y completa lo que tengas.');
  const pares = readFileSync(CLAVES, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
    .filter((m) => m !== null)
    .map(([, nombre, valor]) => [nombre, valor.replace(/^(["'])(.*)\1$/, '$2')]);
  return Object.fromEntries(pares.filter(([, valor]) => valor !== ''));
}

/** Una clave, del ambiente o de .dev.vars. */
export function clave(nombre, falta) {
  const valor = process.env[nombre] || claves()[nombre];
  if (!valor) salir(`Falta ${nombre} en .dev.vars (FALTA.md, ${falta}).`);
  return valor;
}

/** Escribe una clave en .dev.vars, o la reemplaza. */
export function guardarClave(nombre, valor) {
  const actual = existsSync(CLAVES) ? readFileSync(CLAVES, 'utf8') : '';
  const linea = new RegExp(`^${nombre}=.*$`, 'm');
  writeFileSync(
    CLAVES,
    linea.test(actual) ? actual.replace(linea, () => `${nombre}=${valor}`) : `${actual.trimEnd()}\n${nombre}=${valor}\n`,
  );
}

/** Un valor de `vars` en wrangler.jsonc. */
export function ajuste(nombre) {
  return readFileSync(AJUSTES, 'utf8').match(new RegExp(`"${nombre}":\\s*"([^"]*)"`))?.[1] ?? '';
}

export function guardarAjuste(nombre, valor) {
  const actual = readFileSync(AJUSTES, 'utf8');
  const par = new RegExp(`("${nombre}":\\s*)"[^"]*"`);
  if (!par.test(actual)) salir(`No encontré ${nombre} en ${AJUSTES}.`);
  writeFileSync(AJUSTES, actual.replace(par, (_, antes) => `${antes}${JSON.stringify(valor)}`));
}
