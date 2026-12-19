// Derivar a una persona: cuando el cliente pide hablar con alguien, el caso está fuera de lo que
// el agente puede resolver, o el sistema falla, queda registrada una devolución de llamada de
// postventa dentro del plazo, aunque no haya reclamo. Así nadie cuelga sin un compromiso escrito.

import { HORAS_PARA_CONTACTAR } from "./agenda.ts";
import { texto } from "./texto.ts";
import { fechaHablada } from "./tiempo.ts";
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
  ): Promise<{ derivacion: Derivacion; plazo: string } | { error: string }> {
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
    if (igual) return { derivacion: igual, plazo: fechaHablada(new Date(igual.plazo), ahora) };
    const n = ((await this.almacen.get<number>("seq_derivacion")) ?? 0) + 1;
    const plazo = new Date(ahora.getTime() + HORAS_PARA_CONTACTAR * 3600_000);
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
    return { derivacion, plazo: fechaHablada(plazo, ahora) };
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
  const { derivacion, plazo } = r;
  return {
    ok: true,
    derivacion_id: derivacion.id,
    telefono: derivacion.telefono,
    plazo: derivacion.plazo,
    para_decir:
      `Quedó anotado: una persona del equipo de postventa lo va a llamar al ${derivacion.telefono} dentro de ${String(HORAS_PARA_CONTACTAR)} horas, ` +
      `a más tardar ${plazo}. Díselo con esas palabras; no prometas una hora exacta ni otra cosa que eso.`,
  };
}
