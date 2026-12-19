import { AlmacenMemoria } from '../../src/almacen/memoria.ts';
import { Rechazo } from '../../src/casos/errores.ts';
import { type EstadoVisita, verVisita } from '../../src/casos/estado-visita.ts';
import { type FotoTomada, operar, type Operacion, recibirFoto, type Sobre } from '../../src/casos/operaciones.ts';
import type { Accion } from '../../src/dominio/tipos.ts';

/** Lo que el inspector hizo y el servidor todavía no confirma. */
export type Pendiente =
  | (Sobre & { clase: 'operacion'; operacion: Operacion })
  | (Sobre & { clase: 'captura'; foto: Omit<FotoTomada, 'archivo'> });

/** Así se nombra en pantalla una foto que aún no sube. Su imagen está en la cola. */
export const SIN_SUBIR = 'sin-subir:';

const QUIEN = 'celular';

function aplicar(p: { almacen: AlmacenMemoria }, inspeccion: string, hecho: Pendiente): void {
  if (hecho.clase === 'operacion') operar(p, inspeccion, hecho, hecho.operacion, QUIEN);
  else recibirFoto(p, inspeccion, hecho, { ...hecho.foto, archivo: `${SIN_SUBIR}${hecho.clave}` }, QUIEN);
}

function cargar(base: EstadoVisita, reloj: () => Date): AlmacenMemoria {
  const almacen = new AlmacenMemoria(reloj);
  almacen.cargar('proyecto', [base.proyecto]);
  almacen.cargar('unidades', [base.unidad]);
  almacen.cargar('plantas', [base.planta]);
  almacen.cargar('inspecciones', [base.inspeccion]);
  almacen.cargar('puntos', base.base);
  almacen.cargar('plan', base.plan);
  almacen.cargar('hallazgos', [...base.reparaciones.map((r) => r.hallazgo), ...base.hallazgos]);
  almacen.cargar('mediciones', [...base.reparaciones.flatMap((r) => r.medicion ?? []), ...base.mediciones]);
  almacen.cargar('capturas', base.capturas);
  almacen.cargar('turnos', base.turnos);
  // De lo que ya subió basta saber qué creó cada operación: con eso se resuelven las referencias.
  almacen.cargar(
    'acciones',
    Object.entries(base.hechas).map(([id, creado]) => ({ id, creado, inspeccion: base.inspeccion.id }) as Accion),
  );
  return almacen;
}

/**
 * La visita como la ve el inspector: lo último que mandó el servidor más lo que todavía no sube,
 * con las mismas reglas. Si una regla rechaza algo, aquí se ignora: el motivo lo dirá el servidor.
 */
export function verConPendientes(
  base: EstadoVisita,
  pendientes: readonly Pendiente[],
  reloj: () => Date,
): EstadoVisita {
  const nuevos = pendientes.filter((x) => !(x.clave in base.hechas));
  if (nuevos.length === 0) return base;
  const p = { almacen: cargar(base, reloj) };
  for (const hecho of nuevos) {
    try {
      aplicar(p, base.inspeccion.id, hecho);
    } catch (e) {
      if (!(e instanceof Rechazo)) console.warn('copia local:', e);
    }
  }
  const { guia, voz, reparaciones } = base;
  return verVisita(p, base.inspeccion.id, { guia, voz, reparaciones });
}

/** Por qué las reglas no dejan hacer esto ahora, o nulo si se puede. Se sabe sin preguntar al servidor. */
export function porQueNo(vista: EstadoVisita, hecho: Pendiente, reloj: () => Date): string | null {
  try {
    aplicar({ almacen: cargar(vista, reloj) }, vista.inspeccion.id, hecho);
    return null;
  } catch (e) {
    if (e instanceof Rechazo) return e.message;
    throw e;
  }
}
