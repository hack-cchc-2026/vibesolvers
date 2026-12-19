// Aplica los protocolos de la llamada (configurados en /gobernanza) a cada frase que llega de
// /llamada, y a la tool alerta-crisis del agente. El protocolo de crisis deja una alerta urgente a
// la jefatura, una tarea y el evento en la traza. La defensa contra loops avisa al agente y, pasado
// el máximo, corta. AgendaDO solo llama a este módulo.

import { CONTROL_INICIAL, revisarFrase, type AccionLlamada } from "../dominio/control-llamada.ts";
import {
  despedidaDeCrisis,
  detectarCrisis,
  pantallaDeCrisis,
  type Crisis,
  type TipoCrisis,
} from "../dominio/crisis.ts";
import type { Llamada, LlamadaEnVivo } from "../dominio/llamada.ts";
import { protocolosVigentes } from "../dominio/protocolos.ts";
import type { SalidaControlada } from "../dominio/salida.ts";
import { Tareas } from "../dominio/tareas.ts";
import { texto } from "../dominio/texto.ts";
import type { Almacen, RespuestaTool } from "../dominio/tipos.ts";
import type { Trazador } from "../dominio/trazador.ts";

export interface DepsProtocolo {
  almacen: Almacen;
  trazador: () => Trazador;
  salida: () => SalidaControlada;
  llamada: () => LlamadaEnVivo;
}

const NOMBRE: Readonly<Record<TipoCrisis, string>> = {
  autolesion: "riesgo de suicidio o autolesión",
  violencia: "arma o persona herida",
};

const MOTIVO: Readonly<Record<"repite" | "fuera_de_tema" | "abuso", string>> = {
  repite: "se repite",
  fuera_de_tema: "fuera del tema de postventa",
  abuso: "abuso o troleo",
};

export class ProtocoloLlamada {
  private readonly d: DepsProtocolo;

  constructor(d: DepsProtocolo) {
    this.d = d;
  }

  /**
   * Revisa la última frase de una llamada de /llamada. Devuelve lo que /llamada tiene que hacer,
   * o null para seguir.
   * Motivo: la crisis va primero. Una frase de crisis nunca cuenta como loop.
   */
  async revisar(llamada: Llamada, ahora: Date): Promise<AccionLlamada | null> {
    const nueva = llamada.mensajes.at(-1);
    if (!nueva || llamada.crisis || llamada.corte) return null;
    const crisis = nueva.fuente === "user" ? detectarCrisis(nueva.texto) : null;
    if (crisis) {
      await this.d.llamada().marcar(llamada.id, { crisis }, ahora);
      return this.activar(crisis, llamada.id, "servidor", ahora);
    }
    const p = protocolosVigentes();
    const anteriores = llamada.mensajes.slice(0, -1);
    const r = revisarFrase(nueva, anteriores, llamada.control ?? CONTROL_INICIAL, p.avisos_max);
    const corte = r.decision.accion === "cortar" ? r.decision.motivo : null;
    await this.d.llamada().marcar(llamada.id, { control: r.estado, corte }, ahora);
    if (r.decision.accion === "seguir") return null;
    const d = r.decision;
    await this.d.trazador().evento(
      {
        actor: "sistema",
        tipo: "control_conversacion",
        conversacion_id: llamada.id,
        resumen:
          d.accion === "cortar"
            ? `Defensa contra loops: la llamada se cortó después de ${String(p.avisos_max)} avisos (${MOTIVO[d.motivo]})`
            : `Defensa contra loops: aviso ${String(d.aviso)} de ${String(d.max)} (${MOTIVO[d.motivo]})`,
        datos: { accion: d.accion, motivo: d.motivo },
      },
      ahora,
    );
    return d;
  }

  /** /tools/alerta-crisis: el agente detectó la crisis (también por el widget o el teléfono). */
  async alertaDelAgente(body: Record<string, unknown>, ahora: Date): Promise<RespuestaTool> {
    const tipo: TipoCrisis = body.tipo === "violencia" ? "violencia" : "autolesion";
    const frase =
      texto(body.frase, 200) || texto(body.motivo, 200) || "(el agente no citó la frase)";
    const conversacion = texto(body.conversation_id, 80) || null;
    const a = await this.activar({ tipo, frase }, conversacion, "agente", ahora);
    const cortar = a.accion === "crisis" && a.cortar;
    return {
      ok: true,
      para_decir:
        `${a.decir} Dilo con calma y sin agregar nada más.` +
        (cortar ? " Después de decirlo, termina la llamada con end_call." : ""),
    };
  }

  /**
   * El protocolo de crisis: alerta urgente a quien configuró la jefatura, tarea para llamar ahora
   * y evento en la traza. Una sola vez por conversación.
   * Peligro: la alerta es interna. Sale también fuera del piloto y sin edificio.
   */
  private async activar(
    crisis: Crisis,
    conversacion: string | null,
    origen: "servidor" | "agente",
    ahora: Date,
  ): Promise<AccionLlamada> {
    const p = protocolosVigentes();
    const pantalla = pantallaDeCrisis(crisis.tipo);
    const accion: AccionLlamada = {
      accion: "crisis",
      tipo: crisis.tipo,
      decir: despedidaDeCrisis(crisis.tipo),
      cortar: p.cortar,
      ...pantalla,
    };
    const clave = `crisis:${conversacion ?? ahora.toISOString()}`;
    const ya = (await this.d.almacen.get<string[]>("crisis_activadas")) ?? [];
    if (ya.includes(clave)) return accion;
    await this.d.almacen.put("crisis_activadas", [...ya, clave].slice(-200));
    const quien = origen === "servidor" ? "El servidor detectó" : "El agente detectó";
    const salida = await this.d.salida().enviarCon(
      {
        para: "jefatura",
        canal: p.destino.includes("@") ? "correo" : "sms",
        destino: p.destino,
        asunto: `URGENTE: ${NOMBRE[crisis.tipo]} en una llamada a postventa`,
        texto:
          `${quien} ${NOMBRE[crisis.tipo]}. La persona dijo: «${crisis.frase}». ` +
          `Llamar ahora. ${p.cortar ? "El agente dio los números de emergencia y cortó." : "El agente dio los números de emergencia y sigue en línea."}`,
        adjuntos: [],
        reclamo_id: "",
        aviso: "alerta_crisis",
      },
      { caso: conversacion, urgente: true, interno: true },
      ahora,
    );
    await new Tareas(this.d.almacen).programar(
      {
        clave,
        tipo: "crisis",
        datos: { tipo: crisis.tipo, conversacion: conversacion ?? "", frase: crisis.frase },
        responsable: "jefatura",
        siguiente_paso: `Llamar ahora a quien llamó: ${NOMBRE[crisis.tipo]} («${crisis.frase}»)`,
        vence: ahora,
      },
      ahora,
    );
    await this.d.trazador().evento(
      {
        actor: origen === "servidor" ? "sistema" : "agente_ia",
        tipo: "crisis",
        conversacion_id: conversacion,
        resumen: `Protocolo de crisis (${NOMBRE[crisis.tipo]}): alerta urgente a ${p.responsable}${p.cortar ? ", la llamada se corta" : ""}`,
        datos: { tipo: crisis.tipo, origen, alerta: salida.estado, cortar: p.cortar },
      },
      ahora,
    );
    return accion;
  }
}
