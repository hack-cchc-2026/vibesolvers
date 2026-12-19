import { comoEsta, GIRO_MINIMO, giroEntre, type Lectura, tomarLectura } from '../../src/dominio/medicion.ts';
import type { TipoMedicion, Vector3 } from '../../src/dominio/tipos.ts';

/** Una muestra del sensor, unas sesenta por segundo. */
export interface Muestra {
  /** Milisegundos, de cualquier reloj que no retroceda. */
  t: number;
  gravedad: Vector3;
  /** Hacia dónde mira la pantalla, en grados. Nulo si no se sabe. */
  rumbo: number | null;
  /** Cuánto puede errar por el redondeo del navegador, en milímetros por metro. */
  redondeo: number;
}

/** Cuánto tiene que estar quieto para tomar la lectura. */
const QUIETO_MS = 1200;
/** Con cuánto movimiento se considera apoyado: menos que el pulso de una mano al aire. */
const RUIDO_APOYADO = 1.6;
/** Cuánto atrás se mira para saber si se está moviendo. */
const RECIENTE_MS = 350;
/** Desde qué giro se deja de esperar. Algo más que el mínimo, para no medir en plena vuelta. */
const GIRO_LISTO = GIRO_MINIMO + 20;

export interface EstadoMedidor {
  paso: 'primera' | 'girar' | 'segunda' | 'lista';
  /** Cuánto lleva quieto, de 0 a 1. */
  quieto: number;
  aviso: 'mal_apoyado' | 'se_movio' | null;
  /** Inclinación del momento en milímetros por metro, sin corregir el error del sensor. */
  ahora: number | null;
  /** Cuánto ha girado desde la primera lectura. Nulo si el celular no lo sabe. */
  giro: number | null;
  lecturas: Lectura[];
}

/**
 * Lleva una medición de principio a fin: espera que el celular esté apoyado y quieto, toma la primera
 * lectura, espera la media vuelta y toma la segunda. No sabe de pantallas ni de eventos.
 */
export class Medidor {
  estado: EstadoMedidor = { paso: 'primera', quieto: 0, aviso: null, ahora: null, giro: null, lecturas: [] };
  readonly #tipo: TipoMedicion;
  #muestras: Muestra[] = [];
  #quietoDesde: number | null = null;
  #rumboInicial: number | null = null;

  constructor(tipo: TipoMedicion) {
    this.#tipo = tipo;
  }

  /** Recibe una muestra y dice si con ella cambió de paso. */
  recibir(m: Muestra): boolean {
    const { paso } = this.estado;
    if (paso === 'lista') return false;
    this.#muestras = [...this.#muestras.filter((x) => m.t - x.t <= QUIETO_MS), m];
    const reciente = this.#muestras.filter((x) => m.t - x.t <= RECIENTE_MS);
    const { desvio, ruido, apoyado } = comoEsta(reciente.map((x) => x.gravedad), this.#tipo);
    const giro = this.#giroHasta(m.rumbo);
    const ahora = apoyado ? desvio : null;
    if (paso === 'girar') {
      this.estado = { ...this.estado, giro, ahora };
      return giro !== null && giro >= GIRO_LISTO && this.#pasarA('segunda');
    }
    const quieto = apoyado && ruido <= RUIDO_APOYADO;
    this.#quietoDesde = quieto ? (this.#quietoDesde ?? m.t) : null;
    const avance = this.#quietoDesde === null ? 0 : Math.min(1, (m.t - this.#quietoDesde) / QUIETO_MS);
    this.estado = {
      ...this.estado,
      giro,
      ahora,
      quieto: avance,
      aviso: quieto ? null : apoyado ? 'se_movio' : 'mal_apoyado',
    };
    return avance >= 1 && this.tomar();
  }

  /** Toma la lectura con lo que se vio recién. La persona puede pedirlo si el celular tiembla un poco. */
  tomar(): boolean {
    const { paso, lecturas } = this.estado;
    if (paso !== 'primera' && paso !== 'segunda') return false;
    const redondeo = Math.max(0, ...this.#muestras.map((x) => x.redondeo));
    const lectura = tomarLectura(this.#muestras.map((x) => x.gravedad), this.#tipo, redondeo);
    if ('error' in lectura) {
      this.#quietoDesde = null;
      this.estado = { ...this.estado, quieto: 0, aviso: lectura.error === 'mal_apoyado' ? 'mal_apoyado' : 'se_movio' };
      return false;
    }
    const rumbo = this.#muestras.at(-1)!.rumbo;
    if (paso === 'primera') this.#rumboInicial = rumbo;
    this.estado = { ...this.estado, giro: this.#giroHasta(rumbo), lecturas: [...lecturas, lectura] };
    return this.#pasarA(paso === 'primera' ? 'girar' : 'lista');
  }

  /** La persona avisa que ya dio la media vuelta. Solo hace falta si el celular no sabe cuánto giró. */
  yaGiro(): void {
    if (this.estado.paso === 'girar') this.#pasarA('segunda');
  }

  #giroHasta(rumbo: number | null): number | null {
    return this.#rumboInicial === null || rumbo === null ? null : giroEntre(this.#rumboInicial, rumbo);
  }

  #pasarA(paso: EstadoMedidor['paso']): true {
    this.#muestras = [];
    this.#quietoDesde = null;
    this.estado = { ...this.estado, paso, quieto: paso === 'lista' ? 1 : 0, aviso: null };
    return true;
  }
}
