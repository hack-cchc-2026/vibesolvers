// El Durable Object del demo: guarda todo en su storage y conecta el dominio con los datos del
// demo (src/datos/). Cada método es una llamada RPC desde el Worker (src/index.ts).

import { DurableObject } from "cloudflare:workers";
import { ID_PRUEBA, CONSULTA_PRUEBA, RECLAMO_PRUEBA, reclamoDePrueba } from "../datos/demo.ts";
import { Agenda, ErrorDeDatos } from "../dominio/agenda.ts";
import { aplicarCierre, Cierres, ultimosCierres, visitasParaCerrar } from "../dominio/cierre.ts";
import { armarPanel, casoDeReclamo } from "../dominio/panel.ts";
import { Encuestas, eventoEncuesta, registrarEncuesta } from "../dominio/encuesta.ts";
import { DATOS_GARANTIA } from "../datos/garantias.ts";
import { HISTORIAL } from "../datos/historial.ts";
import { CONFIG_PATRONES } from "../datos/patrones.ts";
import { CONFIG_RETENCIONES } from "../datos/retenciones.ts";
import { armarRetenciones, contratoDe, eventoRetencion } from "../dominio/retenciones.ts";
import { armarPatrones, type Patrones } from "../dominio/patrones.ts";
import { Consultas, TODOS } from "../dominio/consultas.ts";
import { Derivaciones, derivarAPersona } from "../dominio/derivaciones.ts";
import {
  avisosDeRespuesta,
  datosDeVisita,
  icsDeVisita,
  ordenDeTrabajo,
  reporteCsv,
} from "../dominio/documentos.ts";
import { LlamadaEnVivo, type Notas, type Resultado } from "../dominio/llamada.ts";
import { llamadaPara, vistaTelefono } from "../dominio/telefono.ts";
import { aTexto, texto } from "../dominio/texto.ts";
import { leerPrecios } from "../dominio/costos.ts";
import { leerIndicadores } from "../dominio/indicadores.ts";
import { estadoDeReclamo, registrarFinDeLlamada } from "../dominio/fin-llamada.ts";
import type { PostLlamada } from "../dominio/postllamada.ts";
import type { Control } from "../dominio/guardian.ts";
import type { Almacen, Catalogo, RespuestaTool } from "../dominio/tipos.ts";
import { CatalogoVivo, importacionesDe } from "./catalogo-vivo.ts";
import { accionD1, AREAS_D1, leerD1 } from "./d1.ts";
import { llamadaDeEjemplo, visitaDelGuion } from "./guion-prueba.ts";
import { respaldo, salud } from "./mantenimiento.ts";
import { Trazador } from "../dominio/trazador.ts";
import { ErrorDePermiso, exigirPermiso, Gobernanza } from "../dominio/gobernanza.ts";
import {
  ejecutarTool,
  errorParaAgente,
  iniciarConfirmacion,
  permisoDeTool,
  registrarRespuestaTecnico,
  terminarConHistorial,
} from "../dominio/tools.ts";
import {
  abrirConversacion,
  anotarValidacion,
  type EntornoChat,
  escribirMensaje,
  mandarFicha,
  recibirFoto,
} from "../dominio/chat-flujo.ts";
import type { ValidacionFoto } from "../dominio/vision.ts";
import { recibirEntrante, type Entrante } from "../dominio/mensajeria-entrante.ts";
import { avisosAlChat, contactosDelChat, entornoChat, visitasDe } from "./chat-do.ts";
import { nombreAgente } from "./entorno.ts";
import { configTwilio, proveedorTwilio } from "./twilio.ts";
import { Coordinador, TAREAS_AUTOMATICAS } from "./coordinador.ts";
import { Guardia } from "./guardia.ts";
import { correrEscenario, ESCENARIOS_GUARDIAN } from "./escenarios-guardian.ts";
import { Incidencias, TAREAS_INCIDENTES } from "./incidencias.ts";
import type { Importaciones } from "../dominio/importacion.ts";
import { firmarAvisos, resumenAcceso } from "./acceso.ts";
import { accionProactivo, vistaProactivo } from "./proactivo.ts";
import type { EscenarioClima } from "../datos/proactivo.ts";
import {
  accionGobernanza,
  citasDeTool,
  conPermisos,
  reglasDe,
  salidaDe,
  vistaGobernanza,
  type ResultadoAccion,
} from "./operacion.ts";

/** Las partidas que puede elegir quien cierra una visita: las del catálogo de garantías. */
const PARTIDAS = DATOS_GARANTIA.partidas.map(({ id, nombre }) => ({ id, nombre }));

/**
 * AgendaDO es el único dueño del estado operativo.
 * El estado operativo es: reclamos, visitas, llamadas, traza, bandeja y gobernanza.
 * Hay una sola instancia (idFromName("demo") en src/index.ts).
 * Motivo: todas las acciones pasan por un solo objeto y un solo almacén; así no se pisan.
 * Atención: D1 guarda solo edificios, departamentos y permisos. AgendaDO los lee y los escribe.
 */
export class AgendaDO extends DurableObject<Env> {
  /** El catálogo del demo o el importado (src/transporte/catalogo-vivo.ts). */
  private readonly vivo = new CatalogoVivo(() => leerD1(this.env.DB));

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(() => this.vivo.refrescar(this.almacen()));
  }

  private catalogo(): Catalogo {
    return this.vivo.catalogo;
  }

  private importaciones(): Importaciones {
    return importacionesDe(this.almacen());
  }

  async catalogoVigente() {
    return this.vivo.vigente(this.almacen());
  }

  /** /salud: responde sin datos de nadie, para un monitor externo. */
  async salud() {
    const { origen } = await this.vivo.vigente(this.almacen());
    return salud(this.almacen(), origen, await this.ctx.storage.getAlarm(), new Date());
  }

  /** GET /api/respaldo: todo el almacenamiento en JSON, solo para la jefatura. */
  async respaldo(actor: string) {
    return respaldo(actor, await this.ctx.storage.list(), new Date());
  }

  private almacen(): Almacen {
    const storage = this.ctx.storage;
    return {
      get: (clave) => storage.get(clave),
      put: (clave, valor) => storage.put(clave, valor),
      // Varias claves en un solo put: el Durable Object lo escribe atómicamente.
      guardar: (entradas) => storage.put(entradas),
    };
  }

  /** Con `patrones`, el agente y la ficha del técnico usan la memoria de patrones del historial. */
  private agenda(patrones?: Patrones): Agenda {
    return new Agenda(
      this.almacen(),
      patrones ? { ...this.catalogo(), patrones } : this.catalogo(),
      {
        ocupadosDeAntes: this.env.OCUPADOS_DE_ANTES === "true",
        // Justo antes de coordinar: un recurso de la constructora solo con la solicitud aceptada.
        autorizar: (reclamo, tecnico) => this.coordinador().autorizar(reclamo.id, tecnico),
      },
    );
  }

  /** El filtro, la bandeja de la constructora y las tareas programadas (src/transporte/coordinador.ts). */
  private coordinador(): Coordinador {
    return new Coordinador({
      almacen: this.almacen(),
      catalogo: this.catalogo(),
      agenda: () => this.agenda(),
      consultas: () => this.consultas(),
      trazador: () => this.trazador(),
      agente: nombreAgente(this.env),
      terminar: (id, body, dominio) => this.terminarConfirmacion(id, body, dominio),
      salida: () => this.bandeja(),
      incidente: (reclamo, filtro, ahora) => this.incidencias().alRegistrar(reclamo, filtro, ahora),
    });
  }

  /** Incidentes de filtración y gas, contactos preventivos y alertas (src/transporte/incidencias.ts). */
  private incidencias(): Incidencias {
    return new Incidencias({
      almacen: this.almacen(),
      catalogo: this.catalogo(),
      agenda: () => this.agenda(),
      trazador: () => this.trazador(),
      coordinador: () => this.coordinador(),
      registrar: (body) => this.tool("/tools/registrar-reclamo", body),
      buscar: (body) => this.tool("/tools/buscar-disponibilidad", body),
      empresa: this.env.NOMBRE_INMOBILIARIA,
      salida: () => this.bandeja(),
    });
  }

  /** Lo que muestra /incidentes. */
  async vistaIncidentes() {
    const c = this.coordinador();
    return {
      gobernanza: await new Gobernanza(this.almacen()).estado(),
      incidentes: await (await this.incidencias().incidentes()).lista(),
      solicitudes: await c.solicitudes().lista(),
      tareas: await c.tareas().lista(),
      bandeja: await this.bandeja().lista(),
    };
  }

  /** Lo que muestra /activacion: requisitos evaluados e importaciones por CSV. */
  async vistaActivacion() {
    return this.vivo.vistaActivacion(this.almacen(), resumenAcceso(this.env), this.proveedor());
  }

  /** /proactivo: clima y mudanza a la hora del reloj de prueba. */
  async vistaProactivo(reloj: string, escenario: EscenarioClima) {
    return {
      gobernanza: await new Gobernanza(this.almacen()).estado(),
      vista: await vistaProactivo(
        this.almacen(),
        new Date(reloj),
        escenario,
        this.env.NOMBRE_INMOBILIARIA,
      ),
      tareas: await this.coordinador().tareas().lista(),
    };
  }

  /** POST /api/reiniciar: solo en modo demo (con datos reales, el reinicio queda deshabilitado). */
  async reiniciarDemo(): Promise<boolean> {
    if ((await new Gobernanza(this.almacen()).estado()).modo !== "demo") return false;
    await this.reiniciar();
    return true;
  }

  /** La próxima tarea automática (coordinación o incidentes), para la alarma. */
  private async proximaTarea(): Promise<Date | null> {
    const fechas = [
      await this.coordinador().tareas().proxima(TAREAS_AUTOMATICAS),
      await this.coordinador().tareas().proxima(TAREAS_INCIDENTES),
      await this.bandeja().proximaPendiente(new Date()),
    ].filter((f): f is Date => f !== null);
    return fechas.length ? new Date(Math.min(...fechas.map((f) => f.getTime()))) : null;
  }

  /** Deja la alarma del Durable Object en la próxima tarea automática o salida programada. */
  private async programarAlarma(proxima: Date | null): Promise<void> {
    if (proxima) await this.ctx.storage.setAlarm(Math.max(proxima.getTime(), Date.now() + 500));
  }

  /** Lo que muestra /constructora. */
  async vistaConstructora() {
    const c = this.coordinador();
    return {
      gobernanza: await new Gobernanza(this.almacen()).estado(),
      solicitudes: await c.solicitudes().lista(),
      tareas: await c.tareas().lista(),
    };
  }

  private llamada(): LlamadaEnVivo {
    return new LlamadaEnVivo(this.almacen());
  }

  private cierres(): Cierres {
    return new Cierres(this.almacen());
  }

  /** Lo que muestra /cierre: las visitas por cerrar y las ya cerradas, con su auditoría. */
  async vistaCierres() {
    const e = await this.agenda().estado(new Date());
    return {
      equipo: this.catalogo().equipo,
      partidas: PARTIDAS,
      filas: visitasParaCerrar(e.reclamos, e.visitas, await this.cierres().lista()),
    };
  }

  private encuestas(): Encuestas {
    return new Encuestas(this.almacen());
  }

  /** El id propio de una conversación (sigue el alias del id de ElevenLabs) y su reclamo. */
  private async conversacionYReclamo(id: string) {
    const traza = this.trazador().traza;
    const conversacion = id ? await traza.propia(id) : null;
    return {
      conversacion,
      reclamo: conversacion ? await traza.reclamoDeConversacion(conversacion) : null,
    };
  }

  /** /tools/registrar-encuesta: el agente registra la nota del 1 al 7 que dio el cliente. */
  async registrarEncuesta(body: Record<string, unknown>): Promise<RespuestaTool> {
    const ahora = new Date();
    // Sin conversation_id, la llamada se adivina solo si hay una en curso. Con varias, la nota
    // queda sin llamada antes que en la llamada de otra persona.
    const enCurso = (await this.llamada().todas()).filter((l) => l.estado !== "terminada");
    const unica = enCurso.length === 1 ? enCurso[0] : undefined;
    const id = texto(body.conversation_id, 100) || (unica?.id ?? "");
    const donde = await this.conversacionYReclamo(id);
    const r = await registrarEncuesta(this.encuestas(), body, ahora, donde);
    const guardada = donde.conversacion ? await this.encuestas().de(donde.conversacion) : null;
    if (r.registrada === true && guardada)
      await this.trazador().traza.registrar(eventoEncuesta(guardada), ahora);
    return r;
  }

  /** /llamada al colgar: si la nota no quedó por voz, la persona la marca con los botones 1–7. */
  async encuestaPagina(body: Record<string, unknown>) {
    const ahora = new Date();
    const donde = await this.conversacionYReclamo(texto(body.llamada_id, 100));
    if (!donde.conversacion) return { ok: false as const, error: "Falta llamada_id" };
    const r = await this.encuestas().guardar(
      {
        conversacion_id: donde.conversacion,
        reclamo_id: donde.reclamo,
        nota: body.nota,
        comentario: body.comentario,
        canal: "pagina",
      },
      ahora,
    );
    if (!r) return { ok: false as const, error: "La nota debe ser un entero del 1 al 7" };
    await this.trazador().traza.registrar(eventoEncuesta(r.encuesta), ahora);
    return { ok: true as const, encuesta: r.encuesta };
  }

  /** La encuesta de una llamada de /llamada, si ya la tiene (por voz o por la página). */
  async encuestaDe(llamadaId: string) {
    const { conversacion } = await this.conversacionYReclamo(llamadaId);
    return { encuesta: conversacion ? await this.encuestas().de(conversacion) : null };
  }

  /** Los reclamos en vivo como casos del panel (con lo corregido en su cierre y su unidad). */
  private async casosEnVivo() {
    const { reclamos } = await this.agenda().estado(new Date());
    const cierres = await this.cierres().lista();
    const ultimos = ultimosCierres(cierres);
    const encuestas = await this.encuestas().lista();
    const nota = (id: string) => encuestas.findLast((e) => e.reclamo_id === id)?.nota ?? null;
    const enVivo = reclamos.map((r) => ({
      ...casoDeReclamo(r, ultimos.get(r.id), DATOS_GARANTIA, nota(r.id)),
      unidad: r.unidad,
    }));
    const sueltas = encuestas.filter((e) => !e.reclamo_id).map((e) => e.nota);
    return { enVivo, sueltas, cierres };
  }

  /** La memoria de patrones: el historial del demo más los reclamos en vivo y sus cierres. */
  async patrones(): Promise<Patrones> {
    const { enVivo } = await this.casosEnVivo();
    return armarPatrones([...HISTORIAL, ...enVivo], CONFIG_PATRONES, new Date());
  }

  /** Lo que muestra /panel: el historial del demo más los reclamos en vivo, con sus cierres. */
  async panel() {
    const { enVivo, sueltas, cierres } = await this.casosEnVivo();
    const ahora = new Date();
    const { reclamos } = await this.agenda().estado(ahora);
    const eventos = await this.trazador().traza.todos();
    return {
      indicadores: await leerIndicadores(this.almacen(), eventos, reclamos, ahora),
      panel: armarPanel([...HISTORIAL, ...enVivo], enVivo.length, sueltas),
      cierres: [...cierres].reverse().slice(0, 8),
      patrones: armarPatrones([...HISTORIAL, ...enVivo], CONFIG_PATRONES, new Date()),
      retenciones: armarRetenciones([...HISTORIAL, ...enVivo], CONFIG_RETENCIONES, new Date()),
    };
  }

  /** /api/cierre: quien fue a la visita confirma o corrige lo que dijo el agente. */
  async cerrarVisita(actor: string, body: Record<string, unknown>) {
    const ahora = new Date();
    const agenda = this.agenda();
    try {
      exigirPermiso(actor, "cerrar_visita");
      const reclamo = await agenda.reclamo(body.reclamo_id);
      const { visitas } = await agenda.estado(ahora);
      const visita = visitas.find((v) => v.reclamo_id === reclamo.id) ?? null;
      const cierre = await this.cierres().registrar(reclamo, visita, body, ahora, PARTIDAS);
      await this.trazador().cierre(cierre, ahora);
      // El cierre puede mover la decisión de retención del subcontrato: queda en la traza.
      const { retenciones, enVivo } = await this.retenciones(ahora);
      const caso = enVivo.find((c) => c.id === reclamo.id);
      const contrato = caso && contratoDe(retenciones, caso);
      if (contrato) await this.trazador().evento(eventoRetencion(contrato, reclamo.id), ahora);
      return { ok: true as const, cierre };
    } catch (e) {
      if (e instanceof ErrorDePermiso)
        return { ok: false as const, permiso: true as const, error: e.message };
      if (e instanceof ErrorDeDatos) return { ok: false as const, error: e.message };
      throw e;
    }
  }

  private consultas(patrones?: Patrones): Consultas {
    return new Consultas(
      this.almacen(),
      patrones ? { ...this.catalogo(), patrones } : this.catalogo(),
    );
  }

  /** La traza (src/dominio/traza.ts): quién decidió qué, qué regla, qué lo disparó y cuánto costó. */
  private guardia(): Guardia {
    return new Guardia({
      almacen: this.almacen(),
      trazador: () => this.trazador(),
      precios: leerPrecios(this.env.PRECIOS),
    });
  }

  /** El guardián de la conversación antes de cada tool del cliente (topes sin IA). */
  async guardianAntes(ruta: string, body: Record<string, unknown>) {
    return this.guardia().antes(ruta, body, new Date());
  }

  /** Y después: cuenta errores y avisos nuevos, y agrega la advertencia que corresponda. */
  async guardianDespues(
    ruta: string,
    body: Record<string, unknown>,
    r: RespuestaTool,
    fallaTecnica: boolean,
    previo: Control | null,
  ) {
    return this.guardia().despues(ruta, body, r, fallaTecnica, previo, new Date());
  }

  /** La tool cerrar_llamada: el motivo del fin queda en la traza; el reclamo sigue su curso. */
  async cerrarLlamada(body: Record<string, unknown>) {
    return this.guardia().cerrar(body, new Date());
  }

  /** Lo que muestra /conversaciones: topes, conversaciones con sus decisiones y escenarios. */
  async vistaConversaciones() {
    return {
      gobernanza: await new Gobernanza(this.almacen()).estado(),
      guardia: await this.guardia().vista(new Date()),
      tareas: await this.coordinador().tareas().lista(),
      escenarios: Object.entries(ESCENARIOS_GUARDIAN).map(([clave, e]) => ({
        clave,
        nombre: e.nombre,
        explica: e.explica,
      })),
    };
  }

  private trazador(): Trazador {
    return new Trazador(this.almacen(), leerPrecios(this.env.PRECIOS), {
      agenteTecnico: this.env.TECNICO_AGENT_ID,
      versionAgente: this.env.AGENT_ID ? `agente ${this.env.AGENT_ID}` : "sin AGENT_ID",
      reglasDeTool: (ruta, ahora) => citasDeTool(this.almacen(), ruta, ahora),
    });
  }

  /** agendar_visita, primer paso: valida y llama al técnico. */
  async iniciarConfirmacion(body: Record<string, unknown>) {
    const r = await iniciarConfirmacion(
      this.agenda(),
      this.consultas(await this.patrones()),
      body,
      new Date(),
      nombreAgente(this.env),
    );
    const reintento = await this.trazador().consulta(body, r, new Date());
    // Si va un subcontratista, en la traza queda que se llamó a esa empresa por la garantía de su partida.
    if (r.ok && r.consulta.empresa && !reintento)
      await this.trazador().evento(
        {
          actor: "agente_ia",
          tipo: "llamada_subcontratista",
          reclamo_id: r.consulta.reclamo_id,
          resumen: `Llama a ${r.consulta.empresa}, responsable de la partida en garantía, para confirmar la visita`,
          datos: {
            empresa: r.consulta.empresa,
            tecnico_id: r.consulta.tecnico_id,
            inicio: r.consulta.inicio,
          },
        },
        new Date(),
      );
    // Si la ficha lleva un antecedente del edificio, queda en la traza qué regla lo puso.
    const antecedente = r.ok ? r.consulta.antecedente : null;
    if (r.ok && antecedente)
      await this.trazador().evento(
        {
          actor: "regla",
          tipo: "regla_aplicada",
          reclamo_id: r.consulta.reclamo_id,
          regla: antecedente.regla,
          resumen: `La ficha del técnico lleva un antecedente de la memoria de patrones: «${antecedente.frase}»`,
          datos: { uso: "ficha_tecnico", tecnico_id: r.consulta.tecnico_id },
        },
        new Date(),
      );
    return r;
  }

  async consulta(id: string) {
    return this.consultas().consulta(id, new Date());
  }

  /** agendar_visita, segundo paso: con lo que respondió el técnico, agenda o explica. */
  async terminarConfirmacion(
    id: string,
    body: Record<string, unknown>,
    dominio = "postventa.example",
  ): Promise<RespuestaTool> {
    const ahora = new Date();
    // Con el historial del reclamo: ofrece a otro del equipo o escala a la jefatura.
    const fin = await terminarConHistorial(this.agenda(), this.consultas(), id, body, ahora);
    if (!fin)
      return errorParaAgente("No existe esa llamada al técnico. Busca disponibilidad de nuevo.");
    await this.trazador().respuesta(fin.consulta, body, fin.respuesta, ahora);
    // Avisos al cliente, al técnico o a la jefatura. Si fallan, la visita ya quedó: no se rompe la tool.
    const avisados = await this.avisar(fin.respuesta, dominio).then(
      () => true,
      () => false,
    );
    return avisados ? fin.respuesta : { ...fin.respuesta, avisos_pendientes: true };
  }

  /** Twilio si está configurado (TWILIO_*); null si no: lo del piloto va a la cola manual. */
  private proveedor() {
    const config = configTwilio(this.env);
    return config ? proveedorTwilio(config) : null;
  }

  /** La bandeja con la revalidación de modo, pausa y piloto antes de cada envío. */
  private bandeja() {
    return salidaDe(
      this.almacen(),
      this.proveedor(),
      avisosAlChat(() => this.chat()),
    );
  }

  /** /gobernanza: modo, pausas, reglas versionadas, permisos y la bandeja con el estado de cada salida. */
  async vistaGobernanza() {
    return {
      ...(await vistaGobernanza(this.almacen(), new Date(), this.proveedor())),
      proyectos: await this.vivo.edificios(this.almacen()),
      edificios: await leerD1(this.env.DB),
    };
  }

  /** POST /api/<área>: cada acción revisa el permiso del actor en el servidor. */
  async accion(
    area: string,
    actor: string,
    body: Record<string, unknown>,
    dominio = "postventa.example",
  ): Promise<ResultadoAccion> {
    const r = await this.accionEn(area, actor, body, dominio);
    // Un cambio de modo o una importación cambia el catálogo con que trabaja el agente.
    if (["gobernanza", "activacion", ...AREAS_D1].includes(area))
      await this.vivo.refrescar(this.almacen());
    return r;
  }

  private async accionEn(
    area: string,
    actor: string,
    body: Record<string, unknown>,
    dominio: string,
  ): Promise<ResultadoAccion> {
    const ahora = new Date();
    if (area === "gobernanza") {
      const chat = avisosAlChat(() => this.chat());
      const r = await accionGobernanza(this.almacen(), actor, body, ahora, this.proveedor(), chat);
      await this.programarAlarma(await this.proximaTarea());
      return r;
    }
    if (area === "constructora") {
      const c = this.coordinador();
      const r = await conPermisos(() => c.accion(actor, body, dominio, ahora));
      await this.programarAlarma(await this.proximaTarea());
      return r;
    }
    if (AREAS_D1.includes(area)) return accionD1(area, this.env, this.almacen(), actor, body);
    if (area === "proactivo")
      return accionProactivo(this.almacen(), actor, body, this.env.NOMBRE_INMOBILIARIA);
    if (area === "activacion")
      return conPermisos(async () => ({
        intento: await this.importaciones().importar(actor, body, ahora),
      }));
    if (area === "conversaciones") {
      // Los escenarios escriben en la traza y las tareas: solo en modo demo.
      if ((await new Gobernanza(this.almacen()).estado()).modo !== "demo")
        return { ok: false, error: "Los escenarios solo corren en modo demo", status: 403 };
      const r = await correrEscenario(this.guardia(), aTexto(body.escenario), ahora);
      return r ? { ok: true, ...r } : { ok: false, error: "Escenario desconocido", status: 400 };
    }
    if (area === "incidentes") {
      const r = await conPermisos(() => this.incidencias().accion(actor, body, ahora));
      await this.programarAlarma(await this.proximaTarea());
      return r;
    }
    return { ok: false, error: `Área desconocida: ${area}`, status: 400 };
  }

  /** Las salidas programadas que vencieron se revalidan (modo, pausa) y salen o siguen retenidas. */
  override async alarm(): Promise<void> {
    await this.bandeja().procesarPendientes(new Date());
    await this.coordinador().correrTareas(new Date());
    await this.incidencias().correrTareas(new Date());
    await this.programarAlarma(await this.proximaTarea());
  }

  /** Lo que sale a cada actor tras agendar o escalar; en el demo queda en la bandeja. */
  private async avisar(respuesta: RespuestaTool, dominio: string): Promise<void> {
    const ahora = new Date();
    const estado = await this.agenda().estado(ahora);
    const opciones = {
      inmobiliaria: this.env.NOMBRE_INMOBILIARIA,
      dominio,
      // El correo sale del catálogo vigente: en demo, el equipo inventado; si no, el importado.
      destino: (tecnicoId: string) =>
        this.catalogo().equipo.find((t) => t.id === tecnicoId)?.correo ?? "",
    };
    // Cada aviso se revalida (modo, pausa, piloto) justo antes de salir; en el demo queda en la bandeja.
    // Con Twilio configurado y todo autorizado, el SMS o WhatsApp sale de verdad (docs/mensajeria.md).
    const salida = this.bandeja();
    const avisos = avisosDeRespuesta(respuesta, estado, this.catalogo(), opciones, ahora);
    // Con ENLACES_SECRET, la orden del correo va firmada (el subcontratista no tiene cuenta).
    for (const m of await firmarAvisos(avisos, this.env, ahora)) {
      const proyecto = estado.reclamos.find((r) => r.id === m.reclamo_id)?.proyecto ?? null;
      await salida.enviarCon(m, { caso: m.reclamo_id, proyecto }, ahora);
    }
    // Un reintento del proveedor queda pendiente: la alarma lo revalida a su hora.
    await this.programarAlarma(await this.proximaTarea());
  }

  /** La orden de trabajo y la invitación .ics de una visita; null si no existe. */
  async documentosVisita(visitaId: string, dominio: string) {
    const ahora = new Date();
    const estado = await this.agenda().estado(ahora);
    const d = datosDeVisita(visitaId, estado, this.catalogo(), this.env.NOMBRE_INMOBILIARIA);
    return d ? { orden: ordenDeTrabajo(d, ahora), ics: icsDeVisita(d, ahora, dominio) } : null;
  }

  /** El reporte para la constructora, en CSV y sin datos personales. */
  /** Las retenciones con el historial más los reclamos en vivo y sus cierres. */
  private async retenciones(ahora: Date) {
    const { enVivo } = await this.casosEnVivo();
    return {
      retenciones: armarRetenciones([...HISTORIAL, ...enVivo], CONFIG_RETENCIONES, ahora),
      enVivo,
    };
  }

  async reporte(): Promise<string> {
    const { reclamos, visitas, contactos } = await this.estado();
    const { retenciones, enVivo } = await this.retenciones(new Date());
    return reporteCsv(reclamos, visitas, contactos, this.catalogo().equipo, (id) => {
      const caso = enVivo.find((c) => c.id === id);
      const contrato = caso && contratoDe(retenciones, caso);
      return contrato
        ? {
            subcontratista: contrato.subcontratista,
            texto: contrato.decision.texto,
            retener: contrato.decision.retener,
            cobrar: contrato.decision.cobrar,
          }
        : null;
    });
  }

  /** Lo que se habría enviado a cada actor (el demo no manda nada). */
  async bandejaSalida() {
    return this.bandeja().lista();
  }

  /** Lo que ve /tecnico: la última llamada para ese técnico (o para cualquiera, con «todos»). */
  /**
   * «todos» o alguien del equipo vigente.
   * Motivo: el equipo sale del catálogo vigente (demo o importado), no de los datos del demo.
   */
  async tecnicoConocido(quien: string): Promise<boolean> {
    await this.vivo.refrescar(this.almacen());
    return quien === TODOS || this.catalogo().equipo.some((t) => t.id === quien);
  }

  async telefono(quien: string) {
    const ahora = new Date();
    await this.consultas().enLinea(quien, ahora);
    const consulta = llamadaPara(await this.consultas().lista(ahora), quien);
    const reclamo = !consulta
      ? undefined
      : consulta.reclamo_id === ID_PRUEBA
        ? reclamoDePrueba(ahora)
        : (await this.agenda().estado(ahora)).reclamos.find((r) => r.id === consulta.reclamo_id);
    return vistaTelefono(ahora, consulta, reclamo, this.catalogo().direcciones);
  }

  /** Botón «Llamada de prueba» de /tecnico (ver llamadaDeEjemplo en guion-prueba.ts). */
  async llamadaDePrueba(quien: string, agente: string) {
    return llamadaDeEjemplo(this.consultas(), this.catalogo().equipo, quien, agente, new Date());
  }

  /** Lo que hace el técnico con los botones de /tecnico (contestar, rechazar, puedo…). */
  async responderConsulta(id: string, accion: string) {
    try {
      return {
        ok: true as const,
        consulta: await this.consultas().responder(id, accion, new Date()),
      };
    } catch (e) {
      if (e instanceof ErrorDePermiso) return { ok: false as const, error: e.message };
      throw e;
    }
  }

  /** /tools/responder-consulta: el agente del técnico registra lo que él respondió. */
  async registrarRespuestaTecnico(body: Record<string, unknown>) {
    const r = await registrarRespuestaTecnico(this.consultas(), body, new Date());
    const consulta = await this.consultas().consulta(aTexto(body.consulta_id), new Date());
    await this.trazador().respuestaTecnico(consulta, body, new Date());
    return r;
  }

  async mensajeConsulta(id: string, fuente: unknown, texto: unknown) {
    return this.consultas().mensaje(id, fuente, texto, new Date());
  }

  /** Modo prueba de /llamada: el cliente del guion pide un día y una hora (VISITA_DEL_GUION). */
  async simularVisita(llamadaId: string) {
    const actual = await this.llamada().deId(llamadaId);
    if (!actual?.prueba) return { ok: false as const, error: "Solo en llamadas de prueba" };
    const ahora = new Date();
    const agenda = this.agenda();
    // El reclamo de esta llamada, no el último del sistema: puede haber varias llamadas a la vez.
    const { reclamo } = await this.conversacionYReclamo(llamadaId);
    if (!reclamo) return { ok: false as const, error: "Esta llamada no tiene reclamo" };
    const deps = { agenda, tool: (r: string, b: Record<string, unknown>) => this.tool(r, b) };
    const v = await visitaDelGuion(deps, reclamo, llamadaId, ahora);
    if (v.tipo === "pendiente") return { ok: true as const, pendiente: true as const };
    if (v.tipo === "sin_horas") return { ok: false as const, error: "Sin horas" };
    const body = v.body;
    const r = await this.iniciarConfirmacion(body);
    return r.ok ? { ok: true as const, pendiente: false as const, consulta: r.consulta, body } : r;
  }

  /** /tools/derivar-persona: registra una solicitud de devolución de llamada de una persona de postventa (seguimiento interno, sin plazo prometido). */
  async derivar(body: Record<string, unknown>): Promise<RespuestaTool> {
    const inicio = new Date();
    const r = await derivarAPersona(new Derivaciones(this.almacen()), body, new Date());
    const fin = new Date();
    await this.trazador().tool("/tools/derivar-persona", body, r, fin, { inicio, fin });
    return r;
  }

  async tool(ruta: string, body: Record<string, unknown>): Promise<RespuestaTool> {
    // Inicio y fin reales alrededor de la tool: la traza guarda la duración de cada intento.
    const inicio = new Date();
    // La tabla de permisos va primero: sin permiso no se anota ni la preferencia de hora.
    // Con una solicitud a la constructora sin aceptar, buscar horas solo anota la preferencia.
    const corte =
      permisoDeTool(ruta) ??
      (ruta === "/tools/buscar-disponibilidad"
        ? await this.coordinador().preferenciaSiFalta(body, new Date())
        : null);
    if (corte) {
      const fin = new Date();
      await this.trazador().tool(ruta, body, corte, fin, { inicio, fin });
      return corte;
    }
    // Al registrar, el agente puede avisar de un foco en el edificio (memoria de patrones).
    const patrones = ruta === "/tools/registrar-reclamo" ? await this.patrones() : undefined;
    const ejecutada = await ejecutarTool(ruta, this.agenda(patrones), body, new Date());
    // Después de registrar: el filtro (tres decisiones) y, si corresponde, la solicitud.
    const r =
      ruta === "/tools/registrar-reclamo"
        ? await this.coordinador().despuesDeRegistrar(ejecutada, body, new Date())
        : ejecutada;
    const fin = new Date();
    // Un incidente de gas deja el plazo de acuse: la alarma lo revisa.
    if (r.emergencia === true) await this.programarAlarma(await this.proximaTarea());
    await this.trazador().tool(ruta, body, r, fin, { inicio, fin });
    await this.trazador().focoAvisado(r, new Date());
    return r;
  }

  /** /api/agente: lo que mueve la flecha del agente en las páginas de operación. */
  async pasosAgente(desde: string | null) {
    return this.trazador().pasos(desde);
  }

  /** /traza y /api/traza: la línea de tiempo de un reclamo (o del último) y sus costos. */
  async traza(reclamoId: string | null) {
    return this.trazador().vista(reclamoId);
  }

  /** El webhook post-llamada (ya verificado): costos, motivo de término y lo pendiente. */
  async postLlamada(datos: PostLlamada) {
    const ahora = new Date();
    return registrarFinDeLlamada(
      this.trazador(),
      this.coordinador().tareas(),
      datos,
      {
        reclamoDeConsulta: async (id) =>
          (await this.consultas().consulta(id, ahora))?.reclamo_id ?? null,
        estadoReclamo: (id) =>
          estadoDeReclamo(this.agenda(), new Derivaciones(this.almacen()), id, ahora),
      },
      ahora,
    );
  }

  async estado() {
    const ahora = new Date();
    const consultas = (await this.consultas().lista(ahora)).slice(-5);
    const estado = await this.agenda().estado(ahora);
    const cierres = ultimosCierres(await this.cierres().lista());
    const encuestas = await this.encuestas().lista();
    return {
      ...estado,
      // Lo corregido al cerrar la visita manda sobre lo que dijo el agente.
      reclamos: estado.reclamos.map((r) => ({
        ...aplicarCierre(r, cierres.get(r.id)),
        encuesta: encuestas.findLast((e) => e.reclamo_id === r.id)?.nota ?? null,
      })),
      derivaciones: await new Derivaciones(this.almacen()).lista(),
      llamada: await this.llamada().actual(),
      // Cada llamada lleva su reclamo, sacado de la traza por su id.
      // Motivo: varias llamadas a la vez no se mezclan.
      llamadas: await Promise.all(
        (await this.llamada().todas()).map(async (l) => ({
          ...l,
          reclamo_id: (await this.conversacionYReclamo(l.id)).reclamo,
        })),
      ),
      consultas,
    };
  }

  async eventoLlamada(body: Record<string, unknown>): Promise<Resultado> {
    const ahora = new Date();
    // En modo prueba no hay agente que llame a las tools: el celular avisa cuándo
    // registraría el reclamo y se hace aquí con datos fijos (la visita: simularVisita).
    if (body.tipo === "simular_reclamo") {
      const actual = await this.llamada().deId(texto(body.llamada_id, 64));
      if (!actual?.prueba) return { ok: false, error: "Solo en llamadas de prueba" };
      // Como el agente: antes de registrar, busca en el manual lo que contó el cliente.
      // Manda el id de la llamada como conversation_id, igual que ElevenLabs.
      // Motivo: la traza une cada prueba a su reclamo y varias pruebas a la vez no se mezclan.
      const conversation_id = actual.id;
      await this.tool("/tools/consultar-manual", { ...CONSULTA_PRUEBA, conversation_id });
      await this.tool("/tools/registrar-reclamo", { ...RECLAMO_PRUEBA, conversation_id });
      return { ok: true, llamada: actual, extraer: false };
    }
    // /llamada avisa el id que ElevenLabs le dio a la conversación (para el webhook post-llamada).
    if (body.tipo === "conversacion") {
      const actual = await this.llamada().deId(texto(body.llamada_id, 64));
      if (!actual) return { ok: false, error: "No es una llamada en curso" };
      await this.trazador().llamada(body, ahora);
      return { ok: true, llamada: actual, extraer: false };
    }
    const r = await this.llamada().evento(body, ahora);
    if (r.ok) await this.trazador().llamada(body, ahora);
    return r;
  }

  async guardarNotas(id: string, basadoEn: number, notas: Notas): Promise<boolean> {
    const antes = (await this.llamada().deId(id))?.notas ?? {};
    const guardadas = await this.llamada().guardarNotas(id, basadoEn, notas);
    await this.trazador().notas(id, basadoEn, antes, guardadas ? notas : {}, new Date());
    return guardadas;
  }

  async notasFallaron(id: string): Promise<void> {
    await this.llamada().notasFallaron(id, new Date());
  }

  // --- Chat estilo WhatsApp (src/dominio/chat*.ts, src/transporte/chat-do.ts) ---------------

  private chat(): EntornoChat {
    return entornoChat(
      this.almacen(),
      this.env.NOMBRE_INMOBILIARIA,
      () => this.agenda().estado(new Date()),
      (e) => this.trazador().evento(e, new Date()),
      () => this.catalogo().equipo,
    );
  }

  /** La lista de /chat: los contactos (clientes, equipo, constructora) con su conversación. */
  async chatContactos() {
    const estado = await this.agenda().estado(new Date());
    return contactosDelChat(estado, await this.chat().chats.lista(), this.catalogo().equipo);
  }

  async chatAbrir(id: string) {
    return abrirConversacion(this.chat(), id, new Date());
  }

  async chatMensaje(body: Record<string, unknown>) {
    return escribirMensaje(this.chat(), body, new Date());
  }

  /** Un SMS o WhatsApp entrante (firma ya verificada): al chat del reclamo o tarea del ejecutivo. */
  async mensajeEntrante(m: Entrante) {
    const almacen = this.almacen();
    const reclamos = async () => (await this.agenda().estado(new Date())).reclamos;
    return recibirEntrante({ almacen, chat: this.chat(), reclamos }, m, new Date());
  }

  /** `proveedor`: el de visión si hay uno (reserva cupo del tope diario); null si no. */
  async chatFoto(body: Record<string, unknown>, proveedor: string | null) {
    return recibirFoto(this.chat(), body, new Date(), proveedor);
  }

  async chatValidacion(conversacion: string, mensajeId: string, v: ValidacionFoto) {
    return anotarValidacion(this.chat(), conversacion, mensajeId, v, new Date());
  }

  async chatFotoDatos(id: string) {
    return this.chat().chats.foto(id);
  }

  /** Las visitas de la persona de esa conversación, para mandarle la ficha. */
  async chatVisitas(tecnicoId: string) {
    return visitasDe(await this.agenda().estado(new Date()), tecnicoId);
  }

  async chatFicha(conversacion: string, visitaId: string) {
    const { visitas } = await this.agenda().estado(new Date());
    const visita = visitas.find((v) => v.id === visitaId) ?? null;
    return mandarFicha(this.chat(), conversacion, visita, new Date());
  }

  async reiniciar(): Promise<void> {
    await this.chat().chats.reiniciar();
    await this.agenda().reiniciar();
    await this.llamada().reiniciar();
    await this.consultas().reiniciar();
    await this.cierres().reiniciar();
    await this.encuestas().reiniciar();
    await this.trazador().traza.reiniciar();
    await new Derivaciones(this.almacen()).reiniciar();
    await this.bandeja().reiniciar();
    await new Gobernanza(this.almacen()).reiniciar();
    await this.coordinador().solicitudes().reiniciar();
    await this.coordinador().tareas().reiniciar();
    await this.incidencias().reiniciar();
    await this.importaciones().reiniciar();
    await this.almacen().put("filtros", {});
    await this.guardia().reiniciar(new Date());
    await reglasDe(this.almacen()).reiniciar();
    await this.vivo.refrescar(this.almacen());
  }
}
