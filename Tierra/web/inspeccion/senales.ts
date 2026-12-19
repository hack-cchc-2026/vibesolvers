/**
 * Sonidos y vibraciones. Al medir, la segunda lectura se toma con la pantalla mirando al otro lado:
 * la persona no la ve, así que tiene que oírla o sentirla.
 */
let audio: AudioContext | null = null;

/** Los navegadores solo dejan sonar después de un toque: se llama al empezar la visita. */
export function permitirSonido(): void {
  audio ??= typeof AudioContext === 'undefined' ? null : new AudioContext();
  void audio?.resume();
}

function tono(frecuencia: number, desde: number, duracion: number, volumen = 0.18) {
  if (!audio) return;
  const inicio = audio.currentTime + desde;
  const fuente = audio.createOscillator();
  const ganancia = audio.createGain();
  fuente.frequency.value = frecuencia;
  ganancia.gain.setValueAtTime(0, inicio);
  ganancia.gain.linearRampToValueAtTime(volumen, inicio + 0.01);
  ganancia.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);
  fuente.connect(ganancia).connect(audio.destination);
  fuente.start(inicio);
  fuente.stop(inicio + duracion);
}

const vibrar = (patron: number | number[]) => navigator.vibrate?.(patron);

export const senal = {
  /** Una lectura tomada: falta la otra. */
  lectura() {
    tono(880, 0, 0.16);
    vibrar(80);
  },
  /** Ya giró: se puede apoyar de nuevo. */
  giro() {
    tono(660, 0, 0.1);
    vibrar(40);
  },
  listo() {
    tono(880, 0, 0.14);
    tono(1175, 0.14, 0.26);
    vibrar([60, 60, 140]);
  },
  foto() {
    tono(1500, 0, 0.05, 0.1);
    vibrar(30);
  },
  error() {
    tono(240, 0, 0.25);
    vibrar([40, 50, 40]);
  },
};
