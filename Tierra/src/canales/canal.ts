import type { FaltaAcceso } from '../casos/errores.ts';
import type { NombreCanal } from '../dominio/tipos.ts';
import { canalCorreo, type ClavesCorreo } from './correo.ts';
import { canalWhatsapp, type ClavesWhatsapp } from './whatsapp.ts';

/**
 * Por dónde se habla con quien repara. Cada servicio va detrás de la misma interfaz: si falta su
 * cuenta se sabe antes de escribir, y si rechaza un mensaje se prueba el otro.
 */

/** Un archivo que acompaña a un mensaje. El correo lleva los bytes; WhatsApp, de dónde bajarlo. */
export interface AdjuntoSaliente {
  nombre: string;
  tipo: string;
  url: string;
  leer(): Promise<Uint8Array | null>;
}

export interface Saliente {
  para: string;
  asunto: string;
  texto: string;
  html: string | null;
  /** Código del caso: va en la dirección a la que llega la respuesta. */
  codigo: string;
  /** El último mensaje de la otra parte, para quedar en la misma conversación. */
  enRespuestaA: string | null;
  adjuntos: AdjuntoSaliente[];
  /** Dónde avisar si el servicio lo aceptó y después no lo pudo entregar. */
  avisarEn: string;
}

export interface Canal {
  /** Por qué no se puede usar. `null` si está todo. */
  readonly falta: FaltaAcceso | null;
  /** Devuelve el identificador que le puso el servicio y desde qué dirección salió. */
  enviar(mensaje: Saliente): Promise<{ externo: string; de: string }>;
  /** Trae un archivo que el mensaje dejó guardado en el servicio. */
  bajar(url: string): Promise<{ bytes: Uint8Array; tipo: string }>;
}

export type Canales = Record<NombreCanal, Canal>;

export const crearCanales = (claves: ClavesCorreo & ClavesWhatsapp, pedir?: typeof fetch): Canales => ({
  correo: canalCorreo(claves, pedir),
  whatsapp: canalWhatsapp(claves, pedir),
});

/** Un archivo que llegó: con el mensaje, o por bajar del servicio. */
export interface AdjuntoRecibido {
  nombre: string;
  tipo: string;
  bytes: Uint8Array | null;
  url: string | null;
}

/** Un mensaje que llegó, ya leído, sin saber todavía de qué caso es. */
export interface Recibido {
  canal: NombreCanal;
  /** El identificador con que lo mandaron: si el servicio lo repite, se reconoce. */
  externo: string;
  de: string;
  nombre: string | null;
  para: string;
  asunto: string | null;
  texto: string;
  codigo: string | null;
  /** Mensajes nuestros que dice estar contestando. */
  enRespuestaA: string[];
  adjuntos: AdjuntoRecibido[];
  /** Por qué no se puede creer que lo mandó quien dice. Nulo si lo comprobó el servicio. */
  reparo: string | null;
  /** Lo mandó una máquina: «estoy de vacaciones». No es una respuesta. */
  automatico: boolean;
}
