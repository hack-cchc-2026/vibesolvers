// Datos inventados de los subcontratos: monto, retención y cuándo se libera, y lo que cuesta
// atender un reclamo confirmado de cada partida (visita + reparación). Todo en pesos chilenos y
// ficticio; las reglas que los usan están en src/dominio/retenciones.ts.
//
// Pensado para el demo (hoy: diciembre de 2026):
//   - Mirador Ñuñoa: la retención se pactó a 4 años desde la recepción (2023) → sigue retenida.
//   - Parque Providencia: 2 años desde la recepción (2025) → sigue retenida.
//   - Los Robles: 2 años desde la recepción (2019) → ya se liberó; lo que se impute se cobra aparte.

import type { ConfigRetenciones, Contrato, CostoUnitario } from "../dominio/retenciones.ts";
import { DATOS_GARANTIA } from "./garantias.ts";

/** Fracción retenida de cada estado de pago. */
const RETENCION = 0.05;

/** Años desde la recepción para liberar la retención, por proyecto. */
const LIBERA_ANIOS: Record<string, number> = {
  "Edificio Mirador Ñuñoa": 4,
  "Condominio Los Robles, Chicureo": 2,
  "Edificio Parque Providencia": 2,
};

/** Monto de cada subcontrato (todas sus partidas en ese proyecto), por proyecto y subcontratista. */
const MONTOS: Record<string, Record<string, number>> = {
  "Edificio Mirador Ñuñoa": {
    aromos: 62_000_000,
    quillay: 54_000_000,
    tolhuaca: 41_000_000,
    cumbre: 58_000_000,
    llaima: 73_000_000,
    puelche: 38_000_000,
  },
  "Condominio Los Robles, Chicureo": {
    aromos: 31_000_000,
    quillay: 27_000_000,
    tolhuaca: 22_000_000,
    cumbre: 29_000_000,
    llaima: 35_000_000,
    puelche: 19_000_000,
  },
  "Edificio Parque Providencia": {
    aromos: 48_000_000,
    quillay: 44_000_000,
    tolhuaca: 33_000_000,
    cumbre: 46_000_000,
    llaima: 39_000_000,
    puelche: 30_000_000,
    calafate: 36_000_000,
  },
};

/** Visita (diagnóstico y traslado) y reparación promedio de un reclamo confirmado, por partida. */
const COSTOS_POR_PARTIDA: Record<string, CostoUnitario> = {
  griferia_sanitarios: { visita: 45_000, reparacion: 140_000 },
  agua_desagues: { visita: 55_000, reparacion: 260_000 },
  electrico: { visita: 45_000, reparacion: 120_000 },
  gas_calefaccion: { visita: 55_000, reparacion: 210_000 },
  ventanas_aluminios: { visita: 45_000, reparacion: 230_000 },
  pinturas_revestimientos: { visita: 40_000, reparacion: 160_000 },
  pisos: { visita: 45_000, reparacion: 280_000 },
  impermeabilizacion: { visita: 60_000, reparacion: 650_000 },
};

function contratos(): Contrato[] {
  return DATOS_GARANTIA.proyectos.flatMap((p) =>
    [...new Set(p.subcontratos.map((s) => s.subcontratista))].flatMap((id) => {
      const empresa = DATOS_GARANTIA.subcontratistas.find((s) => s.id === id)?.empresa;
      const monto = MONTOS[p.proyecto]?.[id];
      if (!empresa || monto === undefined) return [];
      return [
        {
          proyecto: p.proyecto,
          subcontratista: empresa,
          monto,
          retencion: RETENCION,
          recepcion: p.recepcion,
          libera_anios: LIBERA_ANIOS[p.proyecto] ?? 2,
        },
      ];
    }),
  );
}

export const CONFIG_RETENCIONES: ConfigRetenciones = {
  contratos: contratos(),
  // El panel nombra las partidas por su nombre.
  costos: Object.fromEntries(
    DATOS_GARANTIA.partidas.flatMap((p) => {
      const costo = COSTOS_POR_PARTIDA[p.id];
      return costo ? [[p.nombre, costo]] : [];
    }),
  ),
  costoPorDefecto: { visita: 45_000, reparacion: 150_000 },
};
