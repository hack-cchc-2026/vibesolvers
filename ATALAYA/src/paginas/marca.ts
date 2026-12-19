// La marca en las páginas: la firma, la torre y el favicon de identidad/, en línea porque el
// Worker no sirve archivos estáticos. Los trazados son los mismos de identidad/atalaya.svg,
// simbolo.svg y favicon.svg: no se redibujan ni se deforman. El color de la firma sale de
// --marca-torre y --marca-letras, que en fondo oscuro pasan a la versión blanca.

const TORRE =
  "M10 17 42 4 74 17V22H10ZM19 27H29V44H55V27H65V44H72V52H63L69 82H48V69A6 6 0 0 0 36 69V82H15L21 52H12V44H19Z";

const A = "M0 78 25 18h16l25 60H51l-5-13H20l-5 13zm24-24h18l-9-23z";
const T = "M0 18H54V30H34V78H20V30H0Z";
const L = "M0 18H14V66H44V78H0Z";
const Y = "M0 18h16l15 25 15-25h16L38 56v22H24V56Z";

/** Las siete letras de la firma y su posición, como en identidad/atalaya.svg. */
const LETRAS = [
  [A, 0],
  [T, 51],
  [A, 90],
  [L, 161],
  [A, 209],
  [Y, 257],
  [A, 301],
] as const;

export const LEMA = "La postventa inmobiliaria que se anticipa";

/** La firma completa. Se usa desde 140 px de ancho; más chico, la torre sola. */
export function firma(ancho: number): string {
  const letras = LETRAS.map(
    ([d, x]) => `<path transform="translate(${String(x)} 0)" d="${d}"/>`,
  ).join("");
  return `<svg class="firma" viewBox="0 -1 470 88" width="${String(ancho)}" height="${String(Math.round((ancho * 88) / 470))}" role="img" aria-label="ATALAYA"><path class="firma-torre" d="${TORRE}"/><g class="firma-letras" fill-rule="evenodd" transform="translate(96 4)">${letras}</g></svg>`;
}

/** La torre sola, para espacios de menos de 140 px. */
export function torre(lado: number): string {
  return `<svg class="firma" viewBox="-8 -7 100 100" width="${String(lado)}" height="${String(lado)}" role="img" aria-label="ATALAYA"><path class="firma-torre" d="${TORRE}"/></svg>`;
}

const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#5B49E4"/><path transform="translate(8 7)" fill="#FFFFFF" d="${TORRE}"/></svg>`;

/** Lo que va en el <head> de todas las páginas: el favicon, el color de la barra del navegador y las
 * fuentes (Geist y Geist Mono, de Google Fonts; sin ellas quedan las alternativas del sistema). */
export const CABEZA_MARCA = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(FAVICON)}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#150f26" media="(prefers-color-scheme: dark)">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap">`;
