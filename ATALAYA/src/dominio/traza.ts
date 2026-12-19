// La traza: un registro de eventos que solo crece (append-only). Cada evento dice quién actuó
// (persona, IA o regla), qué pasó, qué regla se aplicó, qué evento lo provocó (`disparado_por`,
// para reconstruir la cadena) y cuánto costó. Es la fuente de verdad del «por qué» de cada
// reclamo: la ve la constructora en /traza y se exporta en JSON.
//
// Datos mínimos: los eventos no guardan nombres, teléfonos ni direcciones del cliente
// (Ley 19.628); para eso está el reclamo, que se puede corregir o borrar aparte.

import { texto } from "./texto.ts";
import type { Almacen } from "./tipos.ts";

const ACTORES = [
  "cliente",
  "agente_ia",
  "regla",
  "tecnico",
  "subcontratista",
  "supervisor",
  "sistema",
  "constructora",
  "administracion",
  "ejecutivo",
] as const;
export type Actor = (typeof ACTORES)[number];

const TIPOS_EVENTO = [
  "llamada_iniciada",
  "llamada_terminada",
  "dato_extraido",
  "tool_llamada",
  "reclamo_registrado",
  "regla_aplicada",
  "decision_garantia",
  "disponibilidad_consultada",
  "visita_propuesta",
  "llamada_tecnico",
  "visita_confirmada",
  "visita_rechazada",
  "visita_agendada",
  "contacto_solicitado",
  "llamada_subcontratista",
  "cierre",
  "correccion",
  "costo",
  "error",
  "reintento",
  "encuesta",
  "decision_retencion",
  "filtro_aplicado",
  "solicitud_constructora",
  "respuesta_constructora",
  "incidente",
  "contacto_preventivo",
  "alerta_emergencia",
  "accion_descartada",
  "tarea",
  "validacion_foto",
  "control_conversacion",
  "cierre_llamada",
  "crisis",
] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

type ConceptoCosto = "voz" | "llm" | "workers_ai";

/**
 * Qué tan firme es un costo: medido (el consumo lo informa el proveedor, por la tarifa de lista),
 * estimado (el consumo se calcula a ojo, p. ej. caracteres / 4) o desconocido (no hay cómo
 * medirlo por intento). Un estimado nunca se muestra como medido.
 */
export type TipoCosto = "medido" | "estimado" | "desconocido";

export interface Costo {
  concepto: ConceptoCosto;
  usd: number;
  /** De dónde sale el número: «medido por ElevenLabs», «estimado: 1.200 tokens»… */
  detalle: string;
  /** Los eventos guardados antes de este campo lo deducen del detalle (ver tipoDeCosto). */
  tipo?: "medido" | "estimado";
}

/** El tipo de un costo con monto; los eventos antiguos sin `tipo` lo deducen del detalle. */
export function tipoDeCosto(c: Costo): "medido" | "estimado" {
  return c.tipo ?? (/estimad/i.test(c.detalle) ? "estimado" : "medido");
}

/**
 * Un intento de tool o servicio, con sus tiempos medidos alrededor de la ejecución: quién lo
 * pidió, con qué versión de agente y de reglas, cuánto tardó (procesamiento, espera humana y
 * total), cómo terminó, cuántas veces se repitió y cuánto costó (y si eso es medido o no).
 */
export interface Intento {
  tool: string;
  /** Misma conversación + misma tool + mismos datos (o mismo id de llamada): es un reintento. */
  clave: string | null;
  reclamo_id: string | null;
  conversacion_id: string | null;
  incidente_id: string | null;
  actor: Actor;
  version_agente: string;
  /** Las reglas vigentes en ese intento, como «id@vN» (citaRegla). */
  reglas: string[];
  fuente: string;
  /** null: el intento no se midió (p. ej. un llamado sin reloj). */
  inicio: string | null;
  fin: string | null;
  duracion_ms: number | null;
  /** Lo que se esperó a una persona (el técnico al teléfono); el resto es procesamiento. */
  espera_humana_ms: number | null;
  procesamiento_ms: number | null;
  resultado: "ok" | "error";
  error: string | null;
  /** Cuántos intentos iguales hubo antes de este. */
  reintentos: number;
  /** El evento del primer intento, si este es una repetición. */
  reintento_de: string | null;
  costo: { tipo: TipoCosto; usd: number | null; detalle: string };
}

export interface Regla {
  id: string;
  texto: string;
}

/** Un valor simple: los eventos no guardan objetos anidados (se leen en una tabla). */
type Simple = string | number | boolean | null;

export interface Evento {
  id: string;
  hora: string;
  reclamo_id: string | null;
  conversacion_id: string | null;
  actor: Actor;
  tipo: TipoEvento;
  /** Lo que pasó, en una frase legible en el proyector. */
  resumen: string;
  regla: Regla | null;
  /** El id del evento que lo provocó (null: lo inició alguien de afuera). */
  disparado_por: string | null;
  datos: Record<string, Simple>;
  costo: Costo | null;
  /** Solo en los eventos que registran un intento de tool (los antiguos no lo traen). */
  intento?: Intento;
}

export interface NuevoEvento {
  actor: Actor;
  tipo: TipoEvento;
  resumen: string;
  reclamo_id?: string | null;
  conversacion_id?: string | null;
  regla?: Regla | null;
  disparado_por?: string | null;
  datos?: Record<string, unknown>;
  costo?: Costo | null;
  intento?: Intento | null;
}

/** Campos que nunca entran a la traza aunque vengan en los datos. */
const PERSONALES = new Set([
  "nombre",
  "nombre_cliente",
  "telefono",
  "telefono_contacto",
  "email",
  "correo",
  "rut",
  "direccion",
  "unidad",
]);
const MAX_TEXTO = 240;
const MAX_CAMPOS = 16;

/** Deja solo valores simples y cortos, sin datos personales. */
export function datosMinimos(datos: Record<string, unknown> = {}): Record<string, Simple> {
  const limpio: Record<string, Simple> = {};
  for (const [clave, valor] of Object.entries(datos).slice(0, MAX_CAMPOS * 2)) {
    if (Object.keys(limpio).length >= MAX_CAMPOS) break;
    if (PERSONALES.has(clave.toLowerCase())) continue;
    if (typeof valor === "string") limpio[clave] = texto(valor, MAX_TEXTO);
    else if (typeof valor === "number") {
      if (Number.isFinite(valor)) limpio[clave] = valor;
    } else if (typeof valor === "boolean" || valor === null) limpio[clave] = valor;
  }
  return limpio;
}

/** Un costo válido (número finito, no negativo) con 6 decimales; si no, null. */
function costoValido(costo: Costo | null | undefined): Costo | null {
  if (!costo || !Number.isFinite(costo.usd) || costo.usd < 0) return null;
  return {
    concepto: costo.concepto,
    usd: Math.round(costo.usd * 1e6) / 1e6,
    detalle: texto(costo.detalle, MAX_TEXTO),
    tipo: tipoDeCosto(costo),
  };
}

const ms = (n: number | null) =>
  n !== null && Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
const idCorto = (v: string | null) => (v ? texto(v, 80) || null : null);

/** El intento con textos acotados, tiempos enteros no negativos y sin campos de más. */
function intentoValido(i: Intento | null | undefined): Intento | null {
  if (!i) return null;
  const usd = i.costo.usd;
  return {
    tool: texto(i.tool, 60),
    clave: idCorto(i.clave),
    reclamo_id: idCorto(i.reclamo_id),
    conversacion_id: idCorto(i.conversacion_id),
    incidente_id: idCorto(i.incidente_id),
    actor: ACTORES.includes(i.actor) ? i.actor : "sistema",
    version_agente: texto(i.version_agente, 120),
    reglas: i.reglas.slice(0, 8).map((r) => texto(r, 80)),
    fuente: texto(i.fuente, 40),
    inicio: i.inicio,
    fin: i.fin,
    duracion_ms: ms(i.duracion_ms),
    espera_humana_ms: ms(i.espera_humana_ms),
    procesamiento_ms: ms(i.procesamiento_ms),
    resultado: i.resultado === "ok" ? "ok" : "error",
    error: i.error ? texto(i.error, MAX_TEXTO) : null,
    reintentos: Math.max(0, Math.trunc(i.reintentos)),
    reintento_de: idCorto(i.reintento_de),
    costo: {
      tipo: i.costo.tipo,
      usd: usd !== null && Number.isFinite(usd) && usd >= 0 ? Math.round(usd * 1e6) / 1e6 : null,
      detalle: texto(i.costo.detalle, MAX_TEXTO),
    },
  };
}

/** Un evento por bloque de almacenamiento: así ningún valor crece sin límite. */
const POR_BLOQUE = 100;
const CLAVE_SEQ = "traza_seq";
const CLAVE_VINCULOS = "traza_vinculos";

/** Conversación → reclamo, y alias (el id de ElevenLabs de una llamada que ya tenía otro id). */
interface Vinculos {
  reclamo: Record<string, string>;
  alias: Record<string, string>;
}

export class Traza {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  private async vinculos(): Promise<Vinculos> {
    return (await this.almacen.get<Vinculos>(CLAVE_VINCULOS)) ?? { reclamo: {}, alias: {} };
  }

  /** Desde ahora (y hacia atrás) los eventos de esa conversación son del reclamo. */
  async vincular(conversacionId: string, reclamoId: string): Promise<void> {
    if (!conversacionId || !reclamoId) return;
    const v = await this.vinculos();
    const propia = v.alias[conversacionId] ?? conversacionId;
    if (v.reclamo[conversacionId] === reclamoId && v.reclamo[propia] === reclamoId) return;
    v.reclamo[conversacionId] = reclamoId;
    v.reclamo[propia] = reclamoId;
    await this.almacen.put(CLAVE_VINCULOS, v);
  }

  /** Otro nombre para la misma conversación (p. ej. el id que le da ElevenLabs). */
  async alias(otroId: string, conversacionId: string): Promise<void> {
    if (!otroId || !conversacionId || otroId === conversacionId) return;
    const v = await this.vinculos();
    v.alias[otroId] = conversacionId;
    const reclamo = v.reclamo[otroId];
    if (reclamo) v.reclamo[conversacionId] = reclamo;
    await this.almacen.put(CLAVE_VINCULOS, v);
  }

  /** El id con que se conoce la conversación aquí (sigue el alias si lo hay). */
  async propia(conversacionId: string): Promise<string> {
    return (await this.vinculos()).alias[conversacionId] ?? conversacionId;
  }

  /** El id de ElevenLabs que quedó como alias de una conversación propia, si lo hay. */
  async aliasDe(propia: string): Promise<string | null> {
    const par = Object.entries((await this.vinculos()).alias).find(([, v]) => v === propia);
    return par?.[0] ?? null;
  }

  /** El reclamo de una conversación (o de su alias), si quedó vinculado. */
  async reclamoDeConversacion(conversacionId: string): Promise<string | null> {
    return this.reclamoDe(await this.vinculos(), conversacionId);
  }

  private reclamoDe(v: Vinculos, conversacionId: string | null): string | null {
    if (!conversacionId) return null;
    const propia = v.alias[conversacionId] ?? conversacionId;
    return v.reclamo[conversacionId] ?? v.reclamo[propia] ?? null;
  }

  /** Agrega un evento al final. Nunca modifica ni borra los anteriores. */
  async registrar(nuevo: NuevoEvento, ahora: Date): Promise<Evento> {
    const n = ((await this.almacen.get<number>(CLAVE_SEQ)) ?? 0) + 1;
    await this.almacen.put(CLAVE_SEQ, n);
    const evento: Evento = {
      id: `EVT-${n}`,
      hora: ahora.toISOString(),
      reclamo_id: nuevo.reclamo_id ?? null,
      conversacion_id: nuevo.conversacion_id ?? null,
      actor: ACTORES.includes(nuevo.actor) ? nuevo.actor : "sistema",
      tipo: TIPOS_EVENTO.includes(nuevo.tipo) ? nuevo.tipo : "error",
      resumen: texto(nuevo.resumen, 400),
      regla: nuevo.regla
        ? { id: texto(nuevo.regla.id, 60), texto: texto(nuevo.regla.texto, 400) }
        : null,
      disparado_por: nuevo.disparado_por ?? null,
      datos: datosMinimos(nuevo.datos),
      costo: costoValido(nuevo.costo),
    };
    const intento = intentoValido(nuevo.intento);
    if (intento) evento.intento = intento;
    const clave = `traza_${Math.floor((n - 1) / POR_BLOQUE)}`;
    const bloque = (await this.almacen.get<Evento[]>(clave)) ?? [];
    await this.almacen.put(clave, [...bloque, evento]);
    return evento;
  }

  /**
   * Registra una cadena: cada evento lo dispara el anterior (el primero, `disparadoPor`),
   * salvo que traiga su propio `disparado_por`. Devuelve los eventos guardados.
   */
  async cadena(nuevos: NuevoEvento[], ahora: Date, disparadoPor?: string | null) {
    const guardados: Evento[] = [];
    let anterior = disparadoPor ?? null;
    for (const nuevo of nuevos) {
      const e = await this.registrar(
        { ...nuevo, disparado_por: nuevo.disparado_por ?? anterior },
        ahora,
      );
      guardados.push(e);
      anterior = e.id;
    }
    return guardados;
  }

  /** Todos los eventos en orden, con el reclamo resuelto por la conversación cuando faltaba. */
  async todos(): Promise<Evento[]> {
    const n = (await this.almacen.get<number>(CLAVE_SEQ)) ?? 0;
    const v = await this.vinculos();
    const eventos: Evento[] = [];
    for (let b = 0; b * POR_BLOQUE < n; b++) {
      eventos.push(...((await this.almacen.get<Evento[]>(`traza_${b}`)) ?? []));
    }
    return eventos.map((e) =>
      e.reclamo_id ? e : { ...e, reclamo_id: this.reclamoDe(v, e.conversacion_id) },
    );
  }

  async deReclamo(reclamoId: string): Promise<Evento[]> {
    return (await this.todos()).filter((e) => e.reclamo_id === reclamoId);
  }

  /** El último evento que cumple la condición (para enganchar la causa). */
  async ultimo(cumple: (e: Evento) => boolean): Promise<Evento | null> {
    return (await this.todos()).findLast(cumple) ?? null;
  }

  async reiniciar(): Promise<void> {
    const n = (await this.almacen.get<number>(CLAVE_SEQ)) ?? 0;
    for (let b = 0; b * POR_BLOQUE < n; b++) await this.almacen.put(`traza_${b}`, []);
    await this.almacen.put(CLAVE_SEQ, 0);
    await this.almacen.put(CLAVE_VINCULOS, { reclamo: {}, alias: {} });
  }
}
