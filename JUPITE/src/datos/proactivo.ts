// Datos ficticios para el clima y la mudanza con reloj de prueba: la zona y la exposición de cada
// proyecto, las lecturas de prueba por escenario (relativas al reloj, así se reproducen igual) y
// las mudanzas y preferencias del demo. El adaptador real de clima (Open-Meteo) queda apagado.

import type { LecturaClima } from "../dominio/clima.ts";
import type { Mudanza } from "../dominio/mudanza.ts";

export const ZONAS: Readonly<
  Record<string, { latitud: number; longitud: number; nombre: string; exposicion: string[] }>
> = {
  "Edificio Mirador Ñuñoa": {
    latitud: -33.454,
    longitud: -70.6,
    nombre: "Ñuñoa",
    exposicion: [
      "fachada norte de la torre A (ventanales piso 10 al 14)",
      "cubierta de la sala de máquinas",
    ],
  },
  "Edificio Parque Providencia": {
    latitud: -33.43,
    longitud: -70.61,
    nombre: "Providencia",
    exposicion: ["terrazas del piso 15"],
  },
  "Condominio Los Robles, Chicureo": {
    latitud: -33.28,
    longitud: -70.65,
    nombre: "Chicureo",
    exposicion: ["cubiertas de teja de las casas 1 a 20"],
  },
};

export const ESCENARIOS_CLIMA = [
  "lluvia_pronosticada",
  "lluvia_observada",
  "seco",
  "datos_vencidos",
  "proveedor_caido",
] as const;
export type EscenarioClima = (typeof ESCENARIOS_CLIMA)[number];

const HORA = 3_600_000;
const iso = (reloj: Date, horas: number) => new Date(reloj.getTime() + horas * HORA).toISOString();

/** La lectura de prueba de un escenario, relativa al reloj. null = el proveedor no responde. */
export function lecturaDePrueba(
  escenario: EscenarioClima,
  zona: string,
  reloj: Date,
): LecturaClima | null {
  if (escenario === "proveedor_caido") return null;
  const consultado = escenario === "datos_vencidos" ? iso(reloj, -9) : iso(reloj, -0.5);
  const vigente = escenario === "datos_vencidos" ? iso(reloj, -6) : iso(reloj, 2.5);
  return {
    proveedor: "Datos de prueba (reloj de prueba)",
    zona,
    consultado,
    vigente_hasta: vigente,
    pronostico:
      escenario === "lluvia_pronosticada" || escenario === "datos_vencidos"
        ? [{ desde: iso(reloj, 14), hasta: iso(reloj, 26), mm: 22, probabilidad: 85 }]
        : [{ desde: iso(reloj, 14), hasta: iso(reloj, 26), mm: 1, probabilidad: 20 }],
    observado:
      escenario === "lluvia_observada"
        ? [{ desde: iso(reloj, -16), hasta: iso(reloj, -4), mm: 31 }]
        : [],
  };
}

/** Las mudanzas del demo (fechas confirmadas, distintas de la entrega de llaves). */
export const MUDANZAS_DEMO: readonly Mudanza[] = [
  { proyecto: "Edificio Mirador Ñuñoa", unidad: "1304", fecha: "2026-12-19", estado: "confirmada" },
  { proyecto: "Edificio Mirador Ñuñoa", unidad: "1104", fecha: "2026-12-18", estado: "confirmada" },
  { proyecto: "Edificio Mirador Ñuñoa", unidad: "1004", fecha: "2026-12-19", estado: "confirmada" },
  { proyecto: "Edificio Mirador Ñuñoa", unidad: "1504", fecha: "2026-12-20", estado: "aplazada" },
  { proyecto: "Edificio Parque Providencia", unidad: "905", fecha: null, estado: "sin_fecha" },
];

export const PREFERENCIAS_DEMO: Readonly<
  Record<string, { canal: string; horario: "manana" | "tarde" | "cualquiera" }>
> = {
  "Edificio Mirador Ñuñoa|1304": { canal: "whatsapp", horario: "tarde" },
  "Edificio Mirador Ñuñoa|1104": { canal: "sms", horario: "manana" },
};
