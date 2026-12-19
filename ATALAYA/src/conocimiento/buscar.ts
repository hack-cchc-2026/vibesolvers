// Búsqueda léxica (BM25) sobre las fichas del manual, determinista y sin dependencias.
//
// La consulta llega como la dice un cliente por teléfono («se me tapó el wáter», «el calefont no
// prende»), así que antes de puntuar se normaliza igual que las fichas: minúsculas, sin tildes,
// frases chilenas a una palabra canónica, sinónimos y una raíz simple (plurales y diminutivos).

import { FICHAS_ELECTRICIDAD } from "./fichas-electricidad.ts";
import { FICHAS_HUMEDAD } from "./fichas-humedad.ts";
import { FICHAS_INSTALACIONES } from "./fichas-instalaciones.ts";
import { FICHAS_TERMINACIONES } from "./fichas-terminaciones.ts";
import type { Ficha } from "./tipos.ts";

export const FICHAS: readonly Ficha[] = [
  ...FICHAS_HUMEDAD,
  ...FICHAS_TERMINACIONES,
  ...FICHAS_INSTALACIONES,
  ...FICHAS_ELECTRICIDAD,
];

/** Frases que significan una sola cosa; se reemplazan antes de partir en palabras. */
const FRASES: [RegExp, string][] = [
  [/\bno (traga|baja|desagua|corre el agua)\b/g, " tapado "],
  [/\bllave de paso\b/g, " llavepaso "],
  [/\bsal(ta|to|tan|tó)\b/g, " salta "],
  [/\bse (baja|bajo|bajó|cae|cayo|cayó) el (automatico|tapon|breaker)\b/g, " salta automatico "],
  [/\bolor a quemado\b/g, " quemado "],
  [/\bolor a gas\b|\bhuele a gas\b/g, " gas fuga "],
  [/\bagua caliente\b/g, " aguacaliente "],
  [/\bsin luz\b|\bno hay luz\b|\bse corto la luz\b/g, " corte luz "],
  [/\bpiso flotante\b|\bpiso laminado\b|\bpiso fotolaminado\b/g, " flotante "],
  [/\bpuerta corredera\b|\bventana corredera\b/g, " corredera "],
  [/\bvecino de arriba\b|\bdepartamento de arriba\b|\bdepto de arriba\b/g, " arriba vecino "],
];

/** Sinónimos y variantes del habla a una palabra canónica (ya sin tildes). */
const SINONIMOS: Record<string, string> = {
  grifo: "llave",
  griferia: "llave",
  canilla: "llave",
  monomando: "llave",
  calefont: "calefon",
  calefones: "calefon",
  caldera: "calefon",
  calentador: "calefon",
  tapon: "automatico",
  tapones: "automatico",
  breaker: "automatico",
  interruptor: "automatico",
  moho: "hongo",
  hongos: "hongo",
  negras: "hongo",
  negros: "hongo",
  gotera: "gotea",
  goteras: "gotea",
  goteo: "gotea",
  gotean: "gotea",
  gotear: "gotea",
  goteando: "gotea",
  grieta: "fisura",
  grietas: "fisura",
  trizadura: "fisura",
  trizaduras: "fisura",
  rajadura: "fisura",
  raja: "fisura",
  partida: "fisura",
  agrieto: "fisura",
  wc: "inodoro",
  water: "inodoro",
  taza: "inodoro",
  excusado: "inodoro",
  escusado: "inodoro",
  lavatorio: "lavamanos",
  vanitorio: "lavamanos",
  lavaplato: "lavaplatos",
  tomacorriente: "enchufe",
  enchufes: "enchufe",
  resumidero: "desague",
  sumidero: "desague",
  obstruido: "tapado",
  tapada: "tapado",
  tapo: "tapado",
  empanado: "condensacion",
  empanados: "condensacion",
  empanadas: "condensacion",
  sudan: "condensacion",
  transpiran: "condensacion",
  mojado: "humedad",
  mojada: "humedad",
  mojados: "humedad",
  humedo: "humedad",
  humeda: "humedad",
  temblor: "sismo",
  terremoto: "sismo",
  ventanal: "ventana",
  mampara: "corredera",
  chapa: "cerradura",
  pomel: "bisagra",
  closet: "mueble",
  ropero: "mueble",
  muebles: "mueble",
  cajonera: "cajon",
  estufas: "estufa",
  parafina: "estufa",
  kerosene: "estufa",
  descascara: "pintura",
  pela: "pintura",
  baldosa: "ceramica",
  palmeta: "ceramica",
  porcelanato: "ceramica",
  azulejo: "ceramica",
  silicona: "sello",
  siliconas: "sello",
  sellos: "sello",
  burlete: "felpa",
  chiflon: "felpa",
  termoelectrico: "termo",
  apagon: "corte",
};

/** Palabras que no ayudan a distinguir una ficha de otra. */
const VACIAS = new Set(
  (
    "a al algo ante como con cual cuando de del desde donde el ella ellos en entre era es esa ese eso esta " +
    "estan este esto fue ha han hay la las le les lo los me mi mis muy nada ni no nos o para pero por porque " +
    "que se sea si sin sobre su sus tambien te tengo tiene todo tu un una uno unos y ya yo oye hola mire mira " +
    "ahi aqui aca alla bien mal poco mucho harto hace dias dia semana semanas meses mes cosa cosas pasa paso " +
    "esta estoy estamos tenemos tienen puede puedo quiero necesito ayer hoy siempre nunca otra otro ahora"
  ).split(" "),
);

/** Minúsculas, sin tildes ni signos; la ñ se conserva como n (como la escribe cualquiera). */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ");
}

/** Raíz simple: quita diminutivos y plurales para que «llavecita», «llaves» y «llave» calcen. */
function raiz(palabra: string): string {
  let p = palabra;
  if (p.length > 6) p = p.replace(/(ito|ita|itos|itas|cito|cita)$/, "");
  if (p.length > 4 && p.endsWith("es") && !p.endsWith("ses")) p = p.slice(0, -2);
  else if (p.length > 3 && p.endsWith("s")) p = p.slice(0, -1);
  return p;
}

export function tokens(texto: string): string[] {
  let t = ` ${normalizar(texto)} `;
  for (const [patron, reemplazo] of FRASES) t = t.replace(patron, reemplazo);
  const salida: string[] = [];
  for (const palabra of t.split(/\s+/)) {
    if (palabra.length < 2 || VACIAS.has(palabra)) continue;
    salida.push(raiz(SINONIMOS[palabra] ?? SINONIMOS[raiz(palabra)] ?? palabra));
  }
  return salida;
}

/** Cada campo de la ficha pesa distinto: lo que dice el cliente (claves) es lo que más importa. */
function textoIndexado(f: Ficha): string[] {
  const claves = f.claves.join(" ");
  return [
    ...tokens(claves),
    ...tokens(claves),
    ...tokens(f.titulo),
    ...tokens(f.titulo),
    ...tokens(f.explicacion),
    ...tokens(f.preguntar.join(" ")),
  ];
}

interface Indice {
  docs: { ficha: Ficha; frec: Map<string, number>; largo: number }[];
  df: Map<string, number>;
  largoMedio: number;
}

function indexar(fichas: readonly Ficha[]): Indice {
  const docs = fichas.map((ficha) => {
    const toks = textoIndexado(ficha);
    const frec = new Map<string, number>();
    for (const t of toks) frec.set(t, (frec.get(t) ?? 0) + 1);
    return { ficha, frec, largo: toks.length };
  });
  const df = new Map<string, number>();
  for (const d of docs) for (const t of d.frec.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const largoMedio = docs.reduce((s, d) => s + d.largo, 0) / Math.max(docs.length, 1);
  return { docs, df, largoMedio };
}

const INDICE = indexar(FICHAS);
const K1 = 1.2;
const B = 0.6;

export interface Resultado {
  ficha: Ficha;
  puntaje: number;
}

/**
 * Las fichas que mejor calzan con la consulta, de mayor a menor puntaje BM25. Las que no
 * comparten ninguna palabra con la consulta no aparecen; con una consulta vacía no hay resultados.
 */
export function buscarFichas(consulta: string, cuantas = 3): Resultado[] {
  const q = [...new Set(tokens(consulta))];
  const n = INDICE.docs.length;
  const resultados: Resultado[] = [];
  for (const d of INDICE.docs) {
    let puntaje = 0;
    for (const t of q) {
      const f = d.frec.get(t);
      if (!f) continue;
      const df = INDICE.df.get(t) ?? 0;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      puntaje += (idf * f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.largo) / INDICE.largoMedio));
    }
    if (puntaje > 0) resultados.push({ ficha: d.ficha, puntaje });
  }
  resultados.sort((a, b) => b.puntaje - a.puntaje || a.ficha.id.localeCompare(b.ficha.id));
  return resultados.slice(0, cuantas);
}
