import { cancelar, programar } from '../../almacen/tareas.ts';
import type { Recibido } from '../../canales/canal.ts';
import { asociar } from '../../dominio/mensajes.ts';
import { NOMBRE_CANAL } from '../../dominio/nombres.ts';
import type { Adjunto, Mensaje } from '../../dominio/tipos.ts';
import { avisar } from '../avisos.ts';
import type { Puertos } from '../puertos.ts';

/** Un mensaje que llegó de afuera, con sus archivos ya guardados. */
export interface Entrante extends Omit<Recibido, 'adjuntos'> {
  /** Contrapartes de este proyecto registradas con la dirección del que escribe. */
  contrapartes: string[];
  adjuntos: Adjunto[];
  /** Dónde quedó el mensaje tal como llegó. */
  original: string;
}

/** Quien escribe por partes manda dos o tres mensajes seguidos: se leen juntos. */
const ESPERA_LEER = 8000;

/** Deja un mensaje en su caso y programa su lectura. Si el servicio lo repite, no pasa nada. */
export function recibir(p: Pick<Puertos, 'almacen'>, e: Entrante): void {
  const { almacen } = p;
  if (almacen.uno('mensajes', { externo: e.externo })) return;
  const mandados = almacen.buscar('mensajes').filter((m) => m.direccion === 'saliente');
  const hallado = asociar(e, e.contrapartes, almacen.buscar('envios'), mandados, almacen.buscar('unidades'));
  const motivo = e.reparo ?? hallado.motivo;
  const { envio } = hallado;
  almacen.transaccion(() => {
    const mensaje: Mensaje = {
      id: almacen.siguienteId('MEN'),
      envio: envio?.id ?? null,
      contraparte: envio?.contraparte ?? e.contrapartes[0] ?? null,
      direccion: 'entrante',
      canal: e.canal,
      de: e.nombre ? `${e.nombre} <${e.de}>` : e.de,
      para: e.para,
      asunto: e.asunto,
      texto: e.texto,
      adjuntos: e.adjuntos,
      original: e.original,
      estado: e.automatico ? 'leido' : motivo ? 'sin_asignar' : 'por_leer',
      motivo: null,
      entendido: e.automatico ? 'Es una respuesta automática: no cuenta' : motivo,
      error: null,
      descartados: [],
      decision: null,
      externo: e.externo,
      redactadoPor: 'contraparte',
      html: null,
      fotosDe: [],
      cuando: almacen.ahora().toISOString(),
    };
    almacen.guardar('mensajes', mensaje, e.contrapartes[0] ?? 'sistema', 'recibir');
    if (e.automatico) return;
    if (motivo) {
      avisar(p, {
        tipo: 'sin_asignar',
        titulo: `Llegó un mensaje por ${NOMBRE_CANAL[e.canal]} que no se pudo asignar`,
        detalle: `${motivo}. Escribe ${mensaje.de || 'alguien sin identificar'}`,
        caso: { mensaje: mensaje.id },
      });
      return;
    }
    // Se le sigue hablando por donde contestó.
    almacen.guardar('envios', { ...envio!, canal: e.canal }, 'sistema', 'recibir');
    cancelar(almacen, 'insistir', envio!.id);
    programar(almacen, 'leer', envio!.id, new Date(almacen.ahora().getTime() + ESPERA_LEER));
  });
}
