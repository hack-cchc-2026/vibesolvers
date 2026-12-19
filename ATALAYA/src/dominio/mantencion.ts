// Avisos de mantención y de garantía por vencer: un solo aviso por unidad, con lo que le toca
// pronto. Junta las garantías legales que vencen dentro del plazo de aviso y las mantenciones
// periódicas del manual que vencen en el período. Se omite con motivo si la unidad no tiene
// contacto autorizado, pidió no ser contactada, ya tiene un caso en curso o hay un incidente
// crítico en el edificio. El aviso no promete cobertura: recuerda fechas y tareas del manual.

import { PLAZOS_ANIOS, sumarAnios, type TipoGarantia } from "./garantias.ts";
import { partesLocales } from "./tiempo.ts";

/** Lo que el aviso necesita de cada partida del catálogo de garantías. */
export interface PartidaAviso {
  id: string;
  nombre: string;
  tipo: TipoGarantia;
  /** La mantención que pide el manual del propietario, en una frase. */
  mantencion?: string;
  /** Cada cuántos meses, contados desde la inscripción de la unidad. */
  cadaMeses?: number;
  /** Mes fijo del año (1 a 12), por ejemplo antes del invierno. */
  mes?: number;
}

/** Una unidad con las fechas desde las que corren sus plazos. */
export interface UnidadAviso {
  proyecto: string;
  unidad: string;
  /** Recepción definitiva municipal (AAAA-MM-DD): instalaciones y estructura. */
  recepcion: string;
  /** Inscripción en el Conservador (AAAA-MM-DD): terminaciones. */
  entrega: string;
}

export interface ContextoAviso {
  /** null si no hay contacto registrado; false si pidió no ser contactado. */
  autorizado: boolean | null;
  /** Reclamo, solicitud o incidente abierto de la unidad, si lo hay. */
  caso_en_curso: string | null;
  /** Hay un incidente crítico (gas) abierto en el proyecto. */
  incidente_critico: boolean;
}

export interface ParametrosAviso {
  /** Cuántos días antes del vencimiento de una garantía se avisa. */
  dias_garantia: number;
  /** Cuántos días hacia adelante se miran las mantenciones periódicas. */
  dias_mantencion: number;
}

export interface GarantiaPorVencer {
  tipo: TipoGarantia;
  nombre: string;
  vence: string;
  dias: number;
}

export interface MantencionPendiente {
  partida: string;
  tarea: string;
  cuando: string;
}

export type PlanAviso = {
  garantias: GarantiaPorVencer[];
  mantenciones: MantencionPendiente[];
  motivo: string;
} & ({ accion: "avisar"; mensaje: string } | { accion: "omitir" | "sin_aviso" });

const NOMBRE_GARANTIA: Readonly<Record<TipoGarantia, string>> = {
  terminaciones: "terminaciones",
  instalaciones: "instalaciones y elementos constructivos",
  obra_gruesa: "estructura",
  otras: "otras fallas",
};

/** Cómo se nombra cada parte de la vivienda dentro de una frase. */
const PARTE_VIVIENDA: Readonly<Record<TipoGarantia, string>> = {
  terminaciones: "las terminaciones",
  instalaciones: "las instalaciones y elementos constructivos",
  obra_gruesa: "la estructura",
  otras: "otras partes",
};

/** El orden en que se nombran las garantías en el aviso: primero la que vence antes. */
const TIPOS_AVISO: readonly TipoGarantia[] = ["terminaciones", "instalaciones", "obra_gruesa"];

/** Como máximo, las mantenciones que se nombran en el mensaje (el resto queda en la ficha). */
const MAX_EN_MENSAJE = 3;

const DIA_MS = 24 * 3_600_000;

function hoyLocal(ahora: Date): string {
  const p = partesLocales(ahora);
  return `${String(p.anio)}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}

/** Días enteros de `desde` a `hasta` (AAAA-MM-DD); negativo si `hasta` ya pasó. */
function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / DIA_MS);
}

/** AAAA-MM-DD más `meses` meses (un 31 pasa al último día del mes). */
export function sumarMeses(fecha: string, meses: number): string {
  const [a = 0, m = 1, d = 1] = fecha.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${String(anio)}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

/** «2027-01-15» → «15-01-2027». */
export function fechaAviso(iso: string): string {
  return iso.slice(0, 10).split("-").reverse().join("-");
}

function desdeDe(u: UnidadAviso, tipo: TipoGarantia): string {
  return tipo === "terminaciones" ? u.entrega : u.recepcion;
}

/** La próxima fecha de una mantención periódica, desde hoy; null si la partida no tiene período. */
export function proximaMantencion(p: PartidaAviso, u: UnidadAviso, hoy: string): string | null {
  if (p.mes) {
    const anio = Number(hoy.slice(0, 4));
    const fecha = (a: number) => `${String(a)}-${String(p.mes).padStart(2, "0")}-01`;
    return diasEntre(hoy, fecha(anio)) >= 0 ? fecha(anio) : fecha(anio + 1);
  }
  if (!p.cadaMeses || p.cadaMeses <= 0) return null;
  let fecha = u.entrega;
  for (let i = 1; diasEntre(hoy, fecha) < 0 && i <= 600; i++)
    fecha = sumarMeses(u.entrega, i * p.cadaMeses);
  return fecha;
}

/** Las garantías legales de la unidad que vencen dentro del plazo de aviso. */
export function garantiasPorVencer(u: UnidadAviso, hoy: string, dias: number): GarantiaPorVencer[] {
  return TIPOS_AVISO.flatMap((tipo) => {
    const vence = sumarAnios(desdeDe(u, tipo), PLAZOS_ANIOS[tipo]);
    const faltan = diasEntre(hoy, vence);
    return faltan >= 0 && faltan <= dias
      ? [{ tipo, nombre: NOMBRE_GARANTIA[tipo], vence, dias: faltan }]
      : [];
  }).sort((a, b) => a.dias - b.dias);
}

/**
 * Las mantenciones periódicas que vencen en el período. Solo las de partidas con la garantía
 * todavía vigente.
 * Motivo: el aviso cuida la vivienda mientras la garantía corre. Después, la mantención sigue en
 * el manual, pero ATALAYA no insiste.
 */
export function mantencionesDelPeriodo(
  u: UnidadAviso,
  partidas: readonly PartidaAviso[],
  hoy: string,
  dias: number,
): MantencionPendiente[] {
  return partidas
    .flatMap((p) => {
      if (!p.mantencion) return [];
      const vence = sumarAnios(desdeDe(u, p.tipo), PLAZOS_ANIOS[p.tipo]);
      if (diasEntre(hoy, vence) < 0) return [];
      const cuando = proximaMantencion(p, u, hoy);
      if (!cuando || diasEntre(hoy, cuando) > dias) return [];
      return [{ partida: p.nombre, tarea: p.mantencion, cuando }];
    })
    .sort((a, b) => a.cuando.localeCompare(b.cuando));
}

function mayuscula(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function mensajeAviso(
  empresa: string,
  garantias: readonly GarantiaPorVencer[],
  mantenciones: readonly MantencionPendiente[],
): string {
  const partes = [`Hola, soy el asistente virtual de postventa de ${empresa}.`];
  if (garantias.length) {
    const lista = garantias
      .map((g) => `${PARTE_VIVIENDA[g.tipo]} (vence el ${fechaAviso(g.vence)})`)
      .join(" y ");
    partes.push(
      `Le recordamos que pronto termina el plazo legal para reclamar por fallas en ${lista} de su vivienda. Si nota algo, avísenos antes de esa fecha y lo revisamos.`,
    );
  }
  if (mantenciones.length) {
    const tareas = mantenciones.slice(0, MAX_EN_MENSAJE).map((m) => m.tarea);
    const resto = mantenciones.length - tareas.length;
    partes.push(
      `Según el manual del propietario, en estas semanas corresponde: ${tareas.join("; ")}${resto > 0 ? ` (y ${String(resto)} más)` : ""}.`,
    );
  }
  partes.push("Si tiene dudas, responda este mensaje o llámenos.");
  return partes.join(" ");
}

/** Qué avisar a una unidad hoy, o por qué no. */
export function planificarAviso(
  u: UnidadAviso,
  partidas: readonly PartidaAviso[],
  ctx: ContextoAviso,
  parametros: ParametrosAviso,
  empresa: string,
  ahora: Date,
): PlanAviso {
  const hoy = hoyLocal(ahora);
  const garantias = garantiasPorVencer(u, hoy, parametros.dias_garantia);
  const mantenciones = mantencionesDelPeriodo(u, partidas, hoy, parametros.dias_mantencion);
  const base = { garantias, mantenciones };
  if (!garantias.length && !mantenciones.length)
    return {
      ...base,
      accion: "sin_aviso",
      motivo: `Ninguna garantía vence en ${String(parametros.dias_garantia)} días ni toca una mantención en ${String(parametros.dias_mantencion)}`,
    };
  if (ctx.autorizado === false)
    return {
      ...base,
      accion: "omitir",
      motivo: "Pidió no ser contactado: se respeta la exclusión",
    };
  if (ctx.autorizado === null)
    return { ...base, accion: "omitir", motivo: "Sin contacto autorizado para la unidad" };
  if (ctx.caso_en_curso)
    return {
      ...base,
      accion: "omitir",
      motivo: `Ya hay un caso en curso (${ctx.caso_en_curso}): el aviso se da en ese caso`,
    };
  if (ctx.incidente_critico)
    return {
      ...base,
      accion: "omitir",
      motivo: "Hay un incidente crítico abierto en el edificio: el aviso espera a que se cierre",
    };
  const motivos = [
    ...garantias.map((g) => `garantía de ${g.nombre} vence en ${String(g.dias)} días`),
    ...(mantenciones.length
      ? [
          `${String(mantenciones.length)} mantención${mantenciones.length === 1 ? "" : "es"} del manual en el período`,
        ]
      : []),
  ];
  return {
    ...base,
    accion: "avisar",
    mensaje: mensajeAviso(empresa, garantias, mantenciones),
    motivo: mayuscula(motivos.join("; ")),
  };
}
