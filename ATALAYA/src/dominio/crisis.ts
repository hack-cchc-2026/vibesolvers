// El protocolo de crisis del harness: si alguien en la llamada habla de quitarse la vida, de un
// arma o de una persona herida, ATALAYA deja de atender postventa. La llamada se corta con los
// números de emergencia y la jefatura de postventa recibe una alerta urgente para llamar ahora.
// Motivo: esta decisión no queda al criterio del modelo. El servidor revisa cada frase del
// cliente con reglas fijas, y el agente tiene además la tool alerta-crisis.
// Peligro: un falso positivo cuesta una llamada de la jefatura. Un falso negativo puede costar una
// vida. Por eso las reglas prefieren avisar de más.

import { protocolosVigentes } from "./protocolos.ts";

export type TipoCrisis = "autolesion" | "violencia";

export interface Crisis {
  tipo: TipoCrisis;
  /** La frase del cliente que activó el protocolo (máximo 200 caracteres). */
  frase: string;
}

/** Sin tildes y en minúsculas: «suicidarme», «Suicidarme» y «suicidárme» calzan igual. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const PATRONES: readonly (readonly [TipoCrisis, RegExp])[] = [
  [
    "autolesion",
    /\b(suicid\w*|matarme|me voy a matar|me quiero matar|me mato|me voy a morir|me quiero morir|quitarme la vida|hacerme dano|no quiero (seguir )?(vivir|viviendo)|acabar con mi vida|no vale la pena vivir|pistola en la (boca|cabeza|nuca))\b/,
  ],
  [
    "violencia",
    /\b(pistola|revolver|escopeta|arma de fuego|disparo|disparar|balazo|baleado|cuchillo|apunalad\w*|ensangrentad\w*|desangr\w*|lo mataron|la mataron|me van a matar)\b/,
  ],
];

/** La primera regla fija que calza en lo que dijo el cliente, o una frase propia; si no, null. */
export function detectarCrisis(
  texto: unknown,
  frases: readonly string[] = protocolosVigentes().frases,
): Crisis | null {
  if (typeof texto !== "string" || !texto.trim()) return null;
  const limpio = normalizar(texto);
  const frase = texto.trim().slice(0, 200);
  for (const [tipo, patron] of PATRONES) if (patron.test(limpio)) return { tipo, frase };
  // Una frase propia de la jefatura se trata como autolesión: da la línea de prevención.
  if (frases.some((f) => limpio.includes(normalizar(f)))) return { tipo: "autolesion", frase };
  return null;
}

/** Lo que el agente dice antes de cortar: los números de emergencia y que llama una persona. */
export function despedidaDeCrisis(tipo: TipoCrisis): string {
  const numeros =
    tipo === "autolesion"
      ? "Llama ahora al asterisco cuatro uno cuatro uno, la línea de prevención del suicidio, o al ciento treinta y uno del SAMU."
      : "Si hay alguien herido, llama ahora al ciento treinta y uno del SAMU, y al ciento treinta y tres de Carabineros.";
  return (
    "Lo que me cuentas es muy importante y quiero que te ayude una persona ahora mismo. " +
    `${numeros} Ya avisé a ${protocolosVigentes().responsable.toLowerCase()} y te van a llamar de inmediato.` +
    (protocolosVigentes().cortar ? " Voy a cortar para que te puedan llamar." : "")
  );
}

/** Lo que muestra la pantalla de /llamada al cortar por crisis. */
export function pantallaDeCrisis(tipo: TipoCrisis): { titulo: string; numeros: string[] } {
  return tipo === "autolesion"
    ? {
        titulo: "Te va a llamar una persona de postventa ahora",
        numeros: ["*4141 Línea de prevención del suicidio", "131 SAMU"],
      }
    : {
        titulo: "Te va a llamar una persona de postventa ahora",
        numeros: ["131 SAMU", "133 Carabineros"],
      };
}
