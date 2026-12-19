// Por dónde salen los mensajes a cada actor (SMS/WhatsApp al cliente, correo con la orden y el
// .ics al subcontratista, aviso a la jefatura). Es una interfaz chica: en el demo, la BandejaDemo
// los deja guardados para verlos en /api/bandeja sin mandar nada a nadie; en producción se
// cambia por un adaptador de Twilio/WhatsApp Business o de correo (docs/integracion-real.md).

import type { MensajeSaliente } from "./documentos.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

export interface CanalSalida {
  enviar(mensaje: MensajeSaliente, ahora: Date): Promise<void>;
}

export interface Enviado extends MensajeSaliente {
  id: string;
  creado: string;
  /** Siempre «demo»: no salió a ningún proveedor. */
  via: "demo";
}

const MAX_BANDEJA = 30;

/** El adaptador del demo: guarda lo que se habría enviado (sin los adjuntos, que se regeneran). */
export class BandejaDemo implements CanalSalida {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Enviado[]> {
    return (await this.almacen.get<Enviado[]>("bandeja")) ?? [];
  }

  async enviar(mensaje: MensajeSaliente, ahora: Date): Promise<void> {
    const n = ((await this.almacen.get<number>("seq_bandeja")) ?? 0) + 1;
    const enviado: Enviado = {
      ...mensaje,
      adjuntos: mensaje.adjuntos.map((a) => ({
        ...a,
        contenido: `(${String(a.contenido.length)} caracteres)`,
      })),
      id: `MSJ-${String(n)}`,
      creado: ahora.toISOString(),
      via: "demo",
    };
    await guardarJuntas(this.almacen, {
      seq_bandeja: n,
      bandeja: [...(await this.lista()), enviado].slice(-MAX_BANDEJA),
    });
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { bandeja: [], seq_bandeja: 0 });
  }
}
