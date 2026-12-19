// Tool consultar_manual: el agente pregunta con las palabras del cliente y recibe las fichas
// útiles del manual del propietario en forma corta para voz (qué preguntar, qué hacer, cuándo
// agendar y de dónde sale). No toca la agenda: es solo lectura de la base de conocimiento.

import { PLAZOS_ANIOS } from "../dominio/garantias.ts";
import { texto } from "../dominio/texto.ts";
import type { RespuestaTool } from "../dominio/tipos.ts";
import { buscarFichas } from "./buscar.ts";
import { FUENTES, TIPO_DE_PARTIDA, type Ficha } from "./tipos.ts";

/** Una ficha que saca menos que esta fracción del puntaje de la primera, sobra: confunde al agente. */
const FRACCION_MINIMA = 0.45;

const NOMBRE_TIPO_GARANTIA = {
  obra_gruesa: "estructura",
  instalaciones: "instalaciones y elementos constructivos",
  terminaciones: "terminaciones",
  otras: "otras fallas no asimilables a las anteriores",
} as const;

/** «Manual de uso y mantención de la vivienda, versión 2022 (Cámara Chilena de la Construcción), ficha C-5, p. 32-33». */
export function fuenteLegible(f: Ficha): string {
  const doc = FUENTES[f.fuente.doc];
  const autor = doc.autor.split(" (")[0] ?? doc.autor;
  const pagina = f.fuente.pagina ? `, p. ${f.fuente.pagina}` : "";
  return `${doc.titulo} (${autor}), ${f.fuente.seccion}${pagina}`;
}

/** «5 años (instalaciones y elementos constructivos)», o null si la ficha no es de una partida. */
export function plazoLegal(f: Ficha): string | null {
  const tipo = TIPO_DE_PARTIDA[f.partida];
  if (!tipo) return null;
  return `${PLAZOS_ANIOS[tipo]} años (${NOMBRE_TIPO_GARANTIA[tipo]})`;
}

function fichaParaVoz(f: Ficha): RespuestaTool {
  return {
    id: f.id,
    titulo: f.titulo,
    tipo_tipico: f.tipo,
    urgente: f.urgente ?? false,
    por_que: f.explicacion,
    preguntar: f.preguntar,
    hacer_ahora: f.hacer,
    agendar_si: f.agendar_si,
    categoria: f.categoria,
    partida: f.partida,
    plazo_legal: plazoLegal(f),
    fuente: fuenteLegible(f),
  };
}

function minuscula(t: string): string {
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/** Cómo nombrar la fuente en voz, si la persona pregunta de dónde sale. */
function origenHablado(f: Ficha): string {
  if (f.fuente.doc === "lguc")
    return "de la Ley General de Urbanismo y Construcciones, artículo 18";
  if (f.fuente.doc === "oguc") return "de la Ordenanza General de Urbanismo y Construcciones";
  return "del manual de uso y mantención de la vivienda de la Cámara Chilena de la Construcción";
}

function guia(primera: Ficha): string {
  if (primera.urgente) {
    return (
      `Puede ser urgente: antes que nada dile qué hacer ahora: ${minuscula(primera.hacer)} ` +
      "y registra el reclamo con urgencia alta para agendar lo antes posible."
    );
  }
  if (primera.tipo === "informacion") {
    return "Es una consulta: responde con el por_que de la ficha, corto y con tus palabras, y pregunta si hay algo más.";
  }
  const comun =
    "Haz una de las preguntas de primera escucha, de a una y sin juicio (nunca «eso es culpa suya» ni «eso es mal uso»). ";
  if (primera.tipo === "falla") {
    return (
      comun +
      "Suena a falla: explica qué hacer mientras tanto, anota lo que conteste en el diagnóstico y registra el reclamo para agendar la visita."
    );
  }
  return (
    comun +
    "Si calza, explica el por_que sin retar y lo que puede hacer ahora. Si con eso se resuelve, registra el reclamo con " +
    "resuelto_en_llamada: true. Si se cumple agendar_si o la persona prefiere que alguien vaya, registra para agendar. " +
    "Si dice que eso no le cubren, explícale con calma que es mantención o uso, según el manual del propietario."
  );
}

export function consultarManual(body: Record<string, unknown>): RespuestaTool {
  const pregunta = texto(body.pregunta, 400);
  if (!pregunta) {
    return {
      ok: false,
      error: "Falta la pregunta.",
      para_decir:
        "Vuelve a usar consultar_manual con lo que contó la persona en pregunta, por ejemplo 'vidrios mojados en la mañana'.",
    };
  }
  const resultados = buscarFichas(pregunta, 3);
  const mejor = resultados[0];
  if (!mejor) {
    return {
      ok: true,
      encontradas: 0,
      fichas: [],
      para_decir:
        "El manual no tiene nada sobre eso. Sigue con tus preguntas de diagnóstico y registra el reclamo como siempre.",
    };
  }
  const utiles = resultados.filter((r) => r.puntaje >= mejor.puntaje * FRACCION_MINIMA);
  return {
    ok: true,
    encontradas: utiles.length,
    fichas: utiles.map((r) => fichaParaVoz(r.ficha)),
    para_decir:
      `${guia(mejor.ficha)} Si te preguntan de dónde sale, es ${origenHablado(mejor.ficha)}. ` +
      (utiles.length > 1 ? "Si no calza la primera ficha, mira las otras; no las leas todas." : ""),
  };
}
