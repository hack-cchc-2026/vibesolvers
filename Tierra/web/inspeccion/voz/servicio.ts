import type { VoiceConversation } from '@elevenlabs/client';
import concatenador from '@elevenlabs/client/worklets/audioConcatProcessor.js?url';
import procesador from '@elevenlabs/client/worklets/rawAudioProcessor.js?url';
import { pedir } from '../../compartido/api.ts';
import type { OidosVoz, Voz } from './tipos.ts';

/** Al soltar el botón se escucha un poco más: la gente suelta justo con la última sílaba. */
const COLA_MICROFONO = 350;

interface Acceso {
  permiso: string;
  codigo: string;
  conversacion: string;
}

/** La voz de ElevenLabs. Escucha y habla allá, pero lo que responde lo decide siempre nuestro servidor. */
export class VozServicio implements Voz {
  readonly medio = 'servicio';
  readonly #camino: string;
  readonly #al: OidosVoz;
  #sesion: VoiceConversation | null = null;
  #cierre: ReturnType<typeof setTimeout> | undefined;

  constructor(camino: string, al: OidosVoz) {
    this.#camino = camino;
    this.#al = al;
  }

  async conectar(): Promise<void> {
    this.#al.estado('conectando');
    const [{ permiso, codigo, conversacion }, { Conversation }] = await Promise.all([
      pedir<Acceso>(`${this.#camino}/voz`, { metodo: 'POST' }),
      import('@elevenlabs/client'),
    ]);
    this.#sesion = await Conversation.startSession({
      conversationToken: permiso,
      connectionType: 'webrtc',
      textOnly: false,
      // Con esto, cada turno que llega a nuestro servidor dice de qué visita es.
      customLlmExtraBody: { codigo, conversacion },
      useWakeLock: false,
      workletPaths: { rawAudioProcessor: procesador, audioConcatProcessor: concatenador },
      onMessage: ({ role, message }) => {
        if (role === 'agent') return this.#al.agente(message, true);
        this.#al.persona(message, true);
        this.#al.estado('pensando');
      },
      // Si la interrumpen, el servicio avisa hasta dónde alcanzó a decir.
      onAgentResponseCorrection: (c) => this.#al.agente(c.corrected_agent_response, true),
      onIncomingEvent: (e: { type: string; tentative_user_transcription_event?: { user_transcript: string } }) => {
        const parcial = e.tentative_user_transcription_event?.user_transcript;
        if (parcial) this.#al.persona(parcial, false);
      },
      onModeChange: ({ mode }) => this.#al.estado(mode === 'speaking' ? 'hablando' : 'lista'),
      onError: (mensaje) => this.#al.problema(`La voz tuvo un problema: ${mensaje}`),
      onDisconnect: (d) => {
        if (!this.#sesion || d.reason === 'user') return;
        this.#sesion = null;
        this.#al.cortada(d.reason === 'error' ? 'Se cortó la voz' : 'La conversación terminó');
      },
    });
    this.#sesion.setMicMuted(true);
    this.#al.estado('lista');
  }

  microfono(abierto: boolean): void {
    clearTimeout(this.#cierre);
    if (abierto) this.#sesion?.setMicMuted(false);
    else this.#cierre = setTimeout(() => this.#sesion?.setMicMuted(true), COLA_MICROFONO);
  }

  decir(texto: string): void {
    this.#al.estado('pensando');
    this.#sesion?.sendUserMessage(texto);
  }

  callar(): void {
    this.#sesion?.setVolume({ volume: 0 });
    // Vuelve sola en la próxima respuesta: callar es para lo que está diciendo ahora.
    setTimeout(() => this.#sesion?.setVolume({ volume: 1 }), 2500);
  }

  cerrar(): void {
    clearTimeout(this.#cierre);
    const sesion = this.#sesion;
    this.#sesion = null;
    void sesion?.endSession();
  }
}
