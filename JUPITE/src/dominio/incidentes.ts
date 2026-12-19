// Incidentes: un incidente común (una filtración, una posible fuga de gas) puede tener varios
// reclamos individuales, contactos preventivos y una intervención coordinada. Son entidades
// separadas: un contacto preventivo no es un reclamo, y una hipótesis no es un daño confirmado.
//
// - Filtración: con el primer reporte de agua activa se busca la instalación en la tabla de
//   conexiones validada (misma torre; el número de departamento por sí solo no basta). Si otra
//   unidad comparte la instalación, se PROPONE un contacto preventivo con la evidencia; postventa
//   aprueba destinatario y versión del mensaje. Sin mapa, se pide validación a administración.
//   Un segundo reporte de la misma instalación se vincula al mismo incidente, sin duplicar.
// - Gas u otro crítico: interrumpe el flujo ordinario y activa el protocolo aprobado del edificio
//   (guardia, administración, respaldo si no hay acuse), sin pasar por la cola de aprobaciones.
//   Sin protocolo se bloquea la activación real y se escala a una persona, sin afirmar avisos.

import { ErrorDeDatos } from "./agenda.ts";
import { exigirPermiso, type ActorGobernanza } from "./gobernanza.ts";
import { cuentaComoEnviado } from "./salida.ts";
import { aTexto, texto } from "./texto.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

interface Conexion {
  id: string;
  proyecto: string;
  torre: string;
  recinto: string;
  instalacion: string;
  /** De abajo hacia arriba. */
  unidades: readonly string[];
  validada_por: string;
  fecha: string;
}

interface Destino {
  nombre: string;
  destino: string;
}

export interface MatrizEdificio {
  proyecto: string;
  /** El canal humano verificado que se le da al residente. */
  canal_postventa: string;
  administracion: Destino;
  guardia: Destino | null;
  respaldo: Destino;
  protocolo_gas: { version: string; instrucciones: readonly string[] } | null;
  /** Postventa habilitó el aviso directo a unidades con conexión comprobada. */
  contacto_preventivo: boolean;
}

interface ContactoAutorizado {
  proyecto: string;
  unidad: string;
  destino: string;
  canal: "sms" | "whatsapp";
  autorizado: boolean;
}

export interface DatosEdificios {
  torre: (proyecto: string, unidad: string) => string | null;
  conexiones: readonly Conexion[];
  matriz: readonly MatrizEdificio[];
  contactos: readonly ContactoAutorizado[];
}

type EstadoContacto =
  "propuesto" | "aprobado" | "enviado" | "respondido" | "desconocido" | "descartado";
type RespuestaContacto = "confirma_dano" | "sin_dano" | "sin_respuesta";

export interface ContactoPreventivo {
  id: string;
  incidente_id: string;
  unidad: string;
  destino: string;
  canal: "sms" | "whatsapp";
  mensaje: string;
  /** Huella de mensaje + destinatario: si cambia, la aprobación ya no vale. */
  version: string;
  evidencia: string;
  estado: EstadoContacto;
  aprobacion: { por: ActorGobernanza; version: string; destino: string; hora: string } | null;
  respuesta: RespuestaContacto | null;
  intentos: number;
  reclamo_vinculado: string | null;
  motivo: string | null;
}

export interface AlertaEmergencia {
  id: string;
  rol: "guardia" | "administracion" | "respaldo" | "escalamiento";
  nombre: string;
  destino: string;
  /** El estado de la salida (revalidada): cuenta como enviada «enviado» o, en el demo, «enviado_demo». */
  salida: string | null;
  acuse: { por: ActorGobernanza; hora: string } | null;
}

export interface Incidente {
  id: string;
  tipo: "filtracion" | "gas";
  proyecto: string;
  torre: string | null;
  conexion_id: string | null;
  estado: "abierto" | "bloqueado_sin_protocolo" | "cerrado";
  creado: string;
  reclamos: string[];
  unidades: string[];
  evidencia: string[];
  contactos: ContactoPreventivo[];
  alertas: AlertaEmergencia[];
  solicitud_id: string | null;
  /** Reclamos que se separaron porque el técnico descartó la relación. */
  separados: { reclamo_id: string; motivo: string }[];
  historial: { hora: string; actor: string; detalle: string }[];
}

/** Una huella corta y estable de un texto (no es criptográfica: solo detecta cambios). */
function huella(t: string): string {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function mensajePreventivo(empresa: string, canal: string): string {
  return (
    `Soy el asistente virtual de postventa de ${empresa}. Tenemos registrado un aviso de posible filtración en el edificio. ` +
    `¿Has notado humedad o goteo en tu vivienda? Si aparece después, puedes comunicarte por ${canal}.`
  );
}

export class Incidentes {
  private readonly almacen: Almacen;
  private readonly datos: DatosEdificios;

  constructor(almacen: Almacen, datos: DatosEdificios) {
    this.almacen = almacen;
    this.datos = datos;
  }

  async lista(): Promise<Incidente[]> {
    return (await this.almacen.get<Incidente[]>("incidentes")) ?? [];
  }

  private async guardar(lista: Incidente[], extra: Record<string, unknown> = {}): Promise<void> {
    await guardarJuntas(this.almacen, { incidentes: lista, ...extra });
  }

  matriz(proyecto: string): MatrizEdificio | null {
    return this.datos.matriz.find((m) => m.proyecto === proyecto) ?? null;
  }

  async deReclamo(reclamoId: string): Promise<Incidente | null> {
    return (await this.lista()).find((i) => i.reclamos.includes(reclamoId)) ?? null;
  }

  private async nuevoId(clave: "seq_incidente" | "seq_contacto"): Promise<number> {
    return ((await this.almacen.get<number>(clave)) ?? 0) + 1;
  }

  /**
   * Un reporte de agua activa: vincula al incidente abierto de la misma instalación o abre uno.
   * Devuelve el incidente, si es nuevo y qué falta (sin mapa: validación de administración).
   */
  async filtracion(
    r: { reclamo_id: string; proyecto: string; unidad: string },
    opciones: { empresa: string; pisosAbajo: number },
    ahora: Date,
  ): Promise<{ incidente: Incidente; nuevo: boolean; sin_mapa: boolean }> {
    return enSerie(() => this.abrirOVincular(r, opciones, ahora));
  }

  private async abrirOVincular(
    r: { reclamo_id: string; proyecto: string; unidad: string },
    opciones: { empresa: string; pisosAbajo: number },
    ahora: Date,
  ): Promise<{ incidente: Incidente; nuevo: boolean; sin_mapa: boolean }> {
    const torre = this.datos.torre(r.proyecto, r.unidad);
    const conexion =
      this.datos.conexiones.find(
        (c) => c.proyecto === r.proyecto && c.torre === torre && c.unidades.includes(r.unidad),
      ) ?? null;
    const lista = await this.lista();
    // Mismo proyecto, misma torre y misma instalación (o la misma unidad si no hay mapa): se vincula.
    const abierto = lista.find(
      (i) =>
        i.tipo === "filtracion" &&
        i.estado === "abierto" &&
        i.proyecto === r.proyecto &&
        i.torre === torre &&
        (conexion ? i.conexion_id === conexion.id : i.unidades.includes(r.unidad)),
    );
    if (abierto) {
      if (abierto.reclamos.includes(r.reclamo_id))
        return { incidente: abierto, nuevo: false, sin_mapa: !conexion };
      const vinculado: Incidente = {
        ...abierto,
        reclamos: [...abierto.reclamos, r.reclamo_id],
        unidades: [...new Set([...abierto.unidades, r.unidad])],
        // Si había un contacto preventivo a esa unidad, ya no hace falta: ella misma reportó.
        contactos: abierto.contactos.map((c) =>
          c.unidad !== r.unidad
            ? c
            : c.estado === "propuesto" || c.estado === "aprobado"
              ? {
                  ...c,
                  estado: "descartado",
                  motivo: `La unidad reportó por su cuenta (${r.reclamo_id})`,
                }
              : { ...c, reclamo_vinculado: r.reclamo_id },
        ),
        historial: [
          ...abierto.historial,
          paso(
            "sistema",
            `Reporte ${r.reclamo_id} de la unidad ${r.unidad} vinculado (misma instalación); no se abre otro incidente`,
            ahora,
          ),
        ],
      };
      await this.guardar(lista.map((i) => (i.id === abierto.id ? vinculado : i)));
      return { incidente: vinculado, nuevo: false, sin_mapa: !conexion };
    }
    const n = await this.nuevoId("seq_incidente");
    const evidencia = conexion
      ? [
          `${conexion.instalacion} (${conexion.recinto}, torre ${conexion.torre}); validada por ${conexion.validada_por} el ${conexion.fecha}`,
        ]
      : [
          `Sin tabla de conexiones validada para la unidad ${r.unidad}${torre ? ` (torre ${torre})` : ""}: el número de departamento por sí solo no basta`,
        ];
    let contactos: ContactoPreventivo[] = [];
    let seq = await this.nuevoId("seq_contacto");
    const matriz = this.matriz(r.proyecto);
    if (conexion && matriz?.contacto_preventivo) {
      const i = conexion.unidades.indexOf(r.unidad);
      const abajo = conexion.unidades.slice(Math.max(0, i - opciones.pisosAbajo), i);
      contactos = abajo.flatMap((unidad) => {
        const autorizado = this.datos.contactos.find(
          (c) => c.proyecto === r.proyecto && c.unidad === unidad,
        );
        if (!autorizado?.autorizado) return [];
        const mensaje = mensajePreventivo(opciones.empresa, matriz.canal_postventa);
        const c: ContactoPreventivo = {
          id: `CP-${String(seq++)}`,
          incidente_id: `INC-${String(n)}`,
          unidad,
          destino: autorizado.destino,
          canal: autorizado.canal,
          mensaje,
          version: huella(`${mensaje}|${autorizado.destino}`),
          evidencia: `La unidad ${unidad} está bajo la ${r.unidad} en la misma instalación validada (${conexion.id}, torre ${conexion.torre})`,
          estado: "propuesto",
          aprobacion: null,
          respuesta: null,
          intentos: 0,
          reclamo_vinculado: null,
          motivo: null,
        };
        return [c];
      });
    }
    const incidente: Incidente = {
      id: `INC-${String(n)}`,
      tipo: "filtracion",
      proyecto: r.proyecto,
      torre,
      conexion_id: conexion?.id ?? null,
      estado: "abierto",
      creado: ahora.toISOString(),
      reclamos: [r.reclamo_id],
      unidades: [r.unidad],
      evidencia,
      contactos,
      alertas: [],
      solicitud_id: null,
      separados: [],
      historial: [
        paso(
          "regla",
          `Incidente abierto por agua activa en la unidad ${r.unidad}. No se infiere origen ni responsabilidad.`,
          ahora,
        ),
        ...(contactos.length
          ? [
              paso(
                "regla",
                `Contacto preventivo propuesto a ${contactos.map((c) => c.unidad).join(", ")}: espera la aprobación de postventa`,
                ahora,
              ),
            ]
          : []),
      ],
    };
    await this.guardar([...lista, incidente], { seq_incidente: n, seq_contacto: seq - 1 });
    return { incidente, nuevo: true, sin_mapa: !conexion };
  }

  /** Postventa aprueba un contacto: la versión aprobada tiene que ser la vigente y el destino, verificado. */
  async aprobarContacto(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<{ incidente: Incidente; contacto: ContactoPreventivo }> {
    const quien = exigirPermiso(actor, "aprobar_accion");
    const { lista, incidente, contacto } = await this.buscarContacto(aTexto(body.id));
    if (contacto.estado !== "propuesto")
      throw new ErrorDeDatos(`El contacto está ${contacto.estado}.`);
    if (aTexto(body.version) !== contacto.version)
      throw new ErrorDeDatos(
        "El mensaje o el destinatario cambiaron desde que lo revisaste: vuelve a revisarlo antes de aprobar.",
      );
    const autorizado = this.datos.contactos.find(
      (c) =>
        c.proyecto === incidente.proyecto &&
        c.unidad === contacto.unidad &&
        c.destino === contacto.destino &&
        c.autorizado,
    );
    if (!autorizado)
      throw new ErrorDeDatos(
        "El destinatario no está verificado como contacto autorizado de esa unidad.",
      );
    const aprobado: ContactoPreventivo = {
      ...contacto,
      estado: "aprobado",
      aprobacion: {
        por: quien.actor,
        version: contacto.version,
        destino: contacto.destino,
        hora: ahora.toISOString(),
      },
    };
    const actualizado = cambiarContacto(
      incidente,
      aprobado,
      paso(
        quien.actor,
        `Aprueba ${contacto.id} (versión ${contacto.version}) para la unidad ${contacto.unidad}`,
        ahora,
      ),
    );
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
    return { incidente: actualizado, contacto: aprobado };
  }

  /** Cambiar el mensaje o el destinatario invalida la aprobación (vuelve a propuesto). */
  async editarContacto(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<ContactoPreventivo> {
    const quien = exigirPermiso(actor, "corregir_caso", body.motivo);
    const { lista, incidente, contacto } = await this.buscarContacto(aTexto(body.id));
    if (contacto.estado !== "propuesto" && contacto.estado !== "aprobado")
      throw new ErrorDeDatos(`El contacto está ${contacto.estado}.`);
    const mensaje = texto(body.mensaje, 600) || contacto.mensaje;
    const destino = texto(body.destino, 40) || contacto.destino;
    const editado: ContactoPreventivo = {
      ...contacto,
      mensaje,
      destino,
      version: huella(`${mensaje}|${destino}`),
      estado: "propuesto",
      aprobacion: null,
    };
    const actualizado = cambiarContacto(
      incidente,
      editado,
      paso(
        quien.actor,
        `Edita ${contacto.id}: ${quien.motivo}. La aprobación anterior queda sin efecto`,
        ahora,
      ),
    );
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
    return editado;
  }

  async descartarContacto(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<ContactoPreventivo> {
    const quien = exigirPermiso(actor, "descartar_accion", body.motivo);
    const { lista, incidente, contacto } = await this.buscarContacto(aTexto(body.id));
    const descartado: ContactoPreventivo = {
      ...contacto,
      estado: "descartado",
      motivo: quien.motivo,
    };
    const actualizado = cambiarContacto(
      incidente,
      descartado,
      paso(quien.actor, `Descarta ${contacto.id}: ${quien.motivo}`, ahora),
    );
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
    return descartado;
  }

  /** Lo que pasó con el envío (revalidado en SalidaControlada). */
  async marcarEnviado(id: string, salida: string, ahora: Date): Promise<ContactoPreventivo> {
    const { lista, incidente, contacto } = await this.buscarContacto(id);
    const enviado = cuentaComoEnviado(salida);
    const c: ContactoPreventivo = {
      ...contacto,
      estado: enviado ? "enviado" : contacto.estado,
      intentos: contacto.intentos + (enviado ? 1 : 0),
    };
    const actualizado = cambiarContacto(
      incidente,
      c,
      paso("sistema", `${contacto.id}: salida ${salida}`, ahora),
    );
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
    return c;
  }

  /**
   * La respuesta del residente contactado. Confirma daño: el reclamo lo abre quien llama (se
   * vincula con `vincularReclamo`). Sin respuesta: se reintenta hasta `reintentosMax` y después
   * queda como desconocido, con seguimiento.
   */
  async responderContacto(
    actor: unknown,
    body: Record<string, unknown>,
    reintentosMax: number,
    ahora: Date,
  ): Promise<ContactoPreventivo> {
    const quien = exigirPermiso(actor, "registrar_respuesta_contacto");
    const respuesta = aTexto(body.respuesta) as RespuestaContacto;
    if (!["confirma_dano", "sin_dano", "sin_respuesta"].includes(respuesta))
      throw new ErrorDeDatos("La respuesta es confirma_dano, sin_dano o sin_respuesta.");
    const { lista, incidente, contacto } = await this.buscarContacto(aTexto(body.id));
    if (contacto.estado !== "enviado") throw new ErrorDeDatos("Ese contacto no se ha enviado.");
    const agotado = respuesta === "sin_respuesta" && contacto.intentos >= reintentosMax;
    const c: ContactoPreventivo = {
      ...contacto,
      respuesta,
      estado: respuesta === "sin_respuesta" ? (agotado ? "desconocido" : "enviado") : "respondido",
    };
    const detalle =
      respuesta === "confirma_dano"
        ? `La unidad ${contacto.unidad} confirma daño: se abre un reclamo vinculado y se reevalúa la urgencia`
        : respuesta === "sin_dano"
          ? `La unidad ${contacto.unidad} no observa daño: queda registrado, sin abrir reclamo`
          : agotado
            ? `La unidad ${contacto.unidad} no contesta tras ${String(contacto.intentos)} intentos: estado desconocido, seguimiento del ejecutivo`
            : `La unidad ${contacto.unidad} no contesta (intento ${String(contacto.intentos)} de ${String(reintentosMax)})`;
    const actualizado = cambiarContacto(incidente, c, paso(quien.actor, detalle, ahora));
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
    return c;
  }

  async anotarReclamoDeContacto(contactoId: string, reclamoId: string): Promise<void> {
    const { lista, incidente, contacto } = await this.buscarContacto(contactoId);
    const actualizado = cambiarContacto(
      {
        ...incidente,
        reclamos: [...new Set([...incidente.reclamos, reclamoId])],
        unidades: [...new Set([...incidente.unidades, contacto.unidad])],
      },
      { ...contacto, reclamo_vinculado: reclamoId },
    );
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
  }

  /** El técnico descartó la relación: el reclamo sale del incidente (y queda registrado por qué). */
  async separar(actor: unknown, body: Record<string, unknown>, ahora: Date): Promise<Incidente> {
    const quien = exigirPermiso(actor, "agrupar_incidente", body.motivo);
    const lista = await this.lista();
    const reclamoId = aTexto(body.reclamo_id);
    const incidente = lista.find((i) => i.id === aTexto(body.id));
    if (!incidente?.reclamos.includes(reclamoId))
      throw new ErrorDeDatos("Ese reclamo no está en el incidente.");
    if (incidente.reclamos[0] === reclamoId)
      throw new ErrorDeDatos("No se separa el reporte que abrió el incidente.");
    const actualizado: Incidente = {
      ...incidente,
      reclamos: incidente.reclamos.filter((r) => r !== reclamoId),
      separados: [...incidente.separados, { reclamo_id: reclamoId, motivo: quien.motivo }],
      historial: [
        ...incidente.historial,
        paso(quien.actor, `Separa ${reclamoId}: ${quien.motivo}`, ahora),
      ],
    };
    await this.guardar(lista.map((i) => (i.id === incidente.id ? actualizado : i)));
    return actualizado;
  }

  async anotarSolicitud(id: string, solicitudId: string): Promise<void> {
    const lista = await this.lista();
    await this.guardar(lista.map((i) => (i.id === id ? { ...i, solicitud_id: solicitudId } : i)));
  }

  /**
   * Posible fuga de gas: abre el incidente crítico con las alertas del protocolo (guardia y
   * administración). Sin protocolo, queda bloqueado y se escala a una persona disponible.
   */
  async emergencia(
    r: { reclamo_id: string; proyecto: string; unidad: string },
    ahora: Date,
  ): Promise<Incidente> {
    return enSerie(() => this.abrirEmergencia(r, ahora));
  }

  private async abrirEmergencia(
    r: { reclamo_id: string; proyecto: string; unidad: string },
    ahora: Date,
  ): Promise<Incidente> {
    const lista = await this.lista();
    const n = await this.nuevoId("seq_incidente");
    const m = this.matriz(r.proyecto);
    const protocolo = m?.protocolo_gas ?? null;
    const destinos: AlertaEmergencia[] =
      protocolo && m
        ? [
            ...(m.guardia ? [{ rol: "guardia" as const, ...m.guardia }] : []),
            { rol: "administracion" as const, ...m.administracion },
          ].map((d, k) => ({
            id: `ALR-${String(n)}-${String(k + 1)}`,
            rol: d.rol,
            nombre: d.nombre,
            destino: d.destino,
            salida: null,
            acuse: null,
          }))
        : [
            {
              id: `ALR-${String(n)}-1`,
              rol: "escalamiento",
              nombre: m?.respaldo.nombre ?? "Jefatura de postventa",
              destino: m?.respaldo.destino ?? "",
              salida: null,
              acuse: null,
            },
          ];
    const incidente: Incidente = {
      id: `INC-${String(n)}`,
      tipo: "gas",
      proyecto: r.proyecto,
      torre: this.datos.torre(r.proyecto, r.unidad),
      conexion_id: null,
      estado: protocolo ? "abierto" : "bloqueado_sin_protocolo",
      creado: ahora.toISOString(),
      reclamos: [r.reclamo_id],
      unidades: [r.unidad],
      evidencia: [
        protocolo
          ? `Protocolo ${protocolo.version}`
          : "El edificio no tiene protocolo de emergencia aprobado",
      ],
      contactos: [],
      alertas: destinos,
      solicitud_id: null,
      separados: [],
      historial: [
        paso(
          "regla",
          protocolo
            ? "Posible fuga de gas: se interrumpe el flujo ordinario y se activa el protocolo del edificio (no pasa por la cola de aprobaciones)"
            : "Posible fuga de gas sin protocolo aprobado: se bloquea la activación real y se escala a una persona disponible; no se afirma que se avisó a nadie",
          ahora,
        ),
      ],
    };
    await this.guardar([...lista, incidente], { seq_incidente: n });
    return incidente;
  }

  async marcarAlerta(
    incidenteId: string,
    alertaId: string,
    salida: string,
    ahora: Date,
  ): Promise<void> {
    const lista = await this.lista();
    await this.guardar(
      lista.map((i) =>
        i.id !== incidenteId
          ? i
          : {
              ...i,
              alertas: i.alertas.map((a) => (a.id === alertaId ? { ...a, salida } : a)),
              historial: [
                ...i.historial,
                paso("sistema", `Alerta ${alertaId}: salida ${salida}`, ahora),
              ],
            },
      ),
    );
  }

  /** Agrega una alerta (el respaldo cuando falta el acuse). */
  async agregarAlerta(
    incidenteId: string,
    alerta: Omit<AlertaEmergencia, "id" | "salida" | "acuse">,
    ahora: Date,
  ): Promise<AlertaEmergencia> {
    const lista = await this.lista();
    const i = lista.find((x) => x.id === incidenteId);
    if (!i) throw new ErrorDeDatos("No existe ese incidente.");
    const nueva: AlertaEmergencia = {
      ...alerta,
      id: `${i.id.replace("INC", "ALR")}-${String(i.alertas.length + 1)}`,
      salida: null,
      acuse: null,
    };
    await this.guardar(
      lista.map((x) =>
        x.id === incidenteId
          ? {
              ...x,
              alertas: [...x.alertas, nueva],
              historial: [
                ...x.historial,
                paso("regla", `Alerta a ${nueva.nombre} (${nueva.rol})`, ahora),
              ],
            }
          : x,
      ),
    );
    return nueva;
  }

  /** La guardia, administración o postventa acusa recibo de la alerta. */
  async acusar(actor: unknown, body: Record<string, unknown>, ahora: Date): Promise<Incidente> {
    const quien = exigirPermiso(actor, "acusar_alerta");
    const lista = await this.lista();
    const i = lista.find((x) => x.alertas.some((a) => a.id === aTexto(body.id)));
    if (!i) throw new ErrorDeDatos("No existe esa alerta.");
    const actualizado: Incidente = {
      ...i,
      alertas: i.alertas.map((a) =>
        a.id === aTexto(body.id) && !a.acuse
          ? { ...a, acuse: { por: quien.actor, hora: ahora.toISOString() } }
          : a,
      ),
      historial: [...i.historial, paso(quien.actor, `Acuse de ${aTexto(body.id)}`, ahora)],
    };
    await this.guardar(lista.map((x) => (x.id === i.id ? actualizado : x)));
    return actualizado;
  }

  private async buscarContacto(id: string) {
    const lista = await this.lista();
    const incidente = lista.find((i) => i.contactos.some((c) => c.id === id));
    const contacto = incidente?.contactos.find((c) => c.id === id);
    if (!incidente || !contacto) throw new ErrorDeDatos("No existe ese contacto preventivo.");
    return { lista, incidente, contacto };
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { incidentes: [], seq_incidente: 0, seq_contacto: 0 });
  }
}

/**
 * Dos reportes que llegan a la vez no abren dos incidentes: abrir o vincular corre de a uno
 * (leer, decidir y guardar sin que otro reporte se meta entre medio).
 */
let cola: Promise<unknown> = Promise.resolve();
function enSerie<T>(f: () => Promise<T>): Promise<T> {
  const siguiente = cola.then(f, f);
  cola = siguiente.catch(() => undefined);
  return siguiente;
}

function paso(actor: string, detalle: string, ahora: Date) {
  return { hora: ahora.toISOString(), actor, detalle };
}

function cambiarContacto(
  i: Incidente,
  c: ContactoPreventivo,
  p?: Incidente["historial"][number],
): Incidente {
  return {
    ...i,
    contactos: i.contactos.map((x) => (x.id === c.id ? c : x)),
    historial: p ? [...i.historial, p] : i.historial,
  };
}
