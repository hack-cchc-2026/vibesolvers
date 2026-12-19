// Los protocolos de la llamada que configura la jefatura en /gobernanza (guardados en D1):
// el protocolo de crisis (a quién se avisa, si se corta, frases propias) y la defensa contra loops
// (cuántos avisos antes de cortar). El servidor los aplica a cada frase de la llamada.
// Peligro: ninguno de los dos se puede apagar. La jefatura ajusta, no desactiva.

import { ErrorDeDatos } from "./agenda.ts";
import { paraCrisis } from "./crisis.ts";
import { exigirPermiso, type Gobernanza } from "./gobernanza.ts";
import { aTexto } from "./texto.ts";

export interface Protocolos {
  /** Crisis: quién recibe la alerta, como «Director de postventa». */
  responsable: string;
  /** Crisis: su teléfono (+56…). Vacío: la alerta queda en la bandeja y en Operación. */
  destino: string;
  /** Crisis: si el agente corta la llamada después de dar los números de emergencia. */
  cortar: boolean;
  /** Crisis: frases propias que también activan el protocolo, además de las reglas fijas. */
  frases: readonly string[];
  /** Troleo, loops y silencio: cuántas veces se advierte. La siguiente corta (de 1 a 5). */
  avisos_max: number;
}

export const PROTOCOLOS_INICIALES: Protocolos = {
  responsable: "Gerente de postventa",
  destino: "",
  cortar: true,
  frases: [],
  // Dos avisos y a la tercera se corta.
  avisos_max: 2,
};

/**
 * Los protocolos vigentes: AgendaDO los carga de D1 al despertar y después de cada cambio.
 * Motivo: igual que la tabla de permisos, la revisión de cada frase es síncrona.
 */
let vigentes: Protocolos = PROTOCOLOS_INICIALES;

export function protocolosVigentes(): Protocolos {
  return vigentes;
}

/** Sin fila en D1 rigen los iniciales. */
export function fijarProtocolos(p: Protocolos | null): void {
  vigentes = p ?? PROTOCOLOS_INICIALES;
}

export interface RepositorioProtocolos {
  leer(): Promise<Protocolos | null>;
  guardar(p: Protocolos): Promise<void>;
}

export async function cargarProtocolos(repo: RepositorioProtocolos): Promise<void> {
  fijarProtocolos(await repo.leer());
}

const TELEFONO = /^\+?\d[\d ]{7,15}$/;

/**
 * Guarda los protocolos que manda /gobernanza. Exige editar_protocolos con motivo.
 * Guarda en D1, cambia los vigentes y lo anota en el registro de gobernanza.
 */
export async function editarProtocolos(
  repo: RepositorioProtocolos,
  gobernanza: Gobernanza,
  actor: unknown,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<{ protocolos: Protocolos }> {
  const quien = exigirPermiso(actor, "editar_protocolos", body.motivo);
  const responsable = aTexto(body.responsable).trim().slice(0, 80);
  if (!responsable)
    throw new ErrorDeDatos("Falta a quién se avisa (por ejemplo, Director de postventa).");
  const destino = aTexto(body.destino).trim().slice(0, 120);
  // Motivo: todavía no hay proveedor de correo. Un correo dejaría la alerta en la cola manual.
  if (destino && !TELEFONO.test(destino))
    throw new ErrorDeDatos("El destino debe ser un teléfono como +56 9 1234 5678.");
  const frases = aTexto(body.frases)
    .split(/[\n,;]/)
    .map((f) => f.trim().toLowerCase())
    .filter(Boolean);
  // Atención: el largo se mide como lo compara el detector (sin signos ni tildes).
  // Motivo: «¡no!» queda en «no» y activaría el protocolo en casi cualquier llamada.
  const corta = frases.find((f) => paraCrisis(f).length < 8 || !paraCrisis(f).includes(" "));
  if (corta)
    throw new ErrorDeDatos(
      `«${corta}» es muy corta: usa al menos dos palabras, para que no active el protocolo por error.`,
    );
  if (frases.length > 30) throw new ErrorDeDatos("Son 30 frases como máximo.");
  const avisos = Number(aTexto(body.avisos_max));
  if (!Number.isInteger(avisos) || avisos < 1 || avisos > 5)
    throw new ErrorDeDatos("Los avisos antes de cortar van de 1 a 5.");
  const protocolos: Protocolos = {
    responsable,
    destino,
    // El formulario de /gobernanza manda la casilla como lista: marcada, trae un valor.
    cortar: Array.isArray(body.cortar)
      ? body.cortar.length > 0
      : body.cortar === true || body.cortar === "on" || body.cortar === "true",
    frases: [...new Set(frases.map((f) => f.slice(0, 60)))],
    avisos_max: avisos,
  };
  await repo.guardar(protocolos);
  fijarProtocolos(protocolos);
  await gobernanza.registrar(
    {
      autor: quien.actor,
      accion: "editar_protocolos",
      detalle:
        `Crisis: avisa a ${responsable}${destino ? ` (${destino})` : " (sin destino)"}, ` +
        `${protocolos.cortar ? "corta" : "no corta"} la llamada, ${String(protocolos.frases.length)} frases propias. ` +
        `Troleo, loops y silencio: ${String(avisos)} avisos antes de cortar`,
      motivo: quien.motivo,
    },
    ahora,
  );
  return { protocolos };
}
