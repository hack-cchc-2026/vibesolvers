// La revisión preliminar de las fotos que llegan por el chat: ¿muestra el daño que se cuenta?,
// ¿calza con el relato?, ¿parece una foto de internet, editada o una captura de pantalla?
//
// Es un hecho «inferido» para que lo revise una persona, nunca una decisión: no aprueba ni rechaza
// el reclamo, no cambia la garantía ni la urgencia. El proveedor (Claude con visión) va detrás de
// la interfaz `ValidadorFoto`; sin proveedor configurado la foto queda «sin validar» y nada en el
// chat ni en la traza dice que se verificó.

import type { Precios } from "./costos.ts";
import { texto } from "./texto.ts";

type EstadoValidacion = "validada" | "dudosa" | "no_corresponde" | "sin_validar";

export interface CostoValidacion {
  tipo: "medido" | "estimado" | "desconocido";
  usd: number | null;
  detalle: string;
}

export interface ValidacionFoto {
  estado: EstadoValidacion;
  /** Lo que se ve en la foto, en una frase (vacío si no se revisó). */
  muestra: string;
  coincide_con_relato: boolean | null;
  senales_de_manipulacion: string[];
  /** 0 a 1, según el proveedor; null si no hubo revisión. */
  confianza: number | null;
  proveedor: string;
  costo: CostoValidacion;
  /** Por qué quedó así (p. ej. «proveedor de visión no configurado»). */
  nota: string;
  /** Siempre preliminar: la revisa una persona de postventa. */
  inferido: true;
}

export interface FotoParaValidar {
  media_type: string;
  datos: string;
}

/** Quien mira la foto. Las pruebas usan uno falso; en el Worker, Claude si hay ANTHROPIC_API_KEY. */
export interface ValidadorFoto {
  readonly proveedor: string;
  validar(foto: FotoParaValidar, relato: string): Promise<ValidacionFoto>;
}

export const NOTA_SIN_PROVEEDOR = "sin validar: proveedor de visión no configurado";

/** Una validación que no pudo hacerse (sin proveedor, caída, respuesta ilegible). */
export function sinValidar(
  proveedor: string,
  nota: string,
  costo?: CostoValidacion,
): ValidacionFoto {
  return {
    estado: "sin_validar",
    muestra: "",
    coincide_con_relato: null,
    senales_de_manipulacion: [],
    confianza: null,
    proveedor,
    costo: costo ?? { tipo: "desconocido", usd: null, detalle: "no se llamó a ningún proveedor" },
    nota: texto(nota, 240),
    inferido: true,
  };
}

/** Sin ANTHROPIC_API_KEY: la foto se guarda y queda sin validar, sin llamar a nadie. */
export const SIN_PROVEEDOR: ValidadorFoto = {
  proveedor: "ninguno",
  validar: () =>
    Promise.resolve(
      sinValidar("ninguno", NOTA_SIN_PROVEEDOR, {
        tipo: "medido",
        usd: 0,
        detalle: "sin proveedor: no se llamó a ningún servicio",
      }),
    ),
};

// --- El pedido a Claude (Messages API) ---------------------------------------------------------

export const MODELO_VISION = "claude-sonnet-5-5";

const INSTRUCCIONES = [
  "Eres un revisor preliminar de fotos para la postventa de una inmobiliaria en Chile.",
  "Una persona dice tener un problema en su vivienda y mandó esta foto como respaldo.",
  "No decides nada: tu revisión la lee una persona de postventa.",
  "Responde solo con el JSON pedido, en español:",
  "- muestra: qué se ve en la foto, en una frase concreta (sin adjetivos de más).",
  "- muestra_dano: true si se ve un daño o problema en una vivienda (humedad, filtración, grieta, falla).",
  "- coincide_con_relato: true si lo que se ve es compatible con el relato.",
  "- senales_de_manipulacion: lista de señales de que no es una foto propia y reciente",
  "  (marca de agua o de banco de imágenes, captura de pantalla, edición evidente, imagen generada,",
  "  foto de una pantalla). Lista vacía si no ves ninguna.",
  "- confianza: número de 0 a 1 sobre tu propia revisión.",
  "Si la foto no deja ver bien, dilo en muestra y baja la confianza.",
].join("\n");

const ESQUEMA = {
  type: "object",
  properties: {
    muestra: { type: "string" },
    muestra_dano: { type: "boolean" },
    coincide_con_relato: { type: "boolean" },
    senales_de_manipulacion: { type: "array", items: { type: "string" } },
    confianza: { type: "number" },
  },
  required: [
    "muestra",
    "muestra_dano",
    "coincide_con_relato",
    "senales_de_manipulacion",
    "confianza",
  ],
  additionalProperties: false,
} as const;

/** El cuerpo del POST a /v1/messages: la imagen en base64 y el relato, con salida JSON estricta. */
export function pedidoVision(foto: FotoParaValidar, relato: string): Record<string, unknown> {
  return {
    model: MODELO_VISION,
    max_tokens: 1024,
    system: INSTRUCCIONES,
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: foto.media_type, data: foto.datos },
          },
          {
            type: "text",
            text: `Relato de la persona: «${texto(relato, 800) || "sin relato"}». Revisa la foto.`,
          },
        ],
      },
    ],
  };
}

function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

/** El costo según los tokens que informa la respuesta (medidos) y los precios de lista. */
function costoDeUso(uso: unknown, precios: Precios): CostoValidacion {
  const u = objeto(uso);
  const entrada = Number(u?.input_tokens);
  const salida = Number(u?.output_tokens);
  if (!Number.isFinite(entrada) || !Number.isFinite(salida))
    return { tipo: "desconocido", usd: null, detalle: "la respuesta no trajo el uso de tokens" };
  const usd =
    (entrada * precios.llm_usd_por_millon_entrada + salida * precios.llm_usd_por_millon_salida) /
    1_000_000;
  return {
    tipo: "estimado",
    usd: Math.round(usd * 1_000_000) / 1_000_000,
    detalle: `${String(entrada)} tokens de entrada y ${String(salida)} de salida, a precio de lista`,
  };
}

/** Saca el JSON del texto del modelo aunque venga con texto o cercas de código alrededor. */
function jsonDelTexto(t: string): Record<string, unknown> | null {
  const inicio = t.indexOf("{");
  const fin = t.lastIndexOf("}");
  if (inicio < 0 || fin <= inicio) return null;
  try {
    return objeto(JSON.parse(t.slice(inicio, fin + 1)));
  } catch {
    return null;
  }
}

/**
 * Lee la respuesta de la Messages API sin confiar en ella: si no trae el JSON esperado, si el
 * modelo se negó o se cortó, la foto queda sin validar. El estado lo decide esta regla, no el
 * modelo: «validada» solo con daño visible, compatible con el relato, sin señales y confianza ≥ 0,6.
 */
export function leerRespuestaVision(
  respuesta: unknown,
  proveedor: string,
  precios: Precios,
): ValidacionFoto {
  const r = objeto(respuesta);
  const costo = costoDeUso(r?.usage, precios);
  if (r?.stop_reason === "refusal")
    return sinValidar(proveedor, "el proveedor no quiso revisar la foto", costo);
  if (r?.stop_reason === "max_tokens")
    return sinValidar(proveedor, "la respuesta del proveedor llegó cortada", costo);
  const bloques = Array.isArray(r?.content) ? (r.content as unknown[]) : [];
  const textoModelo = bloques
    .map((b) => objeto(b))
    .filter((b) => b?.type === "text")
    .map((b) => texto(b?.text, 4000))
    .join("\n");
  const j = jsonDelTexto(textoModelo);
  if (!j) return sinValidar(proveedor, "no se pudo leer la respuesta del proveedor", costo);
  const muestra = texto(j.muestra, 240);
  const dano = j.muestra_dano === true;
  const coincide = typeof j.coincide_con_relato === "boolean" ? j.coincide_con_relato : null;
  const senales = (Array.isArray(j.senales_de_manipulacion) ? j.senales_de_manipulacion : [])
    .map((s) => texto(s, 120))
    .filter(Boolean)
    .slice(0, 6);
  const c = Number(j.confianza);
  const confianza = Number.isFinite(c) ? Math.min(1, Math.max(0, c)) : null;
  if (!muestra || coincide === null || confianza === null)
    return sinValidar(proveedor, "la respuesta del proveedor vino incompleta", costo);
  const estado: EstadoValidacion =
    !dano || !coincide
      ? confianza >= 0.6 && senales.length === 0
        ? "no_corresponde"
        : "dudosa"
      : senales.length === 0 && confianza >= 0.6
        ? "validada"
        : "dudosa";
  return {
    estado,
    muestra,
    coincide_con_relato: coincide,
    senales_de_manipulacion: senales,
    confianza,
    proveedor,
    costo,
    nota: "revisión automática preliminar: queda para revisión de postventa",
    inferido: true,
  };
}

/** Lo que dice el chat de la revisión: honesto, sin decidir ni prometer nada. */
export function textoValidacion(v: ValidacionFoto): string {
  const muestra = v.muestra.replace(/[.\s]+$/, "");
  if (v.estado === "validada")
    return `Revisión preliminar: la foto muestra ${minuscula(muestra)}, compatible con el relato. Queda para revisión de postventa.`;
  if (v.estado === "dudosa")
    return `Revisión preliminar: no se puede confirmar con esta foto (${minuscula(muestra)}${
      v.senales_de_manipulacion.length ? `; señales: ${v.senales_de_manipulacion.join(", ")}` : ""
    }). Queda para revisión de postventa.`;
  if (v.estado === "no_corresponde")
    return `Revisión preliminar: la foto no parece mostrar lo que se describe (${minuscula(muestra)}). Una persona de postventa la revisa.`;
  return v.nota === NOTA_SIN_PROVEEDOR
    ? "Foto recibida, sin validar: el proveedor de visión no está configurado. Una persona de postventa la revisa."
    : `Foto recibida, no se pudo validar (${v.nota}). Una persona de postventa la revisa.`;
}

function minuscula(t: string): string {
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : "lo que se alcanza a ver";
}
