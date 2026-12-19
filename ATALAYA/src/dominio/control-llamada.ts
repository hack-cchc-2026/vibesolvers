// La defensa contra loops: el servidor revisa cada frase de la llamada con reglas fijas, sin IA.
// Una señal es una frase que se repite (de quien llama o del agente) o varias frases largas
// seguidas de quien llama sin nada de postventa. Cada señal es un aviso. Pasado el máximo de
// avisos de /gobernanza (3 por defecto), la llamada se corta con el motivo en la traza.
// Motivo: una conversación en círculos gasta voz y créditos y no avanza el caso. El modelo
// puede quedar atrapado en ella; el servidor no.

import { normalizar } from "./crisis.ts";
import type { Mensaje } from "./llamada.ts";

/** Lo que el servidor lleva contado de una llamada. */
export interface EstadoControl {
  avisos: number;
  /** Frases largas seguidas de quien llama sin nada de postventa. */
  fuera: number;
}

export const CONTROL_INICIAL: EstadoControl = { avisos: 0, fuera: 0 };

export type MotivoControl = "repite" | "fuera_de_tema";

/**
 * Lo que el servidor le pide a /llamada después de una frase: advertir al agente, cortar, o el
 * protocolo de crisis (cortar con los números de emergencia, src/dominio/crisis.ts).
 */
export type AccionLlamada =
  | { accion: "advertir"; motivo: MotivoControl; aviso: number; max: number; decir: string }
  | { accion: "cortar"; motivo: MotivoControl; decir: string }
  | {
      accion: "crisis";
      tipo: "autolesion" | "violencia";
      decir: string;
      cortar: boolean;
      titulo: string;
      numeros: string[];
    };

export type DecisionControl =
  | { accion: "seguir" }
  | { accion: "advertir"; motivo: MotivoControl; aviso: number; max: number; decir: string }
  | { accion: "cortar"; motivo: MotivoControl; decir: string };

/** Desde cuántas palabras una frase cuenta para repetirse o salirse del tema. */
const PALABRAS_MIN = 4;
/** Cuántas frases largas seguidas sin postventa son una señal. */
const FUERA_SEGUIDAS = 3;
/** Cuántas frases anteriores de la misma fuente se comparan. */
const VENTANA = 6;
const SIMILITUD = 0.8;

// Palabras de una conversación de postventa: el problema, la vivienda, el caso o la visita.
const POSTVENTA =
  /\b(casa|depto|departamento|edificio|condominio|unidad|torre|piso|proyecto|agua|gotera|goteo|filtra\w*|humedad|mancha|hongo|calefon|caldera|gas|olor|enchufe|luz|electric\w*|corte|puerta|ventana|ventanal|muro|pared|grieta|fisura|techo|cielo|bano|cocina|llave|grifo|wc|desague|tuberia|cañeria|caneria|ceramica|piso|terminacion\w*|reclamo|visita|tecnico|garantia|postventa|entrega|recib\w*|arreglo|arreglar|repar\w*|falla\w*|problema|hora|dia|manana|tarde|nombre|telefono|numero|correo)\b/;

function palabras(texto: string): string[] {
  return normalizar(texto)
    .replace(/[^a-z0-9ñ ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Cuánto se parecen dos frases (palabras en común sobre palabras distintas). */
function parecido(a: readonly string[], b: readonly string[]): number {
  const A = new Set(a);
  const B = new Set(b);
  const comunes = [...A].filter((p) => B.has(p)).length;
  return comunes / new Set([...A, ...B]).size;
}

function repetida(nueva: Mensaje, anteriores: readonly Mensaje[]): boolean {
  const p = palabras(nueva.texto);
  if (p.length < PALABRAS_MIN) return false;
  return anteriores
    .filter((m) => m.fuente === nueva.fuente)
    .slice(-VENTANA)
    .some((m) => parecido(p, palabras(m.texto)) >= SIMILITUD);
}

function decirAviso(motivo: MotivoControl, aviso: number, max: number): string {
  const que =
    motivo === "repite"
      ? "La conversación se está repitiendo."
      : "La conversación se salió del tema de postventa.";
  return (
    `Control de la llamada, aviso ${String(aviso)} de ${String(max)}: ${que} ` +
    "Dile a la persona con calma que solo puedes ayudar con problemas de su vivienda y pregúntale qué problema tiene. " +
    `Si sigue igual después de ${String(max)} avisos, la llamada se va a cortar.`
  );
}

const DECIR_CORTE =
  "Te pido disculpas, pero tengo que terminar la llamada porque no estamos avanzando con tu reclamo. " +
  "Si tienes un problema en tu vivienda, vuelve a llamar y te ayudo. Que estés bien.";

/**
 * Revisa una frase nueva contra las anteriores de la misma llamada.
 * Devuelve la decisión y el estado nuevo. Con `max` avisos ya dados, la siguiente señal corta.
 */
export function revisarFrase(
  nueva: Mensaje,
  anteriores: readonly Mensaje[],
  estado: EstadoControl,
  max: number,
): { decision: DecisionControl; estado: EstadoControl } {
  let motivo: MotivoControl | null = repetida(nueva, anteriores) ? "repite" : null;
  let fuera = estado.fuera;
  if (nueva.fuente === "user") {
    const p = palabras(nueva.texto);
    if (POSTVENTA.test(p.join(" "))) fuera = 0;
    else if (p.length >= PALABRAS_MIN) fuera++;
    if (!motivo && fuera >= FUERA_SEGUIDAS) {
      motivo = "fuera_de_tema";
      fuera = 0;
    }
  }
  if (!motivo) return { decision: { accion: "seguir" }, estado: { ...estado, fuera } };
  const avisos = estado.avisos + 1;
  if (avisos > max)
    return {
      decision: { accion: "cortar", motivo, decir: DECIR_CORTE },
      estado: { avisos, fuera },
    };
  return {
    decision: {
      accion: "advertir",
      motivo,
      aviso: avisos,
      max,
      decir: decirAviso(motivo, avisos, max),
    },
    estado: { avisos, fuera },
  };
}
