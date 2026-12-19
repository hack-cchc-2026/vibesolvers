import { useMemo } from 'react';
import { enPesos } from '../../src/dominio/costos.ts';
import { NOMBRE_ESTADO, NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import { diaEnPalabras } from '../../src/dominio/tiempo.ts';
import type { Contraparte, FilaCosto, Persona, Planta, Proyecto, PuntoRevision } from '../../src/dominio/tipos.ts';
import { useDatos } from './datos.ts';

/** La traza guarda identificadores y nombres de campos. Aquí se dicen en palabras. */

export interface Configuracion {
  proyecto: Proyecto;
  personas: Persona[];
  contrapartes: Contraparte[];
  plantas: Planta[];
  puntos: PuntoRevision[];
  costos: FilaCosto[];
}

export const NOMBRE_CAMPO: Record<string, string> = {
  hallazgo: 'Que hay un problema',
  elemento: 'Dónde está',
  recinto: 'Recinto',
  partida: 'Partida',
  severidad: 'Severidad',
  titulo: 'Título',
  descripcion: 'Descripción',
  justificacion: 'Por qué es un problema',
  reparacion: 'Reparación',
  fila: 'Reparación',
  cantidad: 'Cantidad',
  unitario: 'Precio por unidad',
  total: 'Costo',
  costoReal: 'Costo real',
  contraparte: 'Quién repara',
  estado: 'Estado',
  bloqueaEntrega: 'Bloquea la entrega',
  plazoObjetivo: 'Plazo',
  fecha: 'Fecha',
  bloque: 'Horario',
  motivoDescarte: 'Motivo',
  revisar: 'Por revisar',
};

/** Lo que pasó, dicho después del nombre de quien lo hizo. */
const QUE: Record<string, string> = {
  'hallazgos.registrar': 'lo registró',
  'hallazgos.corregir': 'lo corrigió',
  'hallazgos.redactar': 'escribió la ficha',
  'hallazgos.ubicar': 'movió el pin',
  'hallazgos.confirmar': 'lo confirmó',
  'hallazgos.descartar': 'lo descartó',
  'hallazgos.recuperar': 'lo recuperó',
  'hallazgos.dejar_pendiente': 'lo dejó por confirmar: nadie respondió en la visita',
  'hallazgos.marcar para revisar': 'pidió mirarlo con cuidado',
  'hallazgos.calcular cantidad': 'calculó la cantidad',
  'hallazgos.corregir cantidad': 'corrigió la cantidad',
  'hallazgos.enviar': 'lo envió a quien repara',
  'hallazgos.comprometer': 'anotó la fecha comprometida',
  'hallazgos.rechazar': 'anotó que la contraparte lo rechazó',
  'hallazgos.insistir': 'insistió con la misma contraparte',
  'hallazgos.reasignar': 'lo pasó a otra contraparte',
  'hallazgos.informar_reparacion': 'anotó que lo dan por reparado',
  'hallazgos.aprobar_reparacion': 'comprobó la reparación',
  'hallazgos.reabrir': 'lo reabrió: no quedó bien',
  'estimaciones.estimar': 'calculó el costo',
  'estimaciones.fijar monto': 'fijó el costo a mano',
  'estimaciones.anotar costo real': 'anotó lo que costó',
  'compromisos.comprometer': 'registró el compromiso',
};

export const quePaso = (tabla: string, que: string) => QUE[`${tabla}.${que}`] ?? que.replaceAll('_', ' ');

const decimales = (n: number) => n.toLocaleString('es-CL', { maximumFractionDigits: 2 });

/** Traduce el valor de un campo, con los nombres de este proyecto. */
export function useValores(): (campo: string, valor: unknown) => string {
  const { data } = useDatos<Configuracion>('/configuracion');
  return useMemo(() => {
    const nombres = new Map<string, string>([
      ...(data?.contrapartes ?? []).map((c) => [c.id, c.nombre] as const),
      ...(data?.costos ?? []).map((c) => [c.id, c.reparacion] as const),
      ...(data?.plantas ?? []).flatMap((p) => [...p.recintos, ...p.elementos].map((x) => [x.id, x.nombre] as const)),
    ]);
    return (campo, valor) => {
      if (valor === null || valor === undefined || valor === '') return 'nada';
      if (typeof valor === 'boolean') return valor ? 'sí' : 'no';
      if (Array.isArray(valor)) return valor.length > 0 ? valor.join('. ') : 'nada';
      if (typeof valor === 'number') return /total|unitario|costo/i.test(campo) ? enPesos(valor) : decimales(valor);
      const texto = String(valor);
      if (campo === 'partida') return NOMBRE_PARTIDA[texto as keyof typeof NOMBRE_PARTIDA] ?? texto;
      if (campo === 'severidad') return NOMBRE_SEVERIDAD[texto as keyof typeof NOMBRE_SEVERIDAD] ?? texto;
      if (campo === 'estado') return NOMBRE_ESTADO[texto as keyof typeof NOMBRE_ESTADO] ?? texto;
      if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return diaEnPalabras(texto);
      return nombres.get(texto) ?? texto;
    };
  }, [data]);
}
