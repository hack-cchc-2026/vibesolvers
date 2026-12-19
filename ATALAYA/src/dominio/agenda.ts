// Reclamos, equipo de postventa y calendario de visitas. El equipo y los proyectos llegan en el
// catálogo (src/datos/ en el Worker). No depende del runtime de Workers: las pruebas la corren en Node.

import { type ReclamoConGarantia, correspondeVisita, evaluarGarantia } from "./garantias.ts";
import { contrastar } from "./aprendizaje.ts";
import type { Patrones } from "./patrones.ts";
import { buscarProyecto } from "./proyectos.ts";
import { aTexto, esVerdadero, texto } from "./texto.ts";
import { normalizarTelefono, PEDIR_TELEFONO, unidadInexistente } from "./validacion.ts";
import {
  cuandoHablado,
  desdeLocal,
  diaLocal,
  fechaHablada,
  normalizar,
  partesLocales,
  resolverDia,
} from "./tiempo.ts";
import {
  CATEGORIAS,
  guardarJuntas,
  URGENCIAS,
  type Almacen,
  type Catalogo,
  type Categoria,
  type Contacto,
  type DiaPedido,
  type Opcion,
  type Tecnico,
  type Urgencia,
  type Visita,
} from "./tipos.ts";

/** Bloques de visita de 2 horas, en hora local. El sábado solo hay mañana. */
const BLOQUES = [9, 11, 14, 16];
const BLOQUES_SABADO = [9, 11];
const DURACION_HORAS = 2;
const DIAS_A_BUSCAR = 14;
/**
 * Vencimiento interno para el seguimiento de una solicitud de contacto (alerta en /agenda y aviso a
 * la jefatura). Es solo de uso interno: el agente no lo dice ni lo promete al cliente.
 */
export const HORAS_SEGUIMIENTO_INTERNO = 72;

function bloquesDelDia(diaSemana: number): number[] {
  return diaSemana === 6 ? BLOQUES_SABADO : BLOQUES;
}

function semilla(texto: string): number {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * Visitas que el equipo ya tenía antes del demo (solo con OCUPADOS_DE_ANTES = "true").
 * Son fijas por técnico y fecha: la misma consulta da siempre el mismo resultado.
 */
export function ocupadoDeAntes(
  tecnicoId: string,
  anio: number,
  mes: number,
  dia: number,
  hora: number,
): boolean {
  return semilla(`${tecnicoId}|${anio}-${mes}-${dia}|${hora}`) % 5 < 2;
}

export function normalizarReclamoId(valor: unknown): string | null {
  const digitos = aTexto(valor).replace(/\D/g, "");
  return digitos ? `REC-${digitos}` : null;
}

export class ErrorDeDatos extends Error {}

/** null si la visita de ese técnico está autorizada para ese reclamo; si no, el motivo. */
export type AutorizarVisita = (
  reclamo: ReclamoConGarantia,
  tecnico: Tecnico,
) => Promise<string | null>;

/** Una lista que llega de la IA como arreglo o como texto separado por comas. */
function lista(valor: unknown): string[] {
  const items = Array.isArray(valor) ? valor.map(aTexto) : aTexto(valor).split(",");
  return items.map((s) => s.trim()).filter(Boolean);
}

export class Agenda {
  private readonly almacen: Almacen;
  private readonly catalogo: Catalogo;
  /** Si es true, el equipo ya tiene horas tomadas antes del demo. Por defecto la agenda parte vacía. */
  private readonly conOcupados: boolean;

  /**
   * Revalida justo antes de coordinar que la visita esté autorizada (p. ej. que la constructora
   * aceptó atender el caso si va uno de sus recursos). Devuelve el motivo si no lo está.
   */
  private readonly autorizar: AutorizarVisita | null;

  constructor(
    almacen: Almacen,
    catalogo: Catalogo,
    opciones: { ocupadosDeAntes?: boolean; autorizar?: AutorizarVisita } = {},
  ) {
    this.almacen = almacen;
    this.catalogo = catalogo;
    this.conOcupados = opciones.ocupadosDeAntes ?? false;
    this.autorizar = opciones.autorizar ?? null;
  }

  /** La memoria de patrones con que se armó esta agenda, si la hay. */
  patrones(): Patrones | null {
    return this.catalogo.patrones ?? null;
  }

  private async reclamos(): Promise<ReclamoConGarantia[]> {
    return (await this.almacen.get<ReclamoConGarantia[]>("reclamos")) ?? [];
  }

  private async visitas(): Promise<Visita[]> {
    return (await this.almacen.get<Visita[]>("visitas")) ?? [];
  }

  /** Horas que un técnico dijo por teléfono que no puede: no se vuelven a ofrecer. */
  private async bloqueos(): Promise<string[]> {
    return (await this.almacen.get<string[]>("bloqueos")) ?? [];
  }

  async bloquear(tecnicoId: string, inicioIso: string): Promise<void> {
    const clave = `${tecnicoId}|${inicioIso}`;
    const bloqueos = await this.bloqueos();
    if (!bloqueos.includes(clave)) await this.almacen.put("bloqueos", [...bloqueos, clave]);
  }

  private async contactos(): Promise<Contacto[]> {
    return (await this.almacen.get<Contacto[]>("contactos")) ?? [];
  }

  /** El próximo número de la secuencia, sin guardarlo: se guarda junto con lo que numera. */
  private async siguiente(clave: string, inicio: number): Promise<number> {
    return ((await this.almacen.get<number>(clave)) ?? inicio - 1) + 1;
  }

  async registrarReclamo(datos: Record<string, unknown>, ahora: Date): Promise<ReclamoConGarantia> {
    return (await this.registrar(datos, ahora)).reclamo;
  }

  /**
   * Registra el reclamo. Es idempotente por conversación: si la misma conversación ya registró
   * uno para el mismo proyecto, unidad y categoría (ElevenLabs reintentó, o el agente la llamó
   * dos veces), devuelve ese con `repetido: true` en vez de crear otro.
   */
  async registrar(
    datos: Record<string, unknown>,
    ahora: Date,
  ): Promise<{ reclamo: ReclamoConGarantia; repetido: boolean }> {
    const categoria = texto(datos.categoria).toLowerCase() as Categoria;
    const urgencia = texto(datos.urgencia).toLowerCase() as Urgencia;
    const campos = {
      nombre_cliente: texto(datos.nombre_cliente, 120),
      proyecto: texto(datos.proyecto, 120),
      unidad: texto(datos.unidad, 60),
      descripcion: texto(datos.descripcion, 1000),
    };
    const faltan = (Object.keys(campos) as (keyof typeof campos)[]).filter((k) => !campos[k]);
    if (faltan.length)
      throw new ErrorDeDatos(`Faltan datos para registrar el reclamo: ${faltan.join(", ")}.`);
    const proyecto = buscarProyecto(campos.proyecto, this.catalogo.proyectos);
    if (!proyecto) {
      throw new ErrorDeDatos(
        `No encontré el proyecto «${campos.proyecto}». Los proyectos de la inmobiliaria son: ${this.catalogo.proyectos.join("; ")}. ` +
          "Pregúntale a la persona en cuál vive y confírmalo antes de registrar.",
      );
    }
    if (!/\d/.test(campos.unidad)) {
      throw new ErrorDeDatos(
        `La unidad «${campos.unidad}» no tiene número. Pregunta el número del depto o casa y confírmalo dígito por dígito.`,
      );
    }
    const inexistente = unidadInexistente(this.catalogo, proyecto, campos.unidad);
    if (inexistente) throw new ErrorDeDatos(inexistente);
    const telefonoDicho = texto(datos.telefono_contacto, 40);
    const telefono = telefonoDicho ? normalizarTelefono(telefonoDicho) : null;
    if (telefonoDicho && !telefono)
      throw new ErrorDeDatos(`El teléfono «${telefonoDicho}» ${PEDIR_TELEFONO}`);
    const conversacion = texto(datos.conversation_id, 100) || null;
    const categoriaFinal = CATEGORIAS.includes(categoria) ? categoria : "otro";
    const digitos = (u: string) => u.replace(/\D/g, "");
    const previo = !conversacion
      ? undefined
      : (await this.reclamos()).find(
          (r) =>
            r.conversacion === conversacion &&
            r.proyecto === proyecto &&
            digitos(r.unidad) === digitos(campos.unidad) &&
            r.categoria === categoriaFinal,
        );
    if (previo) return { reclamo: previo, repetido: true };
    const diagnostico = texto(datos.diagnostico, 800) || null;
    // La IA solo extrae; la garantía y la urgencia las deciden las reglas (src/dominio/garantias.ts).
    const decision = this.catalogo.garantias
      ? evaluarGarantia(
          {
            proyecto,
            unidad: campos.unidad,
            descripcion: `${campos.descripcion} ${diagnostico ?? ""}`,
            partida: texto(datos.partida, 80),
            categoria: categoriaFinal,
            malUso: lista(datos.mal_uso),
            riesgos: lista(datos.riesgos),
          },
          this.catalogo.garantias,
          ahora,
        )
      : null;
    // Antecedente de los cierres parecidos: no cambia la decisión, va a la ficha y a la traza.
    const aprendizaje =
      decision && this.catalogo.lecciones?.length
        ? contrastar(
            `${campos.descripcion} ${diagnostico ?? ""}`,
            decision.partida,
            this.catalogo.lecciones,
          )
        : null;
    const n = await this.siguiente("seq_reclamo", 1001);
    const reclamo: ReclamoConGarantia = {
      id: `REC-${String(n)}`,
      creado: ahora.toISOString(),
      ...campos,
      proyecto,
      telefono_contacto: telefono,
      categoria: categoriaFinal,
      urgencia: decision?.urgencia ?? (URGENCIAS.includes(urgencia) ? urgencia : "media"),
      diagnostico,
      resuelto_en_llamada: esVerdadero(datos.resuelto_en_llamada),
      conversacion,
      decision,
      ...(aprendizaje ? { aprendizaje } : {}),
    };
    // El número y el reclamo van en una sola escritura: nunca queda uno sin el otro.
    await guardarJuntas(this.almacen, {
      seq_reclamo: n,
      reclamos: [...(await this.reclamos()), reclamo],
    });
    return { reclamo, repetido: false };
  }

  async reclamo(id: unknown): Promise<ReclamoConGarantia> {
    const normal = normalizarReclamoId(id);
    const encontrado = (await this.reclamos()).find((r) => r.id === normal);
    if (!encontrado)
      throw new ErrorDeDatos(`No existe el reclamo ${String(id)}. Primero hay que registrarlo.`);
    return encontrado;
  }

  /**
   * Quiénes pueden ir. Si la garantía dice que responde un subcontratista, va su persona
   * (y nadie más); si no, el equipo de postventa de la constructora (sin empresa) que atiende
   * la categoría, o todo ese equipo si nadie la tiene.
   */
  private tecnicosPara(reclamo: ReclamoConGarantia): readonly Tecnico[] {
    const asignado = reclamo.decision?.responsable.tecnico_id;
    const persona = asignado && this.catalogo.equipo.find((t) => t.id === asignado);
    if (persona) return [persona];
    const propio = this.catalogo.equipo.filter((t) => !t.empresa);
    const conEspecialidad = propio.filter((t) => t.especialidades.includes(reclamo.categoria));
    return conEspecialidad.length ? conEspecialidad : propio;
  }

  private libre(
    tecnico: Tecnico,
    inicio: Date,
    visitas: Visita[],
    ignorarReclamo?: string,
    bloqueos: string[] = [],
  ): boolean {
    if (bloqueos.includes(`${tecnico.id}|${inicio.toISOString()}`)) return false;
    const p = partesLocales(inicio);
    if (!tecnico.dias.includes(p.diaSemana)) return false;
    if (!bloquesDelDia(p.diaSemana).includes(p.hora) || p.minuto !== 0) return false;
    if (this.conOcupados && ocupadoDeAntes(tecnico.id, p.anio, p.mes, p.dia, p.hora)) return false;
    return !visitas.some(
      (v) =>
        v.tecnico_id === tecnico.id &&
        v.inicio === inicio.toISOString() &&
        v.reclamo_id !== ignorarReclamo,
    );
  }

  private opcion(tecnico: Tecnico, inicio: Date, ahora: Date): Opcion {
    return {
      tecnico_id: tecnico.id,
      tecnico: tecnico.nombre,
      cargo: tecnico.cargo,
      inicio: inicio.toISOString(),
      cuando: cuandoHablado(inicio, ahora),
    };
  }

  /** Las horas libres de un día (n días desde hoy), con el primer técnico libre de la especialidad. */
  private horasDelDia(
    reclamo: ReclamoConGarantia,
    { visitas, bloqueos }: { visitas: Visita[]; bloqueos: string[] },
    n: number,
    pref: string,
    ahora: Date,
    max: number,
  ): Opcion[] {
    const desdeDia = reclamo.urgencia === "alta" ? 0 : 1; // urgencia alta: desde hoy; si no, desde mañana
    if (n < desdeDia) return [];
    const margen = ahora.getTime() + 2 * 3600_000;
    const d = diaLocal(ahora, n);
    const opciones: Opcion[] = [];
    for (const hora of bloquesDelDia(d.diaSemana)) {
      if (pref.startsWith("man") && hora >= 12) continue;
      if (pref.startsWith("tar") && hora < 12) continue;
      const inicio = desdeLocal(d.anio, d.mes, d.dia, hora);
      if (inicio.getTime() < margen) continue;
      const tecnico = this.tecnicosPara(reclamo).find((t) =>
        this.libre(t, inicio, visitas, reclamo.id, bloqueos),
      );
      if (tecnico) opciones.push(this.opcion(tecnico, inicio, ahora));
      if (opciones.length >= max) break;
    }
    return opciones;
  }

  private async reclamoParaVisita(reclamoId: unknown): Promise<ReclamoConGarantia> {
    const reclamo = await this.reclamo(reclamoId);
    if (reclamo.resuelto_en_llamada) {
      throw new ErrorDeDatos(
        `El reclamo ${reclamo.id} quedó resuelto en la llamada y no necesita visita. Si el problema volvió, registra un reclamo nuevo.`,
      );
    }
    this.exigirGarantia(reclamo);
    return reclamo;
  }

  /** Las reglas de garantía dijeron que no corresponde visita (fuera de plazo o mal uso). */
  private exigirGarantia(reclamo: ReclamoConGarantia): void {
    const decision = reclamo.decision;
    if (decision && !correspondeVisita(decision)) {
      throw new ErrorDeDatos(
        `El reclamo ${reclamo.id} no tiene visita en garantía según la evaluación preliminar: ${decision.consejo ?? decision.responsable.nombre}. ` +
          "Explícaselo con respeto y sin juicio, sin presentarlo como un rechazo definitivo: queda registrado para revisión. " +
          "No agendes ni ofrezcas que llame un técnico.",
      );
    }
  }

  /**
   * Horas para la visita. Sin día pedido: las más cercanas (máximo 2 por día). Con día
   * pedido: las de ese día; si no queda ninguna, las más cercanas a ese día y el motivo.
   */
  async disponibilidad(
    reclamoId: unknown,
    preferencia: unknown,
    ahora: Date,
    opciones: { fecha?: unknown; max?: number } = {},
  ): Promise<{
    reclamo: ReclamoConGarantia;
    opciones: Opcion[];
    dia_pedido?: DiaPedido;
    fecha_no_entendida?: string;
  }> {
    const reclamo = await this.reclamoParaVisita(reclamoId);
    const visitas = { visitas: await this.visitas(), bloqueos: await this.bloqueos() };
    const pref = normalizar(texto(preferencia));
    const max = opciones.max ?? 4;
    const fechaDicha = texto(opciones.fecha, 80);
    const pedido = fechaDicha ? resolverDia(fechaDicha, ahora) : null;

    if (pedido === null) {
      const cercanas: Opcion[] = [];
      for (let n = 0; n < DIAS_A_BUSCAR && cercanas.length < max; n++) {
        cercanas.push(
          ...this.horasDelDia(reclamo, visitas, n, pref, ahora, Math.min(2, max - cercanas.length)),
        );
      }
      return {
        reclamo,
        opciones: cercanas,
        ...(fechaDicha ? { fecha_no_entendida: fechaDicha } : {}),
      };
    }

    const d = diaLocal(ahora, pedido);
    const cuando = fechaHablada(desdeLocal(d.anio, d.mes, d.dia, 12), ahora);
    const delDia = this.horasDelDia(reclamo, visitas, pedido, pref, ahora, max);
    if (delDia.length)
      return { reclamo, opciones: delDia, dia_pedido: { cuando, hay_horas: true } };

    // Sin horas en el horario pedido, pero sí en el resto del día.
    if (pref) {
      const otroHorario = this.horasDelDia(reclamo, visitas, pedido, "", ahora, max);
      if (otroHorario.length) {
        const motivo = `ese día no queda nada en la ${pref.startsWith("man") ? "mañana" : "tarde"}, pero sí a otra hora`;
        return { reclamo, opciones: otroHorario, dia_pedido: { cuando, hay_horas: true, motivo } };
      }
    }

    const tecnicos = this.tecnicosPara(reclamo);
    let motivo = "ese día ya está todo tomado";
    if (d.diaSemana === 0) motivo = "el equipo no hace visitas los domingos";
    else if (!tecnicos.some((t) => t.dias.includes(d.diaSemana)))
      motivo = "el técnico de esta especialidad no trabaja ese día";
    else if (pedido === 0 && reclamo.urgencia !== "alta")
      motivo = "para hoy solo se agendan las urgencias";
    else if (pedido === 0) motivo = "hoy ya no quedan horas";

    // Las más cercanas al día pedido, antes o después, de máximo dos días distintos.
    const alternativas: Opcion[] = [];
    let dias = 0;
    for (let distancia = 1; distancia < DIAS_A_BUSCAR && dias < 2; distancia++) {
      for (const n of [pedido - distancia, pedido + distancia]) {
        if (n < 0 || dias >= 2) continue;
        const horas = this.horasDelDia(reclamo, visitas, n, pref, ahora, 2);
        if (horas.length) {
          alternativas.push(...horas);
          dias++;
        }
      }
    }
    alternativas.sort((a, b) => a.inicio.localeCompare(b.inicio));
    return { reclamo, opciones: alternativas, dia_pedido: { cuando, hay_horas: false, motivo } };
  }

  /** Revisa que la visita se pueda agendar (sin guardarla): antes de llamar al técnico. */
  async validarVisita(
    reclamoId: unknown,
    tecnicoId: unknown,
    inicioIso: unknown,
    ahora: Date,
  ): Promise<{ reclamo: ReclamoConGarantia; tecnico: Tecnico; inicio: Date }> {
    const reclamo = await this.reclamoParaVisita(reclamoId);
    const tecnico = this.catalogo.equipo.find((t) => t.id === texto(tecnicoId).toLowerCase());
    if (!tecnico)
      throw new ErrorDeDatos(
        `No existe el técnico ${String(tecnicoId)}. Usa un tecnico_id de buscar_disponibilidad.`,
      );
    const asignado = reclamo.decision?.responsable;
    if (asignado?.tecnico_id && asignado.tecnico_id !== tecnico.id)
      throw new ErrorDeDatos(
        `Por garantía este reclamo lo atiende ${asignado.nombre}. Usa un tecnico_id de buscar_disponibilidad.`,
      );
    const sinAutorizacion = this.autorizar ? await this.autorizar(reclamo, tecnico) : null;
    if (sinAutorizacion) throw new ErrorDeDatos(sinAutorizacion);
    const inicio = new Date(texto(inicioIso));
    if (Number.isNaN(inicio.getTime()))
      throw new ErrorDeDatos(
        "La hora de inicio no es válida. Usa el campo inicio de buscar_disponibilidad.",
      );
    if (inicio.getTime() <= ahora.getTime())
      throw new ErrorDeDatos("Ese horario ya pasó. Busca disponibilidad de nuevo.");
    if (!this.libre(tecnico, inicio, await this.visitas(), reclamo.id, await this.bloqueos())) {
      throw new ErrorDeDatos(
        "Ese horario ya no está disponible. Busca disponibilidad de nuevo y ofrece otras opciones.",
      );
    }
    return { reclamo, tecnico, inicio };
  }

  /**
   * Otro del equipo libre a esa misma hora para este reclamo (sin los que ya no pudieron), para
   * ofrecerlo cuando el técnico llamado no contesta o no puede. Null si no hay.
   */
  async alternativaALaHora(
    reclamoId: unknown,
    inicioIso: string,
    excluir: readonly string[],
    ahora: Date,
  ): Promise<Opcion | null> {
    const reclamo = await this.reclamo(reclamoId);
    const inicio = new Date(inicioIso);
    if (Number.isNaN(inicio.getTime()) || inicio.getTime() <= ahora.getTime()) return null;
    const visitas = await this.visitas();
    const bloqueos = await this.bloqueos();
    const otro = this.tecnicosPara(reclamo).find(
      (t) => !excluir.includes(t.id) && this.libre(t, inicio, visitas, reclamo.id, bloqueos),
    );
    return otro ? this.opcion(otro, inicio, ahora) : null;
  }

  /** Agenda la visita. Si el reclamo ya tenía una, la reemplaza (reagendar). */
  async agendar(
    reclamoId: unknown,
    tecnicoId: unknown,
    inicioIso: unknown,
    ahora: Date,
  ): Promise<{
    visita: Visita;
    reclamo: ReclamoConGarantia;
    tecnico: Tecnico;
    reagendada: boolean;
    /** La misma visita que ya estaba (un reintento): no se crea otra ni se vuelve a avisar. */
    repetida?: boolean;
  }> {
    const { reclamo, tecnico, inicio } = await this.validarVisita(
      reclamoId,
      tecnicoId,
      inicioIso,
      ahora,
    );
    const visitas = await this.visitas();
    const anteriores = visitas.filter((v) => v.reclamo_id === reclamo.id);
    // La misma visita otra vez (un reintento de la tool): se devuelve la que ya estaba.
    const igual = anteriores.find(
      (v) => v.tecnico_id === tecnico.id && v.inicio === inicio.toISOString(),
    );
    if (igual) return { visita: igual, reclamo, tecnico, reagendada: false, repetida: true };
    const n = await this.siguiente("seq_visita", 501);
    const visita: Visita = {
      id: `VIS-${String(n)}`,
      reclamo_id: reclamo.id,
      tecnico_id: tecnico.id,
      inicio: inicio.toISOString(),
      fin: new Date(inicio.getTime() + DURACION_HORAS * 3600_000).toISOString(),
      creado: ahora.toISOString(),
    };
    await guardarJuntas(this.almacen, {
      seq_visita: n,
      visitas: [...visitas.filter((v) => v.reclamo_id !== reclamo.id), visita],
    });
    return { visita, reclamo, tecnico, reagendada: anteriores.length > 0 };
  }

  /**
   * Registra una solicitud para que un técnico de la especialidad contacte a la persona y coordine.
   * Se asigna al que tenga menos contactos pendientes; si el reclamo ya tenía uno, lo reemplaza.
   * El `plazo` es el vencimiento del seguimiento interno, no una promesa al cliente.
   */
  async solicitarContacto(
    reclamoId: unknown,
    datos: { telefono?: unknown; motivo?: unknown; escalar?: unknown },
    ahora: Date,
  ): Promise<{ contacto: Contacto; tecnico: Tecnico }> {
    const escalar = esVerdadero(datos.escalar);
    const reclamo = await this.reclamo(reclamoId);
    // Escalar a una persona siempre se puede, aunque la garantía no lo cubra.
    if (!escalar) this.exigirGarantia(reclamo);
    const dicho = texto(datos.telefono, 40) || reclamo.telefono_contacto || "";
    if (!dicho) {
      throw new ErrorDeDatos(
        "Falta un teléfono para que el técnico llame. Pídelo y léelo de vuelta dígito por dígito antes de confirmarlo.",
      );
    }
    const telefono = normalizarTelefono(dicho);
    if (!telefono) throw new ErrorDeDatos(`El teléfono «${dicho}» ${PEDIR_TELEFONO}`);
    const todos = await this.contactos();
    // El mismo pedido otra vez (un reintento de la tool): se devuelve el que ya estaba.
    const igual = todos.find(
      (c) =>
        c.reclamo_id === reclamo.id && c.telefono === telefono && Boolean(c.escalado) === escalar,
    );
    const delEquipo = igual && this.catalogo.equipo.find((t) => t.id === igual.tecnico_id);
    if (igual && delEquipo) return { contacto: igual, tecnico: delEquipo };
    const contactos = todos.filter((c) => c.reclamo_id !== reclamo.id);
    const pendientes = (t: Tecnico) => contactos.filter((c) => c.tecnico_id === t.id).length;
    // Un caso escalado lo toma la jefatura; si no, el de la especialidad con menos pendientes.
    const jefatura = escalar
      ? this.catalogo.equipo.find((t) => t.id === this.catalogo.jefatura)
      : undefined;
    const [tecnico] = jefatura
      ? [jefatura]
      : [...this.tecnicosPara(reclamo)].sort((a, b) => pendientes(a) - pendientes(b));
    if (!tecnico) throw new ErrorDeDatos("No hay técnicos en el equipo.");
    const plazo = new Date(ahora.getTime() + HORAS_SEGUIMIENTO_INTERNO * 3600_000);
    const n = await this.siguiente("seq_contacto", 301);
    const contacto: Contacto = {
      id: `CON-${String(n)}`,
      reclamo_id: reclamo.id,
      tecnico_id: tecnico.id,
      telefono,
      motivo: texto(datos.motivo, 300) || "Coordinar la visita",
      creado: ahora.toISOString(),
      plazo: plazo.toISOString(),
      ...(escalar ? { escalado: true } : {}),
    };
    await guardarJuntas(this.almacen, { seq_contacto: n, contactos: [...contactos, contacto] });
    return { contacto, tecnico };
  }

  /** Todo lo que muestra la página /agenda. */
  async estado(ahora: Date, dias = 7) {
    const visitas = await this.visitas();
    const reclamos = await this.reclamos();
    const contactos = await this.contactos();
    const calendario = [];
    for (let n = 0; n < dias; n++) {
      const d = diaLocal(ahora, n);
      const bloques = bloquesDelDia(d.diaSemana).map((hora) => {
        const inicio = desdeLocal(d.anio, d.mes, d.dia, hora).toISOString();
        return {
          hora,
          inicio,
          tecnicos: this.catalogo.equipo.map((t) => {
            const visita = visitas.find((v) => v.tecnico_id === t.id && v.inicio === inicio);
            if (visita) return { tecnico_id: t.id, estado: "visita" as const, visita };
            if (!t.dias.includes(d.diaSemana))
              return { tecnico_id: t.id, estado: "no_trabaja" as const };
            if (new Date(inicio).getTime() < ahora.getTime())
              return { tecnico_id: t.id, estado: "pasado" as const };
            if (this.conOcupados && ocupadoDeAntes(t.id, d.anio, d.mes, d.dia, hora))
              return { tecnico_id: t.id, estado: "ocupado" as const };
            return { tecnico_id: t.id, estado: "libre" as const };
          }),
        };
      });
      if (d.diaSemana !== 0) calendario.push({ ...d, bloques });
    }
    return {
      ahora: ahora.toISOString(),
      equipo: this.catalogo.equipo,
      reclamos,
      visitas,
      contactos,
      calendario,
    };
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put("reclamos", []);
    await this.almacen.put("visitas", []);
    await this.almacen.put("contactos", []);
    await this.almacen.put("bloqueos", []);
    await this.almacen.put("seq_contacto", 300);
    await this.almacen.put("seq_reclamo", 1000);
    await this.almacen.put("seq_visita", 500);
  }
}
