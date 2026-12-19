// Seguimiento después de la mudanza: una sola llamada 48 horas después de la fecha de mudanza
// confirmada (no la entrega de llaves), en horario autorizado y por el canal que prefiere el
// residente. Si falta la fecha, se aplazó, hay un incidente crítico abierto en el edificio, el
// residente rechazó contactos o ya hay un caso en curso, se omite o se reprograma con motivo.

import { desdeLocal, partesLocales } from "./tiempo.ts";

export interface Mudanza {
  proyecto: string;
  unidad: string;
  /** AAAA-MM-DD; null si no está confirmada. */
  fecha: string | null;
  estado: "confirmada" | "aplazada" | "sin_fecha";
}

export interface ContextoMudanza {
  /** Preferencia de canal y horario de la unidad, si la dio. */
  preferencia: { canal: string; horario: "manana" | "tarde" | "cualquiera" } | null;
  /** null si no hay contacto registrado; false si pidió no ser contactado. */
  autorizado: boolean | null;
  /** Hay un incidente crítico (gas) abierto en el proyecto. */
  incidente_critico: boolean;
  /** Reclamos abiertos o contactos de campaña en curso para la unidad. */
  caso_en_curso: string | null;
}

export type PlanMudanza =
  | { accion: "programar"; cuando: string; canal: string; mensaje: string; motivo: string }
  | { accion: "omitir" | "reprogramar"; motivo: string };

/** Las horas autorizadas para llamar según la preferencia (hora de Chile). */
const HORA_DEL_HORARIO = { manana: 10, tarde: 16, cualquiera: 11 } as const;

function mensajeMudanza(empresa: string): string {
  return `Hola, soy el asistente virtual de postventa de ${empresa}. ¿Te acomoda hablar un minuto? ¿Cómo estuvo la mudanza? ¿Hay algo de la vivienda que no hayas podido usar o que quieras reportar?`;
}

/**
 * La fecha y hora del contacto: 48 h después de la mudanza, a la hora autorizada; si cae en
 * domingo, el lunes siguiente.
 */
export function horaDelContacto(fecha: string, horario: "manana" | "tarde" | "cualquiera"): Date {
  // Mediodía UTC del día de la mudanza: el día local de Chile es el mismo.
  const base = new Date(`${fecha}T12:00:00Z`);
  const dia = new Date(base.getTime() + 2 * 24 * 3_600_000);
  if (partesLocales(dia).diaSemana === 0) dia.setTime(dia.getTime() + 24 * 3_600_000);
  const local = partesLocales(dia);
  return desdeLocal(local.anio, local.mes, local.dia, HORA_DEL_HORARIO[horario]);
}

export function planificarMudanza(
  m: Mudanza,
  ctx: ContextoMudanza,
  empresa: string,
  ahora: Date,
): PlanMudanza {
  if (m.estado === "sin_fecha" || !m.fecha)
    return {
      accion: "omitir",
      motivo: "Falta la fecha de mudanza confirmada (la entrega de llaves no sirve)",
    };
  if (m.estado === "aplazada")
    return {
      accion: "reprogramar",
      motivo: `La mudanza se aplazó: se espera la nueva fecha confirmada`,
    };
  if (ctx.autorizado === false)
    return {
      accion: "omitir",
      motivo: "El residente pidió no ser contactado: se respeta la exclusión",
    };
  if (ctx.autorizado === null)
    return { accion: "omitir", motivo: "Sin contacto autorizado para la unidad" };
  if (ctx.caso_en_curso)
    return {
      accion: "omitir",
      motivo: `Ya hay un caso en curso (${ctx.caso_en_curso}): no se duplica el contacto`,
    };
  const horario = ctx.preferencia?.horario ?? "cualquiera";
  const cuando = horaDelContacto(m.fecha, horario);
  if (ctx.incidente_critico)
    return {
      accion: "reprogramar",
      motivo:
        "Hay un incidente crítico abierto en el edificio: el seguimiento espera a que se cierre",
    };
  if (cuando.getTime() < ahora.getTime() - 7 * 24 * 3_600_000)
    return {
      accion: "omitir",
      motivo: "La mudanza fue hace más de una semana: el seguimiento ya no corresponde",
    };
  return {
    accion: "programar",
    cuando: cuando.toISOString(),
    canal: ctx.preferencia?.canal ?? "llamada",
    mensaje: mensajeMudanza(empresa),
    motivo: `48 h después de la mudanza del ${m.fecha}, en horario ${horario === "manana" ? "de mañana" : horario === "tarde" ? "de tarde" : "hábil"}`,
  };
}
