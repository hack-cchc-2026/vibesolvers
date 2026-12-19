// La bandeja de la constructora: solicitudes de terreno justificadas. Recibir una solicitud no
// implica aceptar el caso: la constructora acepta (y recién ahí se coordina la visita con su
// técnico), pide antecedentes (se recaban y se actualiza la misma solicitud) o declina con
// motivo (el caso vuelve a postventa con un responsable). Pedir datos, declinar o no responder
// no cierra el reclamo ni confirma una visita. Una sola solicitud por incidente (clave única).

import { ErrorDeDatos } from "./agenda.ts";
import type { Filtro } from "./filtro.ts";
import type { ReclamoConGarantia } from "./garantias.ts";
import { exigirPermiso, type ActorGobernanza } from "./gobernanza.ts";
import { aTexto, texto } from "./texto.ts";
import { guardarJuntas, type Almacen, type Tecnico } from "./tipos.ts";

export type EstadoSolicitud = "enviada" | "aceptada" | "antecedentes_pedidos" | "declinada";

export const NOMBRE_ESTADO_SOLICITUD: Readonly<Record<EstadoSolicitud, string>> = {
  enviada: "Enviada: la constructora todavía no decide",
  aceptada: "Aceptada: se coordina la visita con su técnico",
  antecedentes_pedidos: "Pidió antecedentes: postventa los recaba",
  declinada: "Declinada: vuelve a postventa",
};

/** Lo que recibe la constructora, sin datos personales innecesarios (ni nombre ni teléfono). */
export interface ContenidoSolicitud {
  sintoma: string;
  ubicacion: string;
  unidades_afectadas: string[];
  evolucion: string;
  riesgo: string;
  pruebas: string;
  antecedentes: string[];
  fuentes: string[];
  cobertura_preliminar: string;
  especialidad: string;
  pregunta_terreno: string;
  por_que_no_basta_remoto: string;
  regla: string;
}

interface PasoSolicitud {
  hora: string;
  actor: ActorGobernanza | "sistema";
  accion: string;
  detalle: string;
}

export interface PreferenciaResidente {
  fecha: string;
  preferencia: string;
  hora: number | null;
  anotada: string;
}

export interface Solicitud {
  id: string;
  /** Una por incidente (o por reclamo si no hay incidente): evita solicitudes duplicadas. */
  clave: string;
  reclamo_id: string;
  incidente_id: string | null;
  /** Los reclamos vinculados que cubre esta misma solicitud. */
  reclamos: string[];
  proyecto: string;
  tecnico_id: string;
  empresa: string;
  creado: string;
  estado: EstadoSolicitud;
  contenido: ContenidoSolicitud;
  /** Responsable en postventa cuando la constructora pide datos, declina o no responde. */
  responsable_postventa: string | null;
  preferencia: PreferenciaResidente | null;
  /** Ya se generó la alerta interna por falta de respuesta. */
  alerta_sin_respuesta: boolean;
  historial: PasoSolicitud[];
}

/** El número de la unidad («depto 1204» → «1204»), para cruzar con la tabla de conexiones. */
function numeroUnidad(unidad: string): string {
  return /\d+/.exec(unidad)?.[0] ?? unidad.trim();
}

/** Arma el contenido justificado desde el reclamo y el filtro. */
export function contenidoDeSolicitud(
  reclamo: ReclamoConGarantia,
  filtro: Filtro,
  regla: string,
  extra: { unidades?: readonly string[]; antecedentes?: readonly string[] } = {},
): ContenidoSolicitud {
  const unidades = [...new Set([numeroUnidad(reclamo.unidad), ...(extra.unidades ?? [])])];
  return {
    sintoma: reclamo.descripcion,
    ubicacion: `${reclamo.proyecto}, unidad ${numeroUnidad(reclamo.unidad)}`,
    unidades_afectadas: unidades,
    evolucion: filtro.presencia.motivo,
    riesgo: filtro.riesgo.motivo,
    pruebas:
      reclamo.diagnostico ?? "Sin pruebas en la llamada (no se pidieron maniobras al residente)",
    antecedentes: [
      ...(extra.antecedentes ?? []),
      ...filtro.hechos.filter((h) => h.tipo !== "declarado").map((h) => `${h.dato} (${h.tipo})`),
    ],
    fuentes: filtro.antecedentes.fuentes,
    cobertura_preliminar: filtro.antecedentes.cobertura,
    especialidad: filtro.antecedentes.especialidad,
    pregunta_terreno: `¿Cuál es el origen de la falla en ${filtro.antecedentes.especialidad.toLowerCase()} y qué reparación requiere?`,
    por_que_no_basta_remoto: filtro.presencia.motivo,
    regla,
  };
}

export class Solicitudes {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async lista(): Promise<Solicitud[]> {
    return (await this.almacen.get<Solicitud[]>("solicitudes")) ?? [];
  }

  private async guardar(lista: Solicitud[]): Promise<void> {
    await guardarJuntas(this.almacen, { solicitudes: lista });
  }

  /** La solicitud que cubre a este reclamo (como principal o vinculado), si la hay. */
  async deReclamo(reclamoId: string): Promise<Solicitud | null> {
    return (await this.lista()).find((s) => s.reclamos.includes(reclamoId)) ?? null;
  }

  /**
   * Crea la solicitud, o devuelve la que ya existe con esa clave (un incidente con dos reportes,
   * un reintento de la tool): en ese caso solo suma el reclamo y sus unidades, sin otro envío.
   */
  async crear(
    datos: {
      clave: string;
      reclamo: ReclamoConGarantia;
      incidente_id?: string | null;
      tecnico: Tecnico;
      contenido: ContenidoSolicitud;
    },
    ahora: Date,
  ): Promise<{ solicitud: Solicitud; nueva: boolean }> {
    const lista = await this.lista();
    const previa = lista.find((s) => s.clave === datos.clave);
    if (previa) {
      if (previa.reclamos.includes(datos.reclamo.id)) return { solicitud: previa, nueva: false };
      const unidades = [
        ...new Set([...previa.contenido.unidades_afectadas, numeroUnidad(datos.reclamo.unidad)]),
      ];
      const actualizada: Solicitud = {
        ...previa,
        reclamos: [...previa.reclamos, datos.reclamo.id],
        contenido: { ...previa.contenido, unidades_afectadas: unidades },
        historial: [
          ...previa.historial,
          paso(
            "sistema",
            "reclamo_vinculado",
            `Se vincula ${datos.reclamo.id} (unidad ${datos.reclamo.unidad}) a la misma solicitud`,
            ahora,
          ),
        ],
      };
      await this.guardar(lista.map((s) => (s.id === previa.id ? actualizada : s)));
      return { solicitud: actualizada, nueva: false };
    }
    const n = ((await this.almacen.get<number>("seq_solicitud")) ?? 0) + 1;
    const solicitud: Solicitud = {
      id: `SOL-${String(n)}`,
      clave: datos.clave,
      reclamo_id: datos.reclamo.id,
      incidente_id: datos.incidente_id ?? null,
      reclamos: [datos.reclamo.id],
      proyecto: datos.reclamo.proyecto,
      tecnico_id: datos.tecnico.id,
      empresa: datos.tecnico.empresa ?? "",
      creado: ahora.toISOString(),
      estado: "enviada",
      contenido: datos.contenido,
      responsable_postventa: null,
      preferencia: null,
      alerta_sin_respuesta: false,
      historial: [
        paso("sistema", "enviada", `Solicitud enviada según ${datos.contenido.regla}`, ahora),
      ],
    };
    await guardarJuntas(this.almacen, { seq_solicitud: n, solicitudes: [...lista, solicitud] });
    return { solicitud, nueva: true };
  }

  /** La constructora acepta, pide antecedentes o declina (con motivo). */
  async responder(actor: unknown, body: Record<string, unknown>, ahora: Date): Promise<Solicitud> {
    const accion = aTexto(body.respuesta);
    if (!["aceptar", "pedir_antecedentes", "declinar"].includes(accion))
      throw new ErrorDeDatos("La respuesta es aceptar, pedir_antecedentes o declinar.");
    const quien = exigirPermiso(actor, "responder_solicitud");
    const motivo = texto(body.motivo, 300);
    if (accion !== "aceptar" && !motivo)
      throw new ErrorDeDatos(
        accion === "declinar"
          ? "Para declinar hace falta un motivo."
          : "Di qué antecedentes faltan.",
      );
    const lista = await this.lista();
    const s = lista.find((x) => x.id === aTexto(body.id));
    if (!s) throw new ErrorDeDatos("No existe esa solicitud.");
    if (s.estado === "declinada" || s.estado === "aceptada")
      throw new ErrorDeDatos(`La solicitud ya está ${s.estado}.`);
    const estado: EstadoSolicitud =
      accion === "aceptar"
        ? "aceptada"
        : accion === "declinar"
          ? "declinada"
          : "antecedentes_pedidos";
    const actualizada: Solicitud = {
      ...s,
      estado,
      responsable_postventa: estado === "aceptada" ? s.responsable_postventa : "ejecutivo",
      historial: [
        ...s.historial,
        paso(quien.actor, accion, motivo || "Acepta atender el caso", ahora),
      ],
    };
    await this.guardar(lista.map((x) => (x.id === s.id ? actualizada : x)));
    return actualizada;
  }

  /** Postventa recaba lo pedido y actualiza la misma solicitud (vuelve a quedar enviada). */
  async completarAntecedentes(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<Solicitud> {
    const quien = exigirPermiso(actor, "confirmar_antecedentes", body.antecedente);
    const lista = await this.lista();
    const s = lista.find((x) => x.id === aTexto(body.id));
    if (!s || s.estado !== "antecedentes_pedidos")
      throw new ErrorDeDatos("Esa solicitud no está esperando antecedentes.");
    const actualizada: Solicitud = {
      ...s,
      estado: "enviada",
      contenido: {
        ...s.contenido,
        antecedentes: [...s.contenido.antecedentes, `${quien.motivo} (comprobado por postventa)`],
      },
      historial: [
        ...s.historial,
        paso(quien.actor, "antecedentes_completados", quien.motivo, ahora),
      ],
    };
    await this.guardar(lista.map((x) => (x.id === s.id ? actualizada : x)));
    return actualizada;
  }

  /** Mientras la constructora decide, se anota lo que prefiere el residente (sin confirmar nada). */
  async anotarPreferencia(
    reclamoId: string,
    pref: Omit<PreferenciaResidente, "anotada">,
    ahora: Date,
  ): Promise<Solicitud | null> {
    const lista = await this.lista();
    const s = lista.find((x) => x.reclamos.includes(reclamoId));
    if (!s) return null;
    const actualizada: Solicitud = {
      ...s,
      preferencia: { ...pref, anotada: ahora.toISOString() },
      historial: [
        ...s.historial,
        paso(
          "agente",
          "preferencia_anotada",
          `${pref.fecha} ${pref.preferencia}${pref.hora === null ? "" : ` a las ${String(pref.hora)}`}`,
          ahora,
        ),
      ],
    };
    await this.guardar(lista.map((x) => (x.id === s.id ? actualizada : x)));
    return actualizada;
  }

  /** Deja un paso en el historial (la agenda tras aceptar, el técnico que confirma…). */
  async anotar(id: string, accion: string, detalle: string, ahora: Date): Promise<void> {
    const lista = await this.lista();
    await this.guardar(
      lista.map((s) =>
        s.id === id
          ? { ...s, historial: [...s.historial, paso("sistema", accion, detalle, ahora)] }
          : s,
      ),
    );
  }

  /** Las enviadas sin respuesta pasado el plazo interno: alerta interna (una sola vez cada una). */
  async sinRespuesta(ahora: Date, horas: number): Promise<Solicitud[]> {
    const lista = await this.lista();
    const vencidas = lista.filter(
      (s) =>
        s.estado === "enviada" &&
        !s.alerta_sin_respuesta &&
        ahora.getTime() - Date.parse(s.creado) >= horas * 3600_000,
    );
    if (!vencidas.length) return [];
    const ids = new Set(vencidas.map((s) => s.id));
    await this.guardar(
      lista.map((s) =>
        ids.has(s.id)
          ? {
              ...s,
              alerta_sin_respuesta: true,
              responsable_postventa: "ejecutivo",
              historial: [
                ...s.historial,
                paso(
                  "sistema",
                  "sin_respuesta",
                  `Sin respuesta en ${String(horas)} h: alerta interna al ejecutivo (no cierra el reclamo)`,
                  ahora,
                ),
              ],
            }
          : s,
      ),
    );
    return vencidas;
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { solicitudes: [], seq_solicitud: 0 });
  }
}

function paso(
  actor: PasoSolicitud["actor"],
  accion: string,
  detalle: string,
  ahora: Date,
): PasoSolicitud {
  return { hora: ahora.toISOString(), actor, accion, detalle };
}

/**
 * Si se puede coordinar la visita de este técnico para este reclamo: el equipo propio siempre
 * (la regla ya lo autoriza); un recurso de la constructora solo con la solicitud aceptada.
 * Devuelve null si se puede, o el motivo (lo que el agente dice) si no.
 */
export function motivoSinAutorizacion(
  solicitud: Solicitud | null,
  tecnico: Tecnico,
): string | null {
  if (!tecnico.empresa) return null;
  if (!solicitud)
    return "Esta visita la hace un recurso de la constructora y todavía no hay una solicitud aceptada. No agendes: anota la preferencia del residente y dile que no hay visita confirmada.";
  if (solicitud.estado === "aceptada") return null;
  if (solicitud.estado === "declinada")
    return "La constructora declinó esta solicitud: el caso volvió a postventa. No agendes ni prometas visita.";
  return "La constructora todavía no acepta la solicitud. No agendes: anota la preferencia del residente y dile que no hay visita confirmada.";
}
