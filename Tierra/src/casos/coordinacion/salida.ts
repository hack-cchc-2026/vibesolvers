import { programar, cancelar } from '../../almacen/tareas.ts';
import { canalesDe, direccionDe } from '../../dominio/contrapartes.ts';
import { vence } from '../../dominio/insistencia.ts';
import type { Mensaje, NombreCanal } from '../../dominio/tipos.ts';
import { avisar, resolverAvisosDe } from '../avisos.ts';
import { FaltaAcceso } from '../errores.ts';
import { moverHallazgo } from '../hallazgos.ts';
import type { Puertos } from '../puertos.ts';
import { armarCarta, type Contenido } from './cartas.ts';
import { casoDe, enlaceDe, espera, puntosDe } from './caso.ts';
import { fotosAdjuntas } from './respaldo.ts';

/**
 * Lo que sale hacia quien repara. Primero se guarda y después se manda: si el servidor se cae o el
 * servicio falla, el mensaje no se pierde ni se escribe dos veces.
 */

type P = Pick<Puertos, 'almacen' | 'ajustes'>;

/** Un mensaje por escribir: lo que dice, quién lo redactó y por dónde va. */
export interface Borrador extends Contenido {
  redactadoPor: 'agente' | 'plantilla' | 'persona';
  decision: string | null;
  /** Si no se indica, el último por el que se habló. */
  canal?: NombreCanal;
}

/**
 * Deja un mensaje en la fila de salida. `junto` corre en la misma transacción: si devuelve falso, algo
 * cambió mientras se redactaba y el mensaje ya no corresponde.
 */
export async function escribir(
  p: P,
  envio: string,
  b: Borrador,
  quien: string,
  junto: () => boolean = () => true,
): Promise<Mensaje | null> {
  const { almacen } = p;
  const { url } = await enlaceDe(p, envio);
  const caso = casoDe(p, envio);
  const canal = b.canal ?? caso.envio.canal;
  const carta = armarCarta(p, caso, b, url, canal);
  return almacen.transaccion(() => {
    if (!junto()) return null;
    const mensaje = almacen.guardar(
      'mensajes',
      {
        id: almacen.siguienteId('MEN'),
        envio,
        contraparte: caso.contraparte.id,
        direccion: 'saliente',
        canal,
        de: '',
        para: direccionDe(caso.contraparte, canal) ?? '',
        ...carta,
        adjuntos: [],
        original: null,
        estado: 'por_enviar',
        motivo: b.motivo,
        entendido: null,
        error: null,
        descartados: [],
        decision: b.decision,
        externo: null,
        redactadoPor: b.redactadoPor,
        fotosDe: b.fotosDe ?? [],
        cuando: almacen.ahora().toISOString(),
      },
      quien,
      'escribir',
    );
    programar(almacen, 'mandar', mensaje.id, almacen.ahora());
    return mensaje;
  });
}

// ─── Mandarlo

/** Desde cuándo se cuenta el plazo para volver a escribir, si queda algo por contestar. */
export function esperarRespuesta(p: Pick<Puertos, 'almacen'>, envio: string): void {
  const caso = casoDe(p, envio);
  if (espera(caso)) {
    programar(p.almacen, 'insistir', envio, vence(p.almacen.ahora(), caso.proyecto.plazos), { envio });
  } else {
    cancelar(p.almacen, 'insistir', envio);
  }
}

function quedoEnviado(
  p: Pick<Puertos, 'almacen'>,
  id: string,
  como: Pick<Mensaje, 'canal' | 'externo' | 'de' | 'para'>,
): void {
  const { almacen } = p;
  almacen.transaccion(() => {
    const cuando = almacen.ahora().toISOString();
    const m = almacen.guardar(
      'mensajes',
      { ...almacen.exigir('mensajes', id), ...como, estado: 'enviado', error: null, cuando },
      'sistema',
      'enviar',
    );
    const envio = almacen.exigir('envios', m.envio!);
    const espera = m.motivo === 'primero' || ['pendiente', 'fallido', 'escalado'].includes(envio.estado);
    const estado = espera ? 'enviado' : envio.estado;
    almacen.guardar('envios', { ...envio, estado, ultimoContacto: cuando }, 'sistema', 'contactar');
    if (m.motivo === 'primero') {
      for (const h of envio.hallazgos) {
        if (almacen.exigir('hallazgos', h).estado === 'confirmado') moverHallazgo(p, h, 'enviar', 'coordinador');
      }
    }
    resolverAvisosDe(p, { unidad: envio.unidad, envio: envio.id }, ['envio_fallido'], 'sistema', 'Se pudo enviar');
    esperarRespuesta(p, envio.id);
  });
}

/** No salió por ningún canal. Queda escrito, y alguien tiene que saberlo. */
export function noSePudoMandar(p: Pick<Puertos, 'almacen'>, id: string, error: string, falta: string | null = null): void {
  const { almacen } = p;
  almacen.transaccion(() => {
    const m = almacen.cambiar('mensajes', id, { estado: 'fallido', error }, 'sistema', 'fallar');
    const envio = almacen.exigir('envios', m.envio!);
    if (envio.estado === 'pendiente') almacen.guardar('envios', { ...envio, estado: 'fallido' }, 'sistema', 'fallar');
    const { nombre } = almacen.exigir('contrapartes', envio.contraparte);
    const unidad = almacen.exigir('unidades', envio.unidad).nombre;
    avisar(p, {
      tipo: 'envio_fallido',
      titulo: `No se le pudo escribir a ${nombre} por ${unidad}`,
      detalle: error,
      caso: { unidad: envio.unidad, envio: envio.id },
      falta,
    });
  });
}

const explicar = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Prueba el canal del mensaje y, si lo rechaza, el otro. Si falla por algo pasajero se reintenta; si
 * lo que falta es una cuenta o un contacto, reintentar no sirve y se avisa altiro.
 */
export async function mandar(p: Puertos, id: string): Promise<void> {
  const { almacen } = p;
  const m = almacen.exigir('mensajes', id);
  if (m.estado !== 'por_enviar' || !m.envio) return;
  const caso = casoDe(p, m.envio);
  const { contraparte, proyecto, envio } = caso;
  const canales = [...new Set([m.canal, ...canalesDe(contraparte)])].filter(
    (c) => direccionDe(contraparte, c) && !m.descartados.includes(c),
  );
  if (canales.length === 0) {
    const sinContacto = m.descartados.length === 0;
    const error = sinContacto ? 'No tiene correo ni WhatsApp registrado' : (m.error ?? 'Ningún canal lo entregó');
    return noSePudoMandar(p, id, error, sinContacto ? 'D2' : null);
  }
  const { codigo } = await enlaceDe(p, envio.id);
  const anteriores = almacen.buscar('mensajes', { envio: envio.id }, { orden: 'id' });
  const errores: unknown[] = [];
  for (const nombre of canales) {
    const para = direccionDe(contraparte, nombre)!;
    try {
      const { externo, de } = await p.canales[nombre].enviar({
        para,
        asunto: m.asunto ?? '',
        texto: m.texto,
        html: m.html,
        codigo: envio.codigo,
        // Con un identificador de correo de verdad: el del servicio de respaldo no arma la conversación.
        enRespuestaA: anteriores.findLast((x) => x.canal === nombre && x.externo?.includes('@'))?.externo ?? null,
        adjuntos: fotosAdjuntas(p, puntosDe(p, caso, m.fotosDe), codigo),
        avisarEn: `${p.ajustes.urlPublica}/webhooks/whatsapp/estado?proyecto=${proyecto.id}&mensaje=${id}`,
      });
      return quedoEnviado(p, id, { canal: nombre, externo, de, para });
    } catch (e) {
      if (!(e instanceof FaltaAcceso)) console.error(`${nombre}:`, e);
      errores.push(e);
    }
  }
  const detalle = errores.map(explicar).join('. ');
  const faltas = errores.filter((e) => e instanceof FaltaAcceso);
  if (faltas.length < errores.length) throw new Error(detalle);
  noSePudoMandar(p, id, detalle, faltas[0]!.falta);
}

/** El servicio lo había aceptado y después avisó que no llegó: se manda por el otro canal. */
export function entregaFallida(
  p: Pick<Puertos, 'almacen'>,
  id: string,
  canal: NombreCanal,
  error: string,
): void {
  const { almacen } = p;
  const m = almacen.leer('mensajes', id);
  // Un mensaje largo va en varias partes y cada una avisa: basta con la primera.
  if (m?.estado !== 'enviado' || m.canal !== canal) return;
  almacen.transaccion(() => {
    almacen.guardar(
      'mensajes',
      { ...m, estado: 'por_enviar', error, descartados: [...m.descartados, m.canal] },
      'sistema',
      'no se entregó',
    );
    programar(almacen, 'mandar', id, almacen.ahora());
  });
}
