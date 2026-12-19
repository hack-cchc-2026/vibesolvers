import type { ResultadoMedicion, TipoMedicion, Tolerancia, Vector3 } from './tipos.ts';

/**
 * El celular como nivel (D8).
 *
 * Se mide por inversión, como se comprueba un nivel de burbuja: una lectura, media vuelta
 * sobre el eje vertical (la pantalla queda mirando al otro lado) y otra lectura. La inclinación
 * real cambia de signo en los ejes del celular; el error del sensor y el de su alineación, no.
 * Restando las dos lecturas queda la inclinación, y sumándolas, el error.
 *
 * - Plomo: el canto largo contra el marco, celular parado. Al dar la media vuelta apoya el otro canto.
 * - Nivel: el canto largo sobre la superficie, celular de lado. Al dar la media vuelta apoya el mismo canto.
 */

/** Lo que aporta la apoyada del canto, aunque el sensor esté perfecto. En milímetros por metro. */
export const MARGEN_SENSOR = 0.8;

/** Sobre esto, lo más probable es que no se haya dado la media vuelta. */
export const SESGO_MAXIMO = 40;

/** Una lectura es estable si el celular estuvo quieto. En milímetros por metro. */
export const RUIDO_MAXIMO = 4;

export const MUESTRAS_MINIMAS = 20;

/**
 * Sin la media vuelta, las dos lecturas salen iguales y la resta da cero: cualquier marco chueco
 * parecería perfecto. El celular mide cuánto giró entre una y otra, en grados de 0 a 180.
 */
export const GIRO_MINIMO = 120;

/** Hacia dónde mira la pantalla, en grados, según los ángulos de `deviceorientation`. */
export function rumboPantalla(alfa: number, beta: number, gama: number): number | null {
  const [a, b, g] = [alfa, beta, gama].map((x) => (x * Math.PI) / 180) as [number, number, number];
  const este = Math.cos(a) * Math.sin(g) + Math.cos(g) * Math.sin(a) * Math.sin(b);
  const norte = Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.cos(g) * Math.sin(b);
  // Con la pantalla hacia el cielo o el suelo no hay un rumbo que comparar.
  if (Math.hypot(este, norte) < 0.5) return null;
  return (Math.atan2(este, norte) * 180) / Math.PI;
}

/** Cuánto giró entre dos rumbos, de 0 a 180. */
export const giroEntre = (a: number, b: number) => Math.abs(((((b - a) % 360) + 540) % 360) - 180);

export interface Lectura {
  /** Desvío en los ejes del celular, en milímetros por metro. */
  desvio: number;
  /** Cuánto se movió mientras medía. */
  ruido: number;
  /** Media de la gravedad, para saber hacia dónde miraba. */
  gravedad: Vector3;
}

export type LecturaFallida = { error: 'pocas_muestras' | 'se_movio' | 'mal_apoyado' };

/** Cuánto se aparta el eje que interesa, para una muestra de gravedad. */
function desvioDe(g: Vector3, tipo: TipoMedicion): number {
  // Parado, la gravedad va por el largo (y) y el desvío aparece en el ancho (x). De lado, al revés.
  return tipo === 'plomo' ? (g.x / Math.abs(g.y)) * 1000 : (g.y / Math.abs(g.x)) * 1000;
}

/** Resume las muestras de un segundo de sensor en una lectura, o dice por qué no sirve. */
export function tomarLectura(muestras: Vector3[], tipo: TipoMedicion): Lectura | LecturaFallida {
  if (muestras.length < MUESTRAS_MINIMAS) return { error: 'pocas_muestras' };
  const n = muestras.length;
  const gravedad = {
    x: muestras.reduce((s, m) => s + m.x, 0) / n,
    y: muestras.reduce((s, m) => s + m.y, 0) / n,
    z: muestras.reduce((s, m) => s + m.z, 0) / n,
  };
  const principal = tipo === 'plomo' ? Math.abs(gravedad.y) : Math.abs(gravedad.x);
  const total = Math.hypot(gravedad.x, gravedad.y, gravedad.z);
  // Más de unos 25 grados fuera de posición: no está apoyado donde corresponde.
  if (total === 0 || principal / total < 0.9) return { error: 'mal_apoyado' };
  const desvios = muestras.map((m) => desvioDe(m, tipo));
  const media = desvios.reduce((s, d) => s + d, 0) / n;
  const ruido = Math.sqrt(desvios.reduce((s, d) => s + (d - media) ** 2, 0) / (n - 1));
  if (!Number.isFinite(ruido) || ruido > RUIDO_MAXIMO) return { error: 'se_movio' };
  return { desvio: media, ruido, gravedad };
}

export interface MedicionCalculada {
  valor: number;
  margen: number;
  sesgo: number;
  lecturas: [number, number];
}

const redondear = (n: number) => Math.round(n * 10) / 10;

/** Combina las dos lecturas. Si el error del sensor sale enorme, no se dio la media vuelta. */
export function medirPorInversion(
  primera: Lectura,
  segunda: Lectura,
): MedicionCalculada | { error: 'sin_media_vuelta' } {
  const valor = (primera.desvio - segunda.desvio) / 2;
  const sesgo = (primera.desvio + segunda.desvio) / 2;
  if (Math.abs(sesgo) > SESGO_MAXIMO) return { error: 'sin_media_vuelta' };
  const margen = MARGEN_SENSOR + Math.hypot(primera.ruido, segunda.ruido) / 2;
  return {
    valor: redondear(Math.abs(valor)),
    margen: redondear(margen),
    sesgo: redondear(sesgo),
    lecturas: [redondear(primera.desvio), redondear(segunda.desvio)],
  };
}

export interface Evaluacion {
  resultado: ResultadoMedicion;
  texto: string;
}

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/**
 * Compara con la tolerancia. La decisión es de la regla, no del modelo.
 * Si el margen de error cruza la tolerancia no se puede afirmar ni una cosa ni la otra.
 */
export function evaluarMedicion(
  valor: number,
  margen: number,
  tolerancia: Tolerancia | null | undefined,
): Evaluacion {
  const medido = `${decimal(valor)} mm por metro (± ${decimal(margen)})`;
  if (!tolerancia) return { resultado: 'sin_tolerancia', texto: `${medido}, sin tolerancia definida` };
  const limite = `el máximo es ${decimal(tolerancia.maximo)}`;
  if (valor + margen <= tolerancia.maximo) {
    return { resultado: 'dentro', texto: `${medido}; ${limite}: dentro` };
  }
  if (valor - margen > tolerancia.maximo) {
    return { resultado: 'fuera', texto: `${medido}; ${limite}: fuera` };
  }
  return { resultado: 'no_concluyente', texto: `${medido}; ${limite}: no concluyente` };
}
