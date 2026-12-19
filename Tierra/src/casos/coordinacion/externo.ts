import type { Evidencia, Proyecto, Tramo } from '../../dominio/tipos.ts';
import { proyectoDe } from '../datos.ts';
import type { Puertos } from '../puertos.ts';
import { verUnidad, type VistaHallazgo, type VistaUnidad } from '../unidades.ts';
import { casoDe } from './caso.ts';

/**
 * Lo que ve una contraparte al abrir su enlace: sus puntos con su respaldo. Nada de los demás, ni de
 * lo que es interno: notas del inspector, dudas del agente, y costos si el responsable no lo decidió.
 */

type P = Pick<Puertos, 'almacen'>;

export interface VistaExterna
  extends Pick<
    VistaUnidad,
    | 'ahora'
    | 'planta'
    | 'capturas'
    | 'cuadros'
    | 'mediciones'
    | 'tramos'
    | 'adjuntos'
    | 'puntos'
    | 'contrapartes'
    | 'costos'
  > {
  proyecto: Pick<Proyecto, 'nombre' | 'organizacion'>;
  unidad: { nombre: string; entregaEl: string | null };
  contraparte: string;
  codigo: string;
  conCostos: boolean;
  hallazgos: VistaHallazgo[];
}

const VISIBLES: Evidencia['tipo'][] = ['captura', 'cuadro', 'medicion', 'tramo'];

/** Cuánto del video se muestra si el hallazgo no dice hasta dónde va. */
const MIRADA_MS = 30_000;

const seVeEn = (t: Tramo, e: Evidencia) => {
  const desde = e.desdeMs ?? 0;
  return t.inspeccion === e.ref && t.desdeMs <= (e.hastaMs ?? desde + MIRADA_MS) && t.hastaMs >= desde;
};

export function verCasoExterno(p: P, envio: string): VistaExterna {
  const { almacen } = p;
  const caso = casoDe(p, envio);
  const v = verUnidad(p, caso.unidad.id);
  const conCostos = caso.expediente.incluirCostos;
  const esSuyo = (e: Evidencia) =>
    e.tipo === 'mensaje' ? almacen.leer('mensajes', e.ref.split('/')[0]!)?.envio === envio : VISIBLES.includes(e.tipo);
  const hallazgos = v.hallazgos
    .filter((h) => caso.envio.hallazgos.includes(h.id) && h.estado !== 'descartado')
    .map(
      (h): VistaHallazgo => ({
        ...h,
        motivos: [],
        revisar: [],
        evidencias: h.evidencias.filter(esSuyo),
        comprobaciones: h.comprobaciones
          .filter((c) => c.resultado !== 'sin_revisar')
          .map((c) => ({ ...c, inspector: null })),
        estimacion: conCostos ? h.estimacion : null,
      }),
    );
  const evidencias = hallazgos.flatMap((h) => h.evidencias);
  const citado = (tipo: Evidencia['tipo'], id: string) => evidencias.some((e) => e.tipo === tipo && e.ref === id);
  return {
    ahora: v.ahora,
    proyecto: { nombre: caso.proyecto.nombre, organizacion: caso.proyecto.organizacion },
    unidad: { nombre: caso.unidad.nombre, entregaEl: caso.unidad.entregaEl },
    contraparte: caso.contraparte.nombre,
    codigo: caso.envio.codigo,
    conCostos,
    planta: v.planta,
    hallazgos,
    capturas: v.capturas.filter((c) => citado('captura', c.id)),
    cuadros: v.cuadros.filter((c) => citado('cuadro', c.id)),
    mediciones: v.mediciones.filter((m) => citado('medicion', m.id)),
    tramos: v.tramos.filter((t) => evidencias.some((e) => e.tipo === 'tramo' && seVeEn(t, e))),
    adjuntos: v.adjuntos.filter((a) => citado('mensaje', a.ref)),
    puntos: v.puntos.filter((x) => hallazgos.some((h) => h.punto === x.id)),
    contrapartes: [caso.contraparte],
    costos: v.costos.filter((c) => hallazgos.some((h) => h.estimacion?.fila === c.id)),
  };
}

/** Deja anotada la primera vez que lo abre: así se sabe si al menos lo vio. */
export function abrirCaso(p: P, envio: string, enlace: string, quien: string): VistaExterna {
  const { almacen } = p;
  if (!almacen.exigir('enlaces', enlace).abierto) {
    almacen.cambiar('enlaces', enlace, { abierto: almacen.ahora().toISOString() }, quien, 'abrir');
  }
  return verCasoExterno(p, envio);
}

/** Dónde está guardado un archivo, si es de los que respaldan sus puntos. */
export function archivoDelCaso(p: P, envio: string, camino: string): string | null {
  const clave = `${proyectoDe(p).id}/${camino}`;
  const { capturas, cuadros, tramos } = verCasoExterno(p, envio);
  return [...capturas, ...cuadros, ...tramos].some((x) => x.clave === clave) ? clave : null;
}
