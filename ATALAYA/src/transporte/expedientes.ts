// /expediente/REC-…: conecta el expediente de recupero (src/dominio/expediente.ts) con los datos
// del demo: la tabla de costos y los contratos de src/datos/retenciones.ts, y los subcontratistas
// de src/datos/garantias.ts.

import { DATOS_GARANTIA } from "../datos/garantias.ts";
import { CONFIG_RETENCIONES } from "../datos/retenciones.ts";
import { ultimosCierres, type Cierre } from "../dominio/cierre.ts";
import { armarExpediente, type Expediente } from "../dominio/expediente.ts";
import type { ReclamoConGarantia } from "../dominio/garantias.ts";
import { ejecutorDe, type CasoPanel } from "../dominio/panel.ts";
import { armarRetenciones } from "../dominio/retenciones.ts";
import type { Tecnico, Visita } from "../dominio/tipos.ts";

export interface FuentesExpediente {
  reclamos: readonly ReclamoConGarantia[];
  visitas: readonly Visita[];
  cierres: readonly Cierre[];
  eventos: readonly {
    reclamo_id: string | null;
    hora: string;
    actor: string;
    tipo: string;
    resumen: string;
  }[];
  /** El historial y los reclamos en vivo, como los cuenta el panel (para las retenciones). */
  casos: readonly CasoPanel[];
  equipo: readonly Tecnico[];
  inmobiliaria: string;
}

/**
 * Quién ejecutó la partida. Si el cierre corrigió la partida, el ejecutor de la partida corregida;
 * si no, el responsable que dio la regla de garantía (null si responde la constructora).
 */
function ejecutor(r: ReclamoConGarantia, cierre: Cierre | undefined): string | null {
  const partida = cierre?.partida;
  if (partida && partida.id !== r.decision?.partida.id)
    return ejecutorDe(DATOS_GARANTIA, r.proyecto, partida.id);
  return r.decision?.responsable.tipo === "subcontratista" ? r.decision.responsable.nombre : null;
}

/** El expediente de un reclamo; null si no existe. */
export function expedienteDe(id: string, f: FuentesExpediente, ahora: Date): Expediente | null {
  const reclamo = f.reclamos.find((r) => r.id === id);
  if (!reclamo) return null;
  const cierre = ultimosCierres(f.cierres).get(id);
  const visita = f.visitas.findLast((v) => v.reclamo_id === id) ?? null;
  const partida = cierre?.partida?.nombre ?? reclamo.decision?.partida.nombre ?? null;
  const quien = ejecutor(reclamo, cierre);
  const contrato = quien
    ? armarRetenciones(f.casos, CONFIG_RETENCIONES, ahora)
        .subcontratistas.flatMap((s) => s.contratos)
        .find((c) => c.subcontratista === quien && c.proyecto === reclamo.proyecto)
    : undefined;
  return armarExpediente(
    {
      reclamo,
      visita,
      asignado: f.equipo.find((t) => t.id === visita?.tecnico_id)?.nombre ?? null,
      cierre: cierre ?? null,
      eventos: f.eventos.filter((e) => e.reclamo_id === id),
      costo: partida
        ? (CONFIG_RETENCIONES.costos[partida] ?? CONFIG_RETENCIONES.costoPorDefecto)
        : null,
      ejecutor: quien,
      constructora:
        DATOS_GARANTIA.proyectos.find((p) => p.proyecto === reclamo.proyecto)?.constructora
          .nombre ?? null,
      contrato: contrato
        ? { disponible: contrato.disponible, liberada: contrato.liberada, libera: contrato.libera }
        : null,
      inmobiliaria: f.inmobiliaria,
    },
    ahora,
  );
}
