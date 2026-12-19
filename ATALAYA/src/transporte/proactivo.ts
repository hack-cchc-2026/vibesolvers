// Clima, mudanza y avisos de mantención con reloj de prueba: arma la vista de /proactivo (qué haría
// ATALAYA a esa hora, con qué datos y por qué) y, al aplicar, deja las tareas: la preventiva para
// administración, la propuesta de seguimiento tras la lluvia, la llamada única después de la
// mudanza y la campaña de avisos de mantención y garantía por vencer de cada edificio. Nada sale
// directo: las tareas quedan con su responsable y las campañas esperan la aprobación de la jefatura.

import { DATOS_EDIFICIOS } from "../datos/edificio.ts";
import { DATOS_GARANTIA } from "../datos/garantias.ts";
import { HISTORIAL } from "../datos/historial.ts";
import {
  lecturaDePrueba,
  MUDANZAS_DEMO,
  PREFERENCIAS_DEMO,
  ZONAS,
  type EscenarioClima,
} from "../datos/proactivo.ts";
import type { Solicitud } from "../dominio/constructora.ts";
import { decidirClima, type DecisionClima, type LecturaClima } from "../dominio/clima.ts";
import { ErrorDeDatos } from "../dominio/agenda.ts";
import type { Cierre } from "../dominio/cierre.ts";
import type { DatosGarantia, ReclamoConGarantia } from "../dominio/garantias.ts";
import { exigirPermiso, Gobernanza, NOMBRE_ACTOR } from "../dominio/gobernanza.ts";
import { Importaciones } from "../dominio/importacion.ts";
import type { Incidente } from "../dominio/incidentes.ts";
import { planificarAviso, type PlanAviso, type UnidadAviso } from "../dominio/mantencion.ts";
import { planificarMudanza, type Mudanza, type PlanMudanza } from "../dominio/mudanza.ts";
import { citaRegla } from "../dominio/reglas.ts";
import { Tareas } from "../dominio/tareas.ts";
import { aTexto } from "../dominio/texto.ts";
import type { Almacen } from "../dominio/tipos.ts";
import { conPermisos, reglasDe, type ResultadoAccion } from "./operacion.ts";

const AGUA = /impermeab|agua|desag|humedad|filtr|ventana/i;

export interface VistaProactivo {
  reloj: string;
  escenario: EscenarioClima;
  modo: string;
  reglas: { clima: string; mudanza: string; mantencion: string };
  umbral: { mm_relevante: number; probabilidad_min: number; horas_anticipacion: number };
  clima: (DecisionClima & { lectura: LecturaClima | null })[];
  mudanzas: { mudanza: Mudanza; plan: PlanMudanza }[];
  aviso: { dias_garantia: number; dias_mantencion: number };
  avisos: { unidad: UnidadAviso; plan: PlanAviso }[];
}

/** Tipos de tarea que son campañas: varias unidades por un mismo evento, con aprobación. */
export const TIPOS_CAMPANA = ["seguimiento", "campana_mantencion"] as const;

async function numero(almacen: Almacen, param: string, ahora: Date, defecto: number) {
  return reglasDe(almacen).parametro("clima_preventivo", param, ahora, defecto);
}

/** Lo que haría ATALAYA a la hora del reloj de prueba, sin guardar nada. */
export async function vistaProactivo(
  almacen: Almacen,
  reloj: Date,
  escenario: EscenarioClima,
  empresa: string,
  garantiasImportadas?: DatosGarantia,
): Promise<VistaProactivo> {
  const modo = (await new Gobernanza(almacen).estado()).modo;
  const reglas = reglasDe(almacen);
  const umbral = {
    mm_relevante: await numero(almacen, "mm_relevante", reloj, 10),
    probabilidad_min: await numero(almacen, "probabilidad_min", reloj, 60),
    horas_anticipacion: await numero(almacen, "horas_anticipacion", reloj, 24),
  };
  const incidentes = (await almacen.get<Incidente[]>("incidentes")) ?? [];
  const solicitudes = (await almacen.get<Solicitud[]>("solicitudes")) ?? [];
  const clima = Object.entries(ZONAS).map(([proyecto, zona]) => {
    const antecedentes = new Map<string, string>();
    for (const c of HISTORIAL)
      if (c.proyecto === proyecto && c.unidad && AGUA.test(c.partida))
        antecedentes.set(c.unidad, `${c.partida} (${c.creado.slice(0, 10)})`);
    for (const i of incidentes)
      if (i.proyecto === proyecto && i.tipo === "filtracion")
        for (const u of i.unidades) antecedentes.set(u, `filtración en ${i.id}`);
    const lectura = lecturaDePrueba(escenario, zona.nombre, reloj);
    const error = lectura ? null : "el proveedor no respondió (escenario de prueba)";
    return {
      ...decidirClima(proyecto, lectura, error, umbral, zona.exposicion, antecedentes, reloj),
      lectura,
    };
  });
  const datos = await datosMudanza(almacen, modo);
  const casoAbierto = (proyecto: string, unidad: string) =>
    incidentes.find(
      (i) => i.proyecto === proyecto && i.estado === "abierto" && i.unidades.includes(unidad),
    )?.id ??
    solicitudes.find(
      (s) =>
        s.estado !== "declinada" &&
        s.contenido.ubicacion.startsWith(proyecto) &&
        s.contenido.unidades_afectadas.includes(unidad),
    )?.id ??
    null;
  const mudanzas = datos.mudanzas.map((m) => {
    const clave = `${m.proyecto}|${m.unidad}`;
    const contacto = datos.contactos.find(
      (c) => c.proyecto === m.proyecto && c.unidad === m.unidad,
    );
    const caso = casoAbierto(m.proyecto, m.unidad);
    return {
      mudanza: m,
      plan: planificarMudanza(
        m,
        {
          preferencia: datos.preferencias[clave] ?? null,
          autorizado: contacto ? contacto.autorizado : null,
          incidente_critico: incidentes.some(
            (i) => i.proyecto === m.proyecto && i.tipo === "gas" && i.estado !== "cerrado",
          ),
          caso_en_curso: caso,
        },
        empresa,
        reloj,
      ),
    };
  });
  const aviso = {
    dias_garantia: await reglas.parametro("aviso_mantencion", "dias_garantia", reloj, 60),
    dias_mantencion: await reglas.parametro("aviso_mantencion", "dias_mantencion", reloj, 30),
  };
  const garantias = modo === "demo" ? DATOS_GARANTIA : garantiasImportadas;
  const reclamosAbiertos = await reclamosSinCerrar(almacen);
  const avisos = unidadesParaAviso(garantias, datos.contactos).map((u) => {
    const contacto = datos.contactos.find(
      (c) => c.proyecto === u.proyecto && c.unidad === u.unidad,
    );
    const reclamo = reclamosAbiertos.find(
      (r) => r.proyecto === u.proyecto && digitos(r.unidad) === digitos(u.unidad),
    )?.id;
    return {
      unidad: u,
      plan: planificarAviso(
        u,
        garantias?.partidas ?? [],
        {
          autorizado: contacto ? contacto.autorizado : null,
          caso_en_curso: reclamo ?? casoAbierto(u.proyecto, u.unidad),
          incidente_critico: incidentes.some(
            (i) => i.proyecto === u.proyecto && i.tipo === "gas" && i.estado !== "cerrado",
          ),
        },
        aviso,
        empresa,
        reloj,
      ),
    };
  });
  return {
    reloj: reloj.toISOString(),
    escenario,
    modo,
    reglas: {
      clima: citaRegla(await reglas.vigente("clima_preventivo", reloj)),
      mudanza: citaRegla(await reglas.vigente("seguimiento_mudanza", reloj)),
      mantencion: citaRegla(await reglas.vigente("aviso_mantencion", reloj)),
    },
    umbral,
    clima,
    mudanzas,
    aviso,
    avisos,
  };
}

const digitos = (u: string) => u.replace(/\D/g, "");

/** Los reclamos registrados sin un cierre «cerrado» y que no se resolvieron en la llamada. */
async function reclamosSinCerrar(almacen: Almacen): Promise<ReclamoConGarantia[]> {
  const reclamos = (await almacen.get<ReclamoConGarantia[]>("reclamos")) ?? [];
  const cierres = (await almacen.get<Cierre[]>("cierres")) ?? [];
  const cerrados = new Set(cierres.filter((c) => c.estado === "cerrado").map((c) => c.reclamo_id));
  return reclamos.filter((r) => !r.resuelto_en_llamada && !cerrados.has(r.id));
}

/**
 * Las unidades que se revisan para el aviso: las que tienen contacto registrado y las que trae el
 * catálogo de garantías, con sus fechas. Una unidad sin fecha propia toma la entrega del proyecto.
 */
function unidadesParaAviso(
  garantias: DatosGarantia | undefined,
  contactos: readonly { proyecto: string; unidad: string }[],
): UnidadAviso[] {
  if (!garantias) return [];
  return garantias.proyectos.flatMap((p) => {
    const numeros = [
      ...new Set([
        ...contactos.filter((c) => c.proyecto === p.proyecto).map((c) => c.unidad),
        ...p.unidades.map((u) => u.numero),
      ]),
    ];
    return numeros.map((numero) => ({
      proyecto: p.proyecto,
      unidad: numero,
      recepcion: p.recepcion,
      entrega: p.unidades.find((u) => u.numero === numero)?.entrega ?? p.entrega,
    }));
  });
}

/** En demo, los datos ficticios; fuera de demo, solo lo importado por CSV. */
async function datosMudanza(almacen: Almacen, modo: string) {
  if (modo === "demo")
    return {
      mudanzas: MUDANZAS_DEMO,
      preferencias: PREFERENCIAS_DEMO,
      contactos: DATOS_EDIFICIOS.contactos,
    };
  const v = (await new Importaciones(almacen).estado()).vigentes;
  return {
    mudanzas: (v.mudanzas?.filas ?? [])
      .filter((f) => f.tipo === "entrada")
      .map((f): Mudanza => ({
        proyecto: f.proyecto ?? "",
        unidad: f.unidad ?? "",
        fecha: f.fecha ?? null,
        estado: f.fecha ? "confirmada" : "sin_fecha",
      })),
    preferencias: Object.fromEntries(
      (v.preferencias?.filas ?? []).map((f) => [
        `${f.proyecto ?? ""}|${f.unidad ?? ""}`,
        {
          canal: f.canal ?? "llamada",
          horario: (f.horario ?? "cualquiera") as "manana" | "tarde" | "cualquiera",
        },
      ]),
    ),
    contactos: (v.contactos?.filas ?? []).map((f) => ({
      proyecto: f.proyecto ?? "",
      unidad: f.unidad ?? "",
      autorizado: f.autorizado === "si",
    })),
  };
}

/**
 * POST /api/proactivo: aplica la vista del reloj de prueba. Crea (sin duplicar) la tarea
 * preventiva, la propuesta de seguimiento y la llamada única de mudanza; una mudanza que cambió
 * de fecha cancela la tarea anterior y la reprograma con motivo.
 */
export async function aplicarProactivo(
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  vista: VistaProactivo,
): Promise<Record<string, unknown>> {
  exigirPermiso(actor, "aprobar_accion");
  const ahora = new Date(vista.reloj);
  const tareas = new Tareas(almacen);
  const creadas: string[] = [];
  for (const d of vista.clima) {
    if (d.tarea) {
      const r = await tareas.programar(
        {
          clave: d.tarea.clave,
          tipo: "preventiva_clima",
          datos: { proyecto: d.proyecto, regla: vista.reglas.clima },
          responsable: "administracion",
          siguiente_paso: d.tarea.texto,
          vence: new Date(d.tarea.vence),
        },
        ahora,
      );
      if (r.nueva) creadas.push(r.tarea.id);
    }
    if (d.seguimiento.length) {
      const r = await tareas.programar(
        {
          clave: `lluvia:${d.proyecto}:${vista.reloj.slice(0, 10)}`,
          tipo: "seguimiento",
          datos: { proyecto: d.proyecto, unidades: d.seguimiento.map((s) => s.unidad).join(", ") },
          responsable: "ejecutivo",
          siguiente_paso: `Aprobar seguimiento tras la lluvia a ${d.seguimiento.map((s) => s.unidad).join(", ")} (solo unidades con antecedentes)`,
          vence: new Date(ahora.getTime() + 24 * 3_600_000),
        },
        ahora,
      );
      if (r.nueva) creadas.push(r.tarea.id);
    }
  }
  const pendientes = await tareas.lista();
  for (const { mudanza: m, plan } of vista.mudanzas) {
    const clave = `mudanza:${m.proyecto}:${m.unidad}`;
    const previa = pendientes.find((t) => t.clave === clave && t.estado === "pendiente");
    if (plan.accion !== "programar") {
      if (previa) await tareas.cancelarClave(clave, plan.motivo, ahora);
      continue;
    }
    if (previa && previa.datos.cuando !== plan.cuando)
      await tareas.cancelarClave(clave, `Mudanza reprogramada: nueva hora ${plan.cuando}`, ahora);
    const r = await tareas.programar(
      {
        clave,
        tipo: "llamada_mudanza",
        datos: { proyecto: m.proyecto, unidad: m.unidad, cuando: plan.cuando, canal: plan.canal },
        responsable: "agente",
        siguiente_paso: `${plan.mensaje} (${plan.canal}; ${plan.motivo})`,
        vence: new Date(plan.cuando),
      },
      ahora,
    );
    if (r.nueva) creadas.push(r.tarea.id);
  }
  for (const [proyecto, unidades] of avisosPorProyecto(vista)) {
    const r = await tareas.programar(
      {
        clave: `mantencion:${proyecto}:${vista.reloj.slice(0, 7)}`,
        tipo: "campana_mantencion",
        datos: { proyecto, unidades: unidades.join(", "), regla: vista.reglas.mantencion },
        responsable: "ejecutivo",
        siguiente_paso: `Aprobar el aviso de mantención y garantía por vencer de ${proyecto} a ${unidades.join(", ")}`,
        vence: new Date(ahora.getTime() + 3 * 24 * 3_600_000),
      },
      ahora,
    );
    if (r.nueva) creadas.push(r.tarea.id);
  }
  return { creadas, motivo: aTexto(body.motivo) };
}

/** Las unidades con aviso, agrupadas por edificio: una campaña por edificio y por mes. */
function avisosPorProyecto(vista: VistaProactivo): Map<string, string[]> {
  const grupos = new Map<string, string[]>();
  for (const { unidad: u, plan } of vista.avisos)
    if (plan.accion === "avisar")
      grupos.set(u.proyecto, [...(grupos.get(u.proyecto) ?? []), u.unidad]);
  return grupos;
}

/**
 * POST /api/proactivo con accion «aprobar_campana»: la jefatura aprueba el seguimiento tras la
 * lluvia o el aviso de mantención de un edificio. La tarea queda hecha con quién aprobó y por qué.
 * Motivo: llamar a varias unidades por un mismo evento es una campaña. Una campaña sale solo con
 * la aprobación de quien la tabla de permisos habilita (aprobar_campana).
 */
export async function aprobarCampana(
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<Record<string, unknown>> {
  const quien = exigirPermiso(actor, "aprobar_campana", body.motivo);
  const tareas = new Tareas(almacen);
  const t = (await tareas.lista()).find((x) => x.id === aTexto(body.id));
  if (!t || !(TIPOS_CAMPANA as readonly string[]).includes(t.tipo) || t.estado !== "pendiente")
    throw new ErrorDeDatos("Esa campaña no está esperando aprobación.");
  const detalle = `Campaña aprobada por ${NOMBRE_ACTOR[quien.actor]}${quien.motivo ? `: ${quien.motivo}` : ""}`;
  await tareas.terminar(t.id, detalle, ahora);
  return { aprobada: t.id };
}

/** POST /api/proactivo: la vista a la hora del reloj de prueba y lo que se aplica, con permiso. */
export function accionProactivo(
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  inmobiliaria: string,
  garantiasImportadas?: DatosGarantia,
): Promise<ResultadoAccion> {
  return conPermisos(async () => {
    if (aTexto(body.accion) === "aprobar_campana")
      return aprobarCampana(almacen, actor, body, new Date());
    const escenario = (aTexto(body.escenario) || "seco") as EscenarioClima;
    const reloj = new Date(aTexto(body.reloj));
    const vista = await vistaProactivo(
      almacen,
      reloj,
      escenario,
      inmobiliaria,
      garantiasImportadas,
    );
    return aplicarProactivo(almacen, actor, body, vista);
  });
}
