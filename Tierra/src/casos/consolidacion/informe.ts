import { FORMA_INFORME, type Informe, PEDIDO_INFORME, REDACTOR } from '../../agentes/redactor.ts';
import { llevaMontos } from '../../dominio/costos.ts';
import { resumirPorRegla } from '../../dominio/informe.ts';
import { NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../dominio/nombres.ts';
import { cobertura } from '../../dominio/plan.ts';
import type { Expediente, Hallazgo } from '../../dominio/tipos.ts';
import { fuenteHallazgo } from '../citables.ts';
import { marcarParaRevisar } from '../hallazgos.ts';
import { nombrePunto } from '../visita.ts';
import { hallazgosDe } from './fichas.ts';
import { lugarDe, type Trabajo } from './trabajo.ts';

const A_NOMBRAR = 8;

/** Cómo terminó la visita, con los números ya sacados: contar no es asunto del agente. */
function resultadoDe({ visita: v }: Trabajo, hallazgos: Hallazgo[]): string {
  const { total } = cobertura(v.plan, v.planta.recorrido);
  const sinRevisar = v.plan.filter((x) => x.estado === 'no_revisado' || x.estado === 'pendiente');
  const porMotivo = new Map<string, string[]>();
  for (const x of sinRevisar) {
    const motivo = x.motivo ?? 'sin motivo';
    porMotivo.set(motivo, [...(porMotivo.get(motivo) ?? []), nombrePunto(v, x)]);
  }
  const bloquean = hallazgos.filter((h) => h.bloqueaEntrega).length;
  const porConfirmar = hallazgos.filter((h) => h.estado === 'por_confirmar').length;
  return [
    `${v.unidad.nombre}. Puntos revisados: ${total - sinRevisar.length} de ${total}.`,
    `Hallazgos: ${hallazgos.length}. Bloquean la entrega: ${bloquean}. Por confirmar: ${porConfirmar}.`,
    ...[...porMotivo].map(([motivo, puntos]) => {
      const resto = puntos.length > A_NOMBRAR ? ` y ${puntos.length - A_NOMBRAR} más` : '';
      return `Sin revisar (${motivo}): ${puntos.slice(0, A_NOMBRAR).join('; ')}${resto}.`;
    }),
  ].join('\n');
}

function enUnaLinea({ visita }: Trabajo, h: Hallazgo): string {
  const rasgos = [
    NOMBRE_PARTIDA[h.partida],
    `severidad ${NOMBRE_SEVERIDAD[h.severidad].toLowerCase()}`,
    h.bloqueaEntrega ? 'bloquea la entrega' : '',
    h.estado === 'por_confirmar' ? 'por confirmar' : '',
  ].filter(Boolean);
  return `${lugarDe(visita, h)}. ${rasgos.join(', ')}. ${h.descripcion}`;
}

/** Los pares que el agente cree repetidos no se unen solos: se le avisa al responsable. */
function avisarRepetidos({ p }: Trabajo, hallazgos: Hallazgo[], repetidos: Informe['repetidos']): void {
  const existe = (id: string) => hallazgos.some((h) => h.id === id);
  for (const { hallazgo, igual_a: otro, fundamento } of repetidos) {
    if (hallazgo === otro || !existe(hallazgo) || !existe(otro)) continue;
    marcarParaRevisar(p, hallazgo, [`Puede ser el mismo daño que ${otro}: ${fundamento}`], 'redactor');
  }
}

function resumir({ repetidos, fundamento, confianza }: Informe) {
  const cuantos = repetidos.length === 1 ? 'un posible repetido' : `${repetidos.length} posibles repetidos`;
  const conclusion = repetidos.length > 0 ? `Resumió la visita y vio ${cuantos}.` : 'Resumió la visita.';
  return { conclusion, fundamento, confianza };
}

/** El resumen del expediente. Si el agente no puede, o si nombra montos, lo escribe la regla. */
export async function escribirInforme(t: Trabajo): Promise<Pick<Expediente, 'resumen' | 'redactadoPor'>> {
  const { visita: v } = t;
  const hallazgos = hallazgosDe(t);
  const r = await t.pedir(REDACTOR, {
    paso: 'resumir la visita',
    bloques: async () => [
      { fuente: { ref: t.id, tipo: 'plan', detalle: 'resultado de la visita' }, texto: resultadoDe(t, hallazgos) },
      ...hallazgos.map((h) => ({ fuente: fuenteHallazgo(h), texto: enUnaLinea(t, h) })),
      { texto: PEDIDO_INFORME },
    ],
    forma: FORMA_INFORME,
    resumir,
  });
  if (r) avisarRepetidos(t, hallazgos, r.datos.repetidos);
  // Los montos van solo en sus tablas, donde el responsable decide si salen o no.
  if (r && !llevaMontos(r.datos.resumen)) return { resumen: r.datos.resumen, redactadoPor: 'agente' };
  const datos = { unidad: v.unidad.nombre, cobertura: cobertura(v.plan, v.planta.recorrido), hallazgos };
  return { resumen: resumirPorRegla(datos), redactadoPor: 'plantilla' };
}
