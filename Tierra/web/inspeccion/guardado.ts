import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { Pendiente } from './copia.ts';

/** Se guarda como bytes: Safari no siempre recupera un Blob desde IndexedDB. */
export interface Archivo {
  bytes: ArrayBuffer;
  tipo: string;
}

/** Lo que espera para subir. Su archivo, si tiene, va aparte: en memoria solo queda la ficha. */
export type Envio =
  | Pendiente
  | { clase: 'cuadro'; ms: number; cambio: number }
  | { clase: 'tramo'; desde: number; hasta: number };

/** `n` es el orden de llegada y lo pone la base de datos. */
export type Fila = Envio & { n: number; inspeccion: string };

export interface VisitaGuardada {
  id: string;
  proyecto: string;
  estado: EstadoVisita;
  /** Cuánto adelanta el reloj del servidor al del celular, en milisegundos. */
  desfase: number;
}

const esperar = <T>(pedido: IDBRequest<T>) =>
  new Promise<T>((listo, falla) => {
    pedido.onsuccess = () => listo(pedido.result);
    pedido.onerror = () => falla(pedido.error);
  });

const terminar = (t: IDBTransaction) =>
  new Promise<void>((listo, falla) => {
    t.oncomplete = () => listo();
    t.onabort = () => falla(t.error);
  });

/** Lo que el celular guarda en el navegador, para seguir después de cerrar la pestaña o perder la señal. */
export class Guardado {
  readonly #db: IDBDatabase;

  private constructor(db: IDBDatabase) {
    this.#db = db;
  }

  static async abrir(nombre = 'tierra'): Promise<Guardado> {
    const pedido = indexedDB.open(nombre, 1);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      db.createObjectStore('visitas', { keyPath: 'id' });
      db.createObjectStore('cola', { keyPath: 'n', autoIncrement: true }).createIndex('inspeccion', 'inspeccion');
      db.createObjectStore('archivos');
    };
    const db = await esperar(pedido);
    // Otra pestaña con una versión más nueva necesita que esta suelte la base.
    db.onversionchange = () => db.close();
    return new Guardado(db);
  }

  async visita(id: string): Promise<VisitaGuardada | null> {
    const t = this.#db.transaction('visitas');
    return (await esperar<VisitaGuardada | undefined>(t.objectStore('visitas').get(id))) ?? null;
  }

  async guardarVisita(v: VisitaGuardada): Promise<void> {
    const t = this.#db.transaction('visitas', 'readwrite');
    t.objectStore('visitas').put(v);
    await terminar(t);
  }

  cola(inspeccion: string): Promise<Fila[]> {
    return esperar(this.#db.transaction('cola').objectStore('cola').index('inspeccion').getAll(inspeccion));
  }

  async encolar(inspeccion: string, envio: Envio, archivo: Archivo | null): Promise<Fila> {
    const t = this.#db.transaction(['cola', 'archivos'], 'readwrite');
    const n = (await esperar(t.objectStore('cola').add({ ...envio, inspeccion }))) as number;
    if (archivo) t.objectStore('archivos').add(archivo, n);
    await terminar(t);
    return { ...envio, inspeccion, n };
  }

  /** Lo que espera para subir se busca por su número en la cola; lo que se bajó, por su clave. */
  async archivo(cual: number | string): Promise<Archivo | null> {
    const t = this.#db.transaction('archivos');
    return (await esperar<Archivo | undefined>(t.objectStore('archivos').get(cual))) ?? null;
  }

  /** Algo que se bajó del servidor y que hace falta tener sin señal. */
  async guardarArchivo(clave: string, archivo: Archivo): Promise<void> {
    const t = this.#db.transaction('archivos', 'readwrite');
    t.objectStore('archivos').put(archivo, clave);
    await terminar(t);
  }

  async sacar(n: number): Promise<void> {
    const t = this.#db.transaction(['cola', 'archivos'], 'readwrite');
    t.objectStore('cola').delete(n);
    t.objectStore('archivos').delete(n);
    await terminar(t);
  }

  cerrar(): void {
    this.#db.close();
  }
}
