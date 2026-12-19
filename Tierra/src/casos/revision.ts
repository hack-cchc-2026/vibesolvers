import { programar } from '../almacen/tareas.ts';
import { estaEnviado, faltaParaAprobar, numerar } from '../dominio/hallazgos.ts';
import { recintoEn } from '../dominio/geometria.ts';
import type { Expediente, Hallazgo, Partida, Punto2D, Severidad } from '../dominio/tipos.ts';
import { proyectoDe } from './datos.ts';
import { reabrirCampos, resolverCampo, resolverPendientes } from './desenlaces.ts';
import { Rechazo } from './errores.ts';
import { estimarHallazgo, fijarMonto } from './estimaciones.ts';
import {
  anotarHallazgo,
  clasificar,
  moverHallazgo,
  responderHallazgo,
  ubicarHallazgo,
} from './hallazgos.ts';
import type { Puertos } from './puertos.ts';

/**
 * Lo que hace el responsable con un expediente antes de que salga: corrige, descarta, agrega y
 * aprueba. Cada corrección queda junto a lo que había propuesto el agente.
 */

type P = Pick<Puertos, 'almacen'>;

/** El expediente al que pertenece un hallazgo, si todavía se puede corregir. */
function enRevision(p: P, inspeccion: string): Expediente {
  const expediente = p.almacen.uno('expedientes', { inspeccion });
  if (!expediente) throw new Rechazo('El expediente todavía no está armado');
  if (expediente.estado === 'aprobado') throw new Rechazo('El expediente ya se aprobó');
  if (p.almacen.exigir('inspecciones', inspeccion).estado !== 'consolidada') {
    throw new Rechazo('El expediente se está armando de nuevo: espera a que termine');
  }
  return expediente;
}

// ─── Corregir un hallazgo

export type Costo =
  /** Una reparación de la base y cuánto hay que hacer. Sin fila, queda sin precio. */
  | { fila: string | null; cantidad: number | null }
  /** Un monto escrito a mano, cuando la base no tiene nada comparable. */
  | { total: number };

export interface Correccion {
  titulo?: string;
  descripcion?: string;
  justificacion?: string;
  partida?: Partida;
  severidad?: Severidad;
  contraparte?: string;
  lugar?: Punto2D;
  costo?: Costo;
}

function corregirCosto(p: P, h: Hallazgo, costo: Costo, quien: string): void {
  const sobre = { hallazgo: h.id };
  if (!proyectoDe(p).pagaReparaciones) throw new Rechazo('Este proyecto no estima costos');
  if ('total' in costo) {
    fijarMonto(p, h.id, costo.total, quien);
    resolverCampo(p, sobre, 'reparacion', null, quien);
    return;
  }
  const { cantidad } = costo;
  const fila = costo.fila ? p.almacen.exigir('costos', costo.fila) : null;
  const previa = p.almacen.uno('estimaciones', { hallazgo: h.id });
  const otraCantidad = fila && cantidad !== null && (cantidad !== previa?.cantidad || fila.unidad !== h.unidadCantidad);
  if (otraCantidad) {
    const suya = { cantidad, unidadCantidad: fila.unidad, origenCantidad: 'responsable' as const };
    p.almacen.guardar('hallazgos', { ...p.almacen.exigir('hallazgos', h.id), ...suya }, quien, 'corregir cantidad');
  }
  // Si la reparación era la misma, sigue constando quién la eligió.
  const otraFila = (fila?.id ?? null) !== (previa?.fila ?? null) || !previa;
  const e = estimarHallazgo(p, h.id, { fila: fila?.id ?? null, elegidaPor: otraFila ? 'responsable' : previa.elegidaPor }, quien);
  resolverCampo(p, sobre, 'reparacion', e.fila, quien);
  resolverCampo(p, sobre, 'cantidad', e.cantidad, quien);
}

/** Corrige un hallazgo. Una vez enviado solo cambia su costo, que es interno: lo demás ya lo leyeron. */
export function corregirHallazgo(p: P, id: string, c: Correccion, quien: string): Hallazgo {
  return p.almacen.transaccion(() => {
    const h = p.almacen.exigir('hallazgos', id);
    const { costo, lugar, ...campos } = c;
    if (lugar || Object.keys(campos).length > 0) {
      if (estaEnviado(h)) throw new Rechazo(`${id} ya se envió: ahora solo se puede corregir su costo`);
      enRevision(p, h.inspeccion);
    }
    if (campos.contraparte) p.almacen.exigir('contrapartes', campos.contraparte);
    if (Object.keys(campos).length > 0) {
      const nuevo = { ...h, ...campos };
      const cambiaClase = nuevo.partida !== h.partida || nuevo.severidad !== h.severidad;
      const reglas = cambiaClase ? clasificar(p, nuevo) : null;
      // La contraparte sigue a la partida, salvo que la persona haya elegido una.
      const contraparte = campos.contraparte ?? (nuevo.partida !== h.partida ? reglas!.contraparte : h.contraparte);
      const escribio = (['titulo', 'descripcion', 'justificacion'] as const).some((k) => nuevo[k] !== h[k]);
      p.almacen.guardar(
        'hallazgos',
        {
          ...nuevo,
          ...reglas,
          contraparte,
          redactadoPor: escribio ? 'responsable' : h.redactadoPor,
          actualizado: p.almacen.ahora().toISOString(),
        },
        quien,
        'corregir',
      );
      for (const campo of ['partida', 'severidad', 'descripcion'] as const) {
        if (c[campo] !== undefined) resolverCampo(p, { hallazgo: id }, campo, c[campo], quien);
      }
    }
    if (lugar) {
      const movido = ubicarHallazgo(p, id, lugar, quien);
      if (movido.elemento !== h.elemento) resolverCampo(p, { hallazgo: id }, 'elemento', movido.elemento, quien);
    }
    if (costo) corregirCosto(p, p.almacen.exigir('hallazgos', id), costo, quien);
    return p.almacen.exigir('hallazgos', id);
  });
}

// ─── Confirmar, descartar, recuperar y agregar

export type DecisionHallazgo =
  | { accion: 'confirmar' }
  | { accion: 'descartar'; motivo: string }
  | { accion: 'recuperar' };

export function decidirHallazgo(p: P, id: string, d: DecisionHallazgo, quien: string): Hallazgo {
  const h = p.almacen.exigir('hallazgos', id);
  enRevision(p, h.inspeccion);
  if (d.accion !== 'recuperar') {
    const motivo = d.accion === 'descartar' ? d.motivo : null;
    return responderHallazgo(p, id, d.accion === 'confirmar', { quien, ms: h.ms ?? 0, motivo }).hallazgo;
  }
  return p.almacen.transaccion(() => {
    const vuelto = moverHallazgo(p, id, 'recuperar', quien, { motivoDescarte: null });
    const punto = h.puntoPlan && p.almacen.leer('plan', h.puntoPlan);
    if (punto) p.almacen.guardar('plan', { ...punto, estado: 'hallazgo', motivo: null }, quien, 'resolver');
    reabrirCampos(p, { hallazgo: id }, quien);
    resolverCampo(p, { hallazgo: id }, 'hallazgo', 'sí', quien);
    return vuelto;
  });
}

export interface NuevoHallazgo {
  lugar: Punto2D;
  titulo: string;
  descripcion: string;
  partida: Partida;
  severidad: Severidad;
}

/** Algo que el responsable sabe y que no quedó en la visita. Nace confirmado. */
export function agregarHallazgo(p: P, expediente: string, nuevo: NuevoHallazgo, quien: string): Hallazgo {
  const { inspeccion: id } = p.almacen.exigir('expedientes', expediente);
  enRevision(p, id);
  const inspeccion = p.almacen.exigir('inspecciones', id);
  const unidad = p.almacen.exigir('unidades', inspeccion.unidad);
  const recinto = recintoEn(p.almacen.exigir('plantas', unidad.planta), nuevo.lugar);
  if (!recinto) throw new Rechazo('Ese lugar está fuera de la planta');
  return p.almacen.transaccion(() => {
    const h = anotarHallazgo(
      p,
      inspeccion,
      { ...nuevo, puntoPlan: null, recinto: recinto.id, elemento: null, justificacion: '', ms: null },
      { origen: 'responsable', estado: 'confirmado', quien },
    );
    estimarHallazgo(p, h.id, null, quien);
    return p.almacen.exigir('hallazgos', h.id);
  });
}

// ─── El expediente

export function corregirExpediente(
  p: P,
  id: string,
  cambios: Partial<Pick<Expediente, 'resumen' | 'incluirCostos'>>,
  quien: string,
): Expediente {
  const expediente = p.almacen.exigir('expedientes', id);
  enRevision(p, expediente.inspeccion);
  return p.almacen.guardar('expedientes', { ...expediente, ...cambios }, quien, 'corregir');
}

const enLista = (hallazgos: Hallazgo[]) => hallazgos.map((h) => h.id).join(', ');

/**
 * El responsable da el visto bueno. Lo que no corrigió queda confirmado, y la numeración, fija: desde
 * aquí la conocen las contrapartes. El envío parte solo, en cuanto se guarda.
 */
export function aprobarExpediente(p: P, id: string, incluirCostos: boolean, quien: string): Expediente {
  const expediente = p.almacen.exigir('expedientes', id);
  enRevision(p, expediente.inspeccion);
  const hallazgos = p.almacen
    .buscar('hallazgos', { inspeccion: expediente.inspeccion })
    .filter((h) => h.estado !== 'descartado');
  const { porConfirmar, sinContraparte } = faltaParaAprobar(hallazgos);
  if (porConfirmar.length > 0) throw new Rechazo(`Falta confirmar o descartar ${enLista(porConfirmar)}`);
  if (sinContraparte.length > 0) throw new Rechazo(`Falta decir quién repara ${enLista(sinContraparte)}`);
  return p.almacen.transaccion(() => {
    for (const h of hallazgos) resolverPendientes(p, { hallazgo: h.id }, 'confirmado', quien);
    programar(p.almacen, 'repartir', id, p.almacen.ahora());
    return p.almacen.guardar(
      'expedientes',
      {
        ...expediente,
        estado: 'aprobado',
        incluirCostos,
        orden: [...numerar(hallazgos).keys()],
        aprobado: { por: quien, cuando: p.almacen.ahora().toISOString() },
      },
      quien,
      'aprobar',
    );
  });
}
