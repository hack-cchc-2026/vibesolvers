import { alAzar, type Firmado, firmar } from '../acceso/firmas.ts';
import { armarPlan } from '../dominio/plan.ts';
import type { Antecedentes } from '../dominio/riesgo.ts';
import type { Enlace, Inspeccion, Persona } from '../dominio/tipos.ts';
import { Rechazo } from './errores.ts';
import { proyectoDe } from './datos.ts';
import type { Puertos } from './puertos.ts';

const HORA = 3_600_000;
const VIGENCIA_ENLACE = 48 * HORA;

/** Lo que ya falló en el proyecto: hace que el plan parta por ahí (D8). */
export function antecedentesDe(p: Pick<Puertos, 'almacen'>): Antecedentes {
  const porPunto: Record<string, number> = {};
  const porContraparte: Record<string, number> = {};
  for (const h of p.almacen.buscar('hallazgos')) {
    if (h.estado === 'descartado' || h.estado === 'propuesto' || h.estado === 'por_confirmar') continue;
    if (h.punto) porPunto[h.punto] = (porPunto[h.punto] ?? 0) + 1;
    if (h.contraparte) porContraparte[h.contraparte] = (porContraparte[h.contraparte] ?? 0) + 1;
  }
  return { porPunto, porContraparte };
}

export interface DatosInspeccion {
  unidad: string;
  modo: 'guiada' | 'lista';
  /** Una persona del proyecto, o el nombre de alguien externo. */
  inspector: { persona: string } | { nombre: string };
  programadaPara: string | null;
}

function inspectorDe(p: Puertos, datos: DatosInspeccion['inspector']): Inspeccion['inspector'] {
  if ('nombre' in datos) return { persona: null, nombre: datos.nombre };
  const persona: Persona = p.almacen.exigir('personas', datos.persona);
  if (persona.rol === 'auditor') throw new Rechazo(`${persona.nombre} es auditor: no inspecciona`);
  return { persona: persona.id, nombre: persona.nombre };
}

/** Deja la visita lista: con su plan armado por riesgo, aunque después falte la señal. */
export function programarInspeccion(p: Puertos, datos: DatosInspeccion, quien: string): Inspeccion {
  const unidad = p.almacen.exigir('unidades', datos.unidad);
  if (unidad.apta) throw new Rechazo(`${unidad.nombre} ya está apta`);
  const abierta = p.almacen.uno('inspecciones', {
    unidad: unidad.id,
    estado: ['programada', 'en_curso', 'cerrada'],
  });
  if (abierta) throw new Rechazo(`${unidad.nombre} ya tiene la inspección ${abierta.id} sin terminar`);
  const inspector = inspectorDe(p, datos.inspector);
  return p.almacen.transaccion(() => {
    const inspeccion: Inspeccion = {
      id: p.almacen.siguienteId('INS'),
      unidad: unidad.id,
      tipo: 'inicial',
      modo: datos.modo,
      inspector,
      estado: 'programada',
      programadaPara: datos.programadaPara,
      inicio: null,
      fin: null,
      puntoActual: null,
      recintoActual: null,
      ordenes: [],
      resumen: null,
    };
    p.almacen.guardar('inspecciones', inspeccion, quien, 'programar');
    const plan = armarPlan({
      inspeccion: inspeccion.id,
      planta: p.almacen.exigir('plantas', unidad.planta),
      base: p.almacen.buscar('puntos'),
      contrapartes: p.almacen.buscar('contrapartes'),
      antecedentes: antecedentesDe(p),
    });
    for (const punto of plan) p.almacen.guardar('plan', punto, quien, 'planificar');
    return inspeccion;
  });
}

/** Enlace para el celular de quien inspecciona. Al crear uno, los anteriores dejan de servir. */
export async function crearEnlaceInspector(
  p: Puertos,
  id: string,
  quien: string,
): Promise<{ enlace: Enlace; url: string }> {
  const inspeccion = p.almacen.exigir('inspecciones', id);
  if (inspeccion.estado === 'consolidada') throw new Rechazo('Esa inspección ya terminó');
  const vence = new Date(p.almacen.ahora().getTime() + VIGENCIA_ENLACE);
  const enlace = p.almacen.transaccion(() => {
    for (const previo of p.almacen.buscar('enlaces', { tipo: 'inspector', alcance: id, revocado: false })) {
      p.almacen.guardar('enlaces', { ...previo, revocado: true }, quien, 'revocar');
    }
    return p.almacen.guardar(
      'enlaces',
      {
        id: p.almacen.siguienteId('ENL'),
        tipo: 'inspector',
        alcance: id,
        para: inspeccion.inspector.nombre,
        vence: vence.toISOString(),
        revocado: false,
        dispositivo: null,
        abierto: null,
      },
      quien,
      'crear',
    );
  });
  const codigo = await firmar(
    p.ajustes.secreto,
    'inspector',
    { proyecto: proyectoDe(p).id, inspeccion: id, enlace: enlace.id },
    vence,
  );
  return { enlace, url: `${p.ajustes.urlPublica}/i#${codigo}` };
}

export function revocarEnlace(p: Puertos, id: string, quien: string): Enlace {
  return p.almacen.cambiar('enlaces', id, { revocado: true }, quien, 'revocar');
}

/** El primer celular que abre el enlace se queda con él. */
export function abrirEnlaceInspector(
  p: Puertos,
  contenido: Firmado<'inspector'>,
  dispositivo: string | null,
): { dispositivo: string; vence: string } {
  const enlace = p.almacen.leer('enlaces', contenido.enlace);
  if (!enlace || enlace.revocado || enlace.alcance !== contenido.inspeccion) {
    throw new Rechazo('Este enlace ya no sirve. Pide uno nuevo', 410);
  }
  if (enlace.dispositivo) {
    if (enlace.dispositivo !== dispositivo) {
      throw new Rechazo('Este enlace ya se abrió en otro celular. Pide uno nuevo', 403);
    }
    return { dispositivo: enlace.dispositivo, vence: enlace.vence };
  }
  const nuevo = dispositivo ?? alAzar();
  p.almacen.guardar(
    'enlaces',
    { ...enlace, dispositivo: nuevo, abierto: p.almacen.ahora().toISOString() },
    enlace.id,
    'abrir',
  );
  return { dispositivo: nuevo, vence: enlace.vence };
}
