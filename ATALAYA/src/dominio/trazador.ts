// El Durable Object deja la traza por aquí, con una llamada chica en cada punto de acción.
// Agrega lo que el evento no sabe solo: la conversación en curso, la causa (qué evento lo
// disparó) y los costos. Si anotar falla, el reclamo sigue igual: la falla queda guardada y
// /traza la muestra, pero nunca corta la conversación con el cliente.

import { pasosDesde } from "./pasos-agente.ts";
import type { Cierre } from "./cierre.ts";
import { type Consulta } from "./consultas.ts";
import {
  costoLlm,
  costoVoz,
  costoWorkersAi,
  estimarTokensLlm,
  type Precios,
  type ResumenCostos,
  resumirCostos,
  tokensDe,
} from "./costos.ts";
import { armarIntento, claveIntento, type Medida } from "./intentos.ts";
import { LlamadaEnVivo, type Notas } from "./llamada.ts";
import { promptNotas } from "./notas-ia.ts";
import type { PostLlamada } from "./postllamada.ts";
import { texto } from "./texto.ts";
import { type Evento, type NuevoEvento, Traza } from "./traza.ts";
import {
  eventoRespuestaTecnico,
  eventosDeCierre,
  eventosDeConsulta,
  eventosDeRespuesta,
  eventosDeTool,
  nombreTool,
} from "./trazar.ts";
import type { Almacen, RespuestaTool } from "./tipos.ts";

const CLAVE_USO_IA = "traza_uso_ia";
const CLAVE_FALLA = "traza_falla";

export interface VistaTraza {
  reclamo_id: string | null;
  reclamos: string[];
  eventos: Evento[];
  costos_reclamo: ResumenCostos;
  costos_total: ResumenCostos;
  precios: Precios;
  falla: { hora: string; error: string } | null;
}

type Uso = Record<string, { llamadas: number; entrada: number; salida: number }>;

export interface OpcionesTrazador {
  agenteTecnico?: string;
  /** Qué agente atiende (el id de ElevenLabs); el guion de prueba se anota aparte. */
  versionAgente?: string;
  /** Las reglas vigentes que gobiernan una tool, citadas «id@vN» (src/dominio/reglas.ts). */
  reglasDeTool?: (ruta: string, ahora: Date) => Promise<string[]>;
}

export class Trazador {
  private readonly almacen: Almacen;
  private readonly precios: Precios;
  private readonly agenteTecnico: string;
  private readonly versionAgente: string;
  private readonly reglasDeTool: (ruta: string, ahora: Date) => Promise<string[]>;
  readonly traza: Traza;

  constructor(almacen: Almacen, precios: Precios, opciones: OpcionesTrazador = {}) {
    this.almacen = almacen;
    this.precios = precios;
    this.agenteTecnico = opciones.agenteTecnico ?? "";
    this.versionAgente = opciones.versionAgente ?? "sin id de agente";
    this.reglasDeTool = opciones.reglasDeTool ?? (() => Promise.resolve([]));
    this.traza = new Traza(almacen);
  }

  /** Corre `f` sin dejar que una falla de la traza corte el flujo del reclamo. */
  async seguro(f: () => Promise<unknown>, ahora: Date): Promise<void> {
    try {
      await f();
    } catch (e) {
      try {
        await this.almacen.put(CLAVE_FALLA, {
          hora: ahora.toISOString(),
          error: texto(e instanceof Error ? e.message : String(e), 300),
        });
      } catch {
        // Sin storage no hay dónde anotar; el reclamo sigue.
      }
    }
  }

  /** La conversación es del agente que llama al técnico (no de un cliente). */
  esAgenteTecnico(agenteId: string): boolean {
    return Boolean(this.agenteTecnico) && agenteId === this.agenteTecnico;
  }

  async ultimaFalla(): Promise<{ hora: string; error: string } | null> {
    return (await this.almacen.get<{ hora: string; error: string }>(CLAVE_FALLA)) ?? null;
  }

  /**
   * La conversación del cliente. Primero usa el `conversation_id` de la tool.
   * Sin ese dato, usa la llamada de /llamada solo si hay una en curso.
   * Peligro: con varias llamadas a la vez, una tool sin `conversation_id` queda sin conversación.
   * Es mejor sin conversación que unida al reclamo de otra persona.
   */
  private async conversacion(body: Record<string, unknown>): Promise<string | null> {
    const propia = texto(body.conversation_id, 80) || texto(body.conversacion_id, 80);
    if (propia) return propia;
    const enCurso = (await new LlamadaEnVivo(this.almacen).todas()).filter(
      (l) => l.estado !== "terminada",
    );
    return enCurso.length === 1 ? (enCurso[0]?.id ?? null) : null;
  }

  /** Guarda la cadena con la conversación y deja vinculado el reclamo a esa conversación. */
  private async anotar(
    nuevos: NuevoEvento[],
    ahora: Date,
    opciones: { conversacion?: string | null; causa?: string | null } = {},
  ): Promise<Evento[]> {
    const conversacion = opciones.conversacion ?? null;
    let causa = opciones.causa ?? null;
    if (!causa && conversacion) {
      // Sin otra causa conocida, lo que pasa en una llamada lo disparó esa llamada.
      const propia = await this.traza.propia(conversacion);
      causa =
        (
          await this.traza.ultimo(
            (e) =>
              e.tipo === "llamada_iniciada" &&
              (e.conversacion_id === conversacion || e.conversacion_id === propia),
          )
        )?.id ?? null;
    }
    const guardados = await this.traza.cadena(
      nuevos.map((n) => ({ conversacion_id: conversacion, ...n })),
      ahora,
      causa,
    );
    const reclamo = guardados.find((e) => e.reclamo_id)?.reclamo_id;
    if (conversacion && reclamo) await this.traza.vincular(conversacion, reclamo);
    return guardados;
  }

  private async llamadaAlTecnico(consultaId: string): Promise<string | null> {
    return (
      (
        await this.traza.ultimo(
          (e) => e.tipo === "llamada_tecnico" && e.datos.consulta_id === consultaId,
        )
      )?.id ?? null
    );
  }

  /**
   * Quién pidió la tool: ElevenLabs (con su id de agente) o el guion de /llamada?prueba.
   * Motivo: el guion de prueba también manda `conversation_id` (el id de su llamada de prueba).
   * Por eso la fuente sale de la llamada, no de que venga un `conversation_id`.
   */
  private async origen(body: Record<string, unknown>) {
    const agente = texto(body.agent_id, 80);
    const conversacion = texto(body.conversation_id, 80);
    const vivo = new LlamadaEnVivo(this.almacen);
    const llamada = conversacion ? await vivo.deId(conversacion) : await vivo.actual();
    if (llamada?.prueba && llamada.estado !== "terminada")
      return { fuente: "guion_prueba", version: "guion de prueba (sin ElevenLabs)" };
    return {
      fuente: conversacion ? "elevenlabs" : "worker",
      version: agente || this.versionAgente,
    };
  }

  /**
   * Una tool del agente del cliente (registrar, buscar horas, pedir contacto…), con el intento
   * medido (`medida`: inicio y fin alrededor de la ejecución). Si el mismo llamado ya resultó en
   * esta conversación, es una entrega repetida: queda el intento, sin repetir eventos ni costo.
   */
  async tool(
    ruta: string,
    body: Record<string, unknown>,
    r: RespuestaTool,
    ahora: Date,
    medida: Medida | null = null,
  ) {
    await this.seguro(async () => {
      const conversacion = await this.conversacion(body);
      const clave = claveIntento(ruta, body, conversacion);
      const previos = clave
        ? (await this.traza.todos()).filter((e) => e.intento?.clave === clave)
        : [];
      const resuelto = previos.find((e) => e.intento?.resultado === "ok") ?? null;
      const origen = await this.origen(body);
      const intento = armarIntento(ruta, body, r, medida, {
        conversacion_id: conversacion,
        clave,
        version_agente: origen.version,
        reglas: await this.reglasDeTool(ruta, ahora),
        fuente: origen.fuente,
        reintentos: previos.length,
        reintento_de: resuelto?.id ?? null,
      });
      if (resuelto) {
        await this.anotar(
          [
            {
              reclamo_id: intento.reclamo_id,
              actor: "sistema",
              tipo: "reintento",
              resumen: `${nombreTool(ruta)} llegó repetida (misma conversación y mismos datos): se anota el intento, sin repetir sus eventos ni su costo`,
              datos: { tool: nombreTool(ruta), ok: r.ok === true },
              intento,
            },
          ],
          ahora,
          { conversacion, causa: resuelto.id },
        );
        return;
      }
      const eventos = eventosDeTool(ruta, body, r);
      const i = eventos.findIndex((e) => e.tipo === "tool_llamada");
      await this.anotar(
        eventos.map((e, n) => (n === Math.max(0, i) ? { ...e, intento } : e)),
        ahora,
        { conversacion },
      );
    }, ahora);
  }

  /**
   * agendar_visita, primer paso: el cliente aceptó una hora y se llama al técnico. Devuelve true
   * si era un reintento de una llamada que ya estaba en curso (ElevenLabs abandona la tool si la
   * persona habla mientras espera y el agente la vuelve a pedir): entonces queda un solo evento
   * «reintento» y no se repite la cadena propuesta → llamada.
   */
  async consulta(
    body: Record<string, unknown>,
    r: { ok: true; consulta: Consulta } | { ok: false; error: string },
    ahora: Date,
  ): Promise<boolean> {
    let reintento = false;
    await this.seguro(async () => {
      const conversacion = await this.conversacion(body);
      const previa = r.ok ? await this.llamadaAlTecnico(r.consulta.id) : null;
      if (r.ok && previa) {
        reintento = true;
        await this.anotar(
          [
            {
              reclamo_id: r.consulta.reclamo_id,
              actor: "sistema",
              tipo: "reintento",
              resumen: `agendar_visita se repitió mientras se llamaba a ${r.consulta.tecnico.split(" ")[0] ?? ""}: se sumó a la misma llamada, sin duplicar`,
              datos: { consulta_id: r.consulta.id },
            },
          ],
          ahora,
          { conversacion, causa: previa },
        );
        return;
      }
      await this.anotar(eventosDeConsulta(body, r), ahora, { conversacion });
    }, ahora);
    return reintento;
  }

  /** agendar_visita, segundo paso: lo que respondió el técnico (o el plazo vencido). */
  async respuesta(c: Consulta, body: Record<string, unknown>, r: RespuestaTool, ahora: Date) {
    await this.seguro(async () => {
      // Un reintento de la tool recibe la misma respuesta: ya quedó anotada la primera vez.
      const anotada = await this.traza.ultimo(
        (e) =>
          (e.tipo === "visita_confirmada" || e.tipo === "visita_rechazada") &&
          e.datos.consulta_id === c.id,
      );
      if (anotada) return;
      const conversacion = await this.conversacion(body);
      const ruta = "/tools/agendar-visita";
      // El intento completo de agendar_visita: desde que se llamó al técnico hasta su respuesta
      // (o el plazo). Lo que tardó el técnico en contestar y decidir es espera humana.
      const inicio = new Date(c.creado);
      const respondio = c.resuelta ? Date.parse(c.resuelta) : ahora.getTime();
      const origen = await this.origen(body);
      const reintentos = (await this.traza.todos()).filter(
        (e) => e.tipo === "reintento" && e.datos.consulta_id === c.id,
      ).length;
      const intento = armarIntento(
        ruta,
        { ...body, reclamo_id: c.reclamo_id },
        r,
        { inicio, fin: ahora, espera_humana_ms: respondio - inicio.getTime() },
        {
          conversacion_id: conversacion,
          clave: claveIntento(ruta, body, conversacion),
          version_agente: origen.version,
          reglas: await this.reglasDeTool(ruta, ahora),
          fuente: origen.fuente,
          reintentos,
          reintento_de: null,
        },
      );
      const [primero, ...resto] = eventosDeRespuesta(c, r);
      await this.anotar(primero ? [{ ...primero, intento }, ...resto] : [], ahora, {
        conversacion,
        causa: await this.llamadaAlTecnico(c.id),
      });
    }, ahora);
  }

  /** /tools/responder-consulta: el agente del técnico registra lo que él dijo. */
  async respuestaTecnico(c: Consulta | null, body: Record<string, unknown>, ahora: Date) {
    await this.seguro(async () => {
      await this.anotar([eventoRespuestaTecnico(c, body)], ahora, {
        conversacion: texto(body.conversation_id, 80) || null,
        causa: c ? await this.llamadaAlTecnico(c.id) : null,
      });
    }, ahora);
  }

  /** Si al registrar el agente avisó de un foco en el edificio (memoria de patrones), queda la regla. */
  async focoAvisado(r: RespuestaTool, ahora: Date) {
    const patron = r.patron as { id?: unknown; texto?: unknown } | undefined;
    if (!patron || typeof r.reclamo_id !== "string") return;
    await this.evento(
      {
        actor: "regla",
        tipo: "regla_aplicada",
        reclamo_id: r.reclamo_id,
        regla: { id: texto(patron.id, 200), texto: texto(patron.texto, 500) },
        resumen:
          "Foco en el edificio (memoria de patrones): el agente le dice al cliente que hay casos parecidos y se revisan en conjunto, sin datos de otros clientes",
        datos: { uso: "aviso_cliente" },
      },
      ahora,
    );
  }

  /** Un evento suelto desde otro módulo (garantías, panel, etc.), con la misma protección. */
  async evento(nuevo: NuevoEvento, ahora: Date) {
    await this.seguro(async () => {
      // Sin otra causa conocida, lo disparó lo último que pasó en ese reclamo.
      const reclamo = nuevo.reclamo_id;
      const previo = reclamo ? await this.traza.ultimo((e) => e.reclamo_id === reclamo) : null;
      await this.anotar([nuevo], ahora, { causa: previo?.id ?? null });
    }, ahora);
  }

  /** El cierre de una visita: confirma o corrige lo que dijo el agente. */
  async cierre(c: Cierre, ahora: Date) {
    await this.seguro(async () => {
      const visita = await this.traza.ultimo(
        (e) => e.reclamo_id === c.reclamo_id && e.tipo === "visita_agendada",
      );
      await this.anotar(eventosDeCierre(c), ahora, { causa: visita?.id ?? null });
    }, ahora);
  }

  /** Eventos de /llamada: empezó, ElevenLabs le dio su id, terminó. */
  async llamada(body: Record<string, unknown>, ahora: Date) {
    await this.seguro(async () => {
      const id = texto(body.llamada_id, 64);
      if (!id) return;
      if (body.tipo === "inicio") {
        await this.traza.registrar(
          {
            conversacion_id: id,
            actor: "cliente",
            tipo: "llamada_iniciada",
            resumen:
              body.prueba === true
                ? "Llamada de prueba (guion, sin ElevenLabs)"
                : "El cliente llamó a postventa",
            datos: { prueba: body.prueba === true },
          },
          ahora,
        );
      } else if (body.tipo === "conversacion") {
        await this.traza.alias(texto(body.conversacion_id, 80), id);
      } else if (body.tipo === "fin") {
        await this.fin(id, ahora);
      }
    }, ahora);
  }

  private async fin(id: string, ahora: Date) {
    const inicio = await this.traza.ultimo(
      (e) => e.conversacion_id === id && e.tipo === "llamada_iniciada",
    );
    const usos = (await this.almacen.get<Uso>(CLAVE_USO_IA)) ?? {};
    const uso = usos[id];
    const eventos: NuevoEvento[] = [];
    if (uso) {
      eventos.push({
        actor: "sistema",
        tipo: "costo",
        resumen: "Ficha en vivo con Workers AI durante la llamada",
        costo: costoWorkersAi(uso, this.precios),
        datos: { extracciones: uso.llamadas },
      });
      const { [id]: _usado, ...resto } = usos;
      await this.almacen.put(CLAVE_USO_IA, resto);
    }
    eventos.push({
      actor: "cliente",
      tipo: "llamada_terminada",
      resumen: "Terminó la llamada",
      datos: {
        duracion_s: inicio ? Math.round((ahora.getTime() - Date.parse(inicio.hora)) / 1000) : null,
      },
    });
    await this.traza.cadena(
      eventos.map((e) => ({ ...e, conversacion_id: id })),
      ahora,
      inicio?.id ?? null,
    );
  }

  /**
   * La ficha en vivo (Workers AI) leyó la conversación. Suma su costo y, si llenó campos nuevos,
   * deja un «dato extraído» (solo qué campos, no los valores personales).
   */
  async notas(id: string, basadoEn: number, antes: Notas, despues: Notas, ahora: Date) {
    await this.seguro(async () => {
      const llamada = await new LlamadaEnVivo(this.almacen).deId(id);
      const mensajes = llamada ? llamada.mensajes.slice(0, basadoEn) : [];
      const entrada = tokensDe(
        promptNotas(mensajes)
          .map((m) => m.content)
          .join("\n"),
      );
      const usos = (await this.almacen.get<Uso>(CLAVE_USO_IA)) ?? {};
      const previo = usos[id] ?? { llamadas: 0, entrada: 0, salida: 0 };
      usos[id] = {
        llamadas: previo.llamadas + 1,
        entrada: previo.entrada + entrada,
        salida: previo.salida + tokensDe(JSON.stringify(despues)),
      };
      await this.almacen.put(CLAVE_USO_IA, usos);
      const nuevos = (Object.keys(despues) as (keyof Notas)[]).filter(
        (k) => despues[k] && !antes[k],
      );
      if (!nuevos.length) return;
      await this.anotar(
        [
          {
            actor: "agente_ia",
            tipo: "dato_extraido",
            resumen: `La ficha en vivo (Workers AI) anotó: ${nuevos.join(", ")}`,
            datos: {
              campos: nuevos.join(","),
              urgencia_sugerida: nuevos.includes("urgencia") ? (despues.urgencia ?? null) : null,
            },
          },
        ],
        ahora,
        { conversacion: id },
      );
    }, ahora);
  }

  /**
   * El webhook post-llamada de ElevenLabs: duración y costo de la voz, tokens del LLM (medidos
   * si ElevenLabs los informa; si no, estimados) y un resumen corto. Idempotente: si ElevenLabs
   * reintenta el mismo webhook, no se cobra dos veces.
   */
  async postLlamada(
    datos: PostLlamada,
    reclamoDeConsulta: (id: string) => Promise<string | null>,
    ahora: Date,
  ): Promise<{ ok: boolean; repetido?: boolean; eventos?: number }> {
    const conv = datos.conversacion_id;
    const repetido = await this.traza.ultimo(
      (e) => e.conversacion_id === conv && e.datos.fuente === "elevenlabs_post_llamada",
    );
    if (repetido) return { ok: true, repetido: true };
    const reclamos = [...datos.reclamos];
    for (const c of datos.consultas) {
      const r = await reclamoDeConsulta(c);
      if (r) reclamos.push(r);
    }
    const reclamo = reclamos[0] ?? null;
    if (reclamo) await this.traza.vincular(conv, reclamo);
    const esTecnico = this.esAgenteTecnico(datos.agente_id);
    const llm = datos.llm ?? estimarTokensLlm(datos.turnos, this.precios.llm_tokens_prompt);
    const minutos = (datos.duracion_s / 60).toFixed(1);
    const eventos: NuevoEvento[] = [
      {
        actor: "sistema",
        tipo: esTecnico ? "llamada_tecnico" : "llamada_terminada",
        resumen: `${esTecnico ? "Llamada del agente al técnico" : "Llamada con el cliente"}: ${minutos} min según ElevenLabs`,
        costo: costoVoz(datos.duracion_s, this.precios),
        datos: {
          fuente: "elevenlabs_post_llamada",
          duracion_s: datos.duracion_s,
          costo_creditos: datos.costo_creditos,
          exito: datos.exito,
          turnos: datos.turnos.length,
          resumen: datos.resumen || null,
        },
      },
      {
        actor: "sistema",
        tipo: "costo",
        resumen: `LLM (Claude) de la conversación${datos.llm ? "" : ", estimado por la transcripción"}`,
        costo: costoLlm(
          llm.entrada,
          llm.salida,
          this.precios,
          datos.llm ? "medido por ElevenLabs" : "estimado",
        ),
        datos: { fuente: "elevenlabs_post_llamada" },
      },
    ];
    // La causa: la llamada de /llamada que atendió ElevenLabs (la página avisa su id).
    const propia = await this.traza.propia(conv);
    const inicio = await this.traza.ultimo(
      (e) =>
        e.tipo === "llamada_iniciada" &&
        (e.conversacion_id === conv || e.conversacion_id === propia),
    );
    const guardados = await this.traza.cadena(
      eventos.map((e) => ({ ...e, conversacion_id: conv, reclamo_id: reclamo })),
      ahora,
      inicio?.id ?? null,
    );
    return { ok: true, eventos: guardados.length };
  }

  /** /api/agente: los pasos de la flecha del agente desde un evento (ver pasos-agente.ts). */
  async pasos(desde: string | null) {
    return pasosDesde(await this.traza.todos(), desde);
  }

  /** Lo que muestra /traza y exporta /api/traza: los eventos y el resumen de costos. */
  async vista(reclamoId: string | null): Promise<VistaTraza> {
    const todos = await this.traza.todos();
    const reclamos = [...new Set(todos.map((e) => e.reclamo_id).filter((r) => r !== null))];
    const elegido = reclamoId ?? reclamos.at(-1) ?? null;
    const eventos = elegido ? todos.filter((e) => e.reclamo_id === elegido) : todos;
    return {
      reclamo_id: elegido,
      reclamos,
      eventos,
      costos_reclamo: resumirCostos(eventos),
      costos_total: resumirCostos(todos),
      precios: this.precios,
      falla: await this.ultimaFalla(),
    };
  }
}
