import type { EstadoUnidad, VisitaQueToca } from '../dominio/cierre.ts';
import { bloqueos } from '../dominio/cierre.ts';
import { estaAbierto, faltaParaAprobar } from '../dominio/hallazgos.ts';
import { cobertura, type Cobertura } from '../dominio/plan.ts';
import type {
  Aviso,
  Caso,
  Expediente,
  Hallazgo,
  Inspeccion,
  Persona,
  Proyecto,
  Unidad,
} from '../dominio/tipos.ts';
import { type PorAbrir, viviendasPorAbrir } from './coordinacion/vista.ts';
import { proyectoDe } from './datos.ts';
import type { Puertos } from './puertos.ts';
import { situacionDe } from './unidades.ts';

type P = Pick<Puertos, 'almacen'>;

/** Algo que no avanza hasta que una persona decida. */
export interface Pendiente {
  id: string;
  tipo: 'aprobar' | 'comprobar' | 'apta' | Aviso['tipo'];
  titulo: string;
  detalle: string;
  caso: Caso;
  /** Punto de FALTA.md, si lo que falta es una cuenta o una clave. */
  falta: string | null;
  desde: string;
}

export interface FilaUnidad extends Unidad {
  estado: EstadoUnidad;
  abiertos: number;
  bloquean: number;
  expediente: Pick<Expediente, 'id' | 'estado'> | null;
  /** Qué visita se puede programar ahora. */
  toca: VisitaQueToca;
}

export interface VisitaEnMarcha extends Inspeccion {
  nombreUnidad: string;
  cobertura: Cobertura;
}

export interface Inicio {
  ahora: string;
  proyecto: Proyecto;
  bandeja: Pendiente[];
  /** Programadas, en curso, o cerradas mientras se arma su expediente. */
  visitas: VisitaEnMarcha[];
  /** Quiénes van a reparar hoy o el próximo día hábil. */
  porAbrir: PorAbrir[];
  unidades: FilaUnidad[];
  /** A quién se le puede asignar una inspección. */
  inspectores: Pick<Persona, 'id' | 'nombre'>[];
}

const cuantos = (n: number, uno: string, varios: string) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

function porAprobar(unidad: FilaUnidad, e: Expediente, hallazgos: ReturnType<typeof situacionDe>['hallazgos']): Pendiente {
  const propios = hallazgos.filter((h) => h.inspeccion === e.inspeccion && estaAbierto(h));
  const { porConfirmar } = faltaParaAprobar(propios);
  const bloquean = bloqueos(propios).length;
  return {
    id: e.id,
    tipo: 'aprobar',
    titulo: `${unidad.nombre}: expediente por aprobar`,
    detalle: [
      cuantos(propios.length, 'hallazgo', 'hallazgos'),
      porConfirmar.length > 0 && `${porConfirmar.length} por confirmar`,
      bloquean > 0 && cuantos(bloquean, 'bloquea la entrega', 'bloquean la entrega'),
    ]
      .filter(Boolean)
      .join(', '),
    caso: { unidad: unidad.id },
    falta: null,
    desde: e.creado,
  };
}

/** Alguien avisó que reparó algo: hay que volver a mirarlo. Si faltan otros, el responsable ve si espera. */
function porComprobar(unidad: FilaUnidad, listas: number, faltan: number, avisadas: Hallazgo[]): Pendiente {
  const otros = cuantos(faltan, 'hallazgo más sigue', 'hallazgos más siguen');
  return {
    id: `comprobar:${unidad.id}`,
    tipo: 'comprobar',
    titulo: `${unidad.nombre}: ${cuantos(listas, 'reparación', 'reparaciones')} por comprobar`,
    detalle: `Hay que volver a la vivienda.${faltan > 0 ? ` ${otros} en reparación` : ''}`,
    caso: { unidad: unidad.id },
    falta: null,
    desde: avisadas.map((h) => h.actualizado).sort()[0]!,
  };
}

/** Lo primero que ve el responsable: qué espera por él, qué está pasando y en qué va cada unidad. */
export function verInicio(p: P): Inicio {
  const { almacen } = p;
  const bandeja: Pendiente[] = [];
  const unidades = almacen.buscar('unidades').map((u): FilaUnidad => {
    const { estado, hallazgos, expedientes, inspecciones, toca } = situacionDe(p, u);
    const vigente = expedientes.at(-1) ?? null;
    const fila: FilaUnidad = {
      ...u,
      estado,
      abiertos: hallazgos.filter(estaAbierto).length,
      bloquean: bloqueos(hallazgos).length,
      expediente: vigente && { id: vigente.id, estado: vigente.estado },
      toca,
    };
    if (vigente?.estado === 'en_revision') bandeja.push(porAprobar(fila, vigente, hallazgos));
    if (toca.tipo === 'reinspeccion') {
      const avisadas = hallazgos.filter((h) => h.estado === 'por_verificar');
      bandeja.push(porComprobar(fila, toca.listas, toca.faltan, avisadas));
    }
    if (estado === 'por_decidir') {
      const menores = fila.abiertos;
      bandeja.push({
        id: `apta:${u.id}`,
        tipo: 'apta',
        titulo: `${u.nombre}: decidir si queda apta`,
        detalle: menores > 0 ? `Quedan ${cuantos(menores, 'hallazgo menor', 'hallazgos menores')}` : 'No quedan hallazgos abiertos',
        caso: { unidad: u.id },
        falta: null,
        // Espera desde que se aprobó el expediente, o desde que se volvió a comprobar lo reparado.
        desde: [vigente!.aprobado!.cuando, ...inspecciones.map((i) => i.fin ?? '')].sort().at(-1)!,
      });
    }
    return fila;
  });
  for (const a of almacen.buscar('avisos', { resuelto: null })) {
    const { id, tipo, titulo, detalle, falta, creado } = a;
    // Muchos avisos nombran solo la visita o el envío: se completa la unidad para saber dónde abrirlos.
    const unidad =
      a.caso.unidad ??
      (a.caso.inspeccion && almacen.leer('inspecciones', a.caso.inspeccion)?.unidad) ??
      (a.caso.envio && almacen.leer('envios', a.caso.envio)?.unidad);
    bandeja.push({ id, tipo, titulo, detalle, falta, desde: creado, caso: { ...a.caso, ...(unidad && { unidad }) } });
  }
  const visitas = almacen
    .buscar('inspecciones', { estado: ['programada', 'en_curso', 'cerrada'] })
    .map((i): VisitaEnMarcha => {
      const unidad = almacen.exigir('unidades', i.unidad);
      const { recorrido } = almacen.exigir('plantas', unidad.planta);
      return {
        ...i,
        nombreUnidad: unidad.nombre,
        cobertura: cobertura(almacen.buscar('plan', { inspeccion: i.id }), recorrido),
      };
    });
  return {
    ahora: almacen.ahora().toISOString(),
    proyecto: proyectoDe(p),
    bandeja: bandeja.sort((a, b) => a.desde.localeCompare(b.desde)),
    visitas,
    porAbrir: viviendasPorAbrir(p),
    unidades: unidades.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })),
    inspectores: almacen
      .buscar('personas')
      .filter((x) => x.rol !== 'auditor')
      .map(({ id, nombre }) => ({ id, nombre })),
  };
}
