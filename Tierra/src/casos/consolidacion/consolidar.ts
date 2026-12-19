import { programar } from '../../almacen/tareas.ts';
import type { Expediente, Tarea } from '../../dominio/tipos.ts';
import { resolverAvisosDe } from '../avisos.ts';
import { programarCuentas } from '../cuenta-voz.ts';
import { Rechazo } from '../errores.ts';
import type { Puertos } from '../puertos.ts';
import { escribirFichas, hallazgosDe, sinFicha } from './fichas.ts';
import { escribirInforme } from './informe.ts';
import { segundaPasada } from './segunda-pasada.ts';
import { Trabajo } from './trabajo.ts';

/**
 * Lo que pasa solo al cerrar una visita: se revisa el video, se escribe y se estima cada hallazgo, y
 * queda un expediente para el responsable. Avanza por partes y guarda cada una: si el servidor se cae
 * a la mitad, sigue desde ahí. Sin agentes, el expediente sale igual, con las reglas, y lo dice.
 */

/** Lo que el expediente tiene que decir de sí mismo para que nadie crea que se hizo más. */
function observacionesDe(t: Trabajo): string[] {
  const observaciones: string[] = [];
  const total = t.avance.tramos?.length ?? 0;
  const sinMirar = total - t.avance.revisados.length;
  const pendientes = hallazgosDe(t).filter(sinFicha).length;
  if (t.sinAgentes) observaciones.push(`${t.sinAgentes}. Se armó solo con las reglas`);
  if (total === 0) {
    observaciones.push('La visita no tiene video, así que no hubo segunda pasada');
  } else if (sinMirar === total) {
    observaciones.push('Nadie revisó el video para buscar fallas que no se registraron');
  } else if (sinMirar > 0) {
    observaciones.push(`${sinMirar} de ${total} tramos del video quedaron sin la segunda pasada`);
  }
  if (pendientes > 0) {
    const cuales = pendientes === 1 ? '1 hallazgo quedó' : `${pendientes} hallazgos quedaron`;
    observaciones.push(`${cuales} con el texto de la visita y la reparación habitual de la base`);
  }
  return observaciones;
}

function guardarExpediente(t: Trabajo, informe: Pick<Expediente, 'resumen' | 'redactadoPor'>): void {
  const { almacen } = t.p;
  almacen.transaccion(() => {
    // Si se rehace antes de aprobarlo, es el mismo expediente.
    const previo = almacen.uno('expedientes', { inspeccion: t.id });
    almacen.guardar(
      'expedientes',
      {
        id: previo?.id ?? almacen.siguienteId('EXP'),
        unidad: t.visita.unidad.id,
        inspeccion: t.id,
        estado: 'en_revision',
        ...informe,
        observaciones: observacionesDe(t),
        orden: [],
        incluirCostos: previo?.incluirCostos ?? false,
        aprobado: null,
        creado: previo?.creado ?? almacen.ahora().toISOString(),
      },
      informe.redactadoPor === 'agente' ? 'redactor' : 'sistema',
      'armar',
    );
    almacen.cambiar('inspecciones', t.id, { estado: 'consolidada' }, 'sistema', 'consolidar');
    resolverAvisosDe(t.p, { inspeccion: t.id }, ['agente_fallo'], 'sistema', 'El expediente quedó armado');
  });
}

export async function consolidar(p: Puertos, tarea: Tarea): Promise<void> {
  if (p.almacen.exigir('inspecciones', tarea.clave).estado !== 'cerrada') return;
  const t = new Trabajo(p, tarea);
  if (tarea.intentos === 1) programarCuentas(p, t.id);
  // Las fichas no esperan al video. Las de lo que aparezca en él se escriben después.
  const partes = await Promise.allSettled([segundaPasada(t), escribirFichas(t)]);
  for (const parte of partes) if (parte.status === 'rejected') throw parte.reason;
  await escribirFichas(t);
  t.exigirCompleto();
  const informe = await escribirInforme(t);
  t.exigirCompleto();
  guardarExpediente(t, informe);
}

/**
 * Vuelve a armar un expediente que todavía no se aprueba: porque falló, o porque recién ahora están
 * los agentes. Se hace solo lo que había quedado pendiente.
 */
export function reconsolidar(p: Puertos, id: string, quien: string): void {
  const { almacen } = p;
  const inspeccion = almacen.exigir('inspecciones', id);
  if (inspeccion.estado !== 'cerrada' && inspeccion.estado !== 'consolidada') {
    throw new Rechazo('La visita todavía no se cierra');
  }
  if (almacen.uno('expedientes', { inspeccion: id })?.estado === 'aprobado') {
    throw new Rechazo('El expediente ya se aprobó');
  }
  const tarea = almacen.leer('tareas', `consolidar:${id}`);
  if (tarea?.estado === 'corriendo') throw new Rechazo('Ya se está armando');
  almacen.transaccion(() => {
    almacen.guardar('inspecciones', { ...inspeccion, estado: 'cerrada' }, quien, 'volver a consolidar');
    programar(almacen, 'consolidar', id, almacen.ahora(), tarea?.datos);
  });
}
