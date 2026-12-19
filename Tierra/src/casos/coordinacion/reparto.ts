import { programar } from '../../almacen/tareas.ts';
import { canalesDe, codigoDe } from '../../dominio/contrapartes.ts';
import type { Envio } from '../../dominio/tipos.ts';
import { proyectoDe } from '../datos.ts';
import type { Puertos } from '../puertos.ts';

type P = Pick<Puertos, 'almacen' | 'directorio'>;

async function codigoLibre({ almacen, directorio }: P): Promise<string> {
  const { id } = proyectoDe({ almacen });
  for (;;) {
    const codigo = codigoDe(crypto.getRandomValues(new Uint8Array(5)));
    if (await directorio.anotarCodigo(codigo, id)) return codigo;
  }
}

/**
 * Deja cada hallazgo confirmado en el caso de la contraparte que le corresponde y programa el mensaje.
 * Se puede repetir: lo que ya está repartido no cambia. Al reasignar un hallazgo se vuelve a correr.
 */
export async function repartir(p: P, expediente: string): Promise<void> {
  const { almacen } = p;
  const { estado, inspeccion, unidad } = almacen.exigir('expedientes', expediente);
  if (estado !== 'aprobado') return;
  const porRepartir = () => {
    const repartidos = almacen.buscar('envios', { expediente }).flatMap((e) => e.hallazgos);
    return almacen
      .buscar('hallazgos', { inspeccion, estado: 'confirmado' })
      .filter((h) => h.contraparte && !repartidos.includes(h.id));
  };
  const contrapartes = [...new Set(porRepartir().map((h) => h.contraparte!))];
  for (const contraparte of contrapartes) {
    const codigo = await codigoLibre(p);
    almacen.transaccion(() => {
      const suyos = porRepartir().filter((h) => h.contraparte === contraparte).map((h) => h.id);
      if (suyos.length === 0) return;
      // Si ya tiene un caso por esta visita, se suma ahí: dos conversaciones por la misma casa confunden.
      const previo = almacen.uno('envios', { expediente, contraparte });
      const envio: Envio = previo
        ? { ...previo, hallazgos: [...previo.hallazgos, ...suyos] }
        : {
            id: almacen.siguienteId('ENV'),
            expediente,
            unidad,
            contraparte,
            codigo,
            canal: canalesDe(almacen.exigir('contrapartes', contraparte))[0] ?? 'correo',
            hallazgos: suyos,
            estado: 'pendiente',
            insistencias: 0,
            aclaraciones: 0,
            propuesta: null,
            propuestas: 0,
            ultimoContacto: null,
            documento: null,
            creado: almacen.ahora().toISOString(),
          };
      almacen.guardar('envios', envio, 'sistema', 'repartir');
      programar(almacen, 'escribir', `${envio.id}:primero:${suyos.join()}`, almacen.ahora(), {
        envio: envio.id,
        motivo: 'primero',
        hallazgos: suyos,
      });
    });
  }
}
