// Por dónde salen los mensajes a cada actor (SMS/WhatsApp al cliente, correo con la orden y el
// .ics al subcontratista, aviso a la jefatura, solicitud a la constructora). Es una interfaz chica:
// en el demo los mensajes quedan guardados en la bandeja para verlos en /api/bandeja sin mandar
// nada a nadie; en producción se cambia por un adaptador de Twilio/WhatsApp Business o de correo
// (docs/integracion-real.md).
//
// SalidaControlada revalida justo antes de cada envío el modo (demo / observación / piloto), la
// pausa global, la del caso y la de la campaña, y los edificios habilitados en piloto. Lo que no
// sale queda igual en la bandeja con su estado y su motivo: nunca se cuenta como enviado.

import type { MensajeSaliente } from "./documentos.ts";
import { pausaQueAplica, type EstadoGobernanza, type Gobernanza } from "./gobernanza.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

interface CanalSalida {
  enviar(mensaje: MensajeSaliente, ahora: Date): Promise<void>;
}

export type EstadoSalida =
  | "enviado_demo"
  | "pendiente"
  | "bloqueado_observacion"
  | "detenido_pausa"
  | "fuera_de_piloto"
  | "cola_manual";

export const NOMBRE_ESTADO_SALIDA: Readonly<Record<EstadoSalida, string>> = {
  enviado_demo: "Quedó en la bandeja del demo (no salió a ningún proveedor)",
  pendiente: "Programado: se revalida antes de salir",
  bloqueado_observacion: "No enviado: modo observación (propuesta interna)",
  detenido_pausa: "No enviado: pausa",
  fuera_de_piloto: "No enviado: el edificio no está habilitado en el piloto",
  cola_manual: "No enviado: cola de gestión manual (sin telefonía verificada)",
};

/** Lo que la revalidación necesita saber del mensaje, además de su texto. */
export interface ContextoSalida {
  /** El caso (reclamo o incidente) al que pertenece: su pausa lo detiene. */
  caso?: string | null;
  campana?: string | null;
  proyecto?: string | null;
  /** Alerta de emergencia del protocolo del edificio: no pasa por la cola de aprobaciones. */
  urgente?: boolean;
  /** La aprobación que la autorizó (contacto preventivo), si la necesitó. */
  aprobacion?: string | null;
}

export interface Enviado extends MensajeSaliente {
  id: string;
  creado: string;
  /** «demo» si quedó en la bandeja del demo; «ninguna» si no salió por ningún canal. */
  via: "demo" | "ninguna";
  estado: EstadoSalida;
  motivo: string;
  caso: string | null;
  campana: string | null;
  proyecto: string | null;
  urgente: boolean;
  aprobacion: string | null;
  /** Para los programados: desde cuándo puede salir. */
  programado: string | null;
}

/** La revalidación, pura: qué pasa con una salida según la gobernanza de este momento. */
export function decidirSalida(
  g: Pick<EstadoGobernanza, "modo" | "pausas" | "edificios_piloto" | "telefonia_verificada">,
  ctx: ContextoSalida,
): { estado: EstadoSalida; motivo: string } {
  const pausa = pausaQueAplica(g.pausas, ctx);
  if (pausa)
    return {
      estado: "detenido_pausa",
      motivo: `Pausa ${pausa.alcance === "global" ? "global" : `del ${pausa.alcance} ${pausa.id}`}: ${pausa.motivo}`,
    };
  if (g.modo === "demo")
    return { estado: "enviado_demo", motivo: "Modo demo: destinatarios ficticios, nada sale" };
  if (g.modo === "observacion")
    return {
      estado: "bloqueado_observacion",
      motivo: "Modo observación: las salidas están bloqueadas",
    };
  if (ctx.proyecto && !g.edificios_piloto.includes(ctx.proyecto))
    return { estado: "fuera_de_piloto", motivo: `${ctx.proyecto} no está habilitado en el piloto` };
  return {
    estado: "cola_manual",
    motivo: g.telefonia_verificada
      ? "No hay adaptador de proveedor conectado: queda para gestión manual"
      : "Falta verificar la telefonía: queda para gestión manual, etiquetado como no enviado",
  };
}

const MAX_BANDEJA = 80;

/** La bandeja con la revalidación antes de cada envío. Implementa CanalSalida. */
export class SalidaControlada implements CanalSalida {
  private readonly almacen: Almacen;
  private readonly gobernanza: Gobernanza;

  constructor(almacen: Almacen, gobernanza: Gobernanza) {
    this.almacen = almacen;
    this.gobernanza = gobernanza;
  }

  async lista(): Promise<Enviado[]> {
    return (await this.almacen.get<Enviado[]>("bandeja")) ?? [];
  }

  async enviar(mensaje: MensajeSaliente, ahora: Date): Promise<void> {
    await this.enviarCon(mensaje, { caso: mensaje.reclamo_id }, ahora);
  }

  /** Revalida y deja el mensaje en la bandeja con su estado. */
  async enviarCon(mensaje: MensajeSaliente, ctx: ContextoSalida, ahora: Date): Promise<Enviado> {
    const { estado, motivo } = decidirSalida(await this.gobernanza.estado(), ctx);
    return this.agregar(mensaje, ctx, estado, motivo, null, ahora);
  }

  /** Un envío para más tarde: queda pendiente y se revalida al momento de salir. */
  async programar(
    mensaje: MensajeSaliente,
    ctx: ContextoSalida,
    cuando: Date,
    ahora: Date,
  ): Promise<Enviado> {
    return this.agregar(mensaje, ctx, "pendiente", "Programado", cuando.toISOString(), ahora);
  }

  /**
   * Los pendientes que ya vencieron se revalidan uno por uno. Si hay una pausa que los alcanza,
   * siguen pendientes (no salen) hasta que la jefatura reanude.
   */
  async procesarPendientes(ahora: Date): Promise<Enviado[]> {
    const g = await this.gobernanza.estado();
    const lista = await this.lista();
    const procesados: Enviado[] = [];
    const nueva = lista.map((m) => {
      if (m.estado !== "pendiente" || !m.programado || Date.parse(m.programado) > ahora.getTime())
        return m;
      const d = decidirSalida(g, m);
      if (d.estado === "detenido_pausa") return { ...m, motivo: `Retenido: ${d.motivo}` };
      const listo: Enviado = {
        ...m,
        estado: d.estado,
        motivo: d.motivo,
        via: d.estado === "enviado_demo" ? "demo" : "ninguna",
      };
      procesados.push(listo);
      return listo;
    });
    // Guarda si algo salió o cambió el motivo de un retenido.
    if (nueva.some((m, i) => m !== lista[i])) await guardarJuntas(this.almacen, { bandeja: nueva });
    return procesados;
  }

  private async agregar(
    mensaje: MensajeSaliente,
    ctx: ContextoSalida,
    estado: EstadoSalida,
    motivo: string,
    programado: string | null,
    ahora: Date,
  ): Promise<Enviado> {
    const n = ((await this.almacen.get<number>("seq_bandeja")) ?? 0) + 1;
    const enviado: Enviado = {
      ...mensaje,
      // Sin los adjuntos, que se regeneran (la orden y el .ics).
      adjuntos: mensaje.adjuntos.map((a) => ({
        ...a,
        contenido: `(${String(a.contenido.length)} caracteres)`,
      })),
      id: `MSJ-${String(n)}`,
      creado: ahora.toISOString(),
      via: estado === "enviado_demo" ? "demo" : "ninguna",
      estado,
      motivo,
      caso: ctx.caso ?? mensaje.reclamo_id,
      campana: ctx.campana ?? null,
      proyecto: ctx.proyecto ?? null,
      urgente: Boolean(ctx.urgente),
      aprobacion: ctx.aprobacion ?? null,
      programado,
    };
    await guardarJuntas(this.almacen, {
      seq_bandeja: n,
      bandeja: [...(await this.lista()), enviado].slice(-MAX_BANDEJA),
    });
    return enviado;
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { bandeja: [], seq_bandeja: 0 });
  }
}
