// Tareas programadas persistentes: cada acción pendiente tiene responsable, vencimiento, siguiente
// paso, historial y una clave que evita duplicados. El Durable Object las corre con alarm() (y las
// pruebas, con un reloj fijo). Una tarea vencida que no se puede resolver se reprograma con motivo.

import { guardarJuntas, type Almacen } from "./tipos.ts";

type Simple = string | number | boolean | null;

export interface Tarea {
  id: string;
  /** Evita duplicados: no hay dos tareas pendientes con la misma clave. */
  clave: string;
  tipo: string;
  datos: Record<string, Simple>;
  responsable: string;
  vence: string;
  siguiente_paso: string;
  estado: "pendiente" | "hecha" | "cancelada";
  intentos: number;
  historial: { hora: string; detalle: string }[];
}

const MAX_TAREAS = 200;

export class Tareas {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Tarea[]> {
    return (await this.almacen.get<Tarea[]>("tareas")) ?? [];
  }

  private async guardar(lista: Tarea[]): Promise<void> {
    await guardarJuntas(this.almacen, { tareas: lista.slice(-MAX_TAREAS) });
  }

  /** Programa una tarea; si ya hay una pendiente con esa clave, devuelve esa (sin duplicar). */
  async programar(
    t: Pick<Tarea, "clave" | "tipo" | "datos" | "responsable" | "siguiente_paso"> & { vence: Date },
    ahora: Date,
  ): Promise<{ tarea: Tarea; nueva: boolean }> {
    const lista = await this.lista();
    const previa = lista.find((x) => x.clave === t.clave && x.estado === "pendiente");
    if (previa) return { tarea: previa, nueva: false };
    const n = ((await this.almacen.get<number>("seq_tarea")) ?? 0) + 1;
    const tarea: Tarea = {
      ...t,
      id: `TAR-${String(n)}`,
      vence: t.vence.toISOString(),
      estado: "pendiente",
      intentos: 0,
      historial: [{ hora: ahora.toISOString(), detalle: `Programada: ${t.siguiente_paso}` }],
    };
    await guardarJuntas(this.almacen, {
      seq_tarea: n,
      tareas: [...lista, tarea].slice(-MAX_TAREAS),
    });
    return { tarea, nueva: true };
  }

  /** Las pendientes ya vencidas; con `tipos`, solo de esos tipos (las automáticas). */
  async vencidas(ahora: Date, tipos?: readonly string[]): Promise<Tarea[]> {
    return (await this.lista()).filter(
      (t) =>
        t.estado === "pendiente" &&
        Date.parse(t.vence) <= ahora.getTime() &&
        (!tipos || tipos.includes(t.tipo)),
    );
  }

  /** Cuándo vence la próxima pendiente (para la alarma del Durable Object); null si no hay. */
  async proxima(tipos?: readonly string[]): Promise<Date | null> {
    const pendientes = (await this.lista()).filter(
      (t) => t.estado === "pendiente" && (!tipos || tipos.includes(t.tipo)),
    );
    const min = Math.min(...pendientes.map((t) => Date.parse(t.vence)));
    return Number.isFinite(min) ? new Date(min) : null;
  }

  private async cambiar(id: string, cambio: (t: Tarea) => Tarea): Promise<void> {
    const lista = await this.lista();
    await this.guardar(lista.map((t) => (t.id === id ? cambio(t) : t)));
  }

  async terminar(
    id: string,
    detalle: string,
    ahora: Date,
    estado: "hecha" | "cancelada" = "hecha",
  ): Promise<void> {
    await this.cambiar(id, (t) => ({
      ...t,
      estado,
      historial: [...t.historial, { hora: ahora.toISOString(), detalle }],
    }));
  }

  /** Sigue pendiente, con un vencimiento nuevo y el motivo en el historial. */
  async reprogramar(id: string, vence: Date, detalle: string, ahora: Date): Promise<void> {
    await this.cambiar(id, (t) => ({
      ...t,
      vence: vence.toISOString(),
      intentos: t.intentos + 1,
      historial: [...t.historial, { hora: ahora.toISOString(), detalle }],
    }));
  }

  /** Cancela las pendientes con esa clave (p. ej. el acuse llegó antes del respaldo). */
  async cancelarClave(clave: string, detalle: string, ahora: Date): Promise<number> {
    const lista = await this.lista();
    let n = 0;
    const nueva = lista.map((t) => {
      if (t.clave !== clave || t.estado !== "pendiente") return t;
      n++;
      return {
        ...t,
        estado: "cancelada" as const,
        historial: [...t.historial, { hora: ahora.toISOString(), detalle }],
      };
    });
    if (n) await this.guardar(nueva);
    return n;
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { tareas: [], seq_tarea: 0 });
  }
}
