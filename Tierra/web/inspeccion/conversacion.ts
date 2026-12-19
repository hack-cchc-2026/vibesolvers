import { ErrorApi } from '../compartido/api.ts';
import type { VisitaLocal } from './visita-local.ts';
import { puedeEscuchar, VozNavegador } from './voz/navegador.ts';
import { VozServicio } from './voz/servicio.ts';
import type { EstadoVoz, Medio, OidosVoz, Voz } from './voz/tipos.ts';

/** Lo que la aplicación le avisa al Guía. Va entre paréntesis para que sepa que no lo dijo nadie. */
export type Aviso = '(empieza la visita)' | '(sigue la visita)' | '(marcado en la pantalla)' | '(medición lista)';

export interface VistaVoz {
  medio: Medio | null;
  estado: EstadoVoz | 'apagada';
  /** El micrófono está abierto. */
  oyendo: boolean;
  /** El micrófono queda abierto y los turnos se separan por los silencios. */
  manosLibres: boolean;
  /** Lo último que dijo la persona, o lo que se le va entendiendo. */
  persona: string;
  /** Lo último que dijo el agente. */
  agente: string;
  problema: string | null;
}

/** Marcar varios puntos seguidos es un solo aviso. */
const JUNTAR_AVISOS = 700;

/**
 * La conversación con el Guía. Elige la mejor voz disponible y, si se cae, baja a la siguiente:
 * servicio de voz, voz del navegador, escribir. Si no hay agente, la visita sigue con la lista.
 */
export class Conversacion {
  vista: VistaVoz = {
    medio: null,
    estado: 'apagada',
    oyendo: false,
    manosLibres: false,
    persona: '',
    agente: '',
    problema: null,
  };
  readonly #visita: VisitaLocal;
  readonly #oyentes = new Set<() => void>();
  #voz: Voz | null = null;
  #aviso: { texto: Aviso; reloj: ReturnType<typeof setTimeout> } | null = null;

  constructor(visita: VisitaLocal) {
    this.#visita = visita;
  }

  suscribir = (alCambiar: () => void): (() => void) => {
    this.#oyentes.add(alCambiar);
    return () => this.#oyentes.delete(alCambiar);
  };

  leer = (): VistaVoz => this.vista;

  #poner(cambios: Partial<VistaVoz>) {
    this.vista = { ...this.vista, ...cambios };
    for (const avisar of this.#oyentes) avisar();
  }

  /** Las formas de conversar que sirven ahora, de mejor a peor. */
  #medios(): Medio[] {
    const { visita } = this.#visita.vista;
    if (!visita?.guia.disponible) return [];
    return [
      ...(visita.voz.disponible ? (['servicio'] as const) : []),
      ...(puedeEscuchar() ? (['navegador'] as const) : []),
      'texto',
    ];
  }

  #crear(medio: Medio): Voz {
    let voz: Voz | null = null;
    // Lo que avise una voz que ya se cambió por otra no cuenta.
    const si = (hacer: () => void) => {
      if (this.#voz === voz) hacer();
    };
    const al: OidosVoz = {
      estado: (estado) => si(() => this.#poner({ estado })),
      persona: (texto) => si(() => !texto.startsWith('(') && this.#poner({ persona: texto })),
      agente: (texto) => si(() => this.#poner({ agente: texto, problema: null })),
      problema: (problema) => si(() => this.#poner({ problema })),
      sinMicrofono: (problema) => si(() => this.#poner({ problema, oyendo: false, manosLibres: false })),
      cortada: (motivo) =>
        si(() => {
          this.#soltar();
          this.#poner({ problema: `${motivo}. Toca el micrófono para retomar.` });
        }),
    };
    const { camino } = this.#visita;
    voz = medio === 'servicio' ? new VozServicio(camino, al) : new VozNavegador(medio, camino, () => this.#visita.ms, al);
    return voz;
  }

  /** Empieza a conversar, o retoma. Tiene que llamarse dentro de un toque. */
  async conectar(): Promise<void> {
    if (this.#voz) return;
    const yaHablaron = this.#visita.vista.visita?.turnos.some((t) => t.quien === 'agente') ?? false;
    let motivo: string | null = null;
    for (const medio of this.#medios()) {
      const voz = this.#crear(medio);
      this.#voz = voz;
      this.#poner({ medio, estado: 'conectando', problema: motivo });
      try {
        await voz.conectar();
        if (this.#voz !== voz) return;
        voz.decir(yaHablaron ? '(sigue la visita)' : '(empieza la visita)');
        return;
      } catch (e) {
        if (this.#voz !== voz) return;
        voz.cerrar();
        motivo = e instanceof ErrorApi ? e.message : `No se pudo usar la voz: ${(e as Error).message}`;
      }
    }
    this.#soltar();
    this.#poner({ problema: motivo });
  }

  #soltar() {
    const voz = this.#voz;
    this.#voz = null;
    voz?.cerrar();
    this.#poner({ medio: null, estado: 'apagada', oyendo: false });
  }

  // ─── Hablar

  microfono(abierto: boolean): void {
    if (!this.#voz || this.vista.oyendo === abierto) return;
    if (abierto) this.#olvidarAviso();
    this.#poner({ oyendo: abierto, ...(abierto && { persona: '', problema: null }) });
    this.#voz.microfono(abierto, this.vista.manosLibres);
  }

  manosLibres(manosLibres: boolean): void {
    this.#poner({ manosLibres, oyendo: manosLibres });
    this.#voz?.microfono(manosLibres, manosLibres);
  }

  escribir(texto: string): void {
    this.#olvidarAviso();
    this.#poner({ persona: texto, problema: null });
    this.#voz?.decir(texto);
  }

  callar(): void {
    this.#voz?.callar();
  }

  // ─── Avisos de la aplicación

  #olvidarAviso() {
    if (this.#aviso) clearTimeout(this.#aviso.reloj);
    this.#aviso = null;
  }

  /** Le cuenta al Guía algo que pasó en la pantalla, para que siga desde ahí. */
  avisar(texto: Aviso): void {
    if (!this.#voz) return;
    this.#olvidarAviso();
    const enviar = () => {
      // Si la persona está hablando, se lo contará ella: el servidor ya sabe lo que marcó.
      if (!this.vista.oyendo || this.vista.manosLibres) this.#voz?.decir(texto);
      this.#aviso = null;
    };
    this.#aviso = { texto, reloj: setTimeout(enviar, JUNTAR_AVISOS) };
  }

  cerrar(): void {
    this.#olvidarAviso();
    this.#soltar();
  }
}
