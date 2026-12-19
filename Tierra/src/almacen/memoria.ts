import { type AlmacenBase, type Filtro, NoExiste, type NombreTabla, type Opciones, type Tablas } from './almacen.ts';

type Fila = { id: string };

const campoDe = (fila: object, campo: string) =>
  campo.split('.').reduce<unknown>((v, parte) => (v as Record<string, unknown> | null)?.[parte], fila) ?? null;

/**
 * El almacén, sin disco y sin historia. Con él, el celular corre los mismos casos de uso que el
 * servidor sobre su copia de la visita: lo que se toca sin señal se ve al tiro, con las reglas de
 * siempre. Lo que de verdad ocurrió lo decide después el servidor, cuando la cola llega.
 */
export class AlmacenMemoria implements AlmacenBase {
  #tablas = new Map<string, Map<string, Fila>>();
  #hechas = new Map<string, unknown>();
  #nivel = 0;
  #ultimo = 0;
  readonly #reloj: () => Date;

  constructor(reloj: () => Date = () => new Date()) {
    this.#reloj = reloj;
  }

  cargar<T extends NombreTabla>(tabla: T, filas: readonly Tablas[T][]): void {
    this.#tablas.set(tabla, new Map(filas.map((f) => [f.id, f])));
  }

  ahora(): Date {
    return this.#reloj();
  }

  leer<T extends NombreTabla>(tabla: T, id: string): Tablas[T] | null {
    return (this.#tablas.get(tabla)?.get(id) as Tablas[T] | undefined) ?? null;
  }

  exigir<T extends NombreTabla>(tabla: T, id: string): Tablas[T] {
    const fila = this.leer(tabla, id);
    if (!fila) throw new NoExiste(tabla, id);
    return fila;
  }

  buscar<T extends NombreTabla>(
    tabla: T,
    filtro: Filtro<T> = {},
    { orden, descendente = false, limite }: Opciones<T> = {},
  ): Tablas[T][] {
    const condiciones = Object.entries(filtro).filter(([, valor]) => valor !== undefined);
    const filas = [...(this.#tablas.get(tabla)?.values() ?? [])].filter((fila) =>
      condiciones.every(([campo, valor]) => {
        const tiene = campoDe(fila, campo);
        return Array.isArray(valor) ? valor.includes(tiene) : tiene === valor;
      }),
    ) as Tablas[T][];
    if (orden) {
      const de = (f: Tablas[T]) => campoDe(f, orden) as string | number;
      filas.sort((a, b) => (de(a) < de(b) ? -1 : de(a) > de(b) ? 1 : 0));
    }
    if (descendente) filas.reverse();
    return limite === undefined ? filas : filas.slice(0, limite);
  }

  uno<T extends NombreTabla>(tabla: T, filtro: Filtro<T>, opciones: Opciones<T> = {}) {
    return this.buscar(tabla, filtro, { ...opciones, limite: 1 })[0] ?? null;
  }

  contar<T extends NombreTabla>(tabla: T, filtro: Filtro<T> = {}): number {
    return this.buscar(tabla, filtro).length;
  }

  guardar<T extends NombreTabla>(tabla: T, fila: Tablas[T], _quien = '', _que = ''): Tablas[T] {
    let filas = this.#tablas.get(tabla);
    if (!filas) this.#tablas.set(tabla, (filas = new Map()));
    filas.set(fila.id, fila);
    return fila;
  }

  cambiar<T extends NombreTabla>(tabla: T, id: string, cambios: Partial<Tablas[T]>): Tablas[T] {
    return this.guardar(tabla, { ...this.exigir(tabla, id), ...cambios, id });
  }

  transaccion<R>(f: () => R): R {
    const antes = this.#nivel === 0 ? new Map([...this.#tablas].map(([t, filas]) => [t, new Map(filas)])) : null;
    this.#nivel++;
    try {
      return f();
    } catch (e) {
      if (antes) this.#tablas = antes;
      throw e;
    } finally {
      this.#nivel--;
    }
  }

  /** Provisorio: el número de verdad lo pone el servidor. */
  siguienteId(prefijo: string): string {
    return `${prefijo}-sin-subir-${++this.#ultimo}`;
  }

  unaVez<R>(clave: string, f: () => R): R {
    if (this.#hechas.has(clave)) return this.#hechas.get(clave) as R;
    const respuesta = this.transaccion(f);
    this.#hechas.set(clave, respuesta);
    return respuesta;
  }
}
