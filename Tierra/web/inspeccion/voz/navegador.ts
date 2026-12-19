import { ErrorApi, pedirCrudo, porPartes } from '../../compartido/api.ts';
import type { OidosVoz, Voz } from './tipos.ts';

// TypeScript no trae los tipos del reconocimiento de voz del navegador.
interface Reconocedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type ConReconocedor = { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };

const reconocedor = () => {
  const w = window as unknown as ConReconocedor;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export const puedeEscuchar = (): boolean => reconocedor() !== null;

const PROBLEMAS: Record<string, string> = {
  'not-allowed': 'No hay permiso para usar el micrófono',
  'service-not-allowed': 'Este navegador no deja usar su reconocimiento de voz',
  'audio-capture': 'No se encontró un micrófono',
  network: 'El navegador necesita conexión para entender la voz',
};

/** Entre una escucha y la siguiente. Sin esta pausa, un celular que falla al escuchar no para de intentarlo. */
const REINTENTO = 150;

interface Parte {
  texto: string;
  fin?: boolean;
  error?: string;
}

/** Dónde termina la última frase completa de un texto que todavía está llegando. */
function finDeFrase(texto: string, desde: number): number {
  let fin = desde;
  for (const m of texto.slice(desde).matchAll(/[.!?…]+["»”)]*\s/g)) fin = desde + m.index + m[0].length;
  return fin;
}

/**
 * Conversa con el Guía usando el micrófono y el parlante del navegador, o solo por escrito. No necesita
 * ninguna cuenta de voz: es el respaldo del servicio.
 */
export class VozNavegador implements Voz {
  readonly medio: 'navegador' | 'texto';
  readonly #camino: string;
  readonly #ms: () => number;
  readonly #al: OidosVoz;
  readonly #conversacion = crypto.randomUUID();
  #voz: SpeechSynthesisVoice | null = null;
  #oreja: Reconocedor | null = null;
  #abierto = false;
  #seguido = false;
  #entendido = '';
  /** Cada turno tiene un número: si la persona habla encima, lo que llegue del anterior se ignora. */
  #turno = 0;
  #frases = 0;
  #llegando = false;

  constructor(medio: 'navegador' | 'texto', camino: string, ms: () => number, al: OidosVoz) {
    this.medio = medio;
    this.#camino = camino;
    this.#ms = ms;
    this.#al = al;
  }

  async conectar(): Promise<void> {
    if (this.medio === 'navegador' && 'speechSynthesis' in window) {
      this.#elegirVoz();
      speechSynthesis.onvoiceschanged = () => this.#elegirVoz();
      // Algunos celulares solo dejan hablar si la primera vez fue dentro de un toque.
      speechSynthesis.speak(new SpeechSynthesisUtterance(''));
    }
    this.#al.estado('lista');
  }

  #elegirVoz() {
    const voces = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'));
    const gusto = ['es-cl', 'es-419', 'es-mx', 'es-us', 'es-ar', 'es-co'];
    const lugar = (v: SpeechSynthesisVoice) => {
      const i = gusto.indexOf(v.lang.toLowerCase().replace('_', '-'));
      return i < 0 ? gusto.length : i;
    };
    this.#voz = voces.sort((a, b) => lugar(a) - lugar(b))[0] ?? null;
  }

  // ─── Escuchar

  microfono(abierto: boolean, seguido: boolean): void {
    this.#seguido = seguido;
    if (abierto === this.#abierto) return;
    this.#abierto = abierto;
    if (abierto) {
      this.callar();
      this.#entendido = '';
      this.#escuchar();
    } else {
      this.#oreja?.stop();
    }
  }

  /** Cada escucha es corta: en Android, pedirle que siga escuchando repite palabras. */
  #escuchar() {
    const Reconocedor = reconocedor();
    if (!Reconocedor || this.#oreja) return;
    const oreja = new Reconocedor();
    oreja.lang = 'es-CL';
    oreja.continuous = false;
    oreja.interimResults = true;
    let ahora = '';
    oreja.onresult = ({ results }) => {
      ahora = Array.from(results, (r) => r[0]!.transcript).join(' ');
      this.#al.persona(`${this.#entendido} ${ahora}`.trim(), false);
    };
    oreja.onerror = ({ error }) => {
      const mensaje = PROBLEMAS[error];
      if (!mensaje) return;
      this.#abierto = false;
      this.#al.sinMicrofono(mensaje);
    };
    oreja.onend = () => {
      this.#oreja = null;
      this.#entendido = `${this.#entendido} ${ahora}`.trim();
      // Con el micrófono seguido no se escucha mientras el agente habla: se oiría a sí mismo.
      if (this.#llegando || this.#frases > 0) return;
      // Con el botón apretado se sigue escuchando; con el micrófono seguido, un silencio cierra el turno.
      if (this.#abierto && (!this.#seguido || !this.#entendido)) {
        setTimeout(() => this.#abierto && this.#escuchar(), REINTENTO);
        return;
      }
      const texto = this.#entendido;
      this.#entendido = '';
      if (!texto) return this.#al.persona('', true);
      this.#al.persona(texto, true);
      this.decir(texto);
    };
    this.#oreja = oreja;
    try {
      oreja.start();
    } catch {
      this.#oreja = null;
    }
  }

  // ─── Conversar

  decir(texto: string): void {
    void this.#conversar(texto);
  }

  async #conversar(texto: string) {
    this.callar();
    const turno = ++this.#turno;
    this.#al.estado('pensando');
    this.#llegando = true;
    this.#oreja?.abort();
    let dicho = '';
    let hablado = 0;
    try {
      const r = await pedirCrudo(`${this.#camino}/turno`, {
        datos: { texto, clave: crypto.randomUUID(), ms: Math.round(this.#ms()), conversacion: this.#conversacion },
      });
      for await (const parte of porPartes<Parte>(r)) {
        if (turno !== this.#turno) return;
        if (parte.error) throw new ErrorApi(parte.error, 500);
        if (parte.fin) dicho ||= parte.texto;
        else dicho += parte.texto;
        const hasta = parte.fin ? dicho.length : finDeFrase(dicho, hablado);
        this.#al.agente(dicho.trim(), parte.fin === true);
        this.#hablar(dicho.slice(hablado, hasta), turno);
        hablado = hasta;
      }
    } catch (e) {
      if (turno !== this.#turno) return;
      this.#al.problema(e instanceof ErrorApi ? e.message : 'Se cortó la respuesta');
    }
    if (turno !== this.#turno) return;
    this.#llegando = false;
    this.#reposar();
  }

  #hablar(frase: string, turno: number) {
    if (this.medio === 'texto' || !frase.trim() || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(frase.trim());
    u.lang = this.#voz?.lang ?? 'es-CL';
    u.voice = this.#voz;
    u.rate = 1.08;
    this.#frases++;
    const terminar = () => {
      if (turno !== this.#turno) return;
      this.#frases--;
      this.#reposar();
    };
    u.onend = terminar;
    u.onerror = terminar;
    this.#al.estado('hablando');
    speechSynthesis.speak(u);
  }

  /** Cuando ya llegó todo y se dijo todo, vuelve a escuchar si el micrófono quedó abierto. */
  #reposar() {
    if (this.#llegando || this.#frases > 0) return;
    this.#al.estado('lista');
    if (this.#abierto && this.#seguido) this.#escuchar();
  }

  callar(): void {
    this.#turno++;
    this.#frases = 0;
    this.#llegando = false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.#al.estado('lista');
  }

  cerrar(): void {
    this.#abierto = false;
    this.#oreja?.abort();
    this.callar();
  }
}
