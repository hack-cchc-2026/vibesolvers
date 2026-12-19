import type { Cobertura } from './plan.ts';
import type { Hallazgo, Severidad } from './tipos.ts';

const juntar = (partes: string[]) =>
  partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;

const SEVERIDAD: [Severidad, string][] = [
  ['grave', 'de severidad grave'],
  ['media', 'de severidad media'],
  ['leve', 'de severidad leve'],
];

/** El resumen del expediente cuando no lo escribe el agente: solo cuenta lo que hay. */
export function resumirPorRegla(datos: {
  unidad: string;
  cobertura: Pick<Cobertura, 'total' | 'noRevisados' | 'pendientes'>;
  hallazgos: Pick<Hallazgo, 'titulo' | 'severidad' | 'bloqueaEntrega' | 'estado'>[];
}): string {
  const { total, noRevisados, pendientes } = datos.cobertura;
  const sinRevisar = noRevisados + pendientes;
  const frases = [`Se revisaron ${total - sinRevisar} de los ${total} puntos de ${datos.unidad}.`];
  const n = datos.hallazgos.length;
  if (n === 0) {
    frases.push('No quedaron hallazgos.');
  } else {
    const cuentas = SEVERIDAD.map(([s, nombre]) => {
      const cuantos = datos.hallazgos.filter((h) => h.severidad === s).length;
      return cuantos > 0 ? `${cuantos} ${nombre}` : '';
    }).filter(Boolean);
    frases.push(`${n === 1 ? 'Quedó 1 hallazgo' : `Quedaron ${n} hallazgos`}: ${juntar(cuentas)}.`);
    const bloquean = datos.hallazgos.filter((h) => h.bloqueaEntrega).map((h) => h.titulo.toLowerCase());
    if (bloquean.length > 0) {
      frases.push(`${bloquean.length === 1 ? 'Bloquea' : 'Bloquean'} la entrega: ${bloquean.join('; ')}.`);
    }
    const porConfirmar = datos.hallazgos.filter((h) => h.estado === 'por_confirmar').length;
    if (porConfirmar > 0) {
      frases.push(porConfirmar === 1 ? '1 está por confirmar.' : `${porConfirmar} están por confirmar.`);
    }
  }
  if (sinRevisar > 0) {
    frases.push(sinRevisar === 1 ? 'Quedó 1 punto sin revisar.' : `Quedaron ${sinRevisar} puntos sin revisar.`);
  }
  return frases.join(' ');
}
