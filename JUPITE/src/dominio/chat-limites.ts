// Los topes del chat frente a abuso, bots y gasto: mensajes por conversación en una ventana de
// 10 minutos, largo del texto, fotos por conversación y revisiones con Claude por día. Se cuentan
// en el servidor, sin depender de ningún modelo; los valores vienen de la regla versionada
// `limites_conversacion` (el transporte los lee y los pasa por parámetro).
//
// Cada tope aplicado queda en la traza como `control_conversacion`, pero una ráfaga de un bot no
// llena la traza: por conversación se anota (y se avisa) una vez por ventana y por tipo de tope.

import type { Conversacion, Mensaje } from "./chat.ts";
import type { NuevoEvento } from "./traza.ts";

export interface LimitesChat {
  /** Mensajes de la persona por conversación en la ventana de 10 minutos. */
  mensajes_10min: number;
  /** Caracteres de un mensaje de texto (o del pie de una foto). */
  largo_max: number;
  /** Fotos por conversación (las de la persona y las de postventa). */
  fotos_conversacion: number;
  /** Revisiones de fotos con el proveedor de visión, en todo el demo, por día de Chile. */
  validaciones_dia: number;
  /** La regla que los fija, citada «id@vN» para la traza. */
  regla: string;
}

/** Los valores de la regla inicial: se usan si la regla no trae el parámetro. */
export const LIMITES_POR_DEFECTO: LimitesChat = {
  mensajes_10min: 20,
  largo_max: 1000,
  fotos_conversacion: 6,
  validaciones_dia: 60,
  regla: "limites_conversacion",
};

/** Techo duro del largo aunque la regla publique otro: una conversación es una sola clave del DO. */
export const LARGO_TECHO = 4000;

const VENTANA_MS = 10 * 60_000;

export type AccionControl =
  | "rafaga_mensajes"
  | "emergencia_sobre_tope"
  | "rechazar_largo"
  | "tope_fotos"
  | "tope_validaciones_dia";

const PARAMETRO: Record<AccionControl, string> = {
  rafaga_mensajes: "chat_mensajes_10min_max",
  emergencia_sobre_tope: "chat_mensajes_10min_max",
  rechazar_largo: "chat_largo_max",
  tope_fotos: "chat_fotos_conversacion_max",
  tope_validaciones_dia: "validaciones_foto_dia_max",
};

export const MOTIVO_TOPE_DIARIO = "tope diario de revisiones alcanzado";

/** Los topes leídos de la regla, saneados: enteros positivos y el largo bajo el techo duro. */
export function sanear(l: LimitesChat): LimitesChat {
  const entero = (n: number, defecto: number, techo = Number.MAX_SAFE_INTEGER) =>
    Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), techo) : defecto;
  return {
    mensajes_10min: entero(l.mensajes_10min, LIMITES_POR_DEFECTO.mensajes_10min),
    largo_max: entero(l.largo_max, LIMITES_POR_DEFECTO.largo_max, LARGO_TECHO),
    fotos_conversacion: entero(l.fotos_conversacion, LIMITES_POR_DEFECTO.fotos_conversacion),
    // 0 es válido aquí: la jefatura puede apagar la revisión con Claude.
    validaciones_dia:
      Number.isFinite(l.validaciones_dia) && l.validaciones_dia >= 0
        ? Math.floor(l.validaciones_dia)
        : LIMITES_POR_DEFECTO.validaciones_dia,
    regla: l.regla || LIMITES_POR_DEFECTO.regla,
  };
}

/** Cuántos mensajes (texto o foto) mandó la persona en los últimos 10 minutos. */
export function recientesDeLaPersona(mensajes: readonly Mensaje[], ahora: Date): number {
  const desde = ahora.getTime() - VENTANA_MS;
  return mensajes.filter(
    (m) =>
      m.de === "persona" && (m.tipo === "texto" || m.tipo === "foto") && Date.parse(m.hora) > desde,
  ).length;
}

/** Las fotos que recibió la conversación (las que se descartaron del hilo también cuentan). */
export function fotosDe(c: Conversacion): number {
  return Math.max(c.fotos_recibidas ?? 0, c.mensajes.filter((m) => m.foto).length);
}

/** El largo del texto tal como se guardaría (sin espacios en los bordes), sin cortarlo antes. */
export function largoDe(valor: unknown): number {
  return typeof valor === "string" ? valor.trim().length : 0;
}

/** Si ese tope ya se anotó en esta conversación dentro de la ventana (para no repetirlo). */
export function yaAnotado(c: Conversacion, accion: AccionControl, ahora: Date): boolean {
  const ultimo = c.controles?.[accion];
  return ultimo !== undefined && ahora.getTime() - Date.parse(ultimo) < VENTANA_MS;
}

/**
 * Señales de emergencia: la regla dice que una emergencia nunca se bloquea. Sobre el tope, ese
 * mensaje igual se guarda para que lo vea una persona (sin respuesta del asistente).
 */
const EMERGENCIA =
  /\b(gas|incendio|fuego|humo|electrocut\w*|chispa\w*|cortocircuito|inund\w*|cae agua|agua cayendo|se cae el techo|derrumb\w*|herid\w*)\b/i;

export function esEmergencia(t: string): boolean {
  return EMERGENCIA.test(t);
}

/** El aviso del asistente cuando llegan muchos mensajes seguidos: una vez por ventana. */
export function avisoRafaga(conTelefono: boolean): string {
  return [
    "Recibimos muchos mensajes seguidos, así que por unos minutos no vamos a procesar los nuevos.",
    "Lo que escribiste antes quedó registrado y lo lee una persona de postventa.",
    conTelefono
      ? "Puedes seguir escribiendo en unos minutos o, si prefieres que te contacte una persona, usa el botón del teléfono."
      : "Puedes seguir escribiendo en unos minutos o pedir en tu próximo mensaje que te contacte una persona.",
  ].join(" ");
}

export const ERROR_RAFAGA =
  "Recibimos muchos mensajes seguidos: espera unos minutos antes de mandar otro.";

export function errorLargo(largo: number, max: number): string {
  return `Tu mensaje tiene ${String(largo)} caracteres y el máximo es ${String(max)}: divídelo en mensajes más cortos.`;
}

export function errorFotos(max: number): string {
  return `Esta conversación ya tiene ${String(max)} fotos, el máximo. Si necesitas mandar más, escríbelo y una persona de postventa te indica cómo.`;
}

/** El evento de traza de un tope aplicado, con la regla citada y sin datos personales. */
export function eventoControl(
  c: Pick<Conversacion, "actor">,
  reclamoId: string | null,
  limites: LimitesChat,
  d: { accion: AccionControl; motivo: string; limite: number; valor: number },
): NuevoEvento {
  const parametro = PARAMETRO[d.accion];
  return {
    actor: "sistema",
    tipo: "control_conversacion",
    reclamo_id: reclamoId,
    resumen: `Chat (${c.actor}): ${d.motivo} (${String(d.valor)} de ${String(d.limite)})`,
    regla: { id: limites.regla, texto: `${parametro} = ${String(d.limite)}` },
    datos: {
      canal: "chat",
      accion: d.accion,
      motivo: d.motivo,
      limite: d.limite,
      valor: d.valor,
      conversacion: c.actor,
    },
  };
}
