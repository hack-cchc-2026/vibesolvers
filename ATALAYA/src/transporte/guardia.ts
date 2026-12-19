// Conecta el guardián de la conversación (src/dominio/guardian.ts) con la regla versionada que
// trae los topes, con la traza (cada decisión que no es «continuar», con su regla citada) y con las
// tareas: el modo degradado avisa a la jefatura y las fallas seguidas dejan un seguimiento.

import type { Precios } from "../dominio/costos.ts";
import {
  conControl,
  decirAlCerrar,
  Guardian,
  LIMITES_POR_DEFECTO,
  type Control,
  type Decision,
  type LimitesConversacion,
  type Sesion,
  type Veredicto,
} from "../dominio/guardian.ts";
import { citaRegla } from "../dominio/reglas.ts";
import { Tareas } from "../dominio/tareas.ts";
import type { Almacen, RespuestaTool } from "../dominio/tipos.ts";
import type { Trazador } from "../dominio/trazador.ts";
import { nombreTool } from "../dominio/trazar.ts";
import { reglasDe } from "./operacion.ts";

const REGLA = "limites_conversacion";

export interface DepsGuardia {
  almacen: Almacen;
  trazador: () => Trazador;
  precios: Precios;
}

export interface VistaGuardia {
  regla: string;
  limites: LimitesConversacion;
  sesiones: Sesion[];
  degradadas: string[];
  dia: { fecha: string; conversaciones: number; llamadas_tecnico: number };
}

export class Guardia {
  private readonly deps: DepsGuardia;

  constructor(deps: DepsGuardia) {
    this.deps = deps;
  }

  /** Los topes vigentes (la jefatura los cambia en /gobernanza) y la cita de la regla. */
  async limites(ahora: Date): Promise<{ limites: LimitesConversacion; cita: string }> {
    const vigente = await reglasDe(this.deps.almacen).vigente(REGLA, ahora);
    const limites = { ...LIMITES_POR_DEFECTO };
    for (const k of Object.keys(limites) as (keyof LimitesConversacion)[]) {
      const v = vigente.parametros[k];
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) limites[k] = v;
    }
    return { limites, cita: citaRegla(vigente) };
  }

  private async guardian(ahora: Date) {
    const { limites, cita } = await this.limites(ahora);
    return {
      guardian: new Guardian(this.deps.almacen, limites, this.deps.precios.voz_usd_por_minuto),
      cita,
    };
  }

  private async trazar(
    decisiones: Decision[],
    sesion: Sesion | null,
    conversacion: string | null,
    cita: string,
    ahora: Date,
  ) {
    for (const d of decisiones)
      await this.deps.trazador().evento(
        {
          actor: "regla",
          tipo: "control_conversacion",
          conversacion_id: conversacion,
          reclamo_id: sesion?.reclamos.at(-1) ?? null,
          regla: { id: cita, texto: d.motivo },
          resumen: `${d.excepcion ? "Excepción" : d.bloqueada ? "Bloqueado" : "Aviso"} (${d.accion}) en ${nombreTool(d.tool)}: ${d.motivo}${d.tope > 0 ? ` (${String(d.valor)} de ${String(d.tope)})` : ""}${d.excepcion ? `. ${d.excepcion}` : ""}`,
          datos: {
            accion: d.accion,
            motivo: d.motivo,
            limite: d.limite,
            valor: d.valor,
            tope: d.tope,
            tool: nombreTool(d.tool),
            bloqueada: d.bloqueada,
            excepcion: d.excepcion,
          },
        },
        ahora,
      );
  }

  /** Antes de la tool: el veredicto, ya trazado. */
  async antes(ruta: string, body: Record<string, unknown>, ahora: Date): Promise<Veredicto> {
    const { guardian, cita } = await this.guardian(ahora);
    const v = await guardian.antes(ruta, body, ahora);
    await this.trazar(v.decisiones, v.sesion, v.sesion?.id ?? null, cita, ahora);
    return v;
  }

  /**
   * Después de la tool: cuenta errores y avisos nuevos, agrega la advertencia que corresponda y,
   * si una tool entra en modo degradado, deja una tarea para la jefatura (una por ventana).
   */
  async despues(
    ruta: string,
    body: Record<string, unknown>,
    r: RespuestaTool,
    fallaTecnica: boolean,
    previo: Control | null,
    ahora: Date,
  ): Promise<RespuestaTool> {
    const { guardian, cita } = await this.guardian(ahora);
    const d = await guardian.despues(ruta, body, r, ahora, fallaTecnica);
    const sesion =
      typeof body.conversation_id === "string" ? await guardian.sesion(body.conversation_id) : null;
    await this.trazar(d.decisiones, sesion, sesion?.id ?? null, cita, ahora);
    const tareas = new Tareas(this.deps.almacen);
    if (d.degradada) {
      await tareas.programar(
        {
          clave: `degradado:${ruta}:${ahora.toISOString().slice(0, 13)}`,
          tipo: "modo_degradado",
          datos: { tool: nombreTool(ruta), regla: cita },
          responsable: "jefatura",
          siguiente_paso: `Revisar ${nombreTool(ruta)}: falló en varias conversaciones; mientras tanto el agente registra y deriva sin usarla`,
          vence: new Date(ahora.getTime() + 30 * 60_000),
        },
        ahora,
      );
      await this.deps.trazador().evento(
        {
          actor: "sistema",
          tipo: "control_conversacion",
          conversacion_id: sesion?.id ?? null,
          regla: { id: cita, texto: "Modo degradado" },
          resumen: `Modo degradado: ${nombreTool(ruta)} falló en varias conversaciones; se avisa a la jefatura`,
          datos: { accion: "derivar", motivo: "Modo degradado", tool: nombreTool(ruta) },
        },
        ahora,
      );
    }
    if (sesion && d.control?.motivo === "Fallas técnicas seguidas")
      await tareas.programar(
        {
          clave: `fallas:${sesion.id}`,
          tipo: "seguimiento",
          datos: { conversacion: sesion.id, reclamo: sesion.reclamos.at(-1) ?? null },
          responsable: "ejecutivo",
          siguiente_paso:
            "La llamada tuvo fallas técnicas seguidas: revisar qué quedó registrado y recontactar",
          vence: new Date(ahora.getTime() + 2 * 3_600_000),
        },
        ahora,
      );
    return conControl(conControl(r, previo), d.control);
  }

  /** La tool `cerrar_llamada`: deja el motivo en la traza y lo pendiente a la vista. */
  async cerrar(body: Record<string, unknown>, ahora: Date): Promise<RespuestaTool> {
    const { guardian, cita } = await this.guardian(ahora);
    const c = await guardian.cerrar(body, ahora);
    const pendiente = c.reclamo !== null && c.motivo !== "resuelto_en_llamada";
    await this.deps.trazador().evento(
      {
        actor: "agente_ia",
        tipo: "cierre_llamada",
        conversacion_id: c.sesion?.id ?? null,
        reclamo_id: c.reclamo,
        regla: { id: cita, texto: "El cierre de la llamada no resuelve el reclamo" },
        resumen: `Fin de la llamada: ${c.motivo.replaceAll("_", " ")}${c.reclamo ? `; ${c.reclamo} ${pendiente ? "sigue abierto" : "resuelto en la llamada"}` : "; sin aviso registrado"}`,
        datos: {
          motivo: c.motivo,
          detalle: c.detalle || null,
          reclamo_id: c.reclamo,
          reclamo_abierto: pendiente,
          tools: c.sesion?.tools ?? 0,
          duracion_min: c.sesion
            ? Math.round((ahora.getTime() - Date.parse(c.sesion.inicio)) / 6_000) / 10
            : null,
        },
      },
      ahora,
    );
    return {
      ok: true,
      motivo: c.motivo,
      reclamo_id: c.reclamo,
      reclamo_abierto: pendiente,
      para_decir: decirAlCerrar(c.motivo, c.reclamo),
    };
  }

  async vista(ahora: Date): Promise<VistaGuardia> {
    const { guardian, cita } = await this.guardian(ahora);
    const { limites } = await this.limites(ahora);
    const dia = await guardian.dia(ahora);
    return {
      regla: cita,
      limites,
      sesiones: (await guardian.sesiones()).slice(-30).reverse(),
      degradadas: (await guardian.degradadas(ahora)).map(nombreTool),
      dia: {
        fecha: dia.fecha,
        conversaciones: dia.conversaciones,
        llamadas_tecnico: dia.llamadas_tecnico,
      },
    };
  }

  async reiniciar(ahora: Date): Promise<void> {
    await (await this.guardian(ahora)).guardian.reiniciar();
  }
}
