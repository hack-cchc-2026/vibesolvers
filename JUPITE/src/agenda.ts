// Lógica del demo: reclamos, equipo de postventa y calendario de visitas.
// No depende del runtime de Workers, así que las pruebas la corren en Node.

import {
  cuandoHablado,
  desdeLocal,
  diaLocal,
  fechaHablada,
  normalizar,
  partesLocales,
  resolverDia,
} from "./tiempo.ts";

export const CATEGORIAS = [
  "humedad",
  "filtracion",
  "electrico",
  "gasfiteria",
  "terminaciones",
  "ventanas_puertas",
  "otro",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const URGENCIAS = ["alta", "media", "baja"] as const;
export type Urgencia = (typeof URGENCIAS)[number];

export interface Tecnico {
  id: string;
  nombre: string;
  cargo: string;
  especialidades: Categoria[];
  dias: number[]; // 0 = domingo
  color: string; // para la agenda
}

export interface Reclamo {
  id: string;
  creado: string;
  nombre_cliente: string;
  telefono_contacto: string | null;
  proyecto: string;
  unidad: string;
  categoria: Categoria;
  descripcion: string;
  urgencia: Urgencia;
  /** Lo que se revisó o probó con la persona en la llamada, para que el técnico llegue sabiendo. */
  diagnostico: string | null;
  /** Se arregló en la llamada (p. ej. apretar una llave): no necesita visita. */
  resuelto_en_llamada: boolean;
}

/** Un técnico llama a la persona dentro del plazo para coordinar (cuando no le sirve ninguna hora). */
export interface Contacto {
  id: string;
  reclamo_id: string;
  tecnico_id: string;
  telefono: string;
  motivo: string;
  creado: string;
  plazo: string;
}

export interface Visita {
  id: string;
  reclamo_id: string;
  tecnico_id: string;
  inicio: string;
  fin: string;
  creado: string;
}

export interface Opcion {
  tecnico_id: string;
  tecnico: string;
  cargo: string;
  inicio: string;
  cuando: string;
}

/** Qué pasó con el día que pidió la persona. */
export interface DiaPedido {
  cuando: string;
  hay_horas: boolean;
  motivo?: string;
}

/** Lo mínimo que necesita la agenda para guardar datos (el Durable Object, o un Map en las pruebas). */
export interface Almacen {
  get<T>(clave: string): Promise<T | undefined>;
  put<T>(clave: string, valor: T): Promise<void>;
}

export const EQUIPO: Tecnico[] = [
  {
    id: "carolina",
    nombre: "Carolina Muñoz",
    cargo: "supervisora de postventa",
    especialidades: ["terminaciones", "ventanas_puertas", "otro"],
    dias: [1, 2, 3, 4, 5],
    color: "#7c3aed",
  },
  {
    id: "jorge",
    nombre: "Jorge Pérez",
    cargo: "técnico de humedad y filtraciones",
    especialidades: ["humedad", "filtracion", "terminaciones"],
    dias: [1, 2, 3, 4, 5, 6],
    color: "#2563eb",
  },
  {
    id: "felipe",
    nombre: "Felipe Rojas",
    cargo: "técnico eléctrico y de gasfitería",
    especialidades: ["electrico", "gasfiteria", "filtracion"],
    dias: [1, 2, 3, 4, 5],
    color: "#ea580c",
  },
];

/** Bloques de visita de 2 horas, en hora local. El sábado solo hay mañana. */
export const BLOQUES = [9, 11, 14, 16];
const BLOQUES_SABADO = [9, 11];
const DURACION_HORAS = 2;
const DIAS_A_BUSCAR = 14;
/** Plazo para que un técnico llame a la persona. */
export const HORAS_PARA_CONTACTAR = 72;

export const PROYECTOS = [
  "Edificio Mirador Ñuñoa",
  "Condominio Los Robles, Chicureo",
  "Edificio Parque Providencia",
];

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

const PALABRAS_GENERICAS = new Set([
  "edificio",
  "condominio",
  "torre",
  "proyecto",
  "del",
  "los",
  "las",
]);

function distancia(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = fila[0] ?? 0;
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const arriba = fila[j] ?? 0;
      fila[j] = Math.min(
        arriba + 1,
        (fila[j - 1] ?? 0) + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = arriba;
    }
  }
  return fila[b.length] ?? 0;
}

function palabras(texto: string): string[] {
  return normalizar(texto)
    .split(" ")
    .filter((p) => p.length > 2 && !PALABRAS_GENERICAS.has(p));
}

/**
 * El proyecto de la inmobiliaria al que se refiere la persona, aunque la transcripción
 * venga con errores («mirado ñuñoa», «los roble»). null si no calza o calza con dos.
 */
export function buscarProyecto(dicho: string): string | null {
  const dichas = palabras(dicho);
  let mejor: string | null = null;
  let puntaje = 0;
  let empate = false;
  for (const proyecto of PROYECTOS) {
    const n = palabras(proyecto).filter((p) =>
      dichas.some((d) => d === p || (p.length >= 5 && distancia(d, p) <= 1)),
    ).length;
    if (n > puntaje) [mejor, puntaje, empate] = [proyecto, n, false];
    else if (n === puntaje && n > 0) empate = true;
  }
  return empate ? null : mejor;
}

export function normalizarReclamoId(valor: unknown): string | null {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  return digitos ? `REC-${digitos}` : null;
}

function texto(valor: unknown, max = 500): string {
  return String(valor ?? "")
    .trim()
    .slice(0, max);
}

export class ErrorDeDatos extends Error {}

export class Agenda {
  private readonly almacen: Almacen;
  /** Si es true, el equipo ya tiene horas tomadas antes del demo. Por defecto la agenda parte vacía. */
  private readonly conOcupados: boolean;

  constructor(almacen: Almacen, opciones: { ocupadosDeAntes?: boolean } = {}) {
    this.almacen = almacen;
    this.conOcupados = opciones.ocupadosDeAntes ?? false;
  }

  private async reclamos(): Promise<Reclamo[]> {
    return (await this.almacen.get<Reclamo[]>("reclamos")) ?? [];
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

  private async siguiente(clave: string, inicio: number): Promise<number> {
    const n = ((await this.almacen.get<number>(clave)) ?? inicio - 1) + 1;
    await this.almacen.put(clave, n);
    return n;
  }

  async registrarReclamo(datos: Record<string, unknown>, ahora: Date): Promise<Reclamo> {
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
    const proyecto = buscarProyecto(campos.proyecto);
    if (!proyecto) {
      throw new ErrorDeDatos(
        `No encontré el proyecto «${campos.proyecto}». Los proyectos de la inmobiliaria son: ${PROYECTOS.join("; ")}. ` +
          "Pregúntale a la persona en cuál vive y confírmalo antes de registrar.",
      );
    }
    if (!/\d/.test(campos.unidad)) {
      throw new ErrorDeDatos(
        `La unidad «${campos.unidad}» no tiene número. Pregunta el número del depto o casa y confírmalo dígito por dígito.`,
      );
    }
    const reclamo: Reclamo = {
      id: `REC-${await this.siguiente("seq_reclamo", 1001)}`,
      creado: ahora.toISOString(),
      ...campos,
      proyecto,
      telefono_contacto: texto(datos.telefono_contacto, 40) || null,
      categoria: CATEGORIAS.includes(categoria) ? categoria : "otro",
      urgencia: URGENCIAS.includes(urgencia) ? urgencia : "media",
      diagnostico: texto(datos.diagnostico, 800) || null,
      resuelto_en_llamada:
        datos.resuelto_en_llamada === true || datos.resuelto_en_llamada === "true",
    };
    await this.almacen.put("reclamos", [...(await this.reclamos()), reclamo]);
    return reclamo;
  }

  async reclamo(id: unknown): Promise<Reclamo> {
    const normal = normalizarReclamoId(id);
    const encontrado = (await this.reclamos()).find((r) => r.id === normal);
    if (!encontrado)
      throw new ErrorDeDatos(`No existe el reclamo ${String(id)}. Primero hay que registrarlo.`);
    return encontrado;
  }

  /** Técnicos que atienden la categoría; si nadie la tiene, todo el equipo. */
  private tecnicosPara(categoria: Categoria): Tecnico[] {
    const conEspecialidad = EQUIPO.filter((t) => t.especialidades.includes(categoria));
    return conEspecialidad.length ? conEspecialidad : EQUIPO;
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
    reclamo: Reclamo,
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
      const tecnico = this.tecnicosPara(reclamo.categoria).find((t) =>
        this.libre(t, inicio, visitas, reclamo.id, bloqueos),
      );
      if (tecnico) opciones.push(this.opcion(tecnico, inicio, ahora));
      if (opciones.length >= max) break;
    }
    return opciones;
  }

  private async reclamoParaVisita(reclamoId: unknown): Promise<Reclamo> {
    const reclamo = await this.reclamo(reclamoId);
    if (reclamo.resuelto_en_llamada) {
      throw new ErrorDeDatos(
        `El reclamo ${reclamo.id} quedó resuelto en la llamada y no necesita visita. Si el problema volvió, registra un reclamo nuevo.`,
      );
    }
    return reclamo;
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
    reclamo: Reclamo;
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

    const tecnicos = this.tecnicosPara(reclamo.categoria);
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

  /** Agenda la visita. Si el reclamo ya tenía una, la reemplaza (reagendar). */
  /** Revisa que la visita se pueda agendar (sin guardarla): antes de llamar al técnico. */
  async validarVisita(
    reclamoId: unknown,
    tecnicoId: unknown,
    inicioIso: unknown,
    ahora: Date,
  ): Promise<{ reclamo: Reclamo; tecnico: Tecnico; inicio: Date }> {
    const reclamo = await this.reclamoParaVisita(reclamoId);
    const tecnico = EQUIPO.find((t) => t.id === texto(tecnicoId).toLowerCase());
    if (!tecnico)
      throw new ErrorDeDatos(
        `No existe el técnico ${String(tecnicoId)}. Usa un tecnico_id de buscar_disponibilidad.`,
      );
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

  async agendar(
    reclamoId: unknown,
    tecnicoId: unknown,
    inicioIso: unknown,
    ahora: Date,
  ): Promise<{ visita: Visita; reclamo: Reclamo; tecnico: Tecnico; reagendada: boolean }> {
    const { reclamo, tecnico, inicio } = await this.validarVisita(
      reclamoId,
      tecnicoId,
      inicioIso,
      ahora,
    );
    const visitas = await this.visitas();
    const anteriores = visitas.filter((v) => v.reclamo_id === reclamo.id);
    const visita: Visita = {
      id: `VIS-${await this.siguiente("seq_visita", 501)}`,
      reclamo_id: reclamo.id,
      tecnico_id: tecnico.id,
      inicio: inicio.toISOString(),
      fin: new Date(inicio.getTime() + DURACION_HORAS * 3600_000).toISOString(),
      creado: ahora.toISOString(),
    };
    await this.almacen.put("visitas", [
      ...visitas.filter((v) => v.reclamo_id !== reclamo.id),
      visita,
    ]);
    return { visita, reclamo, tecnico, reagendada: anteriores.length > 0 };
  }

  /**
   * Un técnico de la especialidad llamará a la persona dentro de 72 horas para coordinar.
   * Va el que tenga menos contactos pendientes; si el reclamo ya tenía uno, lo reemplaza.
   */
  async solicitarContacto(
    reclamoId: unknown,
    datos: { telefono?: unknown; motivo?: unknown },
    ahora: Date,
  ): Promise<{ contacto: Contacto; tecnico: Tecnico; plazo: string }> {
    const reclamo = await this.reclamo(reclamoId);
    const telefono = texto(datos.telefono, 40) || reclamo.telefono_contacto || "";
    if (telefono.replace(/\D/g, "").length < 8) {
      throw new ErrorDeDatos(
        "Falta un teléfono para que el técnico llame. Pídelo y léelo de vuelta dígito por dígito antes de confirmarlo.",
      );
    }
    const contactos = (await this.contactos()).filter((c) => c.reclamo_id !== reclamo.id);
    const pendientes = (t: Tecnico) => contactos.filter((c) => c.tecnico_id === t.id).length;
    const [tecnico] = [...this.tecnicosPara(reclamo.categoria)].sort(
      (a, b) => pendientes(a) - pendientes(b),
    );
    if (!tecnico) throw new ErrorDeDatos("No hay técnicos en el equipo.");
    const plazo = new Date(ahora.getTime() + HORAS_PARA_CONTACTAR * 3600_000);
    const contacto: Contacto = {
      id: `CON-${await this.siguiente("seq_contacto", 301)}`,
      reclamo_id: reclamo.id,
      tecnico_id: tecnico.id,
      telefono,
      motivo: texto(datos.motivo, 300) || "Coordinar la visita",
      creado: ahora.toISOString(),
      plazo: plazo.toISOString(),
    };
    await this.almacen.put("contactos", [...contactos, contacto]);
    return { contacto, tecnico, plazo: fechaHablada(plazo, ahora) };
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
          tecnicos: EQUIPO.map((t) => {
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
    return { ahora: ahora.toISOString(), equipo: EQUIPO, reclamos, visitas, contactos, calendario };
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
