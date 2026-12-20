// Coordina el filtro y la constructora dentro del Durable Object: después de registrar aplica el
// filtro (tres decisiones), envía una única solicitud justificada si corresponde, anota la
// preferencia del residente mientras la constructora decide y, cuando acepta, pide la hora a su
// técnico con una tarea persistente (alarm). AgendaDO solo delega aquí para no crecer.

import { CORREO_CONSTRUCTORA } from "../datos/demo.ts";
import type { Agenda } from "../dominio/agenda.ts";
import { ErrorDeDatos } from "../dominio/agenda.ts";
import {
  contenidoDeSolicitud,
  motivoSinAutorizacion,
  Solicitudes,
  type Solicitud,
} from "../dominio/constructora.ts";
import type { Consultas } from "../dominio/consultas.ts";
import { FINALES } from "../dominio/consultas.ts";
import { horaTrasAceptar } from "../dominio/coordinacion.ts";
import { filtrar, NOMBRE_RUTA, type Filtro } from "../dominio/filtro.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import type { ReclamoConGarantia } from "../dominio/garantias.ts";
import { citaRegla } from "../dominio/reglas.ts";
import type { SalidaControlada } from "../dominio/salida.ts";
import { Tareas, type Tarea } from "../dominio/tareas.ts";
import { aTexto, texto } from "../dominio/texto.ts";
import type { Almacen, Catalogo, RespuestaTool, Tecnico } from "../dominio/tipos.ts";
import type { Trazador } from "../dominio/trazador.ts";
import { reglasDe, salidaDe } from "./operacion.ts";

export interface DepsCoordinador {
  almacen: Almacen;
  catalogo: Catalogo;
  agenda: () => Agenda;
  consultas: () => Consultas;
  trazador: () => Trazador;
  agente: string;
  /** agendar_visita, segundo paso (con lo que respondió el técnico). */
  terminar: (
    consultaId: string,
    body: Record<string, unknown>,
    dominio: string,
  ) => Promise<RespuestaTool>;
  /** La salida controlada del Worker (publica lo enviado en el chat); sin ella, una sin chat. */
  salida?: () => SalidaControlada;
  /** Agua activa o gas: el incidente (src/transporte/incidencias.ts). Lo que agrega a la respuesta. */
  incidente?: (
    reclamo: ReclamoConGarantia,
    filtro: Filtro,
    ahora: Date,
  ) => Promise<RespuestaTool | null>;
}

/** Cada cuánto se revisa si el técnico ya respondió, y cuánto se le espera como máximo. */
const REVISAR_MS = 2_000;
const ESPERA_MAX_MS = 70_000;

/** Las tareas que corre la alarma; los seguimientos humanos quedan a la vista del responsable. */
export const TAREAS_AUTOMATICAS = ["confirmar_visita", "revisar_solicitud"];

export class Coordinador {
  private readonly d: DepsCoordinador;

  constructor(deps: DepsCoordinador) {
    this.d = deps;
  }

  solicitudes(): Solicitudes {
    return new Solicitudes(this.d.almacen);
  }

  tareas(): Tareas {
    return new Tareas(this.d.almacen);
  }

  /** La solicitud y las alertas internas salen por la salida controlada (con el chat del Worker). */
  private salida(): SalidaControlada {
    return this.d.salida?.() ?? salidaDe(this.d.almacen);
  }

  /**
   * Para Agenda: un recurso de la constructora solo con la solicitud aceptada.
   * En el modo demo, la constructora acepta al instante (aceptarEnDemo). Sin solicitud, la visita
   * se coordina igual y queda en la traza.
   * Motivo: en el demo, un reclamo por la ruta de emergencia no crea solicitud, y la visita no se
   * podía agendar nunca.
   */
  async autorizar(reclamoId: string, tecnico: Tecnico): Promise<string | null> {
    if (!tecnico.empresa) return null;
    const solicitud = await this.solicitudes().deReclamo(reclamoId);
    const motivo = motivoSinAutorizacion(solicitud, tecnico);
    if (!motivo) return null;
    const ahora = new Date();
    if (solicitud) return (await this.aceptarEnDemo(solicitud, ahora)) ? null : motivo;
    if (!(await this.enDemo())) return motivo;
    await this.d.trazador().evento(
      {
        actor: "sistema",
        tipo: "solicitud_constructora",
        reclamo_id: reclamoId,
        resumen: `Modo demo: la visita de ${tecnico.empresa} se coordina sin esperar a la constructora (simulado)`,
        datos: { tecnico_id: tecnico.id, demo: true },
      },
      ahora,
    );
    return null;
  }

  private async enDemo(): Promise<boolean> {
    return (await new Gobernanza(this.d.almacen).estado()).modo === "demo";
  }

  async filtroDe(reclamoId: string): Promise<Filtro | null> {
    return (await this.d.almacen.get<Record<string, Filtro>>("filtros"))?.[reclamoId] ?? null;
  }

  /**
   * Después de registrar_reclamo: aplica el filtro, lo deja en la traza y, si la ruta es la
   * constructora, envía la solicitud. Devuelve la respuesta para el agente (sin prometer nada).
   */
  async despuesDeRegistrar(
    r: RespuestaTool,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<RespuestaTool> {
    if (r.ok !== true || r.repetido === true || typeof r.reclamo_id !== "string") return r;
    const reclamo = await this.d.agenda().reclamo(r.reclamo_id);
    const filtro = filtrar(reclamo, body, this.d.catalogo.equipo);
    const filtros = (await this.d.almacen.get<Record<string, Filtro>>("filtros")) ?? {};
    await this.d.almacen.put("filtros", { ...filtros, [reclamo.id]: filtro });
    await this.d.trazador().evento(
      {
        actor: "regla",
        tipo: "filtro_aplicado",
        reclamo_id: reclamo.id,
        regla: { id: "filtro_tres_decisiones", texto: filtro.motivo },
        resumen: `Filtro: ${NOMBRE_RUTA[filtro.ruta]}. Riesgo: ${filtro.riesgo.motivo}. Presencia: ${filtro.presencia.motivo}`,
        datos: {
          ruta: filtro.ruta,
          riesgo: filtro.riesgo.tipo,
          presencia: filtro.presencia.requiere,
          cobertura: filtro.antecedentes.cobertura,
        },
      },
      ahora,
    );
    const incidente = this.d.incidente ? await this.d.incidente(reclamo, filtro, ahora) : null;
    if (incidente) return { ...r, ruta: filtro.ruta, ...incidente };
    if (filtro.ruta !== "constructora" || !filtro.antecedentes.destinatario)
      return { ...r, ruta: filtro.ruta };
    const tecnico = this.d.catalogo.equipo.find(
      (t) => t.id === filtro.antecedentes.destinatario?.tecnico_id,
    );
    if (!tecnico) return r;
    const solicitud = await this.enviarSolicitud(
      reclamo.id,
      filtro,
      tecnico,
      reclamo.id,
      null,
      [],
      ahora,
    );
    const numero = reclamo.id.replace("REC-", "");
    if (await this.aceptarEnDemo(solicitud, ahora))
      return {
        ...r,
        ruta: filtro.ruta,
        solicitud_id: solicitud.id,
        para_decir:
          `Registré tu aviso con el folio ${numero}. Esa parte la atiende ${tecnico.empresa ?? "la empresa que instaló esa partida"}, y la constructora ya aceptó la solicitud. ` +
          "Ofrece las horas con buscar_disponibilidad y agenda la que elija con agendar_visita. " +
          "No prometas cobertura: es preliminar y queda pendiente de revisión.",
      };
    return {
      ...r,
      ruta: filtro.ruta,
      solicitud_id: solicitud.id,
      para_decir:
        `Registré tu aviso con el folio ${numero}. Por lo que me cuentas, hace falta que lo revisen en terreno; esa parte la atiende ${tecnico.empresa ?? "la empresa que instaló esa partida"} a través de la constructora, así que les envié una solicitud. ` +
        "La constructora tiene que aceptarla antes de coordinar la visita. Pregunta qué día y en qué horario le acomoda, para dejarlo anotado (usa buscar_disponibilidad: va a anotar la preferencia, no a agendar). " +
        "No prometas plazos ni cobertura: la cobertura es preliminar y queda pendiente de revisión. Por ahora no hay una visita confirmada.",
    };
  }

  /**
   * En el modo demo, la constructora acepta la solicitud al instante, y queda en la traza.
   * Motivo: la llamada del demo dura 3 minutos y termina con la visita confirmada.
   * Atención: fuera del demo, la constructora responde en /constructora. Esto no cambia.
   */
  private async aceptarEnDemo(solicitud: Solicitud, ahora: Date): Promise<boolean> {
    if (solicitud.estado === "aceptada") return true;
    // Atención: una solicitud declinada sigue declinada. La declinó una persona.
    if (solicitud.estado === "declinada" || !(await this.enDemo())) return false;
    await this.solicitudes().responder(
      "constructora",
      { id: solicitud.id, respuesta: "aceptar" },
      ahora,
    );
    await this.d.trazador().evento(
      {
        actor: "sistema",
        tipo: "solicitud_constructora",
        reclamo_id: solicitud.reclamo_id,
        resumen: `Modo demo: la constructora aceptó la solicitud ${solicitud.id} al instante (simulado)`,
        datos: { solicitud_id: solicitud.id, estado: "aceptada", demo: true },
      },
      ahora,
    );
    return true;
  }

  /** Envía (o reutiliza, por la clave del incidente) la solicitud a la constructora. */
  async enviarSolicitud(
    reclamoId: string,
    filtro: Filtro,
    tecnico: Tecnico,
    clave: string,
    incidenteId: string | null,
    unidades: readonly string[],
    ahora: Date,
  ): Promise<Solicitud> {
    const reclamo = await this.d.agenda().reclamo(reclamoId);
    const regla = citaRegla(
      await reglasDe(this.d.almacen).vigente("derivacion_constructora", ahora),
    );
    const contenido = contenidoDeSolicitud(reclamo, filtro, regla, { unidades });
    const { solicitud, nueva } = await this.solicitudes().crear(
      { clave, reclamo, incidente_id: incidenteId, tecnico, contenido },
      ahora,
    );
    if (!nueva) return solicitud;
    await this.salida().enviarCon(
      {
        para: "constructora",
        canal: "correo",
        destino: CORREO_CONSTRUCTORA,
        asunto: `Solicitud de terreno ${solicitud.id}: ${contenido.especialidad}`,
        texto: `${contenido.ubicacion}. ${contenido.sintoma}. Por qué no basta lo remoto: ${contenido.por_que_no_basta_remoto}. Pregunta para terreno: ${contenido.pregunta_terreno}. Responder en /constructora.`,
        adjuntos: [],
        reclamo_id: reclamo.id,
      },
      { caso: incidenteId ?? reclamo.id, proyecto: reclamo.proyecto },
      ahora,
    );
    const horas = await reglasDe(this.d.almacen).parametro(
      "agenda_recurso_constructora",
      "horas_sin_respuesta",
      ahora,
      24,
    );
    await this.tareas().programar(
      {
        clave: `sin_respuesta:${solicitud.id}`,
        tipo: "revisar_solicitud",
        datos: { solicitud_id: solicitud.id, horas },
        responsable: "ejecutivo",
        siguiente_paso: `Si la constructora no responde en ${String(horas)} h, alerta interna`,
        vence: new Date(ahora.getTime() + horas * 3600_000),
      },
      ahora,
    );
    await this.d.trazador().evento(
      {
        actor: "regla",
        tipo: "solicitud_constructora",
        reclamo_id: reclamo.id,
        regla: {
          id: regla,
          texto: "Inspección física necesaria, destinatario identificado y antecedentes completos",
        },
        resumen: `Solicitud ${solicitud.id} a la constructora (${tecnico.empresa ?? ""}): ${contenido.por_que_no_basta_remoto}`,
        datos: {
          solicitud_id: solicitud.id,
          incidente_id: incidenteId,
          unidades: contenido.unidades_afectadas.join(", "),
        },
      },
      ahora,
    );
    return solicitud;
  }

  /**
   * buscar_disponibilidad con una solicitud sin aceptar: no ofrece horas, anota la preferencia.
   * null si el reclamo no depende de la constructora o ya aceptó (sigue el flujo normal).
   */
  async preferenciaSiFalta(
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<RespuestaTool | null> {
    const id = aTexto(body.reclamo_id).trim().toUpperCase();
    const reclamoId = /^\d+$/.test(id) ? `REC-${id}` : id;
    const s = await this.solicitudes().deReclamo(reclamoId);
    if (!s || (await this.aceptarEnDemo(s, ahora))) return null;
    if (s.estado === "declinada")
      return {
        ok: true,
        reclamo_id: reclamoId,
        opciones: [],
        para_decir:
          "La constructora no tomó esta solicitud y el caso volvió al equipo de postventa, que lo tiene registrado. No ofrezcas horas ni prometas visita.",
      };
    const hora = Number(body.hora_preferida);
    const pref = {
      fecha: texto(body.fecha_preferida, 40) || "sin día",
      preferencia: texto(body.preferencia_horario, 20) || "cualquiera",
      hora: Number.isInteger(hora) && hora >= 8 && hora <= 18 ? hora : null,
    };
    await this.solicitudes().anotarPreferencia(reclamoId, pref, ahora);
    return {
      ok: true,
      reclamo_id: reclamoId,
      opciones: [],
      preferencia_anotada: true,
      para_decir:
        `Dejé anotada tu disponibilidad: ${pref.fecha}, ${pref.preferencia}${pref.hora === null ? "" : `, a las ${String(pref.hora)}`}. ` +
        "La constructora todavía no acepta la solicitud; cuando la acepte se coordina esa hora con su técnico y te llega un mensaje. Por ahora no hay una visita confirmada. No ofrezcas horas ni agendes.",
    };
  }

  /** POST /api/constructora: responder una solicitud o completar antecedentes. */
  async accion(
    actor: string,
    body: Record<string, unknown>,
    dominio: string,
    ahora: Date,
  ): Promise<Record<string, unknown>> {
    const accion = aTexto(body.accion);
    if (accion === "completar")
      return { solicitud: await this.solicitudes().completarAntecedentes(actor, body, ahora) };
    if (accion !== "responder") throw new ErrorDeDatos(`Acción desconocida: ${accion}`);
    const s = await this.solicitudes().responder(actor, body, ahora);
    await this.d.trazador().evento(
      {
        actor: "constructora",
        tipo: "respuesta_constructora",
        reclamo_id: s.reclamo_id,
        resumen: `La constructora ${s.estado === "aceptada" ? "acepta" : s.estado === "declinada" ? "declina" : "pide antecedentes de"} la solicitud ${s.id}`,
        datos: { solicitud_id: s.id, estado: s.estado, motivo: s.historial.at(-1)?.detalle ?? "" },
      },
      ahora,
    );
    await this.tareas().cancelarClave(`sin_respuesta:${s.id}`, "La constructora respondió", ahora);
    if (s.estado === "aceptada")
      return { solicitud: s, agenda: await this.alAceptar(s, dominio, ahora) };
    // Pedir datos o declinar devuelve el caso a postventa con un responsable (sin cerrarlo).
    await this.tareas().programar(
      {
        clave: `postventa:${s.id}`,
        tipo: "seguimiento",
        datos: { solicitud_id: s.id, reclamo_id: s.reclamo_id },
        responsable: "ejecutivo",
        siguiente_paso:
          s.estado === "declinada"
            ? "Revisar el caso declinado y definir otra ruta"
            : "Recabar los antecedentes pedidos y actualizar la solicitud",
        vence: new Date(ahora.getTime() + 24 * 3600_000),
      },
      ahora,
    );
    return { solicitud: s };
  }

  /** Al aceptar: la hora que eligió el residente, la aceptación del técnico y luego la reserva. */
  private async alAceptar(s: Solicitud, dominio: string, ahora: Date): Promise<string> {
    const hora = await horaTrasAceptar(this.d.agenda(), s, ahora);
    if (!hora.ok) {
      await this.solicitudes().anotar(s.id, "sin_hora", hora.motivo, ahora);
      await this.tareas().programar(
        {
          clave: `coordinar:${s.id}`,
          tipo: "seguimiento",
          datos: {
            solicitud_id: s.id,
            reclamo_id: s.reclamo_id,
            alternativa: hora.alternativa?.inicio ?? null,
          },
          responsable: "ejecutivo",
          siguiente_paso: hora.motivo,
          vence: new Date(ahora.getTime() + 4 * 3600_000),
        },
        ahora,
      );
      return hora.motivo;
    }
    const tecnico = this.d.catalogo.equipo.find((t) => t.id === hora.opcion.tecnico_id);
    const reclamo = await this.d.agenda().reclamo(s.reclamo_id);
    if (!tecnico) return "Técnico no encontrado";
    const consulta = await this.d
      .consultas()
      .crear(
        { tecnico, reclamo, inicio: new Date(hora.opcion.inicio), agente: this.d.agente },
        ahora,
      );
    await this.d.trazador().evento(
      {
        actor: "agente_ia",
        tipo: "llamada_subcontratista",
        reclamo_id: s.reclamo_id,
        resumen: `Llama a ${tecnico.nombre} (${tecnico.empresa ?? "subcontratista"}) para la hora que eligió el residente`,
        datos: {
          empresa: tecnico.empresa ?? null,
          tecnico_id: tecnico.id,
          inicio: hora.opcion.inicio,
        },
      },
      ahora,
    );
    await this.solicitudes().anotar(
      s.id,
      "hora_pedida_al_tecnico",
      `Se llama a ${tecnico.nombre} para ${hora.opcion.cuando} (la hora que eligió el residente)`,
      ahora,
    );
    await this.tareas().programar(
      {
        clave: `confirmar:${consulta.id}`,
        tipo: "confirmar_visita",
        datos: {
          solicitud_id: s.id,
          consulta_id: consulta.id,
          reclamo_id: s.reclamo_id,
          tecnico_id: tecnico.id,
          inicio: hora.opcion.inicio,
          dominio,
          desde: ahora.toISOString(),
        },
        responsable: "agente",
        siguiente_paso: `Esperar que ${tecnico.nombre} acepte la hora y guardar la reserva`,
        vence: new Date(ahora.getTime() + REVISAR_MS),
      },
      ahora,
    );
    return `Se pidió a ${tecnico.nombre} la hora que eligió el residente (${hora.opcion.cuando})`;
  }

  /**
   * Con la reserva ya guardada, la confirmación al residente (solo hechos respaldados) sale con
   * los avisos de la reserva. Sin teléfono no se afirma ningún aviso: queda un seguimiento.
   */
  private async confirmarAlResidente(
    reclamoId: string,
    r: RespuestaTool,
    ahora: Date,
  ): Promise<boolean> {
    const reclamo = await this.d.agenda().reclamo(reclamoId);
    if (!reclamo.telefono_contacto) {
      await this.tareas().programar(
        {
          clave: `confirmar_residente:${reclamoId}`,
          tipo: "seguimiento",
          datos: { reclamo_id: reclamoId, visita_id: aTexto(r.visita_id) },
          responsable: "ejecutivo",
          siguiente_paso:
            "Confirmar la visita al residente por un canal verificado (no hay teléfono registrado)",
          vence: new Date(ahora.getTime() + 2 * 3600_000),
        },
        ahora,
      );
      return false;
    }
    // Con teléfono, la confirmación ya salió con los avisos de la reserva (avisosDeRespuesta):
    // un solo mensaje al residente, con la redacción sin promesas.
    return true;
  }

  /** Corre las tareas vencidas (lo llama alarm()). Devuelve cuándo vence la próxima. */
  async correrTareas(ahora: Date): Promise<Date | null> {
    for (const t of await this.tareas().vencidas(ahora, TAREAS_AUTOMATICAS))
      await this.correr(t, ahora);
    return this.tareas().proxima(TAREAS_AUTOMATICAS);
  }

  private async correr(t: Tarea, ahora: Date): Promise<void> {
    const tareas = this.tareas();
    if (t.tipo === "confirmar_visita") {
      const consultaId = aTexto(t.datos.consulta_id);
      const c = await this.d.consultas().consulta(consultaId, ahora);
      const esperando = ahora.getTime() - Date.parse(aTexto(t.datos.desde)) < ESPERA_MAX_MS;
      if (c && !FINALES.includes(c.estado) && esperando) {
        await tareas.reprogramar(
          t.id,
          new Date(ahora.getTime() + REVISAR_MS),
          `El técnico sigue: ${c.estado}`,
          ahora,
        );
        return;
      }
      const r = await this.d.terminar(
        consultaId,
        {
          reclamo_id: t.datos.reclamo_id,
          tecnico_id: t.datos.tecnico_id,
          inicio: t.datos.inicio,
          confirmado_por_cliente: true,
        },
        aTexto(t.datos.dominio),
      );
      const avisado =
        r.ok === true
          ? await this.confirmarAlResidente(aTexto(t.datos.reclamo_id), r, ahora)
          : false;
      const detalle =
        r.ok === true
          ? `Reserva guardada: ${aTexto(r.visita_id)}; ${avisado ? "confirmación al residente en la bandeja" : "sin teléfono registrado: el ejecutivo confirma al residente"}`
          : `No se confirmó: ${aTexto(r.error)}. Seguimiento del ejecutivo`;
      await this.solicitudes().anotar(
        aTexto(t.datos.solicitud_id),
        r.ok === true ? "visita_confirmada" : "sin_confirmar",
        detalle,
        ahora,
      );
      await tareas.terminar(t.id, detalle, ahora);
      if (r.ok !== true)
        await tareas.programar(
          {
            clave: `coordinar:${aTexto(t.datos.solicitud_id)}`,
            tipo: "seguimiento",
            datos: t.datos,
            responsable: "ejecutivo",
            siguiente_paso: detalle,
            vence: new Date(ahora.getTime() + 4 * 3600_000),
          },
          ahora,
        );
      return;
    }
    if (t.tipo === "revisar_solicitud") {
      const vencidas = await this.solicitudes().sinRespuesta(ahora, Number(t.datos.horas) || 24);
      for (const s of vencidas)
        await this.salida().enviarCon(
          {
            para: "ejecutivo",
            canal: "correo",
            destino: "ejecutivo@postventa.example",
            asunto: `Sin respuesta de la constructora: ${s.id}`,
            texto:
              "La solicitud sigue sin respuesta. No cierra el reclamo ni confirma visita: revisar.",
            adjuntos: [],
            reclamo_id: s.reclamo_id,
          },
          { caso: s.incidente_id ?? s.reclamo_id, proyecto: s.proyecto },
          ahora,
        );
      await tareas.terminar(
        t.id,
        vencidas.length ? "Alerta interna enviada" : "Ya había respuesta",
        ahora,
      );
    }
  }
}
