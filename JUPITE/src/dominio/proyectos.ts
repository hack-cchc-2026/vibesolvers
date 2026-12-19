// El proyecto al que se refiere la persona, aunque la transcripción venga con errores.

import { normalizar } from "./tiempo.ts";

const PALABRAS_GENERICAS = new Set([
  "edificio",
  "condominio",
  "torre",
  "proyecto",
  "del",
  "los",
  "las",
]);

function distancia(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = fila[0] ?? 0;
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const arriba = fila[j] ?? 0;
      fila[j] = Math.min(
        arriba + 1,
        (fila[j - 1] ?? 0) + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = arriba;
    }
  }
  return fila[b.length] ?? 0;
}

function palabras(texto: string): string[] {
  return normalizar(texto)
    .split(" ")
    .filter((p) => p.length > 2 && !PALABRAS_GENERICAS.has(p));
}

/**
 * El proyecto de la inmobiliaria al que se refiere la persona, aunque la transcripción
 * venga con errores («mirado ñuñoa», «los roble»). null si no calza o calza con dos.
 */
export function buscarProyecto(dicho: string, proyectos: readonly string[]): string | null {
  const dichas = palabras(dicho);
  let mejor: string | null = null;
  let puntaje = 0;
  let empate = false;
  for (const proyecto of proyectos) {
    const n = palabras(proyecto).filter((p) =>
      dichas.some((d) => d === p || (p.length >= 5 && distancia(d, p) <= 1)),
    ).length;
    if (n > puntaje) [mejor, puntaje, empate] = [proyecto, n, false];
    else if (n === puntaje && n > 0) empate = true;
  }
  return empate ? null : mejor;
}
