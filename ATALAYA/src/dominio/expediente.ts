// Expediente de recupero: al cerrar una visita, junta en un documento lo que la inmobiliaria
// necesita para cobrarle el costo a quien ejecutó la partida. Lleva el reclamo, la garantía con
// sus reglas, la visita, el cierre (lo que corrigió quien fue), el costo estimado, quién paga y
// por qué, y la línea de tiempo como evidencia. No envía nada: postventa lo revisa y lo manda.
//
// Las reglas son las de las retenciones (REGLAS_RETENCION): solo se cobra lo que quien fue a la
// visita confirmó como falla de construcción, con la garantía legal vigente.

import { NOMBRE_CAUSA, type Cierre } from "./cierre.ts";
import type { DecisionGarantia } from "./garantias.ts";
import { clp, decidir, REGLAS_RETENCION, type CostoUnitario } from "./retenciones.ts";
import { partesLocales } from "./tiempo.ts";
import type { Reclamo, Visita } from "./tipos.ts";

/** Lo que el expediente lee de un evento de la traza. */
interface EventoLeido {
  hora: string;
  actor: string;
  tipo: string;
  resumen: string;
}

export interface DatosExpediente {
  reclamo: Reclamo & { decision?: DecisionGarantia | null };
  visita: Visita | null;
  /** Quién estaba asignado a la visita (nombre), si hay visita. */
  asignado: string | null;
  /** El último cierre del reclamo: es el que manda. */
  cierre: Cierre | null;
  eventos: readonly EventoLeido[];
  /** Visita y reparación promedio de la partida (tabla de costos de la inmobiliaria). */
  costo: CostoUnitario | null;
  /** La empresa que ejecutó la partida (la corregida, si el cierre la cambió); null: la constructora. */
  ejecutor: string | null;
  /** El nombre de la constructora del proyecto. */
  constructora: string | null;
  /** La retención del subcontrato del ejecutor en ese proyecto, si hay contrato. */
  contrato: { disponible: number; liberada: boolean; libera: string } | null;
  inmobiliaria: string;
}

type EstadoExpediente = "listo" | "incompleto" | "no_se_cobra";

export interface Expediente {
  reclamo_id: string;
  emitido: string;
  inmobiliaria: string;
  estado: EstadoExpediente;
  lugar: { proyecto: string; unidad: string };
  recibido: string;
  problema: { categoria: string; descripcion: string; diagnostico: string | null };
  garantia: {
    partida: string;
    tipo: string;
    plazo_anios: number;
    desde: string;
    vence: string;
    vigente: boolean;
    reglas: string[];
  } | null;
  visita: { id: string; inicio: string; asignado: string | null } | null;
  cierre: {
    id: string;
    por: string;
    fecha: string;
    causa: string;
    resuelto: boolean;
    correcciones: string[];
    comentario: string;
  } | null;
  costo: { visita: number; reparacion: number; total: number; fuente: string } | null;
  cobro: {
    /** A quién se le cobra; null si no se cobra o falta información. */
    a: string | null;
    retener: number;
    cobrar: number;
    texto: string;
    regla: string;
  };
  evidencia: { hora: string; actor: string; resumen: string }[];
}

/** Los tipos de evento que sirven como evidencia (las tools sueltas y los pasos internos no). */
const TIPOS_EVIDENCIA = new Set([
  "reclamo_registrado",
  "decision_garantia",
  "filtro_aplicado",
  "solicitud_constructora",
  "respuesta_constructora",
  "llamada_subcontratista",
  "visita_confirmada",
  "visita_agendada",
  "validacion_foto",
  "cierre",
  "correccion",
  "decision_retencion",
  "regla_aplicada",
]);

const MAX_EVIDENCIA = 25;

function estadoYCobro(d: DatosExpediente): {
  estado: EstadoExpediente;
  cobro: Expediente["cobro"];
} {
  const reglaBase = `Solo se cobra lo que quien fue a la visita confirmó como ${NOMBRE_CAUSA[REGLAS_RETENCION.causaImputable]}, con la garantía legal vigente`;
  const sinCobro = (estado: EstadoExpediente, texto: string, regla = reglaBase) => ({
    estado,
    cobro: { a: null, retener: 0, cobrar: 0, texto, regla },
  });
  const c = d.cierre;
  if (!c)
    return sinCobro(
      "incompleto",
      "Falta el cierre de la visita: lo que dijo el agente en la llamada no basta para cobrar.",
    );
  if (c.causa !== REGLAS_RETENCION.causaImputable)
    return sinCobro(
      "no_se_cobra",
      `Quien fue a la visita confirmó ${NOMBRE_CAUSA[c.causa]}: no se le cobra a la constructora ni al subcontratista.`,
    );
  const g = d.reclamo.decision;
  // Misma regla que REGLAS_RETENCION.soloVigentes: una falla fuera de plazo no se imputa.
  if (g && !g.vigente)
    return sinCobro(
      "no_se_cobra",
      `La garantía legal de la partida venció el ${dia(g.vence)}: el costo no se imputa.`,
    );
  if (!d.costo)
    return sinCobro(
      "incompleto",
      "La partida no tiene costo en la tabla: falta valorizar el caso.",
    );
  const total = d.costo.visita + d.costo.reparacion;
  const quien = d.ejecutor ?? d.constructora;
  if (!quien)
    return sinCobro("incompleto", "No se sabe quién ejecutó la partida: falta el subcontrato.");
  const pendiente = c.resuelto ? "" : " La visita no resolvió la falla: el costo puede crecer.";
  const estado: EstadoExpediente = c.resuelto ? "listo" : "incompleto";
  if (!d.ejecutor || !d.contrato)
    return {
      estado,
      cobro: {
        a: quien,
        retener: 0,
        cobrar: total,
        texto: `Cobrar ${clp(total)} a ${quien}.${pendiente}`,
        regla: `${reglaBase}. Sin retención disponible, se cobra aparte`,
      },
    };
  const m = decidir(total, d.contrato.disponible);
  const partes = [
    m.retener ? `descontar ${clp(m.retener)} de la retención de su subcontrato` : "",
    m.cobrar ? `cobrar ${clp(m.cobrar)} aparte` : "",
  ].filter(Boolean);
  const retencion = d.contrato.liberada
    ? `la retención se liberó el ${dia(d.contrato.libera)}`
    : `retención disponible ${clp(d.contrato.disponible)} hasta el ${dia(d.contrato.libera)}`;
  return {
    estado,
    cobro: {
      a: quien,
      retener: m.retener,
      cobrar: m.cobrar,
      texto: `${mayuscula(partes.join(" y "))} a ${quien} (${retencion}).${pendiente}`,
      regla: `${reglaBase}. El costo se descuenta de la retención disponible y el resto se cobra aparte`,
    },
  };
}

function mayuscula(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Fecha y hora de Chile, «19-12-2026 20:53». Motivo: el Worker corre en UTC. */
function horaLocal(iso: string): string {
  const p = partesLocales(new Date(iso));
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${dos(p.dia)}-${dos(p.mes)}-${String(p.anio)} ${dos(p.hora)}:${dos(p.minuto)}`;
}

/** «2027-01-15» → «15-01-2027». */
function dia(iso: string): string {
  return iso.slice(0, 10).split("-").reverse().join("-");
}

export function armarExpediente(d: DatosExpediente, ahora: Date): Expediente {
  const r = d.reclamo;
  const g = r.decision ?? null;
  const c = d.cierre;
  const { estado, cobro } = estadoYCobro(d);
  return {
    reclamo_id: r.id,
    emitido: ahora.toISOString(),
    inmobiliaria: d.inmobiliaria,
    estado,
    lugar: { proyecto: r.proyecto, unidad: r.unidad },
    recibido: r.creado,
    problema: { categoria: r.categoria, descripcion: r.descripcion, diagnostico: r.diagnostico },
    garantia: g && {
      partida: c?.partida?.nombre ?? g.partida.nombre,
      tipo: g.tipo,
      plazo_anios: g.plazoAnios,
      desde: g.entrega,
      vence: g.vence,
      vigente: g.vigente,
      reglas: g.reglas,
    },
    visita: d.visita && { id: d.visita.id, inicio: d.visita.inicio, asignado: d.asignado },
    cierre: c && {
      id: c.id,
      por: `${c.por.nombre} (${c.por.tipo === "tecnico" ? "técnico" : "subcontratista"})`,
      fecha: c.creado,
      causa: NOMBRE_CAUSA[c.causa],
      resuelto: c.resuelto,
      correcciones: c.correcciones.map(
        (k) => `${k.campo}: ${k.agente ?? "sin identificar"} → ${k.corregido}`,
      ),
      comentario: c.comentario,
    },
    costo: d.costo && {
      visita: d.costo.visita,
      reparacion: d.costo.reparacion,
      total: d.costo.visita + d.costo.reparacion,
      fuente:
        "Estimado: tabla de costos por partida de la inmobiliaria (visita y reparación promedio)",
    },
    cobro,
    evidencia: d.eventos
      .filter((e) => TIPOS_EVIDENCIA.has(e.tipo))
      .sort((a, b) => a.hora.localeCompare(b.hora))
      .slice(-MAX_EVIDENCIA)
      .map((e) => ({ hora: e.hora, actor: e.actor, resumen: e.resumen })),
  };
}

/** Escapa lo que Markdown interpretaría dentro de una celda o una línea. */
function md(valor: string): string {
  return valor.replace(/([\\`*_[\]|#<>])/g, "\\$1").replace(/\r?\n/g, " ");
}

const ESTADO_TEXTO: Readonly<Record<EstadoExpediente, string>> = {
  listo: "Listo para cobrar",
  incompleto: "Incompleto",
  no_se_cobra: "No se cobra",
};

/** El expediente en Markdown, para adjuntarlo a un correo o al ERP. */
export function expedienteEnMarkdown(e: Expediente): string {
  const fila = (k: string, v: string | null) => (v ? `| ${k} | ${md(v)} |` : "");
  const tabla = (filas: string[]) =>
    ["| Campo | Valor |", "| --- | --- |", ...filas.filter(Boolean)].join("\n");
  const lineas = [
    `# Expediente de recupero ${e.reclamo_id}`,
    "",
    `${md(e.inmobiliaria)} · ${ESTADO_TEXTO[e.estado]} · emitido ${horaLocal(e.emitido)}`,
    "",
    "## Quién paga",
    "",
    md(e.cobro.texto),
    "",
    `Regla: ${md(e.cobro.regla)}.`,
    "",
    "## Caso",
    "",
    tabla([
      fila("Lugar", `${e.lugar.proyecto}, ${e.lugar.unidad}`),
      fila("Recibido", horaLocal(e.recibido)),
      fila("Categoría", e.problema.categoria),
      fila("Relato del residente (citado)", `«${e.problema.descripcion.replace(/[«»]/g, '"')}»`),
      fila("Revisado en la llamada", e.problema.diagnostico),
    ]),
  ];
  if (e.garantia)
    lineas.push(
      "",
      "## Garantía legal",
      "",
      tabla([
        fila("Partida", e.garantia.partida),
        fila("Plazo", `${String(e.garantia.plazo_anios)} años desde el ${dia(e.garantia.desde)}`),
        fila("Vence", dia(e.garantia.vence)),
        fila("Vigente", e.garantia.vigente ? "Sí" : "No"),
      ]),
      "",
      ...e.garantia.reglas.map((r) => `- ${md(r)}`),
    );
  if (e.cierre)
    lineas.push(
      "",
      "## Cierre de la visita",
      "",
      tabla([
        fila("Cierre", `${e.cierre.id}, ${horaLocal(e.cierre.fecha)}`),
        fila("Quién fue", e.cierre.por),
        fila("Causa confirmada", e.cierre.causa),
        fila("Resuelto", e.cierre.resuelto ? "Sí" : "No, se reabre"),
        fila("Correcciones al agente", e.cierre.correcciones.join("; ") || "Ninguna"),
        fila("Comentario", e.cierre.comentario),
      ]),
    );
  if (e.costo)
    lineas.push(
      "",
      "## Costo",
      "",
      tabla([
        fila("Visita", clp(e.costo.visita)),
        fila("Reparación", clp(e.costo.reparacion)),
        fila("Total", clp(e.costo.total)),
        fila("Fuente", e.costo.fuente),
      ]),
    );
  lineas.push(
    "",
    "## Evidencia (traza)",
    "",
    ...(e.evidencia.length
      ? e.evidencia.map((x) => `- ${horaLocal(x.hora)} · ${md(x.actor)} · ${md(x.resumen)}`)
      : ["- Sin eventos registrados."]),
    "",
  );
  return lineas.join("\n");
}
