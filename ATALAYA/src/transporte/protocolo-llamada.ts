// Aplica los protocolos de la llamada (configurados en /gobernanza) a cada frase que llega de
// /llamada, y a la tool alerta-crisis del agente. El protocolo de crisis deja una alerta urgente a
// la jefatura, una tarea y el evento en la traza. La defensa contra loops avisa al agente y, pasado
// el máximo, corta. AgendaDO solo llama a este módulo.

import {
  CONTROL_INICIAL,
  revisarFrase,
  revisarSilencio,
  type AccionLlamada,
  type DecisionControl,
  type EstadoControl,
} from "../dominio/control-llamada.ts";
import {
  despedidaDeCrisis,
  detectarCrisis,
  normalizar,
  pantallaDeCrisis,
  type Crisis,
  type TipoCrisis,
} from "../dominio/crisis.ts";
import type { Llamada, LlamadaEnVivo } from "../dominio/llamada.ts";
import type { PostLlamada } from "../dominio/postllamada.ts";
import { protocolosVigentes } from "../dominio/protocolos.ts";
import type { EstadoSalida, SalidaControlada } from "../dominio/salida.ts";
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

/** Las crisis ya activadas: clave → estado de su alerta. */
const ALERTAS = "crisis_alertas";
const VENTANA_SIN_ID_MS = 10 * 60_000;

const QUIEN = {
  servidor: "El servidor detectó",
  agente: "El agente detectó",
  transcripcion: "La transcripción de la llamada muestra",
} as const;

/** La alerta salió, o quedó en la bandeja del demo: el agente puede decir que avisó. */
function avisada(estado: EstadoSalida | "error"): boolean {
  return estado === "enviado" || estado === "enviado_demo" || estado === "pendiente";
}

const NOMBRE: Readonly<Record<TipoCrisis, string>> = {
  autolesion: "riesgo de suicidio o autolesión",
  violencia: "arma o persona herida",
};

const MOTIVO: Readonly<Record<"repite" | "fuera_de_tema" | "abuso" | "silencio", string>> = {
  repite: "se repite",
  fuera_de_tema: "fuera del tema de postventa",
  abuso: "abuso o troleo",
  silencio: "nadie habla",
};

export class ProtocoloLlamada {
  private readonly d: DepsProtocolo;

  constructor(d: DepsProtocolo) {
    this.d = d;
  }

  /** Lo que llega de /llamada: una frase o un silencio de 25 s. Otro evento no se revisa. */
  async alEvento(tipo: unknown, llamada: Llamada, ahora: Date): Promise<AccionLlamada | null> {
    if (tipo === "mensaje") return this.revisar(llamada, ahora);
    if (tipo === "silencio") return this.silencio(llamada, ahora);
    return null;
  }

  /** 25 s sin que nadie hable: aviso, y pasado el máximo, corte. */
  async silencio(llamada: Llamada, ahora: Date): Promise<AccionLlamada | null> {
    if (llamada.crisis || llamada.corte) return llamada.ultimoControl ?? null;
    const p = protocolosVigentes();
    const r = revisarSilencio(llamada.control ?? CONTROL_INICIAL, p.avisos_max);
    return this.aplicar(llamada, r, p.avisos_max, ahora);
  }

  /**
   * Revisa la última frase de una llamada de /llamada. Devuelve lo que /llamada tiene que hacer,
   * o null para seguir.
   * Motivo: la crisis va primero. Una frase de crisis nunca cuenta como loop.
   * Peligro: la crisis se revisa también después de un corte. El navegador pudo no aplicarlo.
   */
  async revisar(llamada: Llamada, ahora: Date): Promise<AccionLlamada | null> {
    const nueva = llamada.mensajes.at(-1);
    if (!nueva) return null;
    // Con la crisis activada, cada frase recibe otra vez la orden de crisis, sin otra alerta.
    if (llamada.crisis) return llamada.ultimoControl ?? null;
    const crisis = nueva.fuente === "user" ? detectarCrisis(nueva.texto) : null;
    if (crisis) {
      const accion = await this.activar(crisis, llamada.id, "servidor", ahora);
      await this.d.llamada().marcar(llamada.id, { crisis, ultimoControl: accion }, ahora);
      return accion;
    }
    if (llamada.corte) return llamada.ultimoControl ?? null;
    const p = protocolosVigentes();
    const anteriores = llamada.mensajes.slice(0, -1);
    const r = revisarFrase(nueva, anteriores, llamada.control ?? CONTROL_INICIAL, p.avisos_max);
    return this.aplicar(llamada, r, p.avisos_max, ahora);
  }

  /** Guarda la decisión de la defensa en la llamada y deja el aviso o el corte en la traza. */
  private async aplicar(
    llamada: Llamada,
    r: { decision: DecisionControl; estado: EstadoControl },
    max: number,
    ahora: Date,
  ): Promise<AccionLlamada | null> {
    const corte = r.decision.accion === "cortar" ? r.decision.motivo : null;
    const control = r.decision.accion === "seguir" ? null : r.decision;
    await this.d
      .llamada()
      .marcar(llamada.id, { control: r.estado, corte, ultimoControl: control }, ahora);
    if (!control) return null;
    await this.d.trazador().evento(
      {
        actor: "sistema",
        tipo: "control_conversacion",
        conversacion_id: llamada.id,
        resumen:
          control.accion === "cortar"
            ? `Defensa de la llamada: se cortó después de ${String(max)} avisos (${MOTIVO[control.motivo]})`
            : `Defensa de la llamada: aviso ${String(control.aviso)} de ${String(control.max)} (${MOTIVO[control.motivo]})`,
        datos: { accion: control.accion, motivo: control.motivo },
      },
      ahora,
    );
    return control;
  }

  /**
   * /tools/alerta-crisis: el agente detectó la crisis (también por el widget o el teléfono).
   * Atención: el id de ElevenLabs se traduce al id propio de la llamada. Si no, el servidor y el
   * agente activan el protocolo dos veces en la misma llamada.
   */
  async alertaDelAgente(body: Record<string, unknown>, ahora: Date): Promise<RespuestaTool> {
    const tipo: TipoCrisis = body.tipo === "violencia" ? "violencia" : "autolesion";
    const frase =
      texto(body.frase, 200) || texto(body.motivo, 200) || "(el agente no citó la frase)";
    const id = texto(body.conversation_id, 80);
    const conversacion = id ? await this.d.trazador().traza.propia(id) : null;
    const a = await this.activar({ tipo, frase }, conversacion, "agente", ahora);
    // La llamada de /llamada queda marcada: la defensa contra loops ya no la corta.
    const enVivo = conversacion ? await this.d.llamada().deId(conversacion) : null;
    if (enVivo && !enVivo.crisis)
      await this.d
        .llamada()
        .marcar(enVivo.id, { crisis: { tipo, frase }, ultimoControl: a }, ahora);
    const cortar = a.accion === "crisis" && a.cortar;
    return {
      ok: true,
      para_decir:
        `${a.decir} Dilo con calma y sin agregar nada más.` +
        (cortar ? " Después de decirlo, termina la llamada con end_call." : ""),
    };
  }

  /**
   * El webhook post-llamada (widget o teléfono): revisa lo que dijo quien llamó.
   * Si hay una crisis que la llamada no activó, deja la alerta y la tarea ahora.
   * Devuelve la crisis en texto para el historial, o null.
   * Motivo: fuera de /llamada, el servidor no ve las frases mientras ocurren. Si el agente no
   * usó alerta_crisis, la transcripción es la última oportunidad.
   */
  async revisarTranscripcion(d: PostLlamada, ahora: Date): Promise<string | null> {
    const crisis =
      d.turnos
        .filter((t) => t.rol === "cliente")
        .map((t) => detectarCrisis(t.texto))
        .find((c) => c !== null) ?? null;
    const ya = await this.activada(d.conversacion_id);
    if (crisis && !ya)
      await this.activar(
        crisis,
        await this.d.trazador().traza.propia(d.conversacion_id),
        "transcripcion",
        ahora,
      );
    if (crisis) return `${crisis.tipo}: ${crisis.frase}`;
    return ya ? "detectada por el agente" : null;
  }

  /** Si esta conversación ya activó el protocolo de crisis. */
  async activada(conversacion: string): Promise<boolean> {
    const propia = await this.d.trazador().traza.propia(conversacion);
    const ya = (await this.d.almacen.get<Record<string, unknown>>(ALERTAS)) ?? {};
    return `crisis:${propia}` in ya;
  }

  /**
   * El protocolo de crisis: alerta urgente a quien configuró la jefatura, tarea para llamar ahora
   * y evento en la traza. Una sola vez por conversación.
   * Peligro: la alerta es interna. Sale también fuera del piloto, sin edificio, con pausa y en modo
   * observación.
   * Atención: la marca de «ya activado» se guarda al final. Si algo falla antes, el reintento
   * vuelve a intentar la alerta. Si falla la salida, la tarea queda igual.
   */
  private async activar(
    crisis: Crisis,
    conversacion: string | null,
    origen: "servidor" | "agente" | "transcripcion",
    ahora: Date,
  ): Promise<AccionLlamada> {
    const p = protocolosVigentes();
    // Sin id de conversación, la misma frase dentro de 10 minutos es la misma crisis.
    const clave = conversacion
      ? `crisis:${conversacion}`
      : `crisis:${crisis.tipo}:${normalizar(crisis.frase).slice(0, 80)}:${String(Math.floor(ahora.getTime() / VENTANA_SIN_ID_MS))}`;
    const ya = (await this.d.almacen.get<Record<string, EstadoSalida | "error">>(ALERTAS)) ?? {};
    const previa = ya[clave];
    if (previa) return this.accion(crisis, previa);
    let estado: EstadoSalida | "error" = "error";
    let error: string | null = null;
    try {
      const salida = await this.d.salida().enviarCon(
        {
          para: "jefatura",
          canal: "sms",
          destino: p.destino,
          asunto: `URGENTE: ${NOMBRE[crisis.tipo]} en una llamada a postventa`,
          texto:
            `${QUIEN[origen]} ${NOMBRE[crisis.tipo]}. La persona dijo: «${crisis.frase}». ` +
            `Llamar ahora. ${origen === "transcripcion" ? "Se supo al revisar la llamada, después de terminada." : p.cortar ? "El agente dio los números de emergencia y cortó." : "El agente dio los números de emergencia y sigue en línea."}`,
          adjuntos: [],
          reclamo_id: "",
          aviso: "alerta_crisis",
        },
        { caso: conversacion, urgente: true, interno: true },
        ahora,
      );
      estado = salida.estado;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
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
        actor: origen === "agente" ? "agente_ia" : "sistema",
        tipo: "crisis",
        conversacion_id: conversacion,
        resumen: `Protocolo de crisis (${NOMBRE[crisis.tipo]}): ${avisada(estado) ? "alerta urgente" : `la alerta NO salió (${estado}), queda la tarea`} a ${p.responsable}${p.cortar && origen !== "transcripcion" ? ", la llamada se corta" : ""}`,
        datos: { tipo: crisis.tipo, origen, alerta: estado, error, cortar: p.cortar },
      },
      ahora,
    );
    const actuales =
      (await this.d.almacen.get<Record<string, EstadoSalida | "error">>(ALERTAS)) ?? {};
    const claves = Object.entries({ ...actuales, [clave]: estado }).slice(-200);
    await this.d.almacen.put(ALERTAS, Object.fromEntries(claves));
    return this.accion(crisis, estado);
  }

  private accion(crisis: Crisis, estado: EstadoSalida | "error"): AccionLlamada {
    return {
      accion: "crisis",
      tipo: crisis.tipo,
      decir: despedidaDeCrisis(crisis.tipo, avisada(estado)),
      cortar: protocolosVigentes().cortar,
      ...pantallaDeCrisis(crisis.tipo),
    };
  }
}
