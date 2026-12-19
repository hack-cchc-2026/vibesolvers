import type { PuntoPlan } from '../dominio/tipos.ts';
import { nombrePunto, type Visita } from '../casos/visita.ts';

/** Lo que solo sirve por escrito: referencias, marcas de formato y códigos internos. */
const limpiar = (texto: string) =>
  texto
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\b[A-Z]{2,4}-\d{2,}(?:-\d+)?\b/g, '')
    .replace(/[*_#`]+/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([,.;:?!])/g, '$1');

/**
 * Deja pasar solo lo que se puede decir en voz alta. Trabaja sobre la marcha, palabra por palabra,
 * para no demorar la voz.
 */
export function filtroDeHabla(alDecir: (trozo: string) => void) {
  let resto = '';
  let dicho = '';
  const soltar = (texto: string) => {
    let limpio = limpiar(texto);
    if (dicho === '' || /\s$/.test(dicho)) limpio = limpio.trimStart();
    if (!limpio) return;
    dicho += limpio;
    alDecir(limpio);
  };
  return {
    recibir(trozo: string) {
      resto += trozo;
      const abierta = resto.lastIndexOf('[');
      // Una referencia puede llegar partida en dos. Si no se cierra pronto, era otra cosa.
      const incompleta = abierta > resto.lastIndexOf(']') && resto.length - abierta < 60;
      const corte = incompleta ? abierta : resto.search(/\S*$/);
      if (corte <= 0) return;
      soltar(resto.slice(0, corte));
      resto = resto.slice(corte);
    },
    terminar(): string {
      soltar(resto);
      resto = '';
      return dicho.trim();
    },
  };
}

/** Raíces de las palabras con contenido, para comparar dos frases dichas de otra manera. */
const raices = (texto: string) =>
  new Set(
    (
      texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .match(/[a-z]{5,}/g) ?? []
    ).map((palabra) => palabra.slice(0, 5)),
  );

/** Si lo que dijo el modelo ya cubre una instrucción, para no repetirla. */
export function yaLoDijo(dicho: string, instruccion: string): boolean {
  const dichas = raices(dicho);
  return [...raices(instruccion)].filter((r) => dichas.has(r)).length >= 2;
}

/** Cómo se presenta un punto en voz alta, con las palabras de la base de conocimiento. */
export function presentar(v: Visita, punto: PuntoPlan, desde: string | null): string {
  const recinto = v.planta.recintos.find((r) => r.id === punto.recinto);
  const cambio = desde !== null && desde !== punto.recinto ? `Siguiente recinto: ${recinto?.nombre.toLowerCase()}. ` : '';
  return `${cambio}${nombrePunto(v, punto)}. ${v.base.get(punto.punto)?.instruccion ?? ''}`.trim();
}
