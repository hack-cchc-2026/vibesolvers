// Por dónde salen los mensajes a cada actor (SMS/WhatsApp al cliente, correo con la orden y el
// .ics al subcontratista, aviso a la jefatura, solicitud a la constructora). Todo queda en la
// bandeja (/api/bandeja y /gobernanza) con su estado; en el demo no sale nada a nadie.
//
// SalidaControlada revalida cada salida justo antes de salir: pausa, modo, edificio y telefonía.
// Motivo: entre la decisión y la salida, la jefatura puede pausar o cambiar el modo.
// La salida va al proveedor solo si cumple todo esto:
// - modo piloto con el edificio habilitado, o modo producción (todos los edificios);
// - ninguna pausa global, del caso o de la campaña;
// - telefonía verificada;
// - un proveedor para ese canal (src/dominio/mensajeria.ts, src/transporte/twilio.ts).
// Lo que no sale queda en la bandeja con su estado y su motivo, y nunca cuenta como enviado.
// Una falla reintentable del proveedor vuelve a pendiente (máximo 2 veces) y se revalida otra vez.
//
// Lo que cuenta como enviado se avisa una vez a `alEnviar` (en el Worker, el chat estilo WhatsApp
// del destinatario: src/dominio/chat-avisos.ts); lo que no sale nunca se avisa.

import type { MensajeSaliente } from "./documentos.ts";
import { pausaQueAplica, type EstadoGobernanza, type Gobernanza } from "./gobernanza.ts";
import {
  aE164,
  envioDe,
  rutaDeEnvio,
  type CanalProveedor,
  type ProveedorSalida,
  type ResultadoProveedor,
  type RutaProveedor,
} from "./mensajeria.ts";
import { partesLocales } from "./tiempo.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

export type EstadoSalida =
  | "enviado"
  | "enviado_demo"
  | "pendiente"
  | "bloqueado_observacion"
  | "detenido_pausa"
  | "fuera_de_piloto"
  | "cola_manual";

export const NOMBRE_ESTADO_SALIDA: Readonly<Record<EstadoSalida, string>> = {
  enviado: "Enviado: el proveedor lo aceptó (la entrega al teléfono no está confirmada)",
  enviado_demo: "Quedó en la bandeja del demo (no salió a ningún proveedor)",
  pendiente: "Programado: se revalida antes de salir",
  bloqueado_observacion: "No enviado: modo observación (propuesta interna)",
  detenido_pausa: "No enviado: pausa",
  fuera_de_piloto: "No enviado: el edificio no está habilitado en el piloto",
  cola_manual: "No enviado: cola de gestión manual",
};

/** Si la salida cuenta como hecha: la del demo (a la bandeja) o la que aceptó el proveedor. */
export function cuentaComoEnviado(estado: string | null): boolean {
  return estado === "enviado" || estado === "enviado_demo";
}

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
  /**
   * Alerta al propio equipo (protocolo de crisis): no pasa por el filtro de edificios del piloto.
   * Con `urgente`, sale también con pausa y en modo observación.
   * Motivo: una crisis no tiene edificio y la alerta no sale a residentes.
   */
  interno?: boolean;
}

export interface Enviado extends MensajeSaliente {
  id: string;
  creado: string;
  /** «demo» si quedó en la bandeja del demo; el proveedor si salió; «ninguna» si no salió. */
  via: "demo" | "ninguna" | ProveedorSalida["nombre"];
  estado: EstadoSalida;
  motivo: string;
  caso: string | null;
  campana: string | null;
  proyecto: string | null;
  urgente: boolean;
  aprobacion: string | null;
  /** Para los programados: desde cuándo puede salir. */
  programado: string | null;
  /** El id que devolvió el proveedor (SID de Twilio) si salió. */
  id_proveedor?: string | null;
  /** El canal por el que salió de verdad (WhatsApp sin plantilla puede salir por SMS). */
  canal_usado?: CanalProveedor | null;
  /** Reintentos ya programados por fallas reintentables del proveedor. */
  reintentos?: number;
}

type RutaLista = Extract<RutaProveedor, { ok: true }>;

/** La revalidación deja salir el mensaje por el proveedor, por esta ruta. */
interface SalePorProveedor {
  estado: "proveedor";
  motivo: string;
  ruta: RutaLista;
}

/**
 * La revalidación pura: decide el estado de una salida con la gobernanza de este momento.
 * Orden: pausa, modo demo, modo observación, edificio en piloto, telefonía, proveedor.
 * Con `ruta` lista devuelve «proveedor».
 * La salida queda «enviado» solo con la respuesta del proveedor.
 * Peligro: en piloto, una salida sin `ctx.proyecto` no sale. Sin edificio no se sabe si está
 * en el piloto.
 */
export function decidirSalida(
  g: Pick<EstadoGobernanza, "modo" | "pausas" | "edificios_piloto" | "telefonia_verificada">,
  ctx: ContextoSalida,
  ruta?: RutaProveedor,
): { estado: EstadoSalida; motivo: string } | SalePorProveedor {
  // Peligro: una alerta interna y urgente (el protocolo de crisis) sale también con pausa y en
  // modo observación. Motivo: una persona puede estar en riesgo, y la alerta va al propio equipo.
  const critica = Boolean(ctx.interno && ctx.urgente);
  const pausa = critica ? null : pausaQueAplica(g.pausas, ctx);
  if (pausa)
    return {
      estado: "detenido_pausa",
      motivo: `Pausa ${pausa.alcance === "global" ? "global" : `del ${pausa.alcance} ${pausa.id}`}: ${pausa.motivo}`,
    };
  if (g.modo === "demo")
    return { estado: "enviado_demo", motivo: "Modo demo: destinatarios ficticios, nada sale" };
  if (g.modo === "observacion" && !critica)
    return {
      estado: "bloqueado_observacion",
      motivo: "Modo observación: las salidas están bloqueadas",
    };
  // En producción salen todos los edificios. En piloto salen solo los edificios habilitados.
  if (g.modo === "piloto" && !ctx.proyecto && !ctx.interno)
    return {
      estado: "fuera_de_piloto",
      motivo: "Sin edificio: en piloto solo salen los edificios habilitados",
    };
  if (
    g.modo === "piloto" &&
    !ctx.interno &&
    ctx.proyecto &&
    !g.edificios_piloto.includes(ctx.proyecto)
  )
    return { estado: "fuera_de_piloto", motivo: `${ctx.proyecto} no está habilitado en el piloto` };
  if (!g.telefonia_verificada)
    return {
      estado: "cola_manual",
      motivo: "Falta verificar la telefonía: queda para gestión manual, etiquetado como no enviado",
    };
  if (ruta?.ok) return { estado: "proveedor", motivo: ruta.nota, ruta };
  return {
    estado: "cola_manual",
    motivo: ruta?.motivo ?? "No hay adaptador de proveedor conectado: queda para gestión manual",
  };
}

const MAX_BANDEJA = 80;
/** Reintentos ante fallas reintentables del proveedor (429, 5xx, red), y la espera de cada uno. */
const MAX_REINTENTOS = 2;
const ESPERA_REINTENTO_MIN = [2, 10] as const;
/** Mientras se espera la respuesta del proveedor: si queda así, no se confirmó que saliera. */
const EN_CURSO = "Enviando al proveedor: si queda así, no se confirmó que saliera";

function horaLocal(d: Date): string {
  const p = partesLocales(d);
  return `${String(p.hora).padStart(2, "0")}:${String(p.minuto).padStart(2, "0")}`;
}

/** Lo que cambia en la bandeja con la respuesta del proveedor. */
function trasEnviar(
  m: Pick<Enviado, "reintentos">,
  ruta: RutaLista,
  r: ResultadoProveedor,
  proveedor: ProveedorSalida["nombre"],
  ahora: Date,
  reintentar: boolean,
): Partial<Enviado> {
  if (r.ok)
    return {
      estado: "enviado",
      via: proveedor,
      id_proveedor: r.id_proveedor,
      canal_usado: ruta.canal,
      programado: null,
      motivo: `Enviado por ${proveedor} (${ruta.canal})${ruta.nota ? `. ${ruta.nota}` : ""}`,
    };
  const hechos = m.reintentos ?? 0;
  if (reintentar && r.reintentable && hechos < MAX_REINTENTOS) {
    const espera = ESPERA_REINTENTO_MIN[hechos] ?? 10;
    const cuando = new Date(ahora.getTime() + espera * 60_000);
    return {
      estado: "pendiente",
      via: "ninguna",
      programado: cuando.toISOString(),
      reintentos: hechos + 1,
      motivo: `No salió: falló ${proveedor} (${r.error}). Reintento ${String(hechos + 1)} de ${String(MAX_REINTENTOS)} a las ${horaLocal(cuando)}`,
    };
  }
  const agotados = reintentar && r.reintentable;
  return {
    estado: "cola_manual",
    via: "ninguna",
    programado: null,
    motivo: `No enviado: falló ${proveedor} (${r.error})${agotados ? ` después de ${String(MAX_REINTENTOS)} reintentos` : ""}; queda para gestión manual`,
  };
}

/** Las últimas veces que cada teléfono escribió por WhatsApp (abre la ventana de 24 horas). */
const CLAVE_VENTANA = "whatsapp_ventana";
const VENTANA_MS = 24 * 3_600_000;
const MAX_VENTANAS = 500;

/** Anota que ese teléfono escribió por WhatsApp: por 24 horas se le contesta con texto libre. */
export async function anotarEntranteWhatsApp(
  almacen: Almacen,
  telefono: string,
  ahora: Date,
): Promise<void> {
  const clave = aE164(telefono);
  const previas = (await almacen.get<Record<string, string>>(CLAVE_VENTANA)) ?? {};
  const vigentes = Object.entries(previas).filter(
    ([t, hora]) => t !== clave && ahora.getTime() - Date.parse(hora) < VENTANA_MS,
  );
  await guardarJuntas(almacen, {
    [CLAVE_VENTANA]: Object.fromEntries(
      [...vigentes, [clave, ahora.toISOString()] as const].slice(-MAX_VENTANAS),
    ),
  });
}

/** Lo que se hace con cada salida en el momento en que pasa a contar como enviada. */
export type AlEnviar = (m: Enviado, ahora: Date) => Promise<unknown>;

/**
 * La bandeja con la revalidación antes de cada envío.
 * Motivo: no hay un enviar sin contexto. Cada envío dice su caso y su edificio (enviarCon).
 */
export class SalidaControlada {
  private readonly almacen: Almacen;
  private readonly gobernanza: Gobernanza;
  private readonly proveedor: ProveedorSalida | null;
  private readonly alEnviar: AlEnviar | null;

  /**
   * Sin `proveedor` (nada configurado), lo del piloto queda en la cola manual como siempre.
   * `alEnviar` se llama una sola vez por salida, cuando pasa a contar como enviada.
   */
  constructor(
    almacen: Almacen,
    gobernanza: Gobernanza,
    proveedor: ProveedorSalida | null = null,
    alEnviar: AlEnviar | null = null,
  ) {
    this.almacen = almacen;
    this.gobernanza = gobernanza;
    this.proveedor = proveedor;
    this.alEnviar = alEnviar;
  }

  /** Avisa que la salida quedó enviada. Si el aviso falla, la salida igual quedó en la bandeja. */
  private async avisarEnviado(m: Enviado, ahora: Date): Promise<void> {
    if (!this.alEnviar || !cuentaComoEnviado(m.estado)) return;
    try {
      await this.alEnviar(m, ahora);
    } catch {
      // El chat es un reflejo de la bandeja: si no se pudo publicar ahí, no se deshace el envío.
    }
  }

  async lista(): Promise<Enviado[]> {
    return (await this.almacen.get<Enviado[]>("bandeja")) ?? [];
  }

  /**
   * Lee la gobernanza en este momento y revalida.
   * Deja la salida en la bandeja. Si pasa la revalidación, la manda al proveedor.
   */
  async enviarCon(mensaje: MensajeSaliente, ctx: ContextoSalida, ahora: Date): Promise<Enviado> {
    const d = decidirSalida(await this.gobernanza.estado(), ctx, await this.ruta(mensaje, ahora));
    if (d.estado !== "proveedor")
      return this.agregar(mensaje, ctx, d.estado, d.motivo, null, ahora);
    const enCurso = await this.agregar(mensaje, ctx, "cola_manual", EN_CURSO, null, ahora);
    return this.despachar(enCurso, d.ruta, ahora);
  }

  /**
   * Prueba del proveedor con un destinatario interno (antes de marcar la telefonía verificada):
   * no mira el modo ni la telefonía, pero sí la pausa global. No se reintenta.
   */
  async probar(mensaje: MensajeSaliente, ahora: Date): Promise<Enviado> {
    const ctx: ContextoSalida = { caso: "prueba" };
    const pausa = pausaQueAplica((await this.gobernanza.estado()).pausas, ctx);
    if (pausa)
      return this.agregar(mensaje, ctx, "detenido_pausa", `Pausa: ${pausa.motivo}`, null, ahora);
    const ruta = await this.ruta(mensaje, ahora);
    if (!ruta.ok) return this.agregar(mensaje, ctx, "cola_manual", ruta.motivo, null, ahora);
    const enCurso = await this.agregar(mensaje, ctx, "cola_manual", EN_CURSO, null, ahora);
    return this.despachar(enCurso, ruta, ahora, false);
  }

  /** Por dónde saldría con el proveedor (la ventana de WhatsApp se lee del almacén). */
  private async ruta(m: MensajeSaliente, ahora: Date): Promise<RutaProveedor> {
    let ventana = false;
    if (m.canal === "whatsapp" && this.proveedor) {
      const horas = await this.almacen.get<Record<string, string>>(CLAVE_VENTANA);
      const hora = horas?.[aE164(m.destino)];
      ventana = hora !== undefined && ahora.getTime() - Date.parse(hora) < VENTANA_MS;
    }
    return rutaDeEnvio(m, this.proveedor, ventana);
  }

  /** Llama al proveedor y deja en la bandeja lo que pasó: enviado, reintento o cola manual. */
  private async despachar(
    m: Enviado,
    ruta: RutaLista,
    ahora: Date,
    reintentar = true,
  ): Promise<Enviado> {
    const proveedor = this.proveedor;
    if (!proveedor)
      return this.actualizar(m, { motivo: "No hay adaptador de proveedor conectado" }, ahora);
    let r: ResultadoProveedor;
    try {
      r = await proveedor.enviar(envioDe(m, ruta));
    } catch (e) {
      r = { ok: false, error: `no se pudo llamar: ${String(e).slice(0, 160)}`, reintentable: true };
    }
    return this.actualizar(m, trasEnviar(m, ruta, r, proveedor.nombre, ahora, reintentar), ahora);
  }

  /**
   * Cambia un mensaje de la bandeja releyéndola (otro envío pudo agregar mensajes entretanto). Si
   * con el cambio pasa a contar como enviado, se avisa (una vez: antes no contaba).
   */
  private async actualizar(m: Enviado, cambio: Partial<Enviado>, ahora: Date): Promise<Enviado> {
    const lista = await this.lista();
    const previo = lista.find((x) => x.id === m.id) ?? m;
    const nuevo: Enviado = { ...previo, ...cambio };
    await guardarJuntas(this.almacen, { bandeja: lista.map((x) => (x.id === m.id ? nuevo : x)) });
    if (!cuentaComoEnviado(previo.estado)) await this.avisarEnviado(nuevo, ahora);
    return nuevo;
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

  /** Cuándo vence el próximo pendiente futuro (para la alarma del Durable Object); null si no hay. */
  async proximaPendiente(ahora: Date): Promise<Date | null> {
    const futuros = (await this.lista())
      .filter((m) => m.estado === "pendiente" && m.programado)
      .map((m) => Date.parse(m.programado ?? ""))
      .filter((t) => t > ahora.getTime());
    return futuros.length ? new Date(Math.min(...futuros)) : null;
  }

  /**
   * Revalida uno por uno los pendientes vencidos, con la gobernanza leída para cada uno.
   * Un pendiente con pausa sigue pendiente hasta que la jefatura reanuda.
   */
  async procesarPendientes(ahora: Date): Promise<Enviado[]> {
    const vencidos = (await this.lista()).filter(
      (m) =>
        m.estado === "pendiente" && m.programado && Date.parse(m.programado) <= ahora.getTime(),
    );
    const procesados: Enviado[] = [];
    for (const previo of vencidos) {
      // Releído justo antes: otro proceso pudo tomarlo mientras se esperaba al proveedor.
      const m = (await this.lista()).find((x) => x.id === previo.id);
      if (m?.estado !== "pendiente") continue;
      const d = decidirSalida(await this.gobernanza.estado(), m, await this.ruta(m, ahora));
      if (d.estado === "detenido_pausa") {
        const motivo = `Retenido: ${d.motivo}`;
        if (m.motivo !== motivo) await this.actualizar(m, { motivo }, ahora);
        continue;
      }
      if (d.estado === "proveedor") {
        const enCurso = await this.actualizar(
          m,
          { estado: "cola_manual", motivo: EN_CURSO },
          ahora,
        );
        procesados.push(await this.despachar(enCurso, d.ruta, ahora));
        continue;
      }
      procesados.push(
        await this.actualizar(
          m,
          {
            estado: d.estado,
            motivo: d.motivo,
            via: d.estado === "enviado_demo" ? "demo" : "ninguna",
          },
          ahora,
        ),
      );
    }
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
    await this.avisarEnviado(enviado, ahora);
    return enviado;
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { bandeja: [], seq_bandeja: 0, [CLAVE_VENTANA]: {} });
  }
}
