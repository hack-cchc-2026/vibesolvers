// Incidentes dentro del Durable Object: después de registrar un reclamo con agua activa o gas,
// abre o vincula el incidente (src/dominio/incidentes.ts), envía lo que corresponde por la salida
// controlada (que revalida modo y pausa) y deja cada paso en la traza. El contacto preventivo
// sale solo con la aprobación de postventa; las alertas de gas salen sin pasar por esa cola.

import { DATOS_EDIFICIOS } from "../datos/edificio.ts";
import type { Agenda } from "../dominio/agenda.ts";
import { ErrorDeDatos } from "../dominio/agenda.ts";
import type { Filtro } from "../dominio/filtro.ts";
import type { ReclamoConGarantia } from "../dominio/garantias.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import {
  Incidentes,
  type AlertaEmergencia,
  type DatosEdificios,
  type Incidente,
} from "../dominio/incidentes.ts";
import { Importaciones } from "../dominio/importacion.ts";
import type { ProveedorSalida } from "../dominio/mensajeria.ts";
import { cuentaComoEnviado, type SalidaControlada } from "../dominio/salida.ts";
import { Tareas, type Tarea } from "../dominio/tareas.ts";
import { aTexto } from "../dominio/texto.ts";
import type { Almacen, Catalogo, RespuestaTool } from "../dominio/tipos.ts";
import type { Trazador } from "../dominio/trazador.ts";
import type { Coordinador } from "./coordinador.ts";
import { reglasDe, salidaDe } from "./operacion.ts";

export interface DepsIncidencias {
  almacen: Almacen;
  catalogo: Catalogo;
  agenda: () => Agenda;
  trazador: () => Trazador;
  coordinador: () => Coordinador;
  /** registrar_reclamo por el mismo camino que el agente (filtro, incidente y traza incluidos). */
  registrar: (body: Record<string, unknown>) => Promise<RespuestaTool>;
  /** buscar_disponibilidad (con una solicitud sin aceptar, solo anota la preferencia). */
  buscar?: (body: Record<string, unknown>) => Promise<RespuestaTool>;
  /** El nombre de la empresa con que se presenta el asistente. */
  empresa: string;
  /** El proveedor de SMS/WhatsApp si está configurado (src/transporte/twilio.ts). */
  proveedor?: ProveedorSalida | null;
  /** La salida controlada del Worker (publica lo enviado en el chat); sin ella, una sin chat. */
  salida?: () => SalidaControlada;
}

/** Las tareas de incidentes que corre la alarma. */
export const TAREAS_INCIDENTES = ["acuse_emergencia"];

/** Los escenarios del demo en /incidentes: pasan por registrar_reclamo como una llamada real. */
const ESCENARIOS: Readonly<Record<string, Record<string, unknown>>> = {
  filtracion_1204: {
    nombre_cliente: "Marta",
    telefono_contacto: "+56 9 5550 1204",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 1204",
    categoria: "gasfiteria",
    partida: "gasfiteria",
    riesgos: "filtracion_activa",
    descripcion: "Gotea agua bajo el lavamanos del baño principal y el mueble está mojado",
    urgencia: "alta",
  },
  reporte_1104: {
    nombre_cliente: "Luis",
    telefono_contacto: "+56 9 5550 1104",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 1104",
    categoria: "gasfiteria",
    partida: "gasfiteria",
    riesgos: "filtracion_activa",
    descripcion: "Cae agua del cielo del baño principal, cerca de la ducha",
    urgencia: "alta",
  },
  filtracion_parque: {
    nombre_cliente: "Inés",
    telefono_contacto: "+56 9 5550 0802",
    proyecto: "Edificio Parque Providencia",
    unidad: "depto 802",
    categoria: "gasfiteria",
    partida: "gasfiteria",
    riesgos: "filtracion_activa",
    descripcion: "Gotea agua del cielo de la cocina",
    urgencia: "alta",
  },
  gas_mirador: {
    nombre_cliente: "Carlos",
    telefono_contacto: "+56 9 5550 0706",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 706",
    categoria: "gasfiteria",
    partida: "gas_calefaccion",
    riesgos: "olor_a_gas",
    descripcion: "Huele a gas en la cocina desde hace un rato",
    urgencia: "alta",
  },
  gas_parque: {
    nombre_cliente: "Elena",
    telefono_contacto: "+56 9 5550 0905",
    proyecto: "Edificio Parque Providencia",
    unidad: "depto 905",
    categoria: "gasfiteria",
    partida: "gas_calefaccion",
    riesgos: "olor_a_gas",
    descripcion: "Huele a gas en el pasillo de la cocina",
    urgencia: "alta",
  },
};

/** Lo que el residente contesta cuando el agente le pregunta su disponibilidad (como en el guion). */
const PREFERENCIA_ESCENARIO: Readonly<Record<string, Record<string, unknown>>> = {
  filtracion_1204: {
    fecha_preferida: "miércoles",
    preferencia_horario: "mañana",
    hora_preferida: 11,
  },
};

export const NOMBRE_ESCENARIO: Readonly<Record<string, string>> = {
  filtracion_1204: "Filtración en el 1204 (Mirador, torre A)",
  reporte_1104: "Segundo reporte: el 1104 llama por su cuenta",
  filtracion_parque: "Filtración en Parque Providencia (sin mapa)",
  gas_mirador: "Posible fuga de gas en Mirador (con protocolo)",
  gas_parque: "Posible fuga de gas en Parque Providencia (sin protocolo)",
};

/**
 * Los edificios desde las importaciones: torres de unidades.csv, conexiones validadas, contactos
 * autorizados y responsables. El protocolo de gas no se importa todavía: sin él, la ruta de gas
 * escala a una persona en vez de activar avisos (nunca se inventa un protocolo).
 */
function datosImportados(e: Awaited<ReturnType<Importaciones["estado"]>>): DatosEdificios {
  const unidades = e.vigentes.unidades?.filas ?? [];
  const responsables = e.vigentes.responsables?.filas ?? [];
  const conexiones = (e.vigentes.conexiones?.filas ?? []).map((f) => ({
    id: f.id ?? "",
    proyecto: f.proyecto ?? "",
    torre: f.torre ?? "",
    recinto: f.recinto ?? "",
    instalacion: f.instalacion ?? "",
    unidades: (f.unidades ?? "")
      .split("|")
      .map((u) => u.trim())
      .sort((a, b) => Number(a) - Number(b)),
    validada_por: f.validada_por ?? "",
    fecha: f.fecha ?? "",
  }));
  const proyectos = [...new Set(responsables.map((r) => r.proyecto ?? ""))];
  const destino = (proyecto: string, rol: string) => {
    const r = responsables.find((x) => x.proyecto === proyecto && x.rol === rol);
    return r ? { nombre: r.nombre ?? "", destino: r.destino ?? "" } : null;
  };
  const canal = DATOS_EDIFICIOS.matriz[0]?.canal_postventa ?? "el canal de postventa";
  return {
    torre: (proyecto, unidad) =>
      unidades.find((u) => u.proyecto === proyecto && u.unidad === unidad)?.torre ?? null,
    conexiones,
    matriz: proyectos.map((proyecto) => ({
      proyecto,
      canal_postventa: canal,
      administracion: destino(proyecto, "administracion") ?? {
        nombre: "Administración",
        destino: "",
      },
      guardia: destino(proyecto, "guardia"),
      respaldo: destino(proyecto, "respaldo") ?? { nombre: "Jefatura de postventa", destino: "" },
      protocolo_gas: null,
      contacto_preventivo: conexiones.some((c) => c.proyecto === proyecto),
    })),
    contactos: (e.vigentes.contactos?.filas ?? []).flatMap((f) =>
      f.canal === "sms" || f.canal === "whatsapp"
        ? [
            {
              proyecto: f.proyecto ?? "",
              unidad: f.unidad ?? "",
              destino: f.destino ?? "",
              canal: f.canal,
              autorizado: f.autorizado === "si",
            },
          ]
        : [],
    ),
  };
}

function numero(unidad: string): string {
  return /\d+/.exec(unidad)?.[0] ?? unidad.trim();
}

const PARA_ALERTA: Readonly<
  Record<AlertaEmergencia["rol"], "guardia" | "administracion" | "jefatura">
> = {
  guardia: "guardia",
  administracion: "administracion",
  respaldo: "jefatura",
  escalamiento: "jefatura",
};

export class Incidencias {
  private readonly d: DepsIncidencias;

  constructor(deps: DepsIncidencias) {
    this.d = deps;
  }

  /** En modo demo, los edificios ficticios; en observación o piloto, solo lo importado por CSV. */
  async incidentes(): Promise<Incidentes> {
    const modo = (await new Gobernanza(this.d.almacen).estado()).modo;
    if (modo === "demo") return new Incidentes(this.d.almacen, DATOS_EDIFICIOS);
    return new Incidentes(
      this.d.almacen,
      datosImportados(await new Importaciones(this.d.almacen).estado()),
    );
  }

  /** Las alertas y contactos salen por la salida controlada (con el chat, si la trae el Worker). */
  private salida(): SalidaControlada {
    return this.d.salida?.() ?? salidaDe(this.d.almacen, this.d.proveedor);
  }

  private tareas(): Tareas {
    return new Tareas(this.d.almacen);
  }

  /**
   * Después del filtro: si hay agua activa o gas, el incidente. Devuelve lo que se agrega a la
   * respuesta del agente (para_decir sin promesas), o null si no aplica.
   */
  async alRegistrar(
    reclamo: ReclamoConGarantia,
    filtro: Filtro,
    ahora: Date,
  ): Promise<RespuestaTool | null> {
    if (filtro.riesgo.tipo === "gas") return this.gas(reclamo, ahora);
    if (filtro.riesgo.tipo === "agua_activa") return this.filtracion(reclamo, filtro, ahora);
    return null;
  }

  private async gas(reclamo: ReclamoConGarantia, ahora: Date): Promise<RespuestaTool> {
    const inc = await this.incidentes();
    const abierto = await inc.emergencia(
      { reclamo_id: reclamo.id, proyecto: reclamo.proyecto, unidad: numero(reclamo.unidad) },
      ahora,
    );
    const enviadas = await this.enviarAlertas(abierto, abierto.alertas, reclamo.id, ahora);
    const protocolo = inc.matriz(reclamo.proyecto)?.protocolo_gas ?? null;
    const minutos = await reglasDe(this.d.almacen).parametro(
      "emergencia_gas",
      "minutos_acuse",
      ahora,
      5,
    );
    if (protocolo)
      await this.tareas().programar(
        {
          clave: `acuse:${abierto.id}`,
          tipo: "acuse_emergencia",
          datos: { incidente_id: abierto.id },
          responsable: "jefatura",
          siguiente_paso: `Si nadie acusa recibo en ${String(minutos)} min, alerta al respaldo`,
          vence: new Date(ahora.getTime() + minutos * 60_000),
        },
        ahora,
      );
    await this.d.trazador().evento(
      {
        actor: "regla",
        tipo: "alerta_emergencia",
        reclamo_id: reclamo.id,
        regla: {
          id: "emergencia_gas",
          texto: protocolo
            ? `Protocolo ${protocolo.version}: guardia y administración, sin cola de aprobaciones`
            : "Sin protocolo aprobado: se bloquea la activación real y se escala a una persona",
        },
        resumen: `${abierto.id}: posible fuga de gas. ${protocolo ? `Alertas: ${abierto.alertas.map((a) => a.nombre).join(", ")}` : "Escalado a la jefatura; no se afirma ningún aviso al edificio"}`,
        datos: { incidente_id: abierto.id, enviadas, protocolo: protocolo?.version ?? null },
      },
      ahora,
    );
    const avisados = enviadas === abierto.alertas.length;
    const para_decir = protocolo
      ? `Esto puede ser una emergencia. Lee estas instrucciones del protocolo del edificio, sin agregar otras: ${protocolo.instrucciones.join(" ")} ` +
        (avisados
          ? "Puedes decir que se avisó a la conserjería y a la administración del edificio según su protocolo."
          : "El aviso al edificio quedó retenido: no digas que se avisó a nadie; di que el caso quedó escalado a una persona de postventa.") +
        " No hagas más preguntas de diagnóstico ni ofrezcas visita."
      : "El edificio no tiene un protocolo de emergencia cargado: no inventes instrucciones. Di que ante una emergencia puede llamar a los servicios de emergencia y que el caso quedó escalado a una persona de postventa. No digas que se avisó a la conserjería ni a nadie del edificio.";
    return { incidente_id: abierto.id, emergencia: true, para_decir };
  }

  /** Manda las alertas por la salida controlada (urgente: sin cola de aprobaciones). Cuenta las enviadas. */
  private async enviarAlertas(
    i: Incidente,
    alertas: readonly AlertaEmergencia[],
    reclamoId: string,
    ahora: Date,
  ): Promise<number> {
    let enviadas = 0;
    const inc = await this.incidentes();
    for (const a of alertas) {
      const salida = await this.salida().enviarCon(
        {
          para: PARA_ALERTA[a.rol],
          canal: a.destino.includes("@") ? "correo" : "sms",
          destino: a.destino,
          asunto: `${a.rol === "escalamiento" ? "Escalamiento" : "Emergencia"}: posible fuga de gas en ${i.proyecto}${i.torre ? `, torre ${i.torre}` : ""}`,
          texto:
            a.rol === "escalamiento"
              ? `Posible fuga de gas en la unidad ${i.unidades.join(", ")} (${i.id}). El edificio no tiene protocolo aprobado: llamar al residente y coordinar con el edificio. Acusar recibo en /incidentes.`
              : `Posible fuga de gas declarada en la unidad ${i.unidades.join(", ")} (${i.id}). Activar el protocolo del edificio. Acusar recibo en /incidentes.`,
          adjuntos: [],
          reclamo_id: reclamoId,
          aviso: "alerta_gas",
        },
        { caso: i.id, proyecto: i.proyecto, urgente: true },
        ahora,
      );
      await inc.marcarAlerta(i.id, a.id, salida.estado, ahora);
      if (cuentaComoEnviado(salida.estado)) enviadas++;
    }
    return enviadas;
  }

  private async filtracion(
    reclamo: ReclamoConGarantia,
    filtro: Filtro,
    ahora: Date,
  ): Promise<RespuestaTool> {
    const inc = await this.incidentes();
    const reglas = reglasDe(this.d.almacen);
    const pisosAbajo = await reglas.parametro(
      "contacto_preventivo_conexion",
      "pisos_abajo",
      ahora,
      2,
    );
    const unidad = numero(reclamo.unidad);
    const { incidente, nuevo, sin_mapa } = await inc.filtracion(
      { reclamo_id: reclamo.id, proyecto: reclamo.proyecto, unidad },
      { empresa: this.d.empresa, pisosAbajo },
      ahora,
    );
    await this.d.trazador().evento(
      {
        actor: "regla",
        tipo: "incidente",
        reclamo_id: reclamo.id,
        regla: {
          id: nuevo ? "incidente_agua_activa" : "incidente_vinculado",
          texto: nuevo
            ? "Agua activa: abre un incidente, sin inferir origen ni responsabilidad"
            : "Misma instalación validada: se vincula al incidente abierto, sin duplicar",
        },
        resumen: `${incidente.id} ${nuevo ? "abierto" : "vinculado"}: ${incidente.evidencia[0] ?? ""}`,
        datos: { incidente_id: incidente.id, nuevo, sin_mapa, reclamos: incidente.reclamos.length },
      },
      ahora,
    );
    if (nuevo && incidente.contactos.length)
      await this.d.trazador().evento(
        {
          actor: "regla",
          tipo: "contacto_preventivo",
          reclamo_id: reclamo.id,
          regla: {
            id: "contacto_preventivo_conexion",
            texto:
              "Conexión física comprobada en la misma torre; espera la aprobación de postventa",
          },
          resumen: `Propuesto a ${incidente.contactos.map((c) => `${c.unidad} (${c.id})`).join(", ")}; sin identificar a quien reportó`,
          datos: { incidente_id: incidente.id, estado: "propuesto" },
        },
        ahora,
      );
    if (nuevo && sin_mapa) await this.pedirMapa(incidente, reclamo.id, ahora);
    const solicitud = await this.solicitudUnica(reclamo, filtro, incidente, ahora);
    const folio = reclamo.id.replace("REC-", "");
    const base = nuevo
      ? `Registré tu aviso con el folio ${folio}. Como hay agua activa, quedó marcado como urgente para postventa.`
      : `Registré tu aviso con el folio ${folio}. Quedó asociado a un aviso que ya se está revisando en el edificio, para revisarlos en conjunto.`;
    const siguiente = solicitud
      ? " Hace falta una revisión en terreno: se envió una solicitud a la constructora, que tiene que aceptarla antes de coordinar la visita. Pregunta qué día y horario le acomoda (buscar_disponibilidad anota la preferencia, no agenda). Por ahora no hay una visita confirmada."
      : " El equipo de postventa lo revisa y lo contacta por un canal verificado. Por ahora no hay una visita confirmada.";
    return {
      incidente_id: incidente.id,
      ...(solicitud ? { solicitud_id: solicitud } : {}),
      para_decir: `${base}${siguiente} No menciones a otras unidades ni a vecinos. No prometas plazos ni cobertura.`,
    };
  }

  /** Sin tabla de conexiones: se pide a administración que delimite el alcance (sin datos personales). */
  private async pedirMapa(i: Incidente, reclamoId: string, ahora: Date): Promise<void> {
    const admin = (await this.incidentes()).matriz(i.proyecto)?.administracion ?? null;
    if (admin)
      await this.salida().enviarCon(
        {
          para: "administracion",
          canal: "correo",
          destino: admin.destino,
          asunto: `Validar alcance de una filtración (${i.id})`,
          texto: `Hay un aviso de agua activa en la unidad ${i.unidades.join(", ")}${i.torre ? `, torre ${i.torre}` : ""}. No tenemos una tabla de conexiones validada: ¿qué unidades comparten esa instalación? Mientras tanto no se contacta a otras unidades.`,
          adjuntos: [],
          reclamo_id: reclamoId,
        },
        { caso: i.id, proyecto: i.proyecto },
        ahora,
      );
    await this.tareas().programar(
      {
        clave: `mapa:${i.id}`,
        tipo: "seguimiento",
        datos: { incidente_id: i.id },
        responsable: "ejecutivo",
        siguiente_paso: admin
          ? "Esperar la validación de administración sobre qué unidades comparten la instalación"
          : "Conseguir el contacto de administración y la tabla de conexiones",
        vence: new Date(ahora.getTime() + 24 * 3600_000),
      },
      ahora,
    );
  }

  /** Una sola solicitud por incidente: la clave es el id del incidente. */
  private async solicitudUnica(
    reclamo: ReclamoConGarantia,
    filtro: Filtro,
    i: Incidente,
    ahora: Date,
  ): Promise<string | null> {
    const c = this.d.coordinador();
    const previa = i.solicitud_id
      ? (await c.solicitudes().lista()).find((s) => s.id === i.solicitud_id)
      : undefined;
    const tecnicoId =
      previa?.tecnico_id ??
      (filtro.ruta === "constructora" ? filtro.antecedentes.destinatario?.tecnico_id : undefined);
    const tecnico = this.d.catalogo.equipo.find((t) => t.id === tecnicoId);
    if (!tecnico) return null;
    const s = await c.enviarSolicitud(reclamo.id, filtro, tecnico, i.id, i.id, i.unidades, ahora);
    if (!i.solicitud_id) await (await this.incidentes()).anotarSolicitud(i.id, s.id);
    return s.id;
  }

  /** POST /api/incidentes. Cada acción revisa el permiso del actor (en el dominio). */
  async accion(
    actor: string,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<Record<string, unknown>> {
    const inc = await this.incidentes();
    const accion = aTexto(body.accion);
    if (accion === "simular") return this.simular(aTexto(body.escenario));
    if (accion === "aprobar_contacto") {
      const { incidente, contacto } = await inc.aprobarContacto(actor, body, ahora);
      return { contacto: await this.enviarContacto(incidente, contacto.id, ahora) };
    }
    if (accion === "editar_contacto")
      return { contacto: await inc.editarContacto(actor, body, ahora) };
    if (accion === "descartar_contacto") {
      const c = await inc.descartarContacto(actor, body, ahora);
      await this.trazaContacto(
        c.incidente_id,
        `${c.id} descartado: ${c.motivo ?? ""}`,
        "descartado",
        ahora,
      );
      return { contacto: c };
    }
    if (accion === "responder_contacto") return this.responderContacto(actor, body, ahora);
    if (accion === "separar") return { incidente: await inc.separar(actor, body, ahora) };
    if (accion === "acusar") {
      const i = await inc.acusar(actor, body, ahora);
      await this.tareas().cancelarClave(`acuse:${i.id}`, "Acuse recibido", ahora);
      return { incidente: i };
    }
    throw new ErrorDeDatos(`Acción desconocida: ${accion}`);
  }

  /** Envía un contacto aprobado; la salida revalida modo, pausa y piloto justo antes. */
  private async enviarContacto(i: Incidente, contactoId: string, ahora: Date) {
    const c = i.contactos.find((x) => x.id === contactoId);
    if (!c?.aprobacion || c.aprobacion.version !== c.version || c.aprobacion.destino !== c.destino)
      throw new ErrorDeDatos("La aprobación no corresponde a la versión vigente del mensaje.");
    const salida = await this.salida().enviarCon(
      {
        para: "vecino",
        canal: c.canal,
        destino: c.destino,
        asunto: "Aviso preventivo de postventa",
        texto: c.mensaje,
        adjuntos: [],
        reclamo_id: i.reclamos[0] ?? "",
        aviso: "contacto_preventivo",
      },
      {
        caso: i.id,
        proyecto: i.proyecto,
        aprobacion: `${c.id}@${c.version} (${c.aprobacion.por})`,
      },
      ahora,
    );
    const enviado = await (await this.incidentes()).marcarEnviado(c.id, salida.estado, ahora);
    await this.trazaContacto(
      i.id,
      `${c.id} a la unidad ${c.unidad}: ${salida.motivo}`,
      enviado.estado,
      ahora,
    );
    return enviado;
  }

  private async trazaContacto(
    incidenteId: string,
    resumen: string,
    estado: string,
    ahora: Date,
  ): Promise<void> {
    const i = (await (await this.incidentes()).lista()).find((x) => x.id === incidenteId);
    await this.d.trazador().evento(
      {
        actor: "ejecutivo",
        tipo: "contacto_preventivo",
        reclamo_id: i?.reclamos[0] ?? null,
        resumen,
        datos: { incidente_id: incidenteId, estado },
      },
      ahora,
    );
  }

  private async responderContacto(actor: string, body: Record<string, unknown>, ahora: Date) {
    const inc = await this.incidentes();
    const max = await reglasDe(this.d.almacen).parametro(
      "contacto_preventivo_conexion",
      "reintentos_max",
      ahora,
      2,
    );
    const c = await inc.responderContacto(actor, body, max, ahora);
    await this.trazaContacto(
      c.incidente_id,
      `${c.id}: ${aTexto(c.respuesta).replaceAll("_", " ")}`,
      c.estado,
      ahora,
    );
    if (c.respuesta === "confirma_dano") {
      // El reclamo vinculado pasa por el mismo camino que una llamada: filtro e incidente.
      const i = (await inc.lista()).find((x) => x.id === c.incidente_id);
      const r = await this.d.registrar({
        nombre_cliente: `Residente ${c.unidad}`,
        telefono_contacto: c.destino,
        proyecto: i?.proyecto ?? "",
        unidad: `depto ${c.unidad}`,
        categoria: "gasfiteria",
        partida: "gasfiteria",
        riesgos: "filtracion_activa",
        descripcion: `Tras el aviso preventivo confirma daño: gotea agua en el baño principal (${c.id})`,
        urgencia: "alta",
        datos_confirmados: true,
      });
      if (typeof r.reclamo_id === "string") await inc.anotarReclamoDeContacto(c.id, r.reclamo_id);
      return { contacto: c, reclamo: r };
    }
    if (c.estado === "enviado") {
      // Sin respuesta todavía: un reintento (en el demo sale al tiro; en producción, espaciado).
      const i = (await inc.lista()).find((x) => x.id === c.incidente_id);
      if (i) return { contacto: await this.enviarContacto(i, c.id, ahora) };
    }
    if (c.estado === "desconocido")
      await this.tareas().programar(
        {
          clave: `contacto:${c.id}`,
          tipo: "seguimiento",
          datos: { incidente_id: c.incidente_id, contacto_id: c.id },
          responsable: "ejecutivo",
          siguiente_paso: `La unidad ${c.unidad} no contesta: revisar con administración en la próxima visita al edificio`,
          vence: new Date(ahora.getTime() + 24 * 3600_000),
        },
        ahora,
      );
    return { contacto: c };
  }

  /** Solo en modo demo: registra un reclamo inventado por el mismo camino que el agente. */
  private async simular(escenario: string): Promise<Record<string, unknown>> {
    if ((await new Gobernanza(this.d.almacen).estado()).modo !== "demo")
      throw new ErrorDeDatos("Los escenarios simulados solo corren en modo demo.");
    const datos = ESCENARIOS[escenario];
    if (!datos) throw new ErrorDeDatos(`Escenario desconocido: ${escenario}`);
    const respuesta = await this.d.registrar({ ...datos, datos_confirmados: true });
    const pref = PREFERENCIA_ESCENARIO[escenario];
    const disponibilidad =
      pref && this.d.buscar && typeof respuesta.solicitud_id === "string"
        ? await this.d.buscar({ reclamo_id: respuesta.reclamo_id, ...pref })
        : null;
    return { respuesta, disponibilidad };
  }

  /** Corre las tareas vencidas de incidentes (lo llama alarm()). Devuelve la próxima. */
  async correrTareas(ahora: Date): Promise<Date | null> {
    for (const t of await this.tareas().vencidas(ahora, TAREAS_INCIDENTES))
      await this.correr(t, ahora);
    return this.tareas().proxima(TAREAS_INCIDENTES);
  }

  /** Nadie acusó recibo de la alerta de gas: se alerta al respaldo y queda en la traza. */
  private async correr(t: Tarea, ahora: Date): Promise<void> {
    const inc = await this.incidentes();
    const i = (await inc.lista()).find((x) => x.id === aTexto(t.datos.incidente_id));
    if (!i || i.alertas.some((a) => a.acuse)) {
      await this.tareas().terminar(t.id, "Ya había acuse", ahora);
      return;
    }
    const m = inc.matriz(i.proyecto);
    if (m) {
      const alerta = await inc.agregarAlerta(i.id, { rol: "respaldo", ...m.respaldo }, ahora);
      await this.enviarAlertas(i, [alerta], i.reclamos[0] ?? "", ahora);
    }
    await this.d.trazador().evento(
      {
        actor: "regla",
        tipo: "alerta_emergencia",
        reclamo_id: i.reclamos[0] ?? null,
        regla: { id: "emergencia_gas", texto: "Sin acuse dentro del plazo: alerta al respaldo" },
        resumen: `${i.id}: nadie acusó recibo; alerta a ${m?.respaldo.nombre ?? "la jefatura"}`,
        datos: { incidente_id: i.id },
      },
      ahora,
    );
    await this.tareas().terminar(t.id, "Sin acuse: alerta al respaldo", ahora);
  }

  async reiniciar(): Promise<void> {
    await (await this.incidentes()).reiniciar();
  }
}
