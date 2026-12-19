import { errorDeRedondeo, gravedadDeAngulos, rumboPantalla, vieneRedondeado } from '../../src/dominio/medicion.ts';
import type { TipoMedicion, Vector3 } from '../../src/dominio/tipos.ts';
import type { Muestra } from './medidor.ts';

/** En iPhone los sensores se piden con un toque; en los demás no hay nada que pedir. */
type ConPermiso = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Tiene que llamarse dentro de un toque. Responde si se pueden usar los sensores. */
export async function permitirSensores(): Promise<boolean> {
  if (typeof DeviceMotionEvent === 'undefined') return false;
  try {
    for (const evento of [DeviceMotionEvent, DeviceOrientationEvent] as unknown as ConPermiso[]) {
      if (evento.requestPermission && (await evento.requestPermission()) !== 'granted') return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Cuántas muestras se miran para saber si el navegador redondea el acelerómetro. */
const PARA_DECIDIR = 12;
const SIN_SENSOR = 2000;

/**
 * Entrega muestras de gravedad y rumbo mientras se mide. Usa el acelerómetro, salvo que el navegador
 * lo entregue redondeado; ahí usa los ángulos. Devuelve cómo dejar de leer.
 */
export function leerSensor(tipo: TipoMedicion, al: (m: Muestra) => void, sinSensor: () => void): () => void {
  let angulos: { alfa: number; beta: number; gama: number } | null = null;
  let crudas: Vector3[] | null = [];
  let conAngulos = false;

  const rumbo = () => angulos && rumboPantalla(angulos.alfa, angulos.beta, angulos.gama);
  const espera = setTimeout(() => {
    // Hay equipos que solo entregan la orientación.
    if (angulos) conAngulos = true;
    else sinSensor();
  }, SIN_SENSOR);

  const alMover = ({ accelerationIncludingGravity: a }: DeviceMotionEvent) => {
    if (a?.x == null || a.y == null || a.z == null) return;
    const gravedad = { x: a.x, y: a.y, z: a.z };
    if (crudas) {
      crudas.push(gravedad);
      if (crudas.length < PARA_DECIDIR) return;
      clearTimeout(espera);
      conAngulos = vieneRedondeado(crudas) && angulos !== null;
      crudas = null;
    }
    if (!conAngulos) al({ t: performance.now(), gravedad, rumbo: rumbo(), redondeo: 0 });
  };

  const alGirar = ({ alpha, beta, gamma }: DeviceOrientationEvent) => {
    if (beta === null || gamma === null) return;
    angulos = { alfa: alpha ?? 0, beta, gama: gamma };
    if (!conAngulos) return;
    al({
      t: performance.now(),
      gravedad: gravedadDeAngulos(beta, gamma),
      rumbo: alpha === null ? null : rumbo(),
      redondeo: errorDeRedondeo(beta, gamma, tipo),
    });
  };

  window.addEventListener('devicemotion', alMover);
  window.addEventListener('deviceorientation', alGirar);
  return () => {
    clearTimeout(espera);
    window.removeEventListener('devicemotion', alMover);
    window.removeEventListener('deviceorientation', alGirar);
  };
}
