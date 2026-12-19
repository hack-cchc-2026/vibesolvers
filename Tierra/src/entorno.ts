import type { DirectorioDO } from './almacen/directorio-do.ts';
import type { ProyectoDO } from './almacen/proyecto-do.ts';

/** Lo que Cloudflare le entrega al Worker. Los opcionales dependen de cuentas del equipo (FALTA.md). */
export interface Entorno {
  PROYECTO: DurableObjectNamespace<ProyectoDO>;
  DIRECTORIO: DurableObjectNamespace<DirectorioDO>;
  ARCHIVOS: R2Bucket;
  WEB: Fetcher;
  EMAIL?: SendEmail;
  NAVEGADOR?: Fetcher;

  URL_PUBLICA: string;
  ANTHROPIC_URL: string;
  MODELO_GUIA: string;
  MODELO_REVISOR: string;
  MODELO_REDACTOR: string;
  MODELO_COORDINADOR: string;
  CORREO_DESDE: string;
  WHATSAPP_DESDE: string;
  VOZ_AGENTE_ID: string;

  SECRETO_FIRMA: string;
  ANTHROPIC_API_KEY?: string;
  ELEVENLABS_API_KEY?: string;
  VOZ_SECRETO?: string;
  VOZ_WEBHOOK_SECRETO?: string;
  CORREO_API_CLAVE?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  /** Solo en un computador: muestra en pantalla el enlace de ingreso en vez de mandarlo por correo. */
  MODO_LOCAL?: string;
}
