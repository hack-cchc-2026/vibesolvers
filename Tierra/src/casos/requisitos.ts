import { canalesDe } from '../dominio/contrapartes.ts';
import type { FaltaAcceso } from './errores.ts';
import type { Puertos } from './puertos.ts';

/** Algo que el sistema necesita de afuera. Si no está, se dice qué deja de funcionar. */
export interface Requisito {
  /** Punto de FALTA.md que lo resuelve. */
  falta: string;
  nombre: string;
  listo: boolean;
  /** Qué pasa mientras no esté, o con qué está funcionando. */
  detalle: string;
}

const servicio = (nombre: string, falta: FaltaAcceso | null, punto: string, listo: string, sin: string): Requisito => ({
  falta: falta?.falta ?? punto,
  nombre,
  listo: falta === null,
  detalle: falta ? `${falta.message}. ${sin}` : listo,
});

/** Qué está conectado y qué falta. `origen` es la dirección con que se está abriendo el panel. */
export function verRequisitos(p: Puertos, origen: string): Requisito[] {
  const sinContacto = p.almacen.buscar('contrapartes').filter((c) => canalesDe(c).length === 0);
  const { urlPublica } = p.ajustes;
  return [
    servicio(
      'Agentes',
      p.arnes.falta,
      'A4',
      'Los cuatro agentes responden con Claude',
      'La visita funciona como lista, y el expediente se arma solo con las reglas',
    ),
    servicio(
      'Voz de la inspección',
      p.voz.falta,
      'A5',
      'El celular conversa con el servicio de voz',
      'El celular usa la voz de su navegador, o el texto',
    ),
    servicio(
      'Correo',
      p.canales.correo.falta,
      'A3',
      'Los correos salen y las respuestas vuelven a su caso',
      'A las contrapartes se les escribe solo por WhatsApp',
    ),
    servicio(
      'WhatsApp',
      p.canales.whatsapp.falta,
      'A7',
      'Los mensajes salen y las respuestas vuelven a su caso',
      'A las contrapartes se les escribe solo por correo',
    ),
    {
      falta: 'A3',
      nombre: 'Dirección pública',
      listo: urlPublica === origen,
      detalle:
        urlPublica === origen
          ? `Los enlaces que se mandan llevan a ${urlPublica}`
          : `Los enlaces que se mandan llevan a ${urlPublica}, y esta página está en ${origen}. Corrige URL_PUBLICA`,
    },
    {
      falta: 'D2',
      nombre: 'Contacto de las contrapartes',
      listo: sinContacto.length === 0,
      detalle:
        sinContacto.length === 0
          ? 'Todas tienen correo o WhatsApp'
          : `Sin correo ni WhatsApp: ${sinContacto.map((c) => c.nombre).join(', ')}. No se les puede enviar nada`,
    },
  ];
}
