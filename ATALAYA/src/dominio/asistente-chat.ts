// El asistente del chat, por reglas: saluda, pide una foto cuando el problema es de humedad o
// filtración y avisa que lo escrito lo lee una persona. No genera texto con IA ni responde por
// postventa: no promete plazos, cobertura, reparaciones ni compensaciones.

import type { ActorChat, Conversacion } from "./chat.ts";

/** Lo que el asistente sabe del reclamo del cliente (si lo hay). */
export interface ContextoReclamo {
  id: string;
  categoria: string;
  descripcion: string;
}

const CATEGORIAS_CON_FOTO = new Set(["humedad", "filtracion"]);
const PALABRAS_CON_FOTO =
  /\b(humed\w*|filtra\w*|gote\w*|mancha\w*|hongo\w*|moho|agua|goteras?|mojad\w*|condensaci\w*)\b/i;

export const PEDIR_FOTO =
  "¿Puedes mandar una foto de la mancha o de la filtración? Con el botón del clip la eliges o la sacas con la cámara. La revisa una persona de postventa.";

/** Si el problema amerita pedir una foto: la categoría del reclamo o lo que escribió la persona. */
function ameritaFoto(reclamo: ContextoReclamo | null, escrito = ""): boolean {
  return (
    (reclamo !== null && CATEGORIAS_CON_FOTO.has(reclamo.categoria)) ||
    PALABRAS_CON_FOTO.test(escrito)
  );
}

/** Los primeros mensajes de una conversación nueva. */
export function bienvenida(
  actor: ActorChat,
  inmobiliaria: string,
  reclamo: ContextoReclamo | null,
): { textos: string[]; foto_pedida: boolean } {
  if (actor === "cliente") {
    const textos = [
      reclamo
        ? `Hola, este es el chat de postventa de ${inmobiliaria} para el reclamo ${reclamo.id}. Puedes escribir, mandar fotos o llamar con el botón del teléfono.`
        : `Hola, este es el chat de postventa de ${inmobiliaria}. Puedes escribir, mandar fotos o llamar con el botón del teléfono.`,
    ];
    const foto = ameritaFoto(reclamo);
    if (foto) textos.push(PEDIR_FOTO);
    return { textos, foto_pedida: foto };
  }
  if (actor === "constructora")
    return {
      textos: [
        `Canal de la constructora con postventa de ${inmobiliaria}. Lo escrito queda registrado para el equipo.`,
      ],
      foto_pedida: false,
    };
  return {
    textos: [
      `Canal de postventa de ${inmobiliaria}. Aquí llegan las fichas de tus visitas (Markdown e imprimible) y puedes mandar las fotos del informe.`,
    ],
    foto_pedida: false,
  };
}

/**
 * Lo que responde el asistente a un mensaje escrito por la persona, o null si no corresponde
 * decir nada (la conversación sigue con una persona de postventa).
 */
export function respuestaAMensaje(
  c: Conversacion,
  reclamo: ContextoReclamo | null,
  escrito: string,
): { texto: string; pide_foto: boolean } | null {
  if (c.actor !== "cliente") return null;
  const yaHayFoto = c.mensajes.some((m) => m.tipo === "foto" && m.de === "persona");
  if (!c.foto_pedida && !yaHayFoto && ameritaFoto(reclamo, escrito))
    return { texto: PEDIR_FOTO, pide_foto: true };
  const escritos = c.mensajes.filter((m) => m.de === "persona" && m.tipo === "texto").length;
  // Solo al primer mensaje: avisar quién lo lee, sin inventar respuestas.
  if (escritos === 1)
    return {
      texto:
        "Gracias, quedó registrado en esta conversación. Lo lee una persona de postventa; si prefieres hablar, usa el botón del teléfono.",
      pide_foto: false,
    };
  return null;
}

/** El relato contra el que se revisa una foto: el reclamo más lo que escribió la persona. */
export function relatoDe(c: Conversacion, reclamo: ContextoReclamo | null, pie: string): string {
  const escrito = c.mensajes
    .filter((m) => m.de === "persona" && m.tipo === "texto")
    .slice(-3)
    .map((m) => m.texto);
  return [reclamo ? `${reclamo.categoria}: ${reclamo.descripcion}` : "", ...escrito, pie]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 800);
}
