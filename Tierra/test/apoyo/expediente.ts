import type { Ficha, Informe } from '../../src/agentes/redactor.ts';
import type { Candidato } from '../../src/agentes/revisor.ts';
import { modeloDePrueba, type Paso, type Pedido } from './modelo.ts';
import { visitaDePrueba } from './visita.ts';

// ─── Los agentes, con respuestas escritas

export const enTexto = (pedido: Pedido) => JSON.stringify(pedido.cuerpo);
const refs = (pedido: Pedido, tipo: string) => [
  ...new Set(JSON.stringify(pedido.cuerpo.messages).match(new RegExp(`(?<=\\[)${tipo}-[\\w-]+(?=\\])`, 'g')) ?? []),
];

interface Reparto {
  /** Qué ve el Revisor en cada tramo, contando desde 1. */
  revisor?(tramo: number, cuadros: string[], pedido: Pedido): Partial<Candidato>[] | Paso;
  ficha?(hallazgo: string, pedido: Pedido): Partial<Ficha> | Paso;
  informe?(pedido: Pedido): Partial<Informe> | Paso;
  /** Qué hace el Coordinador al leer una respuesta, paso a paso desde 1. */
  lee?(pedido: Pedido, paso: number): Paso;
  /** Qué escribe cuando parte él la conversación. */
  escribe?(pedido: Pedido): string | Paso;
  /** Qué contesta el Guía en la visita. */
  guia?(pedido: Pedido): Paso;
}

const esPaso = (x: object): x is Paso => 'estado' in x || 'negativa' in x;

/** Los pedidos llegan a la vez y en cualquier orden: cada uno se contesta según de quién es. */
export function agentes(reparto: Reparto = {}) {
  const hechos = { tramos: [] as number[], fichas: [] as string[], informes: 0 };
  const contestar = (pedido: Pedido): Paso => {
    const todo = enTexto(pedido);
    if (todo.includes('Eres el Guía')) return reparto.guia?.(pedido) ?? { texto: 'Sigamos.' };
    if (todo.includes('Eres el Coordinador')) {
      if (!pedido.cuerpo.tools) {
        const r = reparto.escribe?.(pedido) ?? 'Hola, esto lo escribió el agente.';
        return typeof r === 'string' ? { json: { texto: r } } : r;
      }
      const paso = 1 + pedido.cuerpo.messages.filter((m: { role: string }) => m.role === 'assistant').length;
      return reparto.lee?.(pedido, paso) ?? { usar: [{ nombre: 'escalar', entrada: { motivo: 'Sin guion' } }] };
    }
    if (todo.includes('Eres el Revisor')) {
      const tramo = Number(todo.match(/EL RECORRIDO, TRAMO (\d+) DE/)![1]);
      hechos.tramos.push(tramo);
      const cuadros = refs(pedido, 'CUA');
      const r = reparto.revisor?.(tramo, cuadros, pedido) ?? [];
      if (!Array.isArray(r)) return r;
      const comun = {
        fundamento: 'Se ve una mancha oscura arriba a la derecha.',
        citas: [cuadros[0]!, 'PR-09'],
        punto: 'PR-09',
        elemento: 'muros-dormitorio-1',
        titulo: 'Mancha de humedad en el muro',
        descripcion: 'Mancha oscura junto a la ventana.',
        partida: 'gasfiteria',
        severidad: 'grave',
        confianza: 'media',
      };
      return { json: { candidatos: r.map((c) => ({ ...comun, ...c })) } };
    }
    if (todo.includes('Escribe la ficha')) {
      const [hallazgo] = refs(pedido, 'HAL') as [string];
      hechos.fichas.push(hallazgo);
      const r = reparto.ficha?.(hallazgo, pedido) ?? {};
      if (esPaso(r)) return r;
      const comun = {
        fundamento: 'Se repara el paño completo.',
        citas: [hallazgo],
        descripcion: `Texto del Redactor para ${hallazgo}.`,
        justificacion: 'No cumple lo que pide la base.',
        reparacion: 'REP-02',
        cantidad: null,
        confianza: 'alta',
      };
      return { json: { ...comun, ...r } };
    }
    hechos.informes++;
    const r = reparto.informe?.(pedido) ?? {};
    if (esPaso(r)) return r;
    const comun = {
      fundamento: 'La humedad impide entregar.',
      citas: refs(pedido, 'INS'),
      resumen: 'Se revisó parte de la casa. Hay que partir por la humedad.',
      repetidos: [],
      confianza: 'alta',
    };
    return { json: { ...comun, ...r } };
  };
  const modelo = modeloDePrueba(...Array.from({ length: 200 }, () => contestar));
  return { modelo, hechos };
}

// ─── Una visita cerrada: dos hallazgos del inspector y un minuto y medio de video

export const RAYADA = {
  tipo: 'hallazgo',
  elemento: 'puerta-bano',
  titulo: 'Hoja rayada',
  descripcion: 'raya larga abajo',
  partida: 'pintura',
  severidad: 'leve',
};

type EnLaVisita = (v: Awaited<ReturnType<typeof visitaDePrueba>>) => Promise<unknown>;

/** Con `ademas`, algo más que se encuentra antes de cerrar. */
export async function cerrada(modelo?: ReturnType<typeof modeloDePrueba>, cuadros = 23, ademas?: EnLaVisita) {
  const v = await visitaDePrueba(modelo);
  await v.operar({ tipo: 'iniciar' });
  v.tiempo.avanzar(30_000);
  await v.operar({ ...RAYADA, puntoPlan: v.punto('PR-04', 'puerta-bano').id });
  const suelta = { ...RAYADA, puntoPlan: null, elemento: 'lavamanos', partida: 'gasfiteria', severidad: 'media' };
  await v.operar({ ...suelta, titulo: 'Llave suelta', descripcion: 'se mueve la llave' });
  await ademas?.(v);
  for (let i = 0; i < cuadros; i++) {
    v.tiempo.avanzar(4000);
    await v.subirCuadro();
  }
  await v.operar({ tipo: 'cerrar', aunqueFalte: true, motivo: 'Se acabó el tiempo' });
  await v.operar({ tipo: 'subido' });
  const hallazgos = () => v.almacen.buscar('hallazgos', { inspeccion: v.id });
  const expediente = () => v.almacen.uno('expedientes', { inspeccion: v.id });
  const tarea = () => v.almacen.exigir('tareas', `consolidar:${v.id}`);
  const estimacion = (hallazgo: string) => v.almacen.uno('estimaciones', { hallazgo });
  return { ...v, hallazgos, expediente, tarea, estimacion };
}
