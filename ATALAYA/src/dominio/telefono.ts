// Lo que ve el celular del técnico (/tecnico): la última llamada del agente para él, la ficha de
// la visita y la despedida cuando la llamada terminó.

import { cierreParaTecnico, FINALES, TODOS, type Consulta } from "./consultas.ts";
import { desdeLocal, diaLocal } from "./tiempo.ts";
import type { ReclamoConGarantia } from "./garantias.ts";
import type { Catalogo, Reclamo } from "./tipos.ts";

/** La ficha de la visita que se muestra en /tecnico mientras habla con el agente. */
export interface FichaVisita {
  nombre_cliente: string;
  proyecto: string;
  unidad: string;
  direccion: string | null;
  descripcion: string;
  diagnostico: string | null;
  urgencia: Reclamo["urgencia"];
  /** La garantía en una línea («Red de agua potable y desagües · 5 años, vigente hasta …»), si hay. */
  garantia: string | null;
  /** Lo que conviene saber del edificio antes de ir (memoria de patrones), si era relevante. */
  antecedente: string | null;
}

/** La última llamada real (no simulada) para ese técnico, o para cualquiera con «todos». */
export function llamadaPara(consultas: readonly Consulta[], quien: string): Consulta | null {
  const propias = consultas.filter(
    (c) => !c.simulada && (quien === TODOS || c.tecnico_id === quien),
  );
  return propias.at(-1) ?? null;
}

function fichaVisita(
  reclamo: ReclamoConGarantia,
  direcciones: Catalogo["direcciones"],
  antecedente: string | null,
): FichaVisita {
  const d = reclamo.decision;
  return {
    nombre_cliente: reclamo.nombre_cliente,
    proyecto: reclamo.proyecto,
    unidad: reclamo.unidad,
    direccion: direcciones[reclamo.proyecto] ?? null,
    descripcion: reclamo.descripcion,
    diagnostico: reclamo.diagnostico,
    urgencia: reclamo.urgencia,
    garantia: d
      ? `${d.partida.nombre} · ${d.plazoAnios} años, ${d.vigente ? `vigente hasta ${d.vence}` : `venció el ${d.vence}`} · responde ${d.responsable.nombre}`
      : null,
    antecedente,
  };
}

/** Todo lo que pide /tecnico cada segundo. */
export function vistaTelefono(
  ahora: Date,
  consulta: Consulta | null,
  reclamo: ReclamoConGarantia | undefined,
  direcciones: Catalogo["direcciones"],
) {
  return {
    ahora: ahora.toISOString(),
    consulta,
    cierre: consulta && FINALES.includes(consulta.estado) ? cierreParaTecnico(consulta) : null,
    reclamo: reclamo
      ? fichaVisita(reclamo, direcciones, consulta?.antecedente?.frase ?? null)
      : null,
  };
}

/** Desde mañana, el primer día que no es domingo, a esa hora local. */
export function proximoDiaHabil(ahora: Date, hora: number): Date {
  let n = 1;
  while (diaLocal(ahora, n).diaSemana === 0) n++;
  const dia = diaLocal(ahora, n);
  return desdeLocal(dia.anio, dia.mes, dia.dia, hora);
}
