// La llamada del agente al técnico para confirmar la hora, mientras el cliente espera.
// El técnico la recibe en /tecnico: al contestar habla por voz con un segundo agente, que le
// cuenta a qué va (el `detalle`), le pregunta si puede y registra la respuesta (tool
// responder_consulta). Los botones de /tecnico son solo el respaldo si no conecta el audio.
// Si nadie tiene /tecnico abierto, el técnico contesta solo (simulado) para que el demo
// funcione igual con dos pantallas.

import type { ReclamoConGarantia } from "./garantias.ts";
import { exigirPermiso } from "./gobernanza.ts";
import { antecedenteParaTecnico, type Antecedente } from "./patrones.ts";
import { texto } from "./texto.ts";
import { cuandoHablado } from "./tiempo.ts";
import { guardarJuntas, type Almacen, type Catalogo, type Reclamo, type Tecnico } from "./tipos.ts";

export type EstadoConsulta =
  "sonando" | "en_curso" | "aceptada" | "rechazada" | "no_puede" | "sin_respuesta";
export const FINALES: EstadoConsulta[] = ["aceptada", "rechazada", "no_puede", "sin_respuesta"];

/** /tecnico sin técnico elegido: recibe las llamadas de todo el equipo. */
export const TODOS = "todos";

export interface Consulta {
  id: string;
  tecnico_id: string;
  tecnico: string;
  /** La empresa subcontratista de quien va; null si es del equipo de la constructora. */
  empresa?: string | null;
  reclamo_id: string;
  inicio: string;
  estado: EstadoConsulta;
  /** Contesta sola: nadie tenía /tecnico abierto. */
  simulada: boolean;
  creado: string;
  contestada: string | null;
  resuelta: string | null;
  /** Lo que el agente le dice al técnico al contestar. */
  pregunta: string;
  /** Todo lo de la visita, para que el agente conteste lo que pregunte el técnico. */
  detalle: string;
  /** El antecedente del edificio que lleva la ficha (memoria de patrones), si era relevante. */
  antecedente?: Antecedente | null;
  /** Lo que respondió el técnico, para mostrarlo en el PC. */
  respuesta: string | null;
  /** La conversación de voz con el técnico, frase por frase. */
  dialogo: { fuente: "ai" | "tecnico"; texto: string }[];
}

/** Cuánto suena antes de darla por no contestada, y cuánto espera la respuesta después de contestar. */
// El agente espera todo esto con el cliente en línea (la tool tiene 60 s de plazo).
const TIMBRE_MS = 15_000;
const DECISION_MS = 35_000;
/** La contestación simulada: suena un rato, contesta y responde. */
const SIMULADA_CONTESTA_MS = 4_500;
const SIMULADA_RESPONDE_MS = 10_000;
/** /tecnico avisa cada segundo que está abierto; pasado esto se considera cerrado. */
const EN_LINEA_MS = 8_000;

const MAX_CONSULTAS = 20;
/** Un reintento de agendar_visita retoma la llamada al técnico de hace menos de esto. */
const REUTILIZABLE_MS = 10 * 60_000;

export function primerNombre(nombre: string): string {
  return nombre.split(" ")[0] ?? nombre;
}

function resumen(texto: string, max: number): string {
  const limpio = texto
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.;,]+$/, "");
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  return corte.slice(0, Math.max(corte.lastIndexOf(" "), max - 20)).replace(/[.;,]+$/, "");
}

/**
 * El problema en corto para decirlo en voz alta: oraciones completas mientras quepan; si la
 * primera es muy larga, hasta la última coma que quepa. Nunca corta a la mitad de una idea
 * (antes salía «El papel mural se está.»).
 */
export function problemaEnCorto(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  const oraciones = limpio.split(/(?<=[.;!?])\s+/);
  let salida = "";
  for (const o of oraciones) {
    const junto = salida ? `${salida} ${o}` : o;
    if (junto.replace(/[.;,!?]+$/, "").length > max) break;
    salida = junto;
  }
  if (!salida) {
    const primera = oraciones[0] ?? limpio;
    const coma = primera.slice(0, max).lastIndexOf(",");
    salida = coma >= 30 ? primera.slice(0, coma) : resumen(primera, max);
  }
  return salida.replace(/[.;,!?]+$/, "");
}

/** La garantía que le toca a la empresa de quien va, si las reglas la mandaron a ella. */
function garantiaDeSuEmpresa(tecnico: Tecnico, reclamo: ReclamoConGarantia) {
  const d = reclamo.decision;
  return d && tecnico.empresa && d.responsable.tipo === "subcontratista" ? d : null;
}

export function preguntaParaTecnico(
  agente: string,
  tecnico: Tecnico,
  reclamo: ReclamoConGarantia,
  inicio: Date,
  ahora: Date,
): string {
  const problema = problemaEnCorto(reclamo.descripcion, 110).replace(/^./, (c) => c.toLowerCase());
  const garantia = garantiaDeSuEmpresa(tecnico, reclamo);
  // A alguien de un subcontratista se le dice de entrada que es una garantía de su empresa y de qué partida.
  const motivo = garantia
    ? `Te llamo por una garantía de ${tecnico.empresa ?? ""}, de ${garantia.partida.nombre.toLowerCase()}. `
    : "";
  return (
    `Hola ${primerNombre(tecnico.nombre)}, te habla ${agente}, de postventa. ${motivo}Estoy en línea con ${reclamo.nombre_cliente}, ` +
    `de ${reclamo.proyecto}, ${reclamo.unidad}: ${problema}. ¿Puedes ir ${cuandoHablado(inicio, ahora)}?`
  );
}

/** La ficha de la visita en texto, para el agente que llama al técnico. */
export function detalleParaTecnico(
  tecnico: Tecnico,
  reclamo: ReclamoConGarantia,
  direccion: string | undefined,
  inicio: Date,
  ahora: Date,
  antecedente: string | null = null,
): string {
  const garantia = garantiaDeSuEmpresa(tecnico, reclamo);
  return [
    `Visita propuesta: ${cuandoHablado(inicio, ahora)} (dura una hora). Técnico: ${tecnico.nombre}, ${tecnico.cargo}${tecnico.empresa ? `, de ${tecnico.empresa}` : ", del equipo de postventa"}.`,
    ...(garantia
      ? [
          `Por qué lo llamas a él: es garantía de su empresa. ${garantia.partida.nombre}: ${garantia.plazoAnios} años de garantía legal desde ${garantia.entrega}, vigente hasta ${garantia.vence}. ` +
            `${tecnico.empresa ?? ""} ejecutó esa partida en el proyecto y responde por ella.`,
        ]
      : []),
    `Cliente: ${reclamo.nombre_cliente}. Teléfono: ${reclamo.telefono_contacto ?? "no lo dejó; se ve en la agenda"}.`,
    `Lugar: ${reclamo.proyecto}, ${reclamo.unidad}${direccion ? `. Dirección: ${direccion}` : ""}.`,
    `Problema (${reclamo.categoria}, urgencia ${reclamo.urgencia}): ${resumen(reclamo.descripcion, 400)}.`,
    `Lo que se revisó con el cliente en la llamada: ${reclamo.diagnostico ? resumen(reclamo.diagnostico, 300) : "nada todavía"}.`,
    ...(antecedente ? [antecedente] : []),
    ...(reclamo.aprendizaje?.tipo === "difiere"
      ? [`Antecedente de los cierres: ${reclamo.aprendizaje.frase}`]
      : []),
    `Reclamo ${reclamo.id}.`,
  ].join("\n");
}

export function cierreParaTecnico(consulta: Consulta): string {
  const nombre = primerNombre(consulta.tecnico);
  if (consulta.estado === "aceptada")
    return `Perfecto, gracias ${nombre}. Te dejo la visita en la agenda con todo el detalle. ¡Chao!`;
  return `Ya, no te preocupes ${nombre}, le busco otra hora. Gracias, chao.`;
}

const RESPUESTAS_SIMULADAS = [
  "Sí, dale, ahí estoy.",
  "Sí, puedo. Anótamela.",
  "Dale, sin problema, voy.",
];

export class Consultas {
  private readonly almacen: Almacen;
  private readonly direcciones: Catalogo["direcciones"];
  private readonly patrones: Catalogo["patrones"];

  constructor(almacen: Almacen, catalogo: Pick<Catalogo, "direcciones" | "patrones">) {
    this.almacen = almacen;
    this.direcciones = catalogo.direcciones;
    this.patrones = catalogo.patrones;
  }

  /** Lo que conviene que sepa quien va, según los casos anteriores del edificio; null si nada. */
  private antecedente(reclamo: ReclamoConGarantia): Antecedente | null {
    const partida = reclamo.decision?.partida.nombre;
    if (!this.patrones || !partida) return null;
    return antecedenteParaTecnico(this.patrones, {
      proyecto: reclamo.proyecto,
      unidad: reclamo.unidad,
      partida,
    });
  }

  private async todas(): Promise<Consulta[]> {
    return (await this.almacen.get<Consulta[]>("consultas")) ?? [];
  }

  private async guardar(consultas: Consulta[]): Promise<void> {
    await this.almacen.put("consultas", consultas.slice(-MAX_CONSULTAS));
  }

  /** /tecnico avisa que está abierto (para un técnico, o «todos»). */
  async enLinea(quien: string, ahora: Date): Promise<void> {
    const mapa = (await this.almacen.get<Record<string, string>>("en_linea")) ?? {};
    mapa[quien] = ahora.toISOString();
    await this.almacen.put("en_linea", mapa);
  }

  async tieneTelefono(tecnicoId: string, ahora: Date): Promise<boolean> {
    return (await this.conectados(ahora))(tecnicoId);
  }

  /** Quién tiene /tecnico abierto ahora (para un técnico, o para «todos»). */
  private async conectados(ahora: Date): Promise<(tecnicoId: string) => boolean> {
    const mapa = (await this.almacen.get<Record<string, string>>("en_linea")) ?? {};
    return (tecnicoId) =>
      [mapa[tecnicoId], mapa[TODOS]].some(
        (t) => t && ahora.getTime() - Date.parse(t) < EN_LINEA_MS,
      );
  }

  async crear(
    datos: { tecnico: Tecnico; reclamo: Reclamo; inicio: Date; agente: string },
    ahora: Date,
  ): Promise<Consulta> {
    const n = ((await this.almacen.get<number>("seq_consulta")) ?? 0) + 1;
    const antecedente = this.antecedente(datos.reclamo);
    const consulta: Consulta = {
      id: `TEL-${n}`,
      tecnico_id: datos.tecnico.id,
      tecnico: datos.tecnico.nombre,
      empresa: datos.tecnico.empresa ?? null,
      reclamo_id: datos.reclamo.id,
      inicio: datos.inicio.toISOString(),
      estado: "sonando",
      simulada: !(await this.tieneTelefono(datos.tecnico.id, ahora)),
      creado: ahora.toISOString(),
      contestada: null,
      resuelta: null,
      pregunta: preguntaParaTecnico(
        datos.agente,
        datos.tecnico,
        datos.reclamo,
        datos.inicio,
        ahora,
      ),
      detalle: detalleParaTecnico(
        datos.tecnico,
        datos.reclamo,
        this.direcciones[datos.reclamo.proyecto],
        datos.inicio,
        ahora,
        antecedente?.frase ?? null,
      ),
      antecedente,
      respuesta: null,
      dialogo: [],
    };
    // Una llamada nueva al mismo técnico corta la anterior que siguiera abierta.
    const previas = (await this.todas()).map((c) =>
      c.tecnico_id === consulta.tecnico_id && !FINALES.includes(c.estado)
        ? { ...c, estado: "sin_respuesta" as const, resuelta: ahora.toISOString() }
        : c,
    );
    await guardarJuntas(this.almacen, {
      seq_consulta: n,
      consultas: [...previas, consulta].slice(-MAX_CONSULTAS),
    });
    return consulta;
  }

  /**
   * La llamada al técnico por esta misma visita que se puede retomar: la que sigue sonando o en
   * curso, o la que él ya aceptó hace poco (falta guardar la visita). Si no hay, null.
   */
  async reutilizable(
    reclamoId: string,
    tecnicoId: string,
    inicio: Date,
    ahora: Date,
  ): Promise<Consulta | null> {
    const misma = (await this.lista(ahora)).findLast(
      (c) =>
        c.reclamo_id === reclamoId &&
        c.tecnico_id === tecnicoId &&
        c.inicio === inicio.toISOString(),
    );
    if (!misma || ahora.getTime() - Date.parse(misma.creado) > REUTILIZABLE_MS) return null;
    return !FINALES.includes(misma.estado) || misma.estado === "aceptada" ? misma : null;
  }

  /**
   * Avanza una consulta según el reloj: contestación simulada y plazos vencidos. `conectados`
   * dice qué teléfonos (/tecnico) siguen dando señales: si se apaga a mitad de la llamada, se
   * corta ahí, sin esperar el plazo completo con el cliente en línea.
   */
  private avanzar(c: Consulta, ahora: Date, conectado: (tecnicoId: string) => boolean): Consulta {
    if (FINALES.includes(c.estado)) return c;
    const desde = ahora.getTime() - Date.parse(c.creado);
    if (c.simulada) {
      const contestada = new Date(Date.parse(c.creado) + SIMULADA_CONTESTA_MS).toISOString();
      if (desde >= SIMULADA_RESPONDE_MS) {
        const respuesta =
          RESPUESTAS_SIMULADAS[Number(c.id.replace(/\D/g, "")) % RESPUESTAS_SIMULADAS.length] ??
          "Sí, puedo.";
        const resuelta = new Date(Date.parse(c.creado) + SIMULADA_RESPONDE_MS).toISOString();
        return { ...c, estado: "aceptada", contestada, resuelta, respuesta };
      }
      if (desde >= SIMULADA_CONTESTA_MS) return { ...c, estado: "en_curso", contestada };
      return c;
    }
    if (c.estado === "sonando" && desde >= TIMBRE_MS) {
      return {
        ...c,
        estado: "sin_respuesta",
        resuelta: new Date(Date.parse(c.creado) + TIMBRE_MS).toISOString(),
      };
    }
    if (
      c.estado === "en_curso" &&
      c.contestada &&
      ahora.getTime() - Date.parse(c.contestada) >= EN_LINEA_MS &&
      !conectado(c.tecnico_id)
    ) {
      return {
        ...c,
        estado: "sin_respuesta",
        resuelta: ahora.toISOString(),
        respuesta: "(se cortó la llamada)",
      };
    }
    if (
      c.estado === "en_curso" &&
      c.contestada &&
      ahora.getTime() - Date.parse(c.contestada) >= DECISION_MS
    ) {
      return {
        ...c,
        estado: "sin_respuesta",
        resuelta: new Date(Date.parse(c.contestada) + DECISION_MS).toISOString(),
        respuesta: "(no respondió)",
      };
    }
    return c;
  }

  /** Todas, al día. Guarda solo si alguna cambió. */
  async lista(ahora: Date): Promise<Consulta[]> {
    const antes = await this.todas();
    const conectado = await this.conectados(ahora);
    const despues = antes.map((c) => this.avanzar(c, ahora, conectado));
    if (despues.some((c, i) => c !== antes[i])) await this.guardar(despues);
    return despues;
  }

  /** Si hay una llamada a un técnico sonando o en curso. */
  async enCurso(ahora: Date): Promise<boolean> {
    return (await this.lista(ahora)).some((c) => !FINALES.includes(c.estado));
  }

  async consulta(id: string, ahora: Date): Promise<Consulta | null> {
    return (await this.lista(ahora)).find((c) => c.id === id) ?? null;
  }

  /** Lo que hace el técnico en /tecnico: contestar, rechazar, o responder si puede. */
  async responder(
    id: string,
    accion: string,
    ahora: Date,
    comentario = "",
  ): Promise<Consulta | null> {
    // Contestar o rechazar es manejar el teléfono. Decir si puede a esa hora es la acción de la
    // tabla de permisos: sin ella, la respuesta no cuenta para agendar.
    if (accion === "puedo" || accion === "no_puedo") exigirPermiso("tecnico", "responder_hora");
    const consultas = await this.lista(ahora);
    const i = consultas.findIndex((c) => c.id === id);
    const c = consultas[i];
    if (!c || c.simulada || FINALES.includes(c.estado)) return c ?? null;
    let nueva: Consulta = c;
    const t = ahora.toISOString();
    if (c.estado === "sonando" && accion === "contestar")
      nueva = { ...c, estado: "en_curso", contestada: t };
    else if (c.estado === "sonando" && accion === "rechazar")
      nueva = { ...c, estado: "rechazada", resuelta: t, respuesta: "(rechazó la llamada)" };
    else if (c.estado === "en_curso" && accion === "puedo")
      nueva = { ...c, estado: "aceptada", resuelta: t, respuesta: comentario || "Sí, puedo." };
    else if (c.estado === "en_curso" && accion === "no_puedo")
      nueva = {
        ...c,
        estado: "no_puede",
        resuelta: t,
        respuesta: comentario || "No, a esa hora no puedo.",
      };
    else if (c.estado === "en_curso" && accion === "colgar")
      nueva = { ...c, estado: "sin_respuesta", resuelta: t, respuesta: "(cortó sin responder)" };
    if (nueva === c) return c;
    consultas[i] = nueva;
    await this.guardar(consultas);
    return nueva;
  }

  /** Una frase de la conversación de voz con el técnico (desde /tecnico). */
  async mensaje(id: string, fuente: unknown, dicho: unknown, ahora: Date): Promise<boolean> {
    const consultas = await this.lista(ahora);
    const c = consultas.find((x) => x.id === id);
    const t = texto(dicho, 500);
    if (!c || c.simulada || !c.contestada || !t || c.dialogo.length >= 30) return false;
    c.dialogo = [...c.dialogo, { fuente: fuente === "tecnico" ? "tecnico" : "ai", texto: t }];
    await this.guardar(consultas);
    return true;
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put("consultas", []);
    await this.almacen.put("seq_consulta", 0);
  }
}
