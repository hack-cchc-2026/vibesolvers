import type { PuntoRevision, Severidad } from './tipos.ts';

/** Lo que ya pasó en el proyecto. Hace subir lo que se repite. */
export interface Antecedentes {
  /** Hallazgos confirmados antes, por punto de revisión. */
  porPunto: Record<string, number>;
  /** Hallazgos confirmados antes, por contraparte a cargo. */
  porContraparte: Record<string, number>;
}

export const SIN_ANTECEDENTES: Antecedentes = { porPunto: {}, porContraparte: {} };

export const PESO_SEVERIDAD: Record<Severidad, number> = { leve: 1, media: 2, grave: 4 };

const decimal = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Frecuencia × severidad × antecedentes. Devuelve también la cuenta escrita, para la traza. */
export function calcularRiesgo(
  punto: PuntoRevision,
  antecedentes: Antecedentes,
  contraparte: string | null,
): { riesgo: number; detalle: string } {
  const repetidos = antecedentes.porPunto[punto.id] ?? 0;
  const deLaContraparte = contraparte ? (antecedentes.porContraparte[contraparte] ?? 0) : 0;
  const factor = Math.min(2, 1 + 0.25 * repetidos + 0.05 * deLaContraparte);
  const riesgo = punto.frecuencia * PESO_SEVERIDAD[punto.severidad] * factor;
  const partes = [
    `frecuencia ${punto.frecuencia}`,
    `severidad ${punto.severidad} (${PESO_SEVERIDAD[punto.severidad]})`,
  ];
  if (factor > 1) {
    partes.push(
      `antecedentes ${decimal(factor)}: ${repetidos} del mismo punto y ${deLaContraparte} de la contraparte`,
    );
  }
  return { riesgo: Math.round(riesgo * 100) / 100, detalle: partes.join(' × ') };
}
