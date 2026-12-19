import { NOMBRE_AGENTE } from '../dominio/nombres.ts';
import type { Decision, Desenlace, Evento } from '../dominio/tipos.ts';
import { proyectoDe } from './datos.ts';
import type { Puertos } from './puertos.ts';

/** La traza para llevársela: completa en JSON, o las decisiones en una tabla para planilla. */

type P = Pick<Puertos, 'almacen'>;

export interface TrazaExportada {
  version: 1;
  exportada: string;
  proyecto: string;
  unidad: string | null;
  decisiones: Decision[];
  desenlaces: Desenlace[];
  /** El registro de cambios, con el antes y el después de cada fila. */
  eventos: Evento[];
}

/** Datos de personas, o internos: no son parte de cómo se decidió un caso. */
const FUERA = new Set(['personas', 'enlaces', 'accesos', 'tareas', 'cuadros', 'tramos']);

export function exportarTraza(p: P, unidad: string | null): TrazaExportada {
  const { almacen } = p;
  if (unidad) almacen.exigir('unidades', unidad);
  const decisiones = almacen.buscar('decisiones', unidad ? { 'caso.unidad': unidad } : {});
  const suyas = new Set(decisiones.map((d) => d.id));
  const propias = unidad ? { unidad } : {};
  const inspecciones = new Set(almacen.buscar('inspecciones', propias).map((i) => i.id));
  const hallazgos = new Set(almacen.buscar('hallazgos', propias).map((h) => h.id));
  const esDelCaso = (e: Evento) => {
    if (FUERA.has(e.tabla)) return false;
    if (!unidad) return true;
    const fila = (e.despues ?? e.antes) as Record<string, unknown>;
    const caso = fila.caso as Record<string, unknown> | undefined;
    return (
      (e.tabla === 'unidades' && e.id === unidad) ||
      fila.unidad === unidad ||
      caso?.unidad === unidad ||
      inspecciones.has(String(fila.inspeccion)) ||
      hallazgos.has(String(fila.hallazgo))
    );
  };
  return {
    version: 1,
    exportada: almacen.ahora().toISOString(),
    proyecto: proyectoDe(p).nombre,
    unidad,
    decisiones,
    desenlaces: almacen.buscar('desenlaces').filter((d) => d.decision && suyas.has(d.decision)),
    eventos: almacen.eventos().filter(esDelCaso),
  };
}

/**
 * Una celda. Los textos vienen de agentes y de mensajes de afuera: una planilla ejecutaría como fórmula
 * lo que parta con estos signos.
 */
function celda(valor: unknown): string {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  const seguro = /^[=+\-@\t\r]/.test(texto) && !/^-?\d+([.,]\d+)?$/.test(texto) ? `'${texto}` : texto;
  return /[";\n\r]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

const decimal = (n: number) => String(Math.round(n * 1e6) / 1e6).replace('.', ',');

/** Con punto y coma y coma decimal, como la abre una planilla en español. */
export function trazaEnPlanilla({ decisiones, desenlaces }: TrazaExportada): string {
  const columnas: [string, (d: Decision, suyos: Desenlace[]) => unknown][] = [
    ['Decisión', (d) => d.id],
    ['Cuándo', (d) => d.cuando],
    ['Agente', (d) => NOMBRE_AGENTE[d.agente]],
    ['Paso', (d) => d.paso],
    ['Unidad', (d) => d.caso.unidad],
    ['Inspección', (d) => d.caso.inspeccion],
    ['Hallazgo', (d) => d.caso.hallazgo],
    ['Mensaje', (d) => d.caso.mensaje],
    ['Conclusión', (d) => d.conclusion],
    ['Confianza', (d) => d.confianza],
    ['Fundamento', (d) => d.fundamento],
    ['Datos que citó', (d) => d.citas.join(', ')],
    ['Herramientas', (d) => d.herramientas.map((h) => h.nombre).join(', ')],
    ['Duración (s)', (d) => decimal(d.duracionMs / 1000)],
    ['Costo (US$)', (d) => decimal(d.costoModelo + d.costoServicios)],
    ['Modelo', (d) => d.modelo],
    ['Versión de instrucciones', (d) => d.versionInstrucciones],
    ['Versión de la base', (d) => d.versionBase],
    ['Término', (d) => d.error ?? d.fin],
    ['Confirmado', (_, s) => s.filter((x) => x.resultado === 'confirmado').map((x) => x.campo).join(', ')],
    [
      'Corregido',
      (_, s) =>
        s
          .filter((x) => x.resultado === 'corregido')
          .map((x) => `${x.campo}: ${x.propuesto || 'nada'} → ${x.final || 'nada'}`)
          .join(' | '),
    ],
    ['Descartado', (_, s) => s.filter((x) => x.resultado === 'descartado').map((x) => x.campo).join(', ')],
  ];
  const porDecision = new Map<string, Desenlace[]>();
  for (const d of desenlaces) porDecision.set(d.decision!, [...(porDecision.get(d.decision!) ?? []), d]);
  const filas = decisiones.map((d) => columnas.map(([, valor]) => celda(valor(d, porDecision.get(d.id) ?? []))).join(';'));
  // La marca del inicio le dice a la planilla que los acentos vienen en UTF-8.
  return `\uFEFF${[columnas.map(([titulo]) => celda(titulo)).join(';'), ...filas].join('\r\n')}\r\n`;
}
