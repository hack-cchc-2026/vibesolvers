// Lógica del demo: reclamos, equipo de postventa y calendario de visitas.
// No depende del runtime de Workers, así que las pruebas la corren en Node.

import { cuandoHablado, desdeLocal, diaLocal, partesLocales } from "./tiempo.ts";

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
export function ocupadoDeAntes(tecnicoId: string, anio: number, mes: number, dia: number, hora: number): boolean {
  return semilla(`${tecnicoId}|${anio}-${mes}-${dia}|${hora}`) % 5 < 2;
}

export function normalizarReclamoId(valor: unknown): string | null {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  return digitos ? `REC-${digitos}` : null;
}

function texto(valor: unknown, max = 500): string {
  return String(valor ?? "").trim().slice(0, max);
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

  private async siguiente(clave: string, inicio: number): Promise<number> {
    const n = ((await this.almacen.get<number>(clave)) ?? inicio - 1) + 1;
    await this.almacen.put(clave, n);
    return n;
  }

  async registrarReclamo(datos: Record<string, unknown>, ahora: Date): Promise<Reclamo> {
    const categoria = texto(datos.categoria).toLowerCase() as Categoria;
    const urgencia = texto(datos.urgencia).toLowerCase() as Urgencia;
    const reclamo: Reclamo = {
      id: `REC-${await this.siguiente("seq_reclamo", 1001)}`,
      creado: ahora.toISOString(),
      nombre_cliente: texto(datos.nombre_cliente, 120),
      telefono_contacto: texto(datos.telefono_contacto, 40) || null,
      proyecto: texto(datos.proyecto, 120),
      unidad: texto(datos.unidad, 60),
      categoria: CATEGORIAS.includes(categoria) ? categoria : "otro",
      descripcion: texto(datos.descripcion, 1000),
      urgencia: URGENCIAS.includes(urgencia) ? urgencia : "media",
    };
    const faltan = (["nombre_cliente", "proyecto", "unidad", "descripcion"] as const).filter((k) => !reclamo[k]);
    if (faltan.length) throw new ErrorDeDatos(`Faltan datos para registrar el reclamo: ${faltan.join(", ")}.`);
    await this.almacen.put("reclamos", [...(await this.reclamos()), reclamo]);
    return reclamo;
  }

  async reclamo(id: unknown): Promise<Reclamo> {
    const normal = normalizarReclamoId(id);
    const encontrado = (await this.reclamos()).find((r) => r.id === normal);
    if (!encontrado) throw new ErrorDeDatos(`No existe el reclamo ${String(id)}. Primero hay que registrarlo.`);
    return encontrado;
  }

  /** Técnicos que atienden la categoría; si nadie la tiene, todo el equipo. */
  private tecnicosPara(categoria: Categoria): Tecnico[] {
    const conEspecialidad = EQUIPO.filter((t) => t.especialidades.includes(categoria));
    return conEspecialidad.length ? conEspecialidad : EQUIPO;
  }

  private libre(tecnico: Tecnico, inicio: Date, visitas: Visita[], ignorarReclamo?: string): boolean {
    const p = partesLocales(inicio);
    if (!tecnico.dias.includes(p.diaSemana)) return false;
    if (!bloquesDelDia(p.diaSemana).includes(p.hora) || p.minuto !== 0) return false;
    if (this.conOcupados && ocupadoDeAntes(tecnico.id, p.anio, p.mes, p.dia, p.hora)) return false;
    return !visitas.some(
      (v) => v.tecnico_id === tecnico.id && v.inicio === inicio.toISOString() && v.reclamo_id !== ignorarReclamo,
    );
  }

  async disponibilidad(
    reclamoId: unknown,
    preferencia: unknown,
    ahora: Date,
    max = 4,
  ): Promise<{ reclamo: Reclamo; opciones: Opcion[] }> {
    const reclamo = await this.reclamo(reclamoId);
    const visitas = await this.visitas();
    const pref = texto(preferencia).toLowerCase();
    // Urgencia alta: desde hoy (con 2 horas de margen). Si no, desde mañana.
    const desdeDia = reclamo.urgencia === "alta" ? 0 : 1;
    const margen = ahora.getTime() + 2 * 3600_000;
    const opciones: Opcion[] = [];
    const porDia = new Map<string, number>();

    for (let n = desdeDia; n < DIAS_A_BUSCAR && opciones.length < max; n++) {
      const d = diaLocal(ahora, n);
      for (const hora of bloquesDelDia(d.diaSemana)) {
        if (pref.startsWith("man") && hora >= 12) continue;
        if (pref.startsWith("tar") && hora < 12) continue;
        const inicio = desdeLocal(d.anio, d.mes, d.dia, hora);
        if (inicio.getTime() < margen) continue;
        const claveDia = `${d.anio}-${d.mes}-${d.dia}`;
        if ((porDia.get(claveDia) ?? 0) >= 2) break;
        const tecnico = this.tecnicosPara(reclamo.categoria).find((t) => this.libre(t, inicio, visitas, reclamo.id));
        if (!tecnico) continue;
        opciones.push({
          tecnico_id: tecnico.id,
          tecnico: tecnico.nombre,
          cargo: tecnico.cargo,
          inicio: inicio.toISOString(),
          cuando: cuandoHablado(inicio, ahora),
        });
        porDia.set(claveDia, (porDia.get(claveDia) ?? 0) + 1);
        if (opciones.length >= max) break;
      }
    }
    return { reclamo, opciones };
  }

  /** Agenda la visita. Si el reclamo ya tenía una, la reemplaza (reagendar). */
  async agendar(
    reclamoId: unknown,
    tecnicoId: unknown,
    inicioIso: unknown,
    ahora: Date,
  ): Promise<{ visita: Visita; reclamo: Reclamo; tecnico: Tecnico; reagendada: boolean }> {
    const reclamo = await this.reclamo(reclamoId);
    const tecnico = EQUIPO.find((t) => t.id === texto(tecnicoId).toLowerCase());
    if (!tecnico) throw new ErrorDeDatos(`No existe el técnico ${String(tecnicoId)}. Usa un tecnico_id de buscar_disponibilidad.`);
    const inicio = new Date(texto(inicioIso));
    if (Number.isNaN(inicio.getTime())) throw new ErrorDeDatos("La hora de inicio no es válida. Usa el campo inicio de buscar_disponibilidad.");
    if (inicio.getTime() <= ahora.getTime()) throw new ErrorDeDatos("Ese horario ya pasó. Busca disponibilidad de nuevo.");

    const visitas = await this.visitas();
    if (!this.libre(tecnico, inicio, visitas, reclamo.id)) {
      throw new ErrorDeDatos("Ese horario ya no está disponible. Busca disponibilidad de nuevo y ofrece otras opciones.");
    }
    const anteriores = visitas.filter((v) => v.reclamo_id === reclamo.id);
    const visita: Visita = {
      id: `VIS-${await this.siguiente("seq_visita", 501)}`,
      reclamo_id: reclamo.id,
      tecnico_id: tecnico.id,
      inicio: inicio.toISOString(),
      fin: new Date(inicio.getTime() + DURACION_HORAS * 3600_000).toISOString(),
      creado: ahora.toISOString(),
    };
    await this.almacen.put("visitas", [...visitas.filter((v) => v.reclamo_id !== reclamo.id), visita]);
    return { visita, reclamo, tecnico, reagendada: anteriores.length > 0 };
  }

  /** Todo lo que muestra la página /agenda. */
  async estado(ahora: Date, dias = 7) {
    const visitas = await this.visitas();
    const reclamos = await this.reclamos();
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
            if (!t.dias.includes(d.diaSemana)) return { tecnico_id: t.id, estado: "no_trabaja" as const };
            if (new Date(inicio).getTime() < ahora.getTime()) return { tecnico_id: t.id, estado: "pasado" as const };
            if (this.conOcupados && ocupadoDeAntes(t.id, d.anio, d.mes, d.dia, hora)) return { tecnico_id: t.id, estado: "ocupado" as const };
            return { tecnico_id: t.id, estado: "libre" as const };
          }),
        };
      });
      if (d.diaSemana !== 0) calendario.push({ ...d, bloques });
    }
    return { ahora: ahora.toISOString(), equipo: EQUIPO, reclamos, visitas, calendario };
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put("reclamos", []);
    await this.almacen.put("visitas", []);
    await this.almacen.put("seq_reclamo", 1000);
    await this.almacen.put("seq_visita", 500);
  }
}
