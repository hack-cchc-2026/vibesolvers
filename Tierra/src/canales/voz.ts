import { FaltaAcceso, Rechazo } from '../casos/errores.ts';

/**
 * El servicio de voz (ElevenLabs). Solo oye y habla: cada turno lo manda como texto a nuestro
 * servidor, y lo que se dice sale del Guía. La conversación la abre el celular con un permiso de un
 * rato que se pide aquí, para que la clave nunca llegue al navegador.
 */
export interface ServicioVoz {
  /** Por qué no está disponible. `null` si está todo. */
  readonly falta: FaltaAcceso | null;
  permiso(): Promise<string>;
  /** Lo que costó una conversación ya terminada, en dólares. */
  cuenta(conversacion: string): Promise<number>;
}

interface Claves {
  ELEVENLABS_API_KEY?: string;
  VOZ_AGENTE_ID: string;
  VOZ_SECRETO?: string;
}

const API = 'https://api.elevenlabs.io/v1/convai';

export function vozDe(claves: Claves, pedir: typeof fetch = fetch): ServicioVoz {
  const { ELEVENLABS_API_KEY: clave, VOZ_AGENTE_ID: agente, VOZ_SECRETO: secreto } = claves;
  const falta = !clave
    ? new FaltaAcceso('Falta la clave del servicio de voz', 'A5')
    : !agente || !secreto
      ? new FaltaAcceso('Falta crear el agente de voz con «npm run voz:crear»', 'A5')
      : null;

  async function consultar<T>(camino: string): Promise<T> {
    if (falta) throw falta;
    const r = await pedir(`${API}${camino}`, {
      headers: { 'xi-api-key': clave! },
      signal: AbortSignal.timeout(8000),
    }).catch((e) => {
      console.error('voz:', e);
      throw new Rechazo('El servicio de voz no responde', 502);
    });
    if (r.status === 401 || r.status === 403) {
      throw new FaltaAcceso('El servicio de voz no aceptó la clave', 'A5');
    }
    if (!r.ok) {
      console.error('voz:', r.status, (await r.text()).slice(0, 300));
      throw new Rechazo(`El servicio de voz respondió ${r.status}`, 502);
    }
    return r.json();
  }

  return {
    falta,
    async permiso() {
      const camino = `/conversation/token?agent_id=${encodeURIComponent(agente)}`;
      return (await consultar<{ token: string }>(camino)).token;
    },
    async cuenta(conversacion) {
      const { status, metadata } = await consultar<{
        status: string;
        metadata: { cost_fiat?: number | null };
      }>(`/conversations/${encodeURIComponent(conversacion)}`);
      const lista = status === 'done' || status === 'failed';
      if (!lista || typeof metadata.cost_fiat !== 'number') {
        throw new Rechazo('El servicio de voz todavía no tiene la cuenta de la conversación', 502);
      }
      return metadata.cost_fiat;
    },
  };
}
