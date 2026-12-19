// Los pasos de la flecha del agente en las páginas de operación.
// Cada paso sale de un evento real de la traza.
// Los eventos son: consulta al manual, llamada al subcontratista y foto del chat.
// Motivo: la flecha muestra lo que el agente hizo, no una animación inventada por la página.
// La página recorre cada paso sobre los elementos con data-agente (src/paginas/agente-script.ts).

import type { Evento } from "./traza.ts";

/** Un punto del recorrido: el elemento (su data-agente), lo que dice la burbuja y si hace clic. */
interface ObjetivoAgente {
  agente: string;
  texto: string;
  clic: boolean;
}

export interface PasoAgente {
  /** El id del evento que lo origina. */
  id: string;
  hora: string;
  /** La página donde ocurre y el ítem del menú que la abre. */
  url: string;
  menu: string;
  objetivos: ObjetivoAgente[];
}

const REVISION_FOTO: Readonly<Record<string, string>> = {
  validada: "Concluyó: compatible con el relato",
  dudosa: "Concluyó: dudosa, la revisa postventa",
  no_corresponde: "Concluyó: no corresponde al relato",
};

const textoDe = (v: unknown): string => (typeof v === "string" ? v : "");

/** El paso de un evento, o null si ese evento no mueve la flecha. */
export function pasoDeEvento(e: Evento): PasoAgente | null {
  const base = { id: e.id, hora: e.hora };
  const d = e.datos;
  if (e.tipo === "tool_llamada" && d.tool === "consultar_manual" && d.ok === true) {
    const consulta = textoDe(d.consulta);
    if (!consulta) return null;
    const ficha = textoDe(d.ficha);
    return {
      ...base,
      url: `/manual?q=${encodeURIComponent(consulta)}`,
      menu: "/manual",
      objetivos: [
        { agente: "busqueda", texto: `Buscó «${consulta}»`, clic: false },
        ...(ficha
          ? [{ agente: `ficha:${ficha}`, texto: "Respondió con esta ficha", clic: true }]
          : []),
      ],
    };
  }
  if (e.tipo === "llamada_subcontratista") {
    const tecnico = textoDe(d.tecnico_id);
    if (!tecnico) return null;
    return {
      ...base,
      url: "/agenda",
      menu: "/agenda",
      objetivos: [
        {
          agente: `llamar:${tecnico}`,
          texto: `Llama a ${textoDe(d.empresa) || "el subcontratista"}`,
          clic: true,
        },
      ],
    };
  }
  if (e.tipo === "validacion_foto") {
    const chat = textoDe(d.chat);
    const foto = textoDe(d.foto_id);
    if (!chat || !foto) return null;
    return {
      ...base,
      url: `/chat?c=${encodeURIComponent(chat)}`,
      menu: "/chat",
      objetivos: [
        { agente: `foto:${foto}`, texto: "Abre la foto que le mandaron", clic: true },
        {
          agente: `revision:${foto}`,
          texto: REVISION_FOTO[textoDe(d.estado)] ?? "No pudo revisarla: queda para postventa",
          clic: false,
        },
      ],
    };
  }
  return null;
}

/**
 * Devuelve los pasos posteriores al evento `desde`, con un máximo de 3.
 * Sin `desde`, o si `desde` ya no está (por ejemplo, después de reiniciar), no devuelve pasos.
 * En los dos casos devuelve el id del último evento. Motivo: la página no repite pasos viejos.
 */
export function pasosDesde(
  eventos: readonly Evento[],
  desde: string | null,
): { ultimo: string | null; pasos: PasoAgente[] } {
  const ultimo = eventos.at(-1)?.id ?? null;
  const i = desde ? eventos.findIndex((e) => e.id === desde) : -1;
  if (i < 0) return { ultimo, pasos: [] };
  const pasos = eventos
    .slice(i + 1)
    .map(pasoDeEvento)
    .filter((p): p is PasoAgente => p !== null);
  return { ultimo, pasos: pasos.slice(-3) };
}
