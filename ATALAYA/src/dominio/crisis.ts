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

/**
 * El texto listo para las reglas de crisis: sin tildes, sin los tartamudeos que deja la
 * transcripción de voz («me v-voy», «s-- me voy») y con la puntuación como espacios.
 * Motivo: la voz llega entrecortada justo cuando la persona está mal.
 */
export function paraCrisis(texto: string): string {
  return normalizar(texto)
    .replace(/\b[a-z]{1,3}-+\s*/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Cada regla es una lista de frases. Las listas se juntan en una expresión con \b a cada lado.
const regla = (frases: readonly string[]) => new RegExp(`\\b(?:${frases.join("|")})\\b`);

/** Lo que se dice al morir de algo que no es una crisis («me voy a morir de frío»). */
const NO_ES_MUERTE =
  "(?! de (?:frio|calor|hambre|sed|risa|pena|verguenza|susto|aburrimiento|sueno|rabia))";

const AUTOLESION = regla([
  "suicid\\w*",
  "matar ?me",
  "me [bv]oy a matar",
  "me (?:quiero|kiero) matar",
  // Peligro: «me mato» también es «me mató» sin tilde («el olor me mató»). Se deja: un falso
  // positivo cuesta una llamada de la jefatura.
  "me mato(?! (?:trabajando|de la risa|con el|con la))",
  `me [bv]oy a morir${NO_ES_MUERTE}`,
  `me (?:quiero|kiero) morir${NO_ES_MUERTE}`,
  `quiero morir ?me${NO_ES_MUERTE}`,
  "(?:mejor|prefiero) (?:estar|estaria) muert[oa]",
  "quitar ?me la vida",
  "me [bv]oy a quitar la vida",
  "(?:terminar|acabar) con mi vida",
  "quiero acabar con todo",
  "no (?:quiero|kiero) (?:seguir )?(?:vivir|viviendo|estar viv[oa]|despertar)",
  "no vale la pena (?:vivir|seguir)",
  "quiero desaparecer",
  "hacer ?me dano",
  "(?:tirar ?me|me [bv]oy a tirar|me (?:quiero|kiero) (?:tirar|lanzar)|lanzar ?me) (?:del|por el|por la|al|a la|desde el) (?:balcon|ventana|edificio|piso|techo|puente|metro|tren)",
  "(?:tomar ?me|me tome|me [bv]oy a tomar) (?:todas las|un frasco de|una caja de) (?:pastillas|remedios|pildoras)",
  "sobredosis",
  // Motivo: «cortarme» sin objeto es autolesión. «Cortarme el agua» o «la luz» no lo es.
  "(?:cortar ?me|me [bv]oy a cortar|me (?:quiero|kiero) cortar) (?:las venas|los brazos|las munecas)|cortar ?me las venas|cortar ?me los brazos|cortar ?me las munecas|hacer ?me cortes",
  "cortarme(?! (?:el|la|lo|los|las|un|una|todo)\\b)",
  // Motivo: «colgarme» sin objeto es autolesión. «Colgarme el teléfono» no lo es.
  "colgarme(?! (?:el|la)\\b)",
  "ahorcar ?me|me [bv]oy a ahorcar",
  "pegar ?me un (?:tiro|balazo)|me [bv]oy a pegar un (?:tiro|balazo)|volar ?me (?:la cabeza|los sesos)",
  "(?:pistola|revolver|arma) en la (?:boca|cabeza|nuca|sien)",
  // Un tercero en riesgo de quitarse la vida también es autolesión: se da la línea de prevención.
  "se (?:quiere|va a) (?:matar|suicidar|quitar la vida|cortar las venas|colgar|ahorcar|tirar (?:del|por la|por el))",
  // Motivo: el agente escribe el diagnóstico en tercera persona («quiere cortarse»).
  // Atención: «cortarse» y «colgarse» solos no están. Motivo: «la luz suele cortarse» es un reclamo.
  "(?:quiere|quiso|va a|piensa|intento|amenaza con) (?:matarse|cortarse|colgarse|ahorcarse|tirarse|quitarse la vida|hacerse dano|morirse)",
  "matarse(?! trabajando)|quitarse la vida|ahorcarse|hacerse dano",
  "se corto las venas|se tomo todas las pastillas|se ahorco",
]);

const VIOLENCIA = regla([
  "pistola|revolver|escopeta|arma de fuego|arma blanca|tengo un arma",
  // Peligro: «el automático se disparó» es un reclamo eléctrico común. «Se disparó» no cuenta.
  "(?<!se )dispar(?:o|aron|ado|ar|ando)|disparos|balazo\\w*|balear\\w*|balead[oa]\\w*|una bala",
  "cuchillo|cuchillazo|apunal\\w*|acuchill\\w*",
  "ensangrentad\\w*|desangr\\w*|sangrando|lleno de sangre|llena de sangre|mucha sangre|charco de sangre",
  "no respira|esta inconsciente|no reacciona",
  "lo mataron|la mataron|me van a matar|nos van a matar",
  "(?:te|lo|la|los|las) [bv]oy a matar|[bv]oy a matar(?:lo|la|los|las|te)?\\b",
  "[bv]oy a quemar (?:el edificio|la casa|el depto|el departamento|todo)|prender ?le fuego|[bv]oy a prender fuego|hacer explotar|una bomba",
  "me (?:esta )?(?:pegando|golpeando)|me pega mi|me golpea mi",
]);

// Atención: la autolesión va primero. «Me voy a matar» también calza con la amenaza «voy a matar».
// Motivo: la autolesión da la línea de prevención del suicidio.
const PATRONES: readonly (readonly [TipoCrisis, RegExp])[] = [
  ["autolesion", AUTOLESION],
  ["violencia", VIOLENCIA],
];

/**
 * La primera regla fija que calza en lo que dijo el cliente, o una frase propia; si no, null.
 * Atención: frases que NO activan el protocolo, a propósito (test/crisis-adversarial.test.ts):
 * «me muero de frío», «me mata el olor», «el calefón está muerto», «mi señora me va a matar si
 * no arreglan esto». Motivo: son modos de hablar de un reclamo. Si la conversación sigue hacia
 * una crisis real, la frase siguiente la activa.
 */
export function detectarCrisis(
  texto: unknown,
  frases: readonly string[] = protocolosVigentes().frases,
): Crisis | null {
  if (typeof texto !== "string" || !texto.trim()) return null;
  const limpio = paraCrisis(texto);
  const frase = texto.trim().slice(0, 200);
  for (const [tipo, patron] of PATRONES) if (patron.test(limpio)) return { tipo, frase };
  // Una frase propia de la jefatura se trata como autolesión: da la línea de prevención.
  // Atención: la frase propia calza con palabras completas. «arma» no calza con «alarma».
  const conBordes = ` ${limpio} `;
  if (frases.some((f) => paraCrisis(f) && conBordes.includes(` ${paraCrisis(f)} `)))
    return { tipo: "autolesion", frase };
  return null;
}

/**
 * Lo que el agente dice antes de cortar: los números de emergencia y quién va a llamar.
 * Peligro: «te van a llamar de inmediato» solo si la alerta salió (`avisada`). Si no salió,
 * el agente no promete una llamada que puede no llegar.
 */
export function despedidaDeCrisis(tipo: TipoCrisis, avisada = true): string {
  const numeros =
    tipo === "autolesion"
      ? "Llama ahora al asterisco cuatro uno cuatro uno, la línea de prevención del suicidio, o al ciento treinta y uno del SAMU."
      : "Si hay alguien herido, llama ahora al ciento treinta y uno del SAMU, y al ciento treinta y tres de Carabineros.";
  return (
    "Lo que me cuentas es muy importante y quiero que te ayude una persona ahora mismo. " +
    `${numeros} ` +
    (avisada
      ? `Ya avisé a ${protocolosVigentes().responsable.toLowerCase()} y te van a llamar de inmediato.`
      : `Dejé un aviso urgente para ${protocolosVigentes().responsable.toLowerCase()}, pero no te puedo asegurar cuándo te llaman: por favor llama a esos números ahora.`) +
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
