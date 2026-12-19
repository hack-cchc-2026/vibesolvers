import { DurableObject } from "cloudflare:workers";
import {
  Agenda,
  EQUIPO,
  type Almacen,
  type Categoria,
  type Reclamo,
  type Urgencia,
} from "./agenda.ts";
import { LlamadaEnVivo, type Notas, type Resultado } from "./llamada.ts";
import { cierreParaTecnico, Consultas, DIRECCIONES, FINALES } from "./consultas.ts";
import { ejecutarTool, iniciarConfirmacion, terminarConfirmacion } from "./tools.ts";
import { desdeLocal, diaLocal, partesLocales } from "./tiempo.ts";

// Lo que dice el cliente en /llamada?prueba; con esto se registra el reclamo de prueba.
const RECLAMO_PRUEBA = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion:
    "Mancha de humedad en el dormitorio hace tres semanas, crece y huele a hongo; hay una guagua",
  urgencia: "alta",
  diagnostico:
    "Mancha en el muro que da al baño, a 1 metro del suelo; no gotea. Ventila a diario y no se le va. El vecino de al lado tuvo lo mismo.",
  datos_confirmados: true,
};

/** La visita de ejemplo del botón «Llamada de prueba» de /tecnico: no está en la agenda. */
const ID_PRUEBA = "PRUEBA";
function reclamoDePrueba(ahora: Date): Reclamo {
  return {
    ...RECLAMO_PRUEBA,
    id: ID_PRUEBA,
    creado: ahora.toISOString(),
    telefono_contacto: "+56 9 8765 4321",
    categoria: RECLAMO_PRUEBA.categoria as Categoria,
    urgencia: RECLAMO_PRUEBA.urgencia as Urgencia,
    resuelto_en_llamada: false,
  };
}

/** Un solo Durable Object guarda reclamos, visitas y la llamada en vivo, así nada se pisa. */
export class AgendaDO extends DurableObject<Env> {
  private almacen(): Almacen {
    const storage = this.ctx.storage;
    return {
      get: (clave) => storage.get(clave),
      put: (clave, valor) => storage.put(clave, valor),
    };
  }

  private agenda(): Agenda {
    return new Agenda(this.almacen(), { ocupadosDeAntes: this.env.OCUPADOS_DE_ANTES === "true" });
  }

  private llamada(): LlamadaEnVivo {
    return new LlamadaEnVivo(this.almacen());
  }

  private consultas(): Consultas {
    return new Consultas(this.almacen());
  }

  private agente(): string {
    return this.env.NOMBRE_AGENTE || "Javi";
  }

  /** agendar_visita, primer paso: valida y llama al técnico. */
  async iniciarConfirmacion(body: Record<string, unknown>) {
    return iniciarConfirmacion(this.agenda(), this.consultas(), body, new Date(), this.agente());
  }

  async consulta(id: string) {
    return this.consultas().consulta(id, new Date());
  }

  /** agendar_visita, segundo paso: con lo que respondió el técnico, agenda o explica. */
  async terminarConfirmacion(
    id: string,
    body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const consulta = await this.consultas().consulta(id, new Date());
    if (!consulta) return { ok: false, error: "No existe esa llamada al técnico." };
    return terminarConfirmacion(this.agenda(), consulta, body, new Date());
  }

  /** Lo que ve /tecnico: la última llamada para ese técnico (o para cualquiera, con «todos»). */
  async telefono(quien: string) {
    const ahora = new Date();
    await this.consultas().enLinea(quien, ahora);
    const lista = await this.consultas().lista(ahora);
    const propias = lista.filter(
      (c) => !c.simulada && (quien === "todos" || c.tecnico_id === quien),
    );
    const consulta = propias.at(-1) ?? null;
    const reclamo = !consulta
      ? undefined
      : consulta.reclamo_id === ID_PRUEBA
        ? reclamoDePrueba(ahora)
        : (await this.agenda().estado(ahora)).reclamos.find((r) => r.id === consulta.reclamo_id);
    return {
      ahora: ahora.toISOString(),
      consulta,
      cierre: consulta && FINALES.includes(consulta.estado) ? cierreParaTecnico(consulta) : null,
      reclamo: reclamo
        ? {
            nombre_cliente: reclamo.nombre_cliente,
            proyecto: reclamo.proyecto,
            unidad: reclamo.unidad,
            direccion: DIRECCIONES[reclamo.proyecto] ?? null,
            descripcion: reclamo.descripcion,
            diagnostico: reclamo.diagnostico,
            urgencia: reclamo.urgencia,
          }
        : null,
    };
  }

  /**
   * Botón «Llamada de prueba» de /tecnico: el agente llama al técnico por una visita de ejemplo
   * (el próximo día hábil a las 11), sin cliente en línea y sin agendar nada.
   */
  async llamadaDePrueba(quien: string, agente: string) {
    const ahora = new Date();
    const tecnico = EQUIPO.find((t) => t.id === quien) ?? EQUIPO[0];
    if (!tecnico) return null;
    let n = 1;
    while (diaLocal(ahora, n).diaSemana === 0) n++;
    const dia = diaLocal(ahora, n);
    await this.consultas().enLinea(quien, ahora);
    return this.consultas().crear(
      {
        tecnico,
        reclamo: reclamoDePrueba(ahora),
        inicio: desdeLocal(dia.anio, dia.mes, dia.dia, 11),
        agente,
      },
      ahora,
    );
  }

  async responderConsulta(id: string, accion: string, comentario = "") {
    return this.consultas().responder(id, accion, new Date(), comentario.slice(0, 200));
  }

  async mensajeConsulta(id: string, fuente: unknown, texto: unknown) {
    return this.consultas().mensaje(id, fuente, texto, new Date());
  }

  /** Modo prueba de /llamada: el cliente del guion pide «el miércoles, ojalá en la mañana» y elige las 11. */
  async simularVisita(llamadaId: string) {
    const actual = await this.llamada().actual();
    if (!actual?.prueba || actual.id !== llamadaId)
      return { ok: false as const, error: "Solo en llamadas de prueba" };
    const ahora = new Date();
    const agenda = this.agenda();
    const ultimo = (await agenda.estado(ahora)).reclamos.at(-1);
    if (!ultimo) return { ok: false as const, error: "No hay reclamo" };
    const { opciones } = await agenda.disponibilidad(ultimo.id, "mañana", ahora, {
      fecha: "miércoles",
    });
    const opcion =
      opciones.find((o) => partesLocales(new Date(o.inicio)).hora === 11) ?? opciones[0];
    if (!opcion) return { ok: false as const, error: "Sin horas" };
    const body = {
      reclamo_id: ultimo.id,
      tecnico_id: opcion.tecnico_id,
      inicio: opcion.inicio,
      confirmado_por_cliente: true,
    };
    const r = await this.iniciarConfirmacion(body);
    return r.ok ? { ok: true as const, consulta: r.consulta, body } : r;
  }

  async tool(ruta: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return ejecutarTool(ruta, this.agenda(), body, new Date());
  }

  async estado() {
    const ahora = new Date();
    const consultas = (await this.consultas().lista(ahora)).slice(-5);
    return {
      ...(await this.agenda().estado(ahora)),
      llamada: await this.llamada().actual(),
      consultas,
    };
  }

  async eventoLlamada(body: Record<string, unknown>): Promise<Resultado> {
    const ahora = new Date();
    // En modo prueba no hay agente que llame a las tools: el celular avisa cuándo
    // registraría el reclamo y se hace aquí con datos fijos (la visita: simularVisita).
    if (body.tipo === "simular_reclamo") {
      const actual = await this.llamada().actual();
      if (!actual?.prueba || actual.id !== body.llamada_id)
        return { ok: false, error: "Solo en llamadas de prueba" };
      await ejecutarTool("/tools/registrar-reclamo", this.agenda(), RECLAMO_PRUEBA, ahora);
      return { ok: true, llamada: actual, extraer: false };
    }
    return this.llamada().evento(body, ahora);
  }

  async guardarNotas(id: string, basadoEn: number, notas: Notas): Promise<boolean> {
    return this.llamada().guardarNotas(id, basadoEn, notas);
  }

  async reiniciar(): Promise<void> {
    await this.agenda().reiniciar();
    await this.llamada().reiniciar();
    await this.consultas().reiniciar();
  }
}
