import { errorDeRedondeo, gravedadDeAngulos, rumboPantalla } from '../../src/dominio/medicion.ts';
import type { TipoMedicion, Vector3 } from '../../src/dominio/tipos.ts';

const GRADO = Math.PI / 180;

const cruz = (a: Vector3, b: Vector3): Vector3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
/** Suma de vectores, cada uno con su peso. */
const suma = (...partes: [Vector3, number][]): Vector3 => ({
  x: partes.reduce((s, [v, n]) => s + v.x * n, 0),
  y: partes.reduce((s, [v, n]) => s + v.y * n, 0),
  z: partes.reduce((s, [v, n]) => s + v.z * n, 0),
});

const ARRIBA: Vector3 = { x: 0, y: 0, z: 1 };
/** Hacia dónde mira la pantalla en la primera lectura, y hacia dónde corre la superficie. */
const FRENTE: Vector3 = { x: Math.sin(40 * GRADO), y: Math.cos(40 * GRADO), z: 0 };
const LADO = cruz(ARRIBA, FRENTE);

export interface Pose {
  tipo: TipoMedicion;
  mmPorMetro: number;
  /** Cuánto ha girado sobre el eje vertical, en grados. Entre medio va en el aire. */
  vuelta: number;
  /** Error de su sensor en el plano de la pantalla, en grados. No cambia con la vuelta. */
  torcido?: number;
  temblor?: number;
  /** Cuánto inclina la pantalla hacia uno, en grados, sin despegar el canto. */
  cabeceo?: number;
  /** A cuánto redondea el navegador. Chrome, a 0,1 grados. */
  redondeo?: number;
}

/** Los ángulos de `deviceorientation` de un celular apoyado en una superficie con esa inclinación. */
export function angulosDe({
  tipo,
  mmPorMetro,
  vuelta,
  torcido = 0,
  temblor = 0,
  cabeceo = 0,
  redondeo = 0.1,
}: Pose) {
  const inclinacion = Math.atan(mmPorMetro / 1000);
  const enElAire = vuelta > 1 && vuelta < 179;
  const frente = suma([FRENTE, Math.cos(vuelta * GRADO)], [LADO, Math.sin(vuelta * GRADO)]);
  // El canto largo del celular es su eje y: en plomo sube por la superficie; en nivel corre sobre ella.
  const canto =
    tipo === 'plomo'
      ? suma([ARRIBA, Math.cos(inclinacion)], [LADO, Math.sin(inclinacion)])
      : suma([LADO, Math.cos(inclinacion)], [ARRIBA, Math.sin(inclinacion)]);
  const derecho = tipo === 'plomo' ? ARRIBA : cruz(ARRIBA, frente);
  const largo = enElAire ? derecho : tipo === 'plomo' || vuelta < 1 ? canto : suma([canto, -1]);
  const ancho = cruz(largo, frente);
  // Cabecear gira la pantalla sin mover el eje que se mide: el ancho en plomo, el largo en nivel.
  const [c, s] = [Math.cos(cabeceo * GRADO), Math.sin(cabeceo * GRADO)];
  const [x, y, z] =
    tipo === 'plomo'
      ? [ancho, suma([largo, c], [frente, -s]), suma([frente, c], [largo, s])]
      : [suma([ancho, c], [frente, s]), largo, suma([frente, c], [ancho, -s])];
  // El error del sensor y el temblor giran los ejes en el plano de la pantalla.
  const d = (torcido + temblor) * GRADO;
  const xm = suma([x, Math.cos(d)], [y, Math.sin(d)]);
  const ym = suma([x, -Math.sin(d)], [y, Math.cos(d)]);
  // Justo parado, dos de los ángulos giran lo mismo: se deja todo en el primero.
  const trabado = Math.hypot(ym.x, ym.y) < 1e-9;
  const angulos = [
    (trabado ? Math.atan2(xm.y, xm.x) : Math.atan2(-ym.x, ym.y)) / GRADO,
    Math.asin(Math.max(-1, Math.min(1, ym.z))) / GRADO,
    trabado ? 0 : Math.atan2(-xm.z, z.z) / GRADO,
  ];
  return angulos.map((a) => (redondeo ? Math.round(a / redondeo) * redondeo : a)) as [number, number, number];
}

/** Una muestra como la arma el celular a partir de los ángulos. */
export function muestraDe(t: number, pose: Pose) {
  const [alfa, beta, gama] = angulosDe(pose);
  return {
    t,
    gravedad: gravedadDeAngulos(beta, gama),
    rumbo: rumboPantalla(alfa, beta, gama),
    redondeo: errorDeRedondeo(beta, gama, pose.tipo),
  };
}
