// Los documentos que recibe cada actor cuando se agenda una visita, en formatos que una empresa
// real ya usa: la invitación de calendario (.ics, RFC 5545) y la orden de trabajo (JSON y página
// imprimible) para el subcontratista, el aviso por SMS/WhatsApp al cliente, y el reporte en CSV
// para la constructora (sin datos personales). Ver docs/integracion-real.md.

import { HORAS_SEGUIMIENTO_INTERNO } from "./agenda.ts";
import { cuandoHablado } from "./tiempo.ts";
import type { Contacto, Reclamo, Tecnico, Visita } from "./tipos.ts";

/** Lo que el documento lee de la decisión de garantía del reclamo (src/dominio/garantias.ts), si la tiene. */
interface GarantiaLeida {
  partida?: { nombre?: string };
  tipo?: string;
  vence?: string;
  vigente?: boolean;
  responsable?: { tipo?: string; nombre?: string; contacto?: string };
}

/** El reclamo como lo guarda el Durable Object: con la decisión de garantía y el cierre si los tiene. */
export type ReclamoConExtras = Reclamo & {
  decision?: GarantiaLeida | null;
  cierre?: unknown;
  /** El antecedente de los cierres parecidos (src/dominio/aprendizaje.ts), si lo hay. */
  aprendizaje?: { frase?: string } | null;
};

export interface DatosVisita {
  visita: Visita;
  reclamo: ReclamoConExtras;
  tecnico: Tecnico;
  direccion: string | null;
  /** Nombre de la inmobiliaria, para el encabezado y el remitente. */
  inmobiliaria: string;
}

/** La orden de trabajo del subcontratista: lo mínimo para ir a terreno sin llamar a nadie. */
export interface OrdenDeTrabajo {
  orden: string;
  reclamo_id: string;
  emitida: string;
  inmobiliaria: string;
  visita: { inicio: string; fin: string; cuando: string };
  asignado: { tecnico_id: string; nombre: string; cargo: string };
  lugar: { proyecto: string; unidad: string; direccion: string | null };
  cliente: { nombre: string; telefono: string | null };
  problema: {
    categoria: string;
    urgencia: string;
    descripcion: string;
    revisado_en_la_llamada: string | null;
  };
  garantia: {
    partida: string | null;
    tipo: string | null;
    vence: string | null;
    vigente: boolean | null;
    responsable: string | null;
  } | null;
  /** Lo que confirmaron o corrigieron los cierres parecidos; null si no hay. */
  antecedente_cierres: string | null;
}

export function ordenDeTrabajo(d: DatosVisita, ahora: Date): OrdenDeTrabajo {
  const { visita, reclamo, tecnico } = d;
  const g = reclamo.decision;
  return {
    orden: visita.id,
    reclamo_id: reclamo.id,
    emitida: ahora.toISOString(),
    inmobiliaria: d.inmobiliaria,
    visita: {
      inicio: visita.inicio,
      fin: visita.fin,
      cuando: cuandoHablado(new Date(visita.inicio), ahora),
    },
    asignado: { tecnico_id: tecnico.id, nombre: tecnico.nombre, cargo: tecnico.cargo },
    lugar: { proyecto: reclamo.proyecto, unidad: reclamo.unidad, direccion: d.direccion },
    // Solo nombre y teléfono: lo necesario para coordinar la llegada (Ley 19.628, mínimo necesario).
    cliente: { nombre: reclamo.nombre_cliente, telefono: reclamo.telefono_contacto },
    problema: {
      categoria: reclamo.categoria,
      urgencia: reclamo.urgencia,
      descripcion: reclamo.descripcion,
      revisado_en_la_llamada: reclamo.diagnostico,
    },
    garantia: g
      ? {
          partida: g.partida?.nombre ?? null,
          tipo: g.tipo ?? null,
          vence: g.vence ?? null,
          vigente: g.vigente ?? null,
          responsable: g.responsable?.nombre ?? null,
        }
      : null,
    antecedente_cierres: reclamo.aprendizaje?.frase ?? null,
  };
}

// --- iCalendar (RFC 5545) -------------------------------------------------------------------

/** Escapa un valor TEXT de iCalendar (RFC 5545 §3.3.11). */
function escaparIcs(texto: string): string {
  return texto
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Corta una línea en trozos de máximo 75 octetos (UTF-8), sin partir un carácter (§3.1). */
function plegar(linea: string): string {
  const codificador = new TextEncoder();
  const partes: string[] = [];
  let actual = "";
  let octetos = 0;
  for (const c of linea) {
    const n = codificador.encode(c).length;
    // La primera línea tiene 75 octetos; las siguientes, 74 más el espacio inicial.
    if (octetos + n > (partes.length ? 74 : 75)) {
      partes.push(actual);
      actual = "";
      octetos = 0;
    }
    actual += c;
    octetos += n;
  }
  partes.push(actual);
  return partes.join("\r\n ");
}

/** Fecha UTC en formato iCalendar: 20261221T120000Z. */
function fechaIcs(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/**
 * La visita como invitación de calendario (.ics): sirve para Google Calendar, Outlook/Microsoft
 * 365 y Apple Calendar, por correo o como archivo. El UID es por reclamo y el SEQUENCE crece con
 * cada reagendamiento, así una visita reagendada actualiza el mismo evento en vez de duplicarlo.
 */
export function icsDeVisita(d: DatosVisita, ahora: Date, dominio: string): string {
  const { visita, reclamo, tecnico } = d;
  const orden = ordenDeTrabajo(d, ahora);
  const descripcion = [
    `Orden ${visita.id} · reclamo ${reclamo.id} · urgencia ${reclamo.urgencia}`,
    `Problema (${reclamo.categoria}): ${reclamo.descripcion}`,
    reclamo.diagnostico ? `Revisado en la llamada: ${reclamo.diagnostico}` : "",
    `Cliente: ${reclamo.nombre_cliente}${reclamo.telefono_contacto ? ` · ${reclamo.telefono_contacto}` : ""}`,
    orden.garantia?.partida
      ? `Garantía: ${orden.garantia.partida}${orden.garantia.vence ? ` (vence ${orden.garantia.vence})` : ""}`
      : "",
    `Técnico: ${tecnico.nombre}, ${tecnico.cargo}`,
  ]
    .filter(Boolean)
    .join("\n");
  const lugar = [`${reclamo.proyecto}, ${reclamo.unidad}`, d.direccion].filter(Boolean).join(" · ");
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${escaparIcs(d.inmobiliaria)}//Postventa//ES`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${reclamo.id}-visita@${dominio.split(":")[0] ?? dominio}`,
    `SEQUENCE:${String(Math.floor(Date.parse(visita.creado) / 1000))}`,
    `DTSTAMP:${fechaIcs(ahora.toISOString())}`,
    `DTSTART:${fechaIcs(visita.inicio)}`,
    `DTEND:${fechaIcs(visita.fin)}`,
    `SUMMARY:${escaparIcs(`Visita postventa ${reclamo.id} · ${reclamo.proyecto} ${reclamo.unidad}`)}`,
    `LOCATION:${escaparIcs(lugar)}`,
    `DESCRIPTION:${escaparIcs(descripcion)}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT1H",
    `DESCRIPTION:${escaparIcs(`Visita ${reclamo.id} en una hora`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lineas.map(plegar).join("\r\n") + "\r\n";
}

// --- Mensajes a cada actor --------------------------------------------------------------------

type Canal = "sms" | "whatsapp" | "correo";

/** Un mensaje que sale hacia un actor. En el demo queda en la bandeja; en producción, un proveedor. */
export interface MensajeSaliente {
  para:
    | "cliente"
    | "subcontratista"
    | "jefatura"
    | "constructora"
    | "administracion"
    | "guardia"
    | "ejecutivo"
    | "vecino";
  canal: Canal;
  destino: string;
  asunto: string;
  texto: string;
  adjuntos: { nombre: string; tipo: string; contenido: string }[];
  reclamo_id: string;
  /** El tipo de aviso (elige la plantilla de WhatsApp); sin él, «aviso_<para>». */
  aviso?: string;
  /** La persona del equipo a quien va (su chat en el demo: src/dominio/chat-avisos.ts). */
  tecnico_id?: string;
  /** La visita del aviso: al técnico o subcontratista le llega además su ficha en el chat. */
  visita_id?: string;
}

/** Al agendar: SMS al cliente con su número y la hora, y correo al técnico con la orden y el .ics. */
function mensajesDeVisita(
  d: DatosVisita,
  ahora: Date,
  dominio: string,
  destinoTecnico: string,
): MensajeSaliente[] {
  const { visita, reclamo, tecnico } = d;
  const cuando = cuandoHablado(new Date(visita.inicio), ahora);
  const numero = reclamo.id.replace("REC-", "");
  const mensajes: MensajeSaliente[] = [];
  if (reclamo.telefono_contacto) {
    mensajes.push({
      para: "cliente",
      canal: "sms",
      destino: reclamo.telefono_contacto,
      asunto: `Reclamo ${numero}`,
      texto:
        `${d.inmobiliaria}: visita de inspección confirmada, reclamo ${numero}: ${cuando} (ventana de 2 h). ` +
        `Va ${tecnico.nombre} a evaluar el problema; cobertura y solución siguen pendientes de revisión. ` +
        `Para cambiarla llama a postventa con el número ${numero}.`,
      adjuntos: [],
      reclamo_id: reclamo.id,
      aviso: "visita_confirmada",
      visita_id: visita.id,
    });
  }
  mensajes.push({
    para: "subcontratista",
    canal: "correo",
    destino: destinoTecnico,
    asunto: `Orden ${visita.id}: ${reclamo.proyecto} ${reclamo.unidad}, ${cuando}`,
    texto:
      `Hola ${tecnico.nombre.split(" ")[0] ?? tecnico.nombre}: va adjunta la orden de trabajo ${visita.id} (reclamo ${reclamo.id}, ` +
      `urgencia ${reclamo.urgencia}) y la invitación de calendario. Versión imprimible: https://${dominio}/orden/${visita.id}`,
    adjuntos: [
      {
        nombre: `${visita.id}.ics`,
        tipo: "text/calendar; charset=utf-8; method=PUBLISH",
        contenido: icsDeVisita(d, ahora, dominio),
      },
      {
        nombre: `${visita.id}.json`,
        tipo: "application/json",
        contenido: JSON.stringify(ordenDeTrabajo(d, ahora), null, 2),
      },
    ],
    reclamo_id: reclamo.id,
    tecnico_id: tecnico.id,
    visita_id: visita.id,
  });
  return mensajes;
}

/** Al escalar: aviso a la jefatura de postventa (en producción, correo o WhatsApp). */
function mensajeDeEscalamiento(
  contacto: Contacto,
  reclamo: Reclamo,
  jefatura: Tecnico,
  destino: string,
): MensajeSaliente {
  return {
    para: "jefatura",
    canal: "correo",
    destino,
    asunto: `Caso escalado: ${reclamo.id} · ${reclamo.proyecto} ${reclamo.unidad}`,
    texto:
      `${jefatura.nombre}: ${contacto.motivo} Hay que llamar al cliente al ${contacto.telefono} antes de ` +
      `${HORAS_SEGUIMIENTO_INTERNO} horas (${contacto.plazo}; seguimiento interno, no se le prometió un plazo al cliente).`,
    adjuntos: [],
    reclamo_id: reclamo.id,
    tecnico_id: jefatura.id,
  };
}

// --- Reporte para la constructora (CSV) ---------------------------------------------------------

/** Un campo de CSV: entre comillas si hace falta, y sin fórmulas que la planilla pueda ejecutar. */
function campoCsv(valor: string | number | boolean | null): string {
  let t = valor === null ? "" : String(valor);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

const COLUMNAS = [
  "reclamo",
  "creado",
  "proyecto",
  "unidad",
  "categoria",
  "partida",
  "responsable",
  "garantia_vigente",
  "urgencia",
  "estado",
  "tecnico",
  "visita_inicio",
  "subcontratista",
  "decision_retencion",
  "retener_subcontrato_clp",
  "cobrar_subcontrato_clp",
] as const;

/** La decisión de retención del subcontrato de un reclamo (src/dominio/retenciones.ts). */
export interface DecisionCsv {
  subcontratista: string;
  /** La frase completa, p. ej. «Retener $1.240.000 de la liquidación de …». */
  texto: string;
  retener: number;
  cobrar: number;
}

function estadoDe(
  r: ReclamoConExtras,
  visita: Visita | undefined,
  contacto: Contacto | undefined,
): string {
  if (r.cierre) return "cerrado";
  if (r.resuelto_en_llamada) return "resuelto_en_llamada";
  if (visita) return "visita_agendada";
  if (contacto?.escalado) return "escalado";
  if (contacto) return "por_contactar";
  return "pendiente";
}

/**
 * Reclamos por partida y responsable en CSV (separado por «;» y con BOM, para que Excel con
 * configuración chilena lo abra en columnas). No lleva nombres ni teléfonos de clientes: la
 * constructora necesita la falla, no a la persona. Las últimas columnas son la decisión de
 * retención del subcontrato de cada reclamo (los montos son del subcontrato, no del reclamo).
 */
export function reporteCsv(
  reclamos: readonly ReclamoConExtras[],
  visitas: readonly Visita[],
  contactos: readonly Contacto[],
  equipo: readonly Tecnico[],
  decisionDe: (reclamoId: string) => DecisionCsv | null = () => null,
): string {
  const filas = reclamos.map((r) => {
    const visita = visitas.find((v) => v.reclamo_id === r.id);
    const contacto = contactos.find((c) => c.reclamo_id === r.id);
    const tecnico = equipo.find((t) => t.id === (visita?.tecnico_id ?? contacto?.tecnico_id));
    const g = r.decision;
    const d = decisionDe(r.id);
    return [
      r.id,
      r.creado,
      r.proyecto,
      r.unidad,
      r.categoria,
      g?.partida?.nombre ?? null,
      g?.responsable?.nombre ?? null,
      g?.vigente ?? null,
      r.urgencia,
      estadoDe(r, visita, contacto),
      tecnico?.nombre ?? null,
      visita?.inicio ?? null,
      d?.subcontratista ?? null,
      d?.texto ?? null,
      d?.retener ?? null,
      d?.cobrar ?? null,
    ];
  });
  return (
    "\uFEFF" + [COLUMNAS, ...filas].map((f) => f.map(campoCsv).join(";")).join("\r\n") + "\r\n"
  );
}

// --- Armar los datos desde el estado de la agenda ---------------------------------------------

interface EstadoParaDocumentos {
  reclamos: readonly ReclamoConExtras[];
  visitas: readonly Visita[];
  contactos: readonly Contacto[];
}

interface CatalogoParaDocumentos {
  equipo: readonly Tecnico[];
  direcciones: Readonly<Record<string, string>>;
  jefatura?: string;
}

/** Los datos de una visita para sus documentos; null si la visita (o su reclamo) no existe. */
export function datosDeVisita(
  visitaId: string,
  estado: EstadoParaDocumentos,
  catalogo: CatalogoParaDocumentos,
  inmobiliaria: string,
): DatosVisita | null {
  const visita = estado.visitas.find((v) => v.id === visitaId);
  const reclamo = visita && estado.reclamos.find((r) => r.id === visita.reclamo_id);
  const tecnico = visita && catalogo.equipo.find((t) => t.id === visita.tecnico_id);
  if (!visita || !reclamo || !tecnico) return null;
  return {
    visita,
    reclamo,
    tecnico,
    direccion: catalogo.direcciones[reclamo.proyecto] ?? null,
    inmobiliaria,
  };
}

/**
 * Los avisos que salen después de una respuesta de agendar_visita: si quedó agendada, al cliente
 * y al técnico; si se escaló, a la jefatura. `destino` da el correo de alguien del equipo.
 */
export function avisosDeRespuesta(
  respuesta: Record<string, unknown>,
  estado: EstadoParaDocumentos,
  catalogo: CatalogoParaDocumentos,
  opciones: { inmobiliaria: string; dominio: string; destino: (tecnicoId: string) => string },
  ahora: Date,
): MensajeSaliente[] {
  const { inmobiliaria, dominio, destino } = opciones;
  if (respuesta.ok === true && typeof respuesta.visita_id === "string") {
    // Un reintento que devolvió la misma visita ya avisó la primera vez.
    if (respuesta.repetida === true) return [];
    const d = datosDeVisita(respuesta.visita_id, estado, catalogo, inmobiliaria);
    return d ? mensajesDeVisita(d, ahora, dominio, destino(d.tecnico.id)) : [];
  }
  if (respuesta.escalada === true && typeof respuesta.contacto_id === "string") {
    const contacto = estado.contactos.find((c) => c.id === respuesta.contacto_id);
    const reclamo = contacto && estado.reclamos.find((r) => r.id === contacto.reclamo_id);
    const jefe = contacto && catalogo.equipo.find((t) => t.id === contacto.tecnico_id);
    if (contacto && reclamo && jefe)
      return [mensajeDeEscalamiento(contacto, reclamo, jefe, destino(jefe.id))];
  }
  return [];
}
