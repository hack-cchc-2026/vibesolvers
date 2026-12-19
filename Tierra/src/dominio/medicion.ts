import type { Medicion, ResultadoMedicion, TipoMedicion, Tolerancia, Vector3 } from './tipos.ts';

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

const enRadianes = (...grados: number[]) => grados.map((x) => (x * Math.PI) / 180) as [number, number, number];

/**
 * Chrome redondea el acelerómetro a 0,1 m/s², que son 10 milímetros por metro: con eso un marco
 * chueco parece derecho. Si las muestras vienen así, hay que medir con los ángulos de orientación,
 * que redondea a una décima de grado.
 */
export const vieneRedondeado = (muestras: Vector3[]) =>
  muestras.every((m) => [m.x, m.y, m.z].every((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6));

/** La gravedad en los ejes del celular, según los ángulos de `deviceorientation`. */
export function gravedadDeAngulos(beta: number, gama: number): Vector3 {
  const [b, g] = enRadianes(beta, gama);
  return {
    x: -9.81 * Math.cos(b) * Math.sin(g),
    y: 9.81 * Math.sin(b),
    z: 9.81 * Math.cos(b) * Math.cos(g),
  };
}

const MEDIA_DECIMA = (0.05 * Math.PI) / 180;

/**
 * Cuánto se puede equivocar el eje que se mide por ese redondeo, en milímetros por metro. En plomo,
 * inclinar un poco la pantalla hacia uno lo baja unas diez veces: la inclinación del marco pasa a
 * leerse en un ángulo que se mueve mucho más. No cambia lo que se mide, porque el canto sigue apoyado.
 */
export function errorDeRedondeo(beta: number, gama: number, tipo: TipoMedicion): number {
  const [b, g] = enRadianes(beta, gama);
  const peso =
    tipo === 'plomo'
      ? Math.abs(Math.sin(b) * Math.sin(g)) + Math.abs(Math.cos(b) * Math.cos(g))
      : Math.abs(Math.cos(b));
  return peso * MEDIA_DECIMA * 1000;
}

/** Hacia dónde mira la pantalla, en grados, según los ángulos de `deviceorientation`. */
export function rumboPantalla(alfa: number, beta: number, gama: number): number | null {
  const [a, b, g] = enRadianes(alfa, beta, gama);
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
  /** Cuánto se movió mientras medía o, si es más, lo que puede errar por el redondeo del navegador. */
  ruido: number;
  /** Media de la gravedad, para saber hacia dónde miraba. */
  gravedad: Vector3;
}

export type LecturaFallida = { error: 'pocas_muestras' | 'se_movio' | 'mal_apoyado' };

/**
 * Cuánto se aparta el eje que interesa, para una muestra de gravedad. Parado, el desvío aparece en el
 * ancho (x); de lado, en el largo (y). Hacia dónde se incline la pantalla no influye.
 */
function desvioDe(g: Vector3, tipo: TipoMedicion): number {
  return (tipo === 'plomo' ? g.x / Math.hypot(g.y, g.z) : g.y / Math.hypot(g.x, g.z)) * 1000;
}

export interface ComoEsta {
  gravedad: Vector3;
  desvio: number;
  ruido: number;
  /** Está en la posición que pide la medición, con unos 25 grados de holgura. */
  apoyado: boolean;
}

/** Cómo está el celular según unas muestras, sin decidir si sirven para medir. */
export function comoEsta(muestras: Vector3[], tipo: TipoMedicion): ComoEsta {
  const n = muestras.length;
  const media = (de: (m: Vector3) => number) => muestras.reduce((s, m) => s + de(m), 0) / n;
  const gravedad = { x: media((m) => m.x), y: media((m) => m.y), z: media((m) => m.z) };
  const principal = tipo === 'plomo' ? Math.abs(gravedad.y) : Math.abs(gravedad.x);
  const total = Math.hypot(gravedad.x, gravedad.y, gravedad.z);
  const desvio = media((m) => desvioDe(m, tipo));
  const varianza = muestras.reduce((s, m) => s + (desvioDe(m, tipo) - desvio) ** 2, 0) / Math.max(1, n - 1);
  return { gravedad, desvio, ruido: Math.sqrt(varianza), apoyado: total > 0 && principal / total >= 0.9 };
}

/** Resume las muestras de un segundo de sensor en una lectura, o dice por qué no sirve. */
export function tomarLectura(
  muestras: Vector3[],
  tipo: TipoMedicion,
  redondeo = 0,
): Lectura | LecturaFallida {
  if (muestras.length < MUESTRAS_MINIMAS) return { error: 'pocas_muestras' };
  const { gravedad, desvio, ruido, apoyado } = comoEsta(muestras, tipo);
  if (!apoyado) return { error: 'mal_apoyado' };
  if (!Number.isFinite(ruido) || ruido > RUIDO_MAXIMO) return { error: 'se_movio' };
  return { desvio, ruido: Math.max(ruido, redondeo), gravedad };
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
  tolerancia: Pick<Tolerancia, 'maximo'> | null | undefined,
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

/** Una medición ya guardada, como se dice en la pantalla, en un correo o a un agente. */
export const textoMedicion = (m: Pick<Medicion, 'valor' | 'margen' | 'tolerancia'>): string =>
  evaluarMedicion(m.valor, m.margen, m.tolerancia === null ? null : { maximo: m.tolerancia }).texto;
