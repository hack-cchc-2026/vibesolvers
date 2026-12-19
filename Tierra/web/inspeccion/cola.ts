import { ErrorApi } from '../compartido/api.ts';
import type { Pendiente } from './copia.ts';
import type { Archivo, Envio, Fila, Guardado } from './guardado.ts';

/**
 * Lo que el celular tiene por subir. Va por tres carriles que no se esperan entre sí:
 * - `orden`: lo que hizo el inspector y sus fotos, de a uno y en el orden en que ocurrió.
 * - `cuadros`: el más nuevo primero, porque es el que le sirve al agente ahora.
 * - `video`: los tramos, cuando no queda nada más urgente.
 */
type Carril = 'orden' | 'cuadros' | 'video';

const CARRIL = { operacion: 'orden', captura: 'orden', cuadro: 'cuadros', tramo: 'video' } as const satisfies Record<
  Fila['clase'],
  Carril
>;

const CARRILES: readonly Carril[] = ['orden', 'cuadros', 'video'];

export const esPendiente = (f: Fila): f is Fila & Pendiente => CARRIL[f.clase] === 'orden';

/** Con un error del servidor que se repite tantas veces, se deja de insistir para no trabar lo demás. */
const INTENTOS = 4;
const ESPERA_MAXIMA = 20_000;

interface Opciones {
  guardado: Guardado;
  inspeccion: string;
  subir(fila: Fila, archivo: Archivo | null): Promise<void>;
  /** Cambió lo que hay por subir. */
  alCambiar(): void;
  /** El servidor no lo aceptó, y reintentar no lo va a arreglar. */
  alRechazar(fila: Fila, motivo: string): void;
  /** Se quitó el acceso: no tiene sentido seguir hasta que la persona entre de nuevo. */
  alPerderAcceso(motivo: string): void;
  /** Primera espera entre intentos, en milisegundos. Después se duplica. */
  espera?: number;
}

export class Cola {
  /** Lo que falta y lo que ya subió, pero todavía no se ve en el estado que manda el servidor. */
  filas: Fila[] = [];
  readonly #o: Opciones;
  readonly #subidas = new Set<number>();
  readonly #andando = new Set<Carril>();
  readonly #intentos = new Map<number, number>();
  #reloj: ReturnType<typeof setTimeout> | null = null;
  #fallos = 0;
  #detenida = false;

  constructor(opciones: Opciones) {
    this.#o = opciones;
  }

  async cargar(): Promise<void> {
    this.filas = await this.#o.guardado.cola(this.#o.inspeccion);
    this.#o.alCambiar();
  }

  async agregar(envio: Envio, archivo: Archivo | null = null): Promise<void> {
    const fila = await this.#o.guardado.encolar(this.#o.inspeccion, envio, archivo);
    this.filas = [...this.filas, fila].sort((a, b) => a.n - b.n);
    this.#o.alCambiar();
    this.#mover();
  }

  /** Operaciones y fotos que el servidor todavía no refleja, en orden. */
  get pendientes(): Pendiente[] {
    return this.filas.filter(esPendiente);
  }

  /** El último intento falló y se está esperando para probar de nuevo. */
  get trabada(): boolean {
    return this.#fallos > 0;
  }

  porSubir(carril?: Carril): number {
    return this.filas.filter((f) => !this.#subidas.has(f.n) && (!carril || CARRIL[f.clase] === carril)).length;
  }

  /** El estado del servidor ya incluye estas operaciones. */
  async reflejar(hechas: Record<string, unknown>): Promise<void> {
    const listas = this.filas.filter((f) => esPendiente(f) && f.clave in hechas);
    await Promise.all(listas.map((f) => this.#sacar(f)));
    if (listas.length > 0) this.#o.alCambiar();
  }

  /** Volvió la señal, o la persona pidió intentar de nuevo: no hay que esperar más. */
  despertar(): void {
    this.#detenida = false;
    this.#fallos = 0;
    if (this.#reloj) clearTimeout(this.#reloj);
    this.#reloj = null;
    this.#mover();
  }

  detener(): void {
    this.#detenida = true;
    if (this.#reloj) clearTimeout(this.#reloj);
    this.#reloj = null;
  }

  #siguiente(carril: Carril): Fila | undefined {
    const propias = this.filas.filter((f) => CARRIL[f.clase] === carril && !this.#subidas.has(f.n));
    return carril === 'cuadros' ? propias.at(-1) : propias[0];
  }

  #mover(): void {
    for (const carril of CARRILES) void this.#subirDe(carril);
  }

  async #subirDe(carril: Carril): Promise<void> {
    if (this.#detenida || this.#reloj || this.#andando.has(carril)) return;
    if (carril === 'video' && this.porSubir('orden') > 0) return;
    const fila = this.#siguiente(carril);
    if (!fila) return;
    this.#andando.add(carril);
    try {
      const archivo = fila.clase === 'operacion' ? null : await this.#o.guardado.archivo(fila.n);
      await this.#o.subir(fila, archivo);
      this.#fallos = 0;
      // Una operación sigue a la vista hasta que el estado del servidor la traiga.
      if (esPendiente(fila)) this.#subidas.add(fila.n);
      else await this.#sacar(fila);
      this.#o.alCambiar();
    } catch (e) {
      await this.#fallar(fila, e);
    } finally {
      this.#andando.delete(carril);
    }
    this.#mover();
  }

  async #fallar(fila: Fila, e: unknown): Promise<void> {
    const error = e instanceof ErrorApi ? e : new ErrorApi(String(e), 500);
    if (error.sinAcceso) {
      this.detener();
      this.#o.alPerderAcceso(error.message);
      return;
    }
    const intentos = (this.#intentos.get(fila.n) ?? 0) + 1;
    this.#intentos.set(fila.n, intentos);
    // Sin red se espera lo que haga falta; si es el servidor el que falla con esto, no.
    if (!error.pasajero || (error.estado === 500 && intentos >= INTENTOS)) {
      await this.#sacar(fila);
      this.#o.alRechazar(fila, error.message);
      this.#o.alCambiar();
      return;
    }
    const espera = Math.min(ESPERA_MAXIMA, (this.#o.espera ?? 1000) * 2 ** this.#fallos++);
    this.#reloj ??= setTimeout(() => {
      this.#reloj = null;
      this.#mover();
    }, espera);
    this.#o.alCambiar();
  }

  async #sacar(fila: Fila): Promise<void> {
    this.filas = this.filas.filter((f) => f.n !== fila.n);
    this.#subidas.delete(fila.n);
    this.#intentos.delete(fila.n);
    await this.#o.guardado.sacar(fila.n);
  }
}
