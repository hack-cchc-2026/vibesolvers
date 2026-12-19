import type { Agente, Encargo } from '../../agentes/arnes.ts';
import type { Bloque } from '../../agentes/fuentes.ts';
import { INTENTOS } from '../../almacen/tareas.ts';
import type { Hallazgo, Tarea } from '../../dominio/tipos.ts';
import { avisarFallo } from '../avisos.ts';
import type { Puertos } from '../puertos.ts';
import { type Visita, visitaDe } from '../visita.ts';

/** Lo que ya está hecho. Vive en la tarea programada, así sobrevive a un reinicio. */
export interface Avance {
  /** Los cuadros de cada tramo. Se fijan al partir: si algo llega tarde, no cambia lo ya revisado. */
  tramos: string[][] | null;
  /** Qué tramos ya miró el Revisor. */
  revisados: number[];
}

type Pedido<T> = Omit<Encargo<T, undefined>, 'contexto' | 'caso' | 'bloques'> & {
  hallazgo?: string;
  bloques: () => Promise<Bloque[]>;
};

/** Una consolidación en marcha: qué se ha hecho, qué falló y si se puede contar con los agentes. */
export class Trabajo {
  readonly p: Puertos;
  readonly id: string;
  readonly visita: Visita;
  /** Hallazgos que ya se intentó escribir en esta vuelta. */
  readonly intentados = new Set<string>();
  readonly #tarea: Tarea;
  readonly #fallas: string[] = [];
  #avance: Avance;
  #sinAgentes: string | null = null;

  constructor(p: Puertos, tarea: Tarea) {
    this.p = p;
    this.id = tarea.clave;
    this.visita = visitaDe(p, tarea.clave);
    this.#tarea = tarea;
    this.#avance = { tramos: null, revisados: [], ...tarea.datos };
    if (p.arnes.falta) this.#detener(p.arnes.falta.message, p.arnes.falta.falta);
  }

  get avance(): Avance {
    return this.#avance;
  }

  anotar(cambios: Partial<Avance>): void {
    this.#avance = { ...this.#avance, ...cambios };
    this.p.almacen.cambiar('tareas', this.#tarea.id, { datos: { ...this.#avance } }, 'sistema', 'avanzar');
  }

  /** Por qué los agentes no pueden trabajar. Insistir no sirve: falta la clave o el saldo. */
  get sinAgentes(): string | null {
    return this.#sinAgentes;
  }

  #detener(error: string, falta: string): void {
    this.#sinAgentes = error;
    avisarFallo(this.p, { error, falta }, '', {});
  }

  /** Nulo si el agente no pudo. La falla queda anotada y lo demás sigue. */
  async pedir<T>(agente: Agente, pedido: Pedido<T>): Promise<{ datos: T; decision: string } | null> {
    if (this.#sinAgentes) return null;
    const { hallazgo, bloques, ...resto } = pedido;
    try {
      const r = await this.p.arnes.correr<T, undefined>(agente, {
        ...resto,
        bloques: await bloques(),
        caso: { unidad: this.visita.unidad.id, inspeccion: this.id, ...(hallazgo && { hallazgo }) },
        contexto: undefined,
      });
      if (r.fin === 'ok' && r.datos) return { datos: r.datos, decision: r.decision.id };
      const error = r.error ?? 'El agente no entregó una respuesta';
      if (r.falta) this.#detener(error, r.falta);
      else this.#fallas.push(error);
    } catch (e) {
      console.error(`${this.id}, ${pedido.paso}:`, e);
      this.#fallas.push(e instanceof Error ? e.message : String(e));
    }
    return null;
  }

  /** Si algo falló, se deja para otro intento; lo hecho ya está guardado. El último sigue sin eso. */
  exigirCompleto(): void {
    if (this.#fallas.length > 0 && this.#tarea.intentos < INTENTOS) throw new Error(this.#fallas[0]);
  }
}

const A_LA_VEZ = 4;

/** De a pocos a la vez, para no chocar con los límites del servicio. */
export async function deAPocos<T>(lista: T[], hacer: (x: T) => Promise<void>): Promise<void> {
  const cola = [...lista];
  const uno = async () => {
    for (let x = cola.shift(); x !== undefined; x = cola.shift()) await hacer(x);
  };
  await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, cola.length) }, uno));
}

/** El elemento y el recinto, con sus nombres. */
export const lugarDe = ({ planta }: Visita, h: Pick<Hallazgo, 'recinto' | 'elemento'>): string =>
  [
    planta.elementos.find((e) => e.id === h.elemento)?.nombre,
    planta.recintos.find((r) => r.id === h.recinto)?.nombre,
  ]
    .filter(Boolean)
    .join(', ');
