// Derivar a una persona: cuando el cliente pide hablar con alguien, el caso está fuera de lo que
// el agente puede resolver, o el sistema falla, queda registrada una solicitud de devolución de
// llamada de postventa, aunque no haya reclamo. El `plazo` es solo el vencimiento del seguimiento
// interno: al cliente se le dice que la solicitud quedó registrada, sin prometer cuándo lo llaman.

import { HORAS_SEGUIMIENTO_INTERNO } from "./agenda.ts";
import { texto } from "./texto.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";
import { normalizarTelefono, PEDIR_TELEFONO } from "./validacion.ts";

export interface Derivacion {
  id: string;
  creado: string;
  plazo: string;
  nombre_cliente: string | null;
  telefono: string;
  motivo: string;
  reclamo_id: string | null;
  conversacion: string | null;
}

export class Derivaciones {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Derivacion[]> {
    return (await this.almacen.get<Derivacion[]>("derivaciones")) ?? [];
  }

  /** Registra la devolución de llamada. Un reintento (misma conversación o mismo teléfono) devuelve la misma. */
  async derivar(
    datos: Record<string, unknown>,
    ahora: Date,
  ): Promise<{ derivacion: Derivacion } | { error: string }> {
    const dicho = texto(datos.telefono, 40);
    if (!dicho)
      return {
        error:
          "Falta un teléfono para que una persona de postventa lo llame. Pídelo y léelo de vuelta dígito por dígito.",
      };
    const telefono = normalizarTelefono(dicho);
    if (!telefono) return { error: `El teléfono «${dicho}» ${PEDIR_TELEFONO}` };
    const conversacion = texto(datos.conversation_id, 100) || null;
    const todas = await this.lista();
    const igual = todas.find(
      (d) =>
        Date.parse(d.plazo) > ahora.getTime() &&
        ((conversacion && d.conversacion === conversacion) || d.telefono === telefono),
    );
    if (igual) return { derivacion: igual };
    const n = ((await this.almacen.get<number>("seq_derivacion")) ?? 0) + 1;
    const plazo = new Date(ahora.getTime() + HORAS_SEGUIMIENTO_INTERNO * 3600_000);
    const reclamo = texto(datos.reclamo_id, 20).replace(/\D/g, "");
    const derivacion: Derivacion = {
      id: `DER-${String(n)}`,
      creado: ahora.toISOString(),
      plazo: plazo.toISOString(),
      nombre_cliente: texto(datos.nombre_cliente, 120) || null,
      telefono,
      motivo: texto(datos.motivo, 300) || "Pidió hablar con una persona",
      reclamo_id: reclamo ? `REC-${reclamo}` : null,
      conversacion,
    };
    await guardarJuntas(this.almacen, {
      seq_derivacion: n,
      derivaciones: [...todas, derivacion].slice(-50),
    });
    return { derivacion };
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { derivaciones: [], seq_derivacion: 0 });
  }
}

/** /tools/derivar-persona: la respuesta para el agente. */
export async function derivarAPersona(
  derivaciones: Derivaciones,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<Record<string, string | boolean | null>> {
  const r = await derivaciones.derivar(body, ahora);
  if ("error" in r) return { ok: false, error: r.error, para_decir: r.error };
  const { derivacion } = r;
  return {
    ok: true,
    derivacion_id: derivacion.id,
    telefono: derivacion.telefono,
    // Vencimiento del seguimiento interno: no se le dice al cliente.
    seguimiento_interno_hasta: derivacion.plazo,
    para_decir:
      `Quedó registrada la solicitud de devolución de llamada de una persona del equipo de postventa al ${derivacion.telefono}. ` +
      "Dile eso: que quedó registrada. No hay confirmación de que una persona ya la haya recibido: no digas que alguien la vio ni que la está atendiendo, " +
      "y no prometas cuándo lo van a llamar ni un plazo de respuesta o de solución.",
  };
}
