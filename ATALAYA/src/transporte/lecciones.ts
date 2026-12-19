// Las lecciones de los cierres para el Durable Object: junta las del demo (solo en modo demo) con
// las de los cierres en vivo, y deja en la traza el antecedente de un reclamo recién registrado.

import { LECCIONES_DEMO } from "../datos/aprendizaje.ts";
import { leccionesDeCierres, type Leccion } from "../dominio/aprendizaje.ts";
import { Cierres } from "../dominio/cierre.ts";
import type { ReclamoConGarantia } from "../dominio/garantias.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import type { Trazador } from "../dominio/trazador.ts";
import type { Almacen, RespuestaTool } from "../dominio/tipos.ts";

async function reclamos(almacen: Almacen): Promise<ReclamoConGarantia[]> {
  return (await almacen.get<ReclamoConGarantia[]>("reclamos")) ?? [];
}

/** Las lecciones vigentes. Motivo: fuera del modo demo, los cierres inventados no cuentan. */
export async function leccionesDe(almacen: Almacen): Promise<Leccion[]> {
  const { modo } = await new Gobernanza(almacen).estado();
  const vivas = leccionesDeCierres(await reclamos(almacen), await new Cierres(almacen).lista());
  return modo === "demo" ? [...LECCIONES_DEMO, ...vivas] : vivas;
}

/** Si el reclamo recién registrado trae un antecedente de los cierres, queda en la traza. */
export async function trazarAprendizaje(
  almacen: Almacen,
  trazador: Trazador,
  r: RespuestaTool,
): Promise<void> {
  if (r.ok !== true || r.repetido === true || typeof r.reclamo_id !== "string") return;
  const id = r.reclamo_id;
  const a = (await reclamos(almacen)).find((x) => x.id === id)?.aprendizaje;
  if (!a) return;
  await trazador.evento(
    {
      actor: "regla",
      tipo: "regla_aplicada",
      reclamo_id: id,
      regla: a.regla,
      resumen: `Lecciones de los cierres: ${a.frase}`,
      datos: {
        uso: "ficha_tecnico",
        tipo: a.tipo,
        partida: a.partida,
        cierres: a.origenes.join(", "),
      },
    },
    new Date(),
  );
}
