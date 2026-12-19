// Gobernanza: el modo de ATALAYA, las pausas, los permisos por actor y el registro de cambios.
// El servidor revisa el permiso en cada acción, también cuando alguien llama la API directo.
// Motivo: la página no es una barrera; quien conoce la ruta puede saltarse los botones.
// Cada cambio guarda su autor, su hora y su motivo en el registro de gobernanza.
// Las reglas versionadas están en reglas.ts.
// La revalidación antes de cada salida está en salida.ts.

import { ErrorDeDatos } from "./agenda.ts";
import { aTexto, esVerdadero, texto } from "./texto.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

const MODOS = ["demo", "observacion", "piloto", "produccion"] as const;
export type Modo = (typeof MODOS)[number];

export const NOMBRE_MODO: Readonly<Record<Modo, string>> = {
  demo: "Demo: datos ficticios, las salidas quedan en la bandeja",
  observacion: "Observación: propuestas internas, salidas bloqueadas",
  piloto: "Piloto: acciones autorizadas, con límites por edificio",
  produccion: "Producción: edificios y departamentos propios, guardados en D1",
};

export const ACTORES = [
  "agente",
  "ejecutivo",
  "jefatura",
  "administracion",
  "constructora",
  "tecnico",
] as const;
export type ActorGobernanza = (typeof ACTORES)[number];

export const NOMBRE_ACTOR: Readonly<Record<ActorGobernanza, string>> = {
  agente: "Agente (asistente virtual)",
  ejecutivo: "Ejecutivo de postventa",
  jefatura: "Jefatura de postventa",
  administracion: "Administración del edificio",
  constructora: "Constructora",
  tecnico: "Técnico asignado",
};

/** Cada acción que pasa por el servidor, con quién puede hacerla y si exige motivo. */
export const PERMISOS = {
  registrar_caso: { actores: ["agente", "ejecutivo"], motivo: false },
  coordinar_visita: { actores: ["agente", "ejecutivo"], motivo: false },
  corregir_caso: { actores: ["ejecutivo", "jefatura"], motivo: true },
  agrupar_incidente: { actores: ["ejecutivo", "jefatura", "tecnico"], motivo: true },
  aprobar_accion: { actores: ["ejecutivo", "jefatura"], motivo: false },
  descartar_accion: { actores: ["ejecutivo", "jefatura"], motivo: true },
  registrar_respuesta_contacto: { actores: ["agente", "ejecutivo"], motivo: false },
  pausar_caso: { actores: ["ejecutivo", "jefatura"], motivo: true },
  pausar_global: { actores: ["jefatura"], motivo: true },
  reanudar: { actores: ["jefatura"], motivo: true },
  cambiar_modo: { actores: ["jefatura"], motivo: true },
  verificar_telefonia: { actores: ["jefatura"], motivo: true },
  probar_proveedor: { actores: ["jefatura"], motivo: true },
  publicar_regla: { actores: ["jefatura"], motivo: true },
  aprobar_campana: { actores: ["jefatura"], motivo: true },
  asignar_turnos: { actores: ["jefatura"], motivo: false },
  importar_datos: { actores: ["jefatura", "ejecutivo"], motivo: false },
  editar_edificios: { actores: ["jefatura"], motivo: false },
  editar_permisos: { actores: ["jefatura"], motivo: true },
  editar_protocolos: { actores: ["jefatura"], motivo: true },
  exportar_respaldo: { actores: ["jefatura"], motivo: false },
  // El antecedente que se reunió es el motivo: sin texto no se completa la solicitud.
  confirmar_antecedentes: { actores: ["administracion", "ejecutivo"], motivo: true },
  acusar_alerta: { actores: ["administracion", "jefatura", "ejecutivo"], motivo: false },
  responder_solicitud: { actores: ["constructora"], motivo: false },
  responder_hora: { actores: ["tecnico"], motivo: false },
  cerrar_visita: { actores: ["tecnico", "ejecutivo"], motivo: false },
} as const satisfies Record<string, { actores: readonly ActorGobernanza[]; motivo: boolean }>;
export type Accion = keyof typeof PERMISOS;

/** Quién puede hacer cada acción y si exige motivo: la tabla editable de /gobernanza. */
export type MatrizPermisos = Readonly<
  Record<Accion, { readonly actores: readonly ActorGobernanza[]; readonly motivo: boolean }>
>;

/**
 * La matriz vigente: exigirPermiso revisa cada acción contra ella.
 * Parte con PERMISOS del código. Sin filas en D1, PERMISOS sigue vigente.
 * AgendaDO carga la matriz de D1 al despertar y después de cada cambio (src/dominio/permisos.ts).
 * Motivo: D1 es asíncrona y exigirPermiso es síncrona; por eso la matriz queda en memoria.
 * Atención: solo AgendaDO carga esta matriz. El Worker (src/index.ts) no llama a exigirPermiso.
 */
let vigente: MatrizPermisos = PERMISOS;

export function permisosVigentes(): MatrizPermisos {
  return vigente;
}

export function fijarPermisos(matriz: MatrizPermisos): void {
  vigente = matriz;
}

/** Una acción sin permiso: el servidor responde 403 y no hace nada. */
export class ErrorDePermiso extends Error {}

function esActor(valor: unknown): valor is ActorGobernanza {
  return typeof valor === "string" && (ACTORES as readonly string[]).includes(valor);
}

/**
 * Revisa en el servidor que `actor` pueda hacer `accion` según la matriz vigente.
 * Si la acción pide motivo, exige un motivo no vacío.
 * Devuelve el actor validado y el motivo. Si falta algo, lanza ErrorDePermiso.
 * Atención: una acción de PERMISOS sin llamada a exigirPermiso no queda protegida.
 * Cada acción de PERMISOS tiene hoy su llamada (test/harness-permisos.test.ts las prueba).
 */
export function exigirPermiso(
  actor: unknown,
  accion: Accion,
  motivo?: unknown,
): { actor: ActorGobernanza; motivo: string } {
  if (!esActor(actor)) throw new ErrorDePermiso("Falta identificar al actor (x-actor).");
  const regla = vigente[accion];
  if (!(regla.actores as readonly string[]).includes(actor))
    throw new ErrorDePermiso(`${NOMBRE_ACTOR[actor]} no puede ${accion.replaceAll("_", " ")}.`);
  const porque = texto(motivo, 300);
  if (regla.motivo && !porque)
    throw new ErrorDePermiso(`Para ${accion.replaceAll("_", " ")} hace falta un motivo.`);
  return { actor, motivo: porque };
}

const ALCANCES_PAUSA = ["global", "caso", "campana"] as const;
type AlcancePausa = (typeof ALCANCES_PAUSA)[number];

export interface Pausa {
  alcance: AlcancePausa;
  /** El caso (reclamo o incidente) o la campaña; vacío en la pausa global. */
  id: string;
  autor: ActorGobernanza;
  motivo: string;
  desde: string;
}

export interface CambioGobernanza {
  n: number;
  creado: string;
  autor: ActorGobernanza;
  accion: string;
  detalle: string;
  motivo: string;
}

export interface EstadoGobernanza {
  modo: Modo;
  /** Los proyectos habilitados en piloto; fuera de ellos no sale nada. */
  edificios_piloto: string[];
  /** Hay telefonía verificada (con prueba de extremo a extremo); sin ella, piloto va a gestión manual. */
  telefonia_verificada: boolean;
  pausas: Pausa[];
  cambios: CambioGobernanza[];
}

const INICIAL: EstadoGobernanza = {
  modo: "demo",
  edificios_piloto: [],
  telefonia_verificada: false,
  pausas: [],
  cambios: [],
};

const MAX_CAMBIOS = 200;

/** Qué detiene una salida: la pausa global, la del caso o la de la campaña. */
export function pausaQueAplica(
  pausas: readonly Pausa[],
  donde: { caso?: string | null; campana?: string | null },
): Pausa | null {
  return (
    pausas.find(
      (p) =>
        p.alcance === "global" ||
        (p.alcance === "caso" && Boolean(donde.caso) && p.id === donde.caso) ||
        (p.alcance === "campana" && Boolean(donde.campana) && p.id === donde.campana),
    ) ?? null
  );
}

export class Gobernanza {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async estado(): Promise<EstadoGobernanza> {
    return (await this.almacen.get<EstadoGobernanza>("gobernanza")) ?? structuredClone(INICIAL);
  }

  private async anotar(
    e: EstadoGobernanza,
    cambio: Omit<CambioGobernanza, "n" | "creado">,
    ahora: Date,
  ): Promise<EstadoGobernanza> {
    const n = (e.cambios.at(-1)?.n ?? 0) + 1;
    const nuevo: EstadoGobernanza = {
      ...e,
      cambios: [...e.cambios, { ...cambio, n, creado: ahora.toISOString() }].slice(-MAX_CAMBIOS),
    };
    await guardarJuntas(this.almacen, { gobernanza: nuevo });
    return nuevo;
  }

  /** Solo la jefatura cambia el modo; queda quién, cuándo y por qué. */
  async cambiarModo(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<EstadoGobernanza> {
    const quien = exigirPermiso(actor, "cambiar_modo", body.motivo);
    const modo = aTexto(body.modo);
    if (!(MODOS as readonly string[]).includes(modo))
      throw new ErrorDeDatos(`Modo desconocido: ${modo}. Usa demo o produccion.`);
    const e = await this.estado();
    const edificios = Array.isArray(body.edificios)
      ? body.edificios.map((x) => texto(x, 80)).filter(Boolean)
      : e.edificios_piloto;
    if (modo === "piloto" && !edificios.length)
      throw new ErrorDeDatos("El piloto necesita al menos un edificio habilitado.");
    return this.anotar(
      { ...e, modo: modo as Modo, edificios_piloto: modo === "piloto" ? edificios : [] },
      {
        autor: quien.actor,
        accion: "cambiar_modo",
        detalle: `${e.modo} → ${modo}${modo === "piloto" ? ` (${edificios.join(", ")})` : ""}`,
        motivo: quien.motivo,
      },
      ahora,
    );
  }

  /**
   * Marca (o desmarca) la telefonía como verificada: solo la jefatura, con motivo, después de
   * probar el proveedor con un destinatario interno (docs/mensajeria.md). Sin ella, nada sale.
   */
  async marcarTelefonia(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<EstadoGobernanza> {
    const quien = exigirPermiso(actor, "verificar_telefonia", body.motivo);
    const verificada = esVerdadero(body.verificada);
    const e = await this.estado();
    if (e.telefonia_verificada === verificada) return e;
    return this.anotar(
      { ...e, telefonia_verificada: verificada },
      {
        autor: quien.actor,
        accion: "verificar_telefonia",
        detalle: verificada ? "telefonía verificada" : "telefonía sin verificar",
        motivo: quien.motivo,
      },
      ahora,
    );
  }

  /** Pausa global (solo jefatura), de un caso o de una campaña: alcanza también a los pendientes. */
  async pausar(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<EstadoGobernanza> {
    const alcance = aTexto(body.alcance) as AlcancePausa;
    if (!ALCANCES_PAUSA.includes(alcance))
      throw new ErrorDeDatos("La pausa es global, de un caso o de una campaña.");
    const quien = exigirPermiso(
      actor,
      alcance === "caso" ? "pausar_caso" : "pausar_global",
      body.motivo,
    );
    const id = alcance === "global" ? "" : texto(body.id, 40);
    if (alcance !== "global" && !id) throw new ErrorDeDatos("Falta el caso o la campaña a pausar.");
    const e = await this.estado();
    if (e.pausas.some((p) => p.alcance === alcance && p.id === id)) return e;
    const pausa: Pausa = {
      alcance,
      id,
      autor: quien.actor,
      motivo: quien.motivo,
      desde: ahora.toISOString(),
    };
    return this.anotar(
      { ...e, pausas: [...e.pausas, pausa] },
      {
        autor: quien.actor,
        accion: "pausar",
        detalle: alcance === "global" ? "todas las salidas" : `${alcance} ${id}`,
        motivo: quien.motivo,
      },
      ahora,
    );
  }

  /** Reanudar es de la jefatura: los pendientes vuelven a revalidarse antes de salir. */
  async reanudar(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<EstadoGobernanza> {
    const quien = exigirPermiso(actor, "reanudar", body.motivo);
    const alcance = aTexto(body.alcance);
    const id = alcance === "global" ? "" : aTexto(body.id);
    const e = await this.estado();
    const quedan = e.pausas.filter((p) => !(p.alcance === alcance && p.id === id));
    if (quedan.length === e.pausas.length) throw new ErrorDeDatos("No hay una pausa así.");
    return this.anotar(
      { ...e, pausas: quedan },
      {
        autor: quien.actor,
        accion: "reanudar",
        detalle: alcance === "global" ? "todas las salidas" : `${alcance} ${id}`,
        motivo: quien.motivo,
      },
      ahora,
    );
  }

  /** Para que otras partes (reglas, aprobaciones) dejen su cambio en el mismo registro. */
  async registrar(cambio: Omit<CambioGobernanza, "n" | "creado">, ahora: Date): Promise<void> {
    await this.anotar(await this.estado(), cambio, ahora);
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { gobernanza: structuredClone(INICIAL) });
  }
}
