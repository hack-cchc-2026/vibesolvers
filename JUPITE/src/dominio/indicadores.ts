// Los indicadores de seguimiento del panel: latencia por tool, costo por incidente y por caso
// resuelto, pendientes vencidos, contactos preventivos útiles, visitas devueltas, aceptación al
// primer envío, recurrencias y urgencias omitidas. Cada uno dice su período, su numerador y su
// denominador; si no hay datos lo dice («sin datos»), y si no se puede medir todavía, por qué.
//
// Funciones puras: leen la traza y lo guardado (tareas, incidentes, solicitudes, filtros) como
// `unknown`, porque algunos módulos se escriben en paralelo y la forma se valida aquí.
// Reglas de lectura: un silencio nunca cuenta como resolución y un costo estimado nunca se
// muestra como medido (basta una parte estimada para que el total lo sea).

import { resuelto, tipoDeSuma } from "./costos.ts";
import { partesLocales } from "./tiempo.ts";
import { type Evento, type TipoCosto, tipoDeCosto } from "./traza.ts";
import type { Almacen } from "./tipos.ts";

const DIA_MS = 86_400_000;

interface Periodo {
  desde: string;
  hasta: string;
  /** «18-11-2026 a 18-12-2026 (30 días, hora de Chile)». */
  texto: string;
}

/** medido: hay numerador y denominador; sin_datos: falta la fuente; no_medible: no se puede aún. */
type EstadoIndicador = "medido" | "sin_datos" | "no_medible";

export interface Indicador {
  id: string;
  nombre: string;
  periodo: Periodo;
  estado: EstadoIndicador;
  numerador: number | null;
  denominador: number | null;
  /** La proporción (0 a 1) o el monto en dólares; null si el denominador es 0 o no hay datos. */
  valor: number | null;
  unidad: "proporcion" | "usd";
  /** Solo en los costos: si el numerador es medido, estimado o desconocido. */
  tipo_costo: TipoCosto | null;
  /** Cómo se cuenta, o por qué no hay número. */
  detalle: string;
  motivos: string[];
}

export interface LatenciaTool {
  tool: string;
  /** Intentos con tiempo medido en el período (el denominador de la mediana y el p95). */
  intentos: number;
  errores: number;
  reintentos: number;
  mediana_ms: number | null;
  p95_ms: number | null;
  /** Mediana de lo que se esperó a una persona (el técnico); 0 si la tool no espera a nadie. */
  espera_humana_mediana_ms: number | null;
}

export interface Indicadores {
  periodo: Periodo;
  latencias: LatenciaTool[];
  indicadores: Indicador[];
}

export interface ReclamoIndicador {
  id: string;
  creado: string;
  proyecto: string;
  unidad: string;
  categoria: string;
}

export interface EntradaIndicadores {
  eventos: readonly Evento[];
  reclamos: readonly ReclamoIndicador[];
  /** Lo guardado tal cual (claves «tareas», «incidentes», «solicitudes», «filtros»). */
  tareas: unknown;
  incidentes: unknown;
  solicitudes: unknown;
  filtros: unknown;
}

/** Percentil por rango más cercano: el menor valor que deja al menos p% de los datos debajo. */
export function percentil(valores: readonly number[], p: number): number | null {
  if (!valores.length) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const i = Math.min(orden.length, Math.max(1, Math.ceil((p / 100) * orden.length))) - 1;
  return orden[i] ?? null;
}

/** Mediana: el valor del medio (o el promedio de los dos del medio). */
export function mediana(valores: readonly number[]): number | null {
  if (!valores.length) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const m = Math.floor(orden.length / 2);
  const alto = orden[m] ?? 0;
  return orden.length % 2 ? alto : ((orden[m - 1] ?? 0) + alto) / 2;
}

function fecha(d: Date): string {
  const p = partesLocales(d);
  return `${String(p.dia).padStart(2, "0")}-${String(p.mes).padStart(2, "0")}-${String(p.anio)}`;
}

function periodoDe(ahora: Date, dias: number): Periodo {
  const desde = new Date(ahora.getTime() - dias * DIA_MS);
  return {
    desde: desde.toISOString(),
    hasta: ahora.toISOString(),
    texto: `${fecha(desde)} a ${fecha(ahora)} (${String(dias)} días, hora de Chile)`,
  };
}

const enPeriodo = (p: Periodo, iso: unknown) =>
  typeof iso === "string" && iso >= p.desde && iso <= p.hasta;

const registro = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

const lista = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.map(registro).filter((x) => x !== null) : [];

const cadena = (v: unknown): string => (typeof v === "string" ? v : "");

/** Una fracción: el valor es null con denominador 0 (no «0 %»). */
function fraccion(
  base: Pick<Indicador, "id" | "nombre" | "periodo" | "detalle">,
  numerador: number,
  denominador: number,
  motivos: string[] = [],
): Indicador {
  return {
    ...base,
    estado: "medido",
    numerador,
    denominador,
    valor: denominador ? numerador / denominador : null,
    unidad: "proporcion",
    tipo_costo: null,
    motivos,
  };
}

function sinNumero(
  base: Pick<Indicador, "id" | "nombre" | "periodo" | "detalle">,
  estado: "sin_datos" | "no_medible",
  unidad: Indicador["unidad"] = "proporcion",
): Indicador {
  return {
    ...base,
    estado,
    numerador: null,
    denominador: null,
    valor: null,
    unidad,
    tipo_costo: null,
    motivos: [],
  };
}

/** Mediana y p95 por tool con los intentos medidos del período (también los repetidos y fallidos). */
function latencias(eventos: readonly Evento[], p: Periodo): LatenciaTool[] {
  const porTool = new Map<string, NonNullable<Evento["intento"]>[]>();
  for (const e of eventos) {
    const i = e.intento;
    if (!i || i.duracion_ms === null || !enPeriodo(p, i.inicio ?? e.hora)) continue;
    porTool.set(i.tool, [...(porTool.get(i.tool) ?? []), i]);
  }
  return [...porTool]
    .map(([tool, intentos]) => {
      const ms = intentos.map((i) => i.duracion_ms ?? 0);
      return {
        tool,
        intentos: intentos.length,
        errores: intentos.filter((i) => i.resultado === "error").length,
        reintentos: intentos.filter((i) => i.reintento_de !== null).length,
        mediana_ms: mediana(ms),
        p95_ms: percentil(ms, 95),
        espera_humana_mediana_ms: mediana(intentos.map((i) => i.espera_humana_ms ?? 0)),
      };
    })
    .sort((a, b) => a.tool.localeCompare(b.tool));
}

/** Suma costos sin contar dos veces un mismo evento, con su tipo (medido o estimado). */
function sumaCostos(eventos: Iterable<Evento>) {
  const vistos = new Set<string>();
  const porTipo = { medido: 0, estimado: 0 };
  let partes = 0;
  for (const e of eventos) {
    if (!e.costo || vistos.has(e.id)) continue;
    vistos.add(e.id);
    partes++;
    porTipo[tipoDeCosto(e.costo)] += e.costo.usd;
  }
  const total = Math.round((porTipo.medido + porTipo.estimado) * 1e6) / 1e6;
  return { total, porTipo, tipo: tipoDeSuma(porTipo, partes) };
}

function indicadorCosto(
  base: Pick<Indicador, "id" | "nombre" | "periodo" | "detalle">,
  suma: ReturnType<typeof sumaCostos>,
  denominador: number,
): Indicador {
  const partes =
    suma.tipo === "estimado"
      ? ` Medido US$${suma.porTipo.medido.toFixed(4)} + estimado US$${suma.porTipo.estimado.toFixed(4)}.`
      : "";
  return {
    ...base,
    detalle: base.detalle + partes,
    estado: "medido",
    numerador: suma.total,
    denominador,
    valor: denominador && suma.tipo !== "desconocido" ? suma.total / denominador : null,
    unidad: "usd",
    tipo_costo: suma.tipo,
    motivos: [],
  };
}

/** Costo por incidente: lo de sus reclamos y lo marcado con su id, sin contar dos veces. */
function costoPorIncidente(e: EntradaIndicadores, p: Periodo): Indicador {
  const base = {
    id: "costo_por_incidente",
    nombre: "Costo por incidente",
    periodo: p,
    detalle:
      "Costos de la traza de los reclamos de cada incidente abierto en el período, cada evento una sola vez (un costo compartido entre unidades no se suma dos veces).",
  };
  if (!Array.isArray(e.incidentes))
    return sinNumero(
      { ...base, detalle: "Todavía no hay registro de incidentes en este demo." },
      "sin_datos",
      "usd",
    );
  const incidentes = lista(e.incidentes).filter((i) => enPeriodo(p, i.creado));
  const reclamos = new Set<string>();
  const ids = new Set<string>();
  for (const i of incidentes) {
    ids.add(cadena(i.id));
    for (const r of Array.isArray(i.reclamos) ? i.reclamos : [])
      if (typeof r === "string") reclamos.add(r);
  }
  const suyos = e.eventos.filter(
    (ev) =>
      (ev.reclamo_id !== null && reclamos.has(ev.reclamo_id)) ||
      (typeof ev.datos.incidente_id === "string" && ids.has(ev.datos.incidente_id)) ||
      (ev.intento?.incidente_id != null && ids.has(ev.intento.incidente_id)),
  );
  return indicadorCosto(base, sumaCostos(suyos), incidentes.length);
}

/** Todo lo gastado en el período dividido por los reclamos que se resolvieron en el período. */
function costoPorResuelto(e: EntradaIndicadores, p: Periodo): Indicador {
  const delPeriodo = e.eventos.filter((ev) => enPeriodo(p, ev.hora));
  const porReclamo = new Map<string, Evento[]>();
  for (const ev of delPeriodo)
    if (ev.reclamo_id)
      porReclamo.set(ev.reclamo_id, [...(porReclamo.get(ev.reclamo_id) ?? []), ev]);
  const resueltos = [...porReclamo.values()].filter((evs) => resuelto(evs)).length;
  return indicadorCosto(
    {
      id: "costo_por_caso_resuelto",
      nombre: "Costo por caso resuelto",
      periodo: p,
      detalle:
        "Todo lo gastado en el período (también en casos no resueltos) ÷ casos con visita agendada, cierre o resueltos en la llamada. Un caso sin respuesta no cuenta como resuelto.",
    },
    sumaCostos(delPeriodo),
    resueltos,
  );
}

function pendientesVencidos(e: EntradaIndicadores, p: Periodo, ahora: Date): Indicador {
  const pendientes = lista(e.tareas).filter((t) => t.estado === "pendiente");
  const vencidos = pendientes.filter((t) => {
    const vence = Date.parse(cadena(t.vence));
    return Number.isFinite(vence) && vence < ahora.getTime();
  });
  return fraccion(
    {
      id: "pendientes_vencidos",
      nombre: "Pendientes vencidos",
      periodo: p,
      detalle:
        "Tareas pendientes cuyo vencimiento ya pasó ÷ tareas pendientes, a la hora de esta página.",
    },
    vencidos.length,
    pendientes.length,
    [...new Set(vencidos.map((t) => cadena(t.tipo)).filter(Boolean))],
  );
}

const ENVIADOS = new Set(["enviado", "respondido", "desconocido"]);
const UTILES = new Set(["confirma_dano", "sin_dano"]);

function contactosUtiles(e: EntradaIndicadores, p: Periodo): Indicador {
  const base = {
    id: "contactos_preventivos_utiles",
    nombre: "Contactos preventivos útiles",
    periodo: p,
    detalle:
      "Contactos con respuesta (confirma daño o no observa daño) ÷ contactos enviados, de los incidentes del período. Sin respuesta no cuenta como útil.",
  };
  if (!Array.isArray(e.incidentes))
    return sinNumero(
      { ...base, detalle: "Todavía no hay registro de incidentes en este demo." },
      "sin_datos",
    );
  const contactos = lista(e.incidentes)
    .filter((i) => enPeriodo(p, i.creado))
    .flatMap((i) => lista(i.contactos))
    .filter((c) => ENVIADOS.has(cadena(c.estado)));
  return fraccion(
    base,
    contactos.filter((c) => UTILES.has(cadena(c.respuesta))).length,
    contactos.length,
  );
}

const pasos = (s: Record<string, unknown>) => lista(s.historial);
const DEVOLUCIONES = new Set(["pedir_antecedentes", "declinar"]);
const RESPUESTAS = new Set(["aceptar", "pedir_antecedentes", "declinar"]);

function solicitudesDevueltas(e: EntradaIndicadores, p: Periodo): Indicador[] {
  const solicitudes = lista(e.solicitudes).filter((s) => enPeriodo(p, s.creado));
  const devuelta = (s: Record<string, unknown>) =>
    s.estado === "antecedentes_pedidos" ||
    s.estado === "declinada" ||
    pasos(s).some((x) => DEVOLUCIONES.has(cadena(x.accion)));
  const devueltas = solicitudes.filter(devuelta);
  const motivos = devueltas.flatMap((s) =>
    pasos(s)
      .filter((x) => DEVOLUCIONES.has(cadena(x.accion)))
      .map(
        (x) =>
          `${x.accion === "declinar" ? "Declinada" : "Pidió antecedentes"}: ${cadena(x.detalle)}`,
      ),
  );
  const respondidas = solicitudes.filter(
    (s) => s.estado !== "enviada" || pasos(s).some((x) => RESPUESTAS.has(cadena(x.accion))),
  );
  const alPrimero = respondidas.filter((s) => s.estado === "aceptada" && !devuelta(s));
  return [
    fraccion(
      {
        id: "visitas_devueltas",
        nombre: "Visitas devueltas por la constructora",
        periodo: p,
        detalle:
          "Solicitudes en que la constructora pidió antecedentes o declinó (alguna vez) ÷ solicitudes enviadas en el período.",
      },
      devueltas.length,
      solicitudes.length,
      [...new Set(motivos)].slice(0, 5),
    ),
    fraccion(
      {
        id: "aceptacion_primer_envio",
        nombre: "Aceptación al primer envío",
        periodo: p,
        detalle:
          "Solicitudes aceptadas sin pedir antecedentes ni declinar antes ÷ solicitudes que la constructora ya respondió. Las que siguen sin respuesta no entran.",
      },
      alPrimero.length,
      respondidas.length,
    ),
  ];
}

/** El número de la unidad («depto 1204» → «1204»), para no separar la misma unidad por cómo se dijo. */
const unidad = (u: string) => /\d+/.exec(u)?.[0] ?? u.trim().toLowerCase();

function recurrencias(e: EntradaIndicadores, p: Periodo): Indicador {
  const reclamos = e.reclamos
    .filter((r) => enPeriodo(p, r.creado))
    .sort((a, b) => a.creado.localeCompare(b.creado));
  const vistos = new Map<string, number>();
  const repetidos: string[] = [];
  for (const r of reclamos) {
    const clave = `${r.proyecto}|${unidad(r.unidad)}|${r.categoria}`;
    const n = vistos.get(clave) ?? 0;
    if (n > 0) repetidos.push(r.id);
    vistos.set(clave, n + 1);
  }
  return fraccion(
    {
      id: "recurrencias",
      nombre: "Recurrencias",
      periodo: p,
      detalle:
        "Reclamos de una unidad que ya tenía otro de la misma categoría en el período ÷ reclamos del período (reclamos en vivo del demo).",
    },
    repetidos.length,
    reclamos.length,
    repetidos.slice(0, 5),
  );
}

/** Reclamos con riesgo inmediato según el filtro que no dejaron alerta de emergencia. */
function urgenciasOmitidas(e: EntradaIndicadores, p: Periodo): Indicador[] {
  const filtros = registro(e.filtros) ?? {};
  const conRiesgo = e.reclamos.filter(
    (r) => enPeriodo(p, r.creado) && registro(registro(filtros[r.id])?.riesgo)?.inmediato === true,
  );
  const alertados = new Set(
    e.eventos
      .filter((ev) => ev.tipo === "alerta_emergencia" && ev.reclamo_id)
      .map((ev) => ev.reclamo_id),
  );
  for (const i of lista(e.incidentes))
    if (lista(i.alertas).length && Array.isArray(i.reclamos))
      for (const r of i.reclamos) if (typeof r === "string") alertados.add(r);
  const omitidas = conRiesgo.filter((r) => !alertados.has(r.id)).map((r) => r.id);
  return [
    fraccion(
      {
        id: "urgencias_omitidas",
        nombre: "Urgencias omitidas",
        periodo: p,
        detalle:
          "Reclamos con riesgo inmediato según el filtro que no dejaron alerta de emergencia en la traza ni en su incidente ÷ reclamos con riesgo inmediato.",
      },
      omitidas.length,
      conRiesgo.length,
      omitidas.slice(0, 5),
    ),
    sinNumero(
      {
        id: "urgencias_no_detectadas",
        nombre: "Urgencias que el filtro no detectó",
        periodo: p,
        detalle:
          "Exige auditar una muestra de casos sin visita con una persona, y todavía no hay registro de esa revisión.",
      },
      "no_medible",
    ),
  ];
}

export function calcularIndicadores(e: EntradaIndicadores, ahora: Date, dias = 30): Indicadores {
  const p = periodoDe(ahora, dias);
  return {
    periodo: p,
    latencias: latencias(e.eventos, p),
    indicadores: [
      costoPorIncidente(e, p),
      costoPorResuelto(e, p),
      pendientesVencidos(e, p, ahora),
      contactosUtiles(e, p),
      ...solicitudesDevueltas(e, p),
      recurrencias(e, p),
      ...urgenciasOmitidas(e, p),
    ],
  };
}

/** Lee del almacén lo que los indicadores necesitan, sin suponer la forma de cada clave. */
export async function leerIndicadores(
  almacen: Almacen,
  eventos: readonly Evento[],
  reclamos: readonly ReclamoIndicador[],
  ahora: Date,
): Promise<Indicadores> {
  return calcularIndicadores(
    {
      eventos,
      reclamos,
      tareas: await almacen.get<unknown>("tareas"),
      incidentes: await almacen.get<unknown>("incidentes"),
      solicitudes: await almacen.get<unknown>("solicitudes"),
      filtros: await almacen.get<unknown>("filtros"),
    },
    ahora,
  );
}
