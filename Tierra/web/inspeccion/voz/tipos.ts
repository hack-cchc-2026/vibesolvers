export type EstadoVoz = 'conectando' | 'lista' | 'pensando' | 'hablando';

/** `servicio`: la voz de ElevenLabs. `navegador`: la del propio celular. `texto`: escribir y leer. */
export type Medio = 'servicio' | 'navegador' | 'texto';

export interface OidosVoz {
  estado(e: EstadoVoz): void;
  /** Lo que se le va entendiendo a la persona. */
  persona(texto: string, termino: boolean): void;
  agente(texto: string, termino: boolean): void;
  /** Algo no salió, pero se puede seguir conversando. */
  problema(mensaje: string): void;
  /** El micrófono no se puede usar: queda escribir. */
  sinMicrofono(mensaje: string): void;
  /** Se cortó y no vuelve sola. */
  cortada(motivo: string): void;
}

/** Una forma de conversar con el Guía. La visita no sabe cuál se está usando. */
export interface Voz {
  readonly medio: Medio;
  conectar(): Promise<void>;
  /** Con `seguido`, el micrófono queda abierto y los turnos se separan por los silencios. */
  microfono(abierto: boolean, seguido: boolean): void;
  /** Dice algo escrito, o un aviso de la aplicación entre paréntesis. */
  decir(texto: string): void;
  callar(): void;
  cerrar(): void;
}
