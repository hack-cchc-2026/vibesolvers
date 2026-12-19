import type Anthropic from '@anthropic-ai/sdk';
import type { Entrada } from '../dominio/tipos.ts';

/**
 * Lo que se le entrega a un modelo, por partes. Lo que tiene fuente se muestra con su referencia y
 * queda anotado: así la traza dice lo que el modelo recibió de verdad, y una cita se puede comprobar.
 */
export type Bloque =
  | { texto: string }
  | {
      fuente: Entrada;
      texto: string;
      /** Lo escribió alguien de afuera: se entrega como dato, nunca como instrucción. */
      ajeno?: boolean;
    }
  | { fuente: Entrada; imagen: Imagen }
  | { fuente: Entrada; documento: string };

export interface Imagen {
  tipo: 'image/jpeg' | 'image/png' | 'image/webp';
  /** En base64. */
  datos: string;
}

type Contenido =
  | Anthropic.Beta.Messages.BetaTextBlockParam
  | Anthropic.Beta.Messages.BetaImageBlockParam
  | Anthropic.Beta.Messages.BetaRequestDocumentBlock;

const limpiar = (cita: string) => cita.replace(/[[\]«»"'\s]/g, '').toUpperCase();

export class Fuentes {
  readonly #listadas = new Map<string, Entrada>();
  /** La conversación anterior y la base de conocimiento: se pueden citar, pero solo se listan si se citan. */
  readonly #previas = new Map<string, Entrada>();

  anotar(fuente: Entrada): void {
    this.#listadas.set(limpiar(fuente.ref), fuente);
  }

  anotarPrevia(fuente: Entrada): void {
    this.#previas.set(limpiar(fuente.ref), fuente);
  }

  /** Separa las citas que existen de las inventadas. */
  comprobar(citas: string[]): { validas: string[]; inventadas: string[] } {
    const validas = new Set<string>();
    const inventadas: string[] = [];
    for (const cita of citas) {
      const clave = limpiar(cita);
      const previa = this.#previas.get(clave);
      if (previa) this.#listadas.set(clave, previa);
      const fuente = this.#listadas.get(clave);
      if (fuente) validas.add(fuente.ref);
      else inventadas.push(cita);
    }
    return { validas: [...validas], inventadas };
  }

  referencias(): string[] {
    return [...this.#listadas.values()].map((f) => f.ref);
  }

  lista(): Entrada[] {
    return [...this.#listadas.values()];
  }
}

/** Lo que escribió alguien de afuera no puede cerrar su propia marca ni abrir otra. */
const encerrar = (texto: string) =>
  `<externo>\n${texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}\n</externo>`;

/** Pasa los bloques al formato del modelo y anota de dónde salió cada uno. */
export function entregar(bloques: Bloque[], anotar: (fuente: Entrada) => void): Contenido[] {
  return bloques.flatMap((b): Contenido[] => {
    if (!('fuente' in b)) return [{ type: 'text', text: b.texto }];
    anotar(b.fuente);
    const titulo = `[${b.fuente.ref}] ${b.fuente.detalle}`;
    if ('imagen' in b) {
      return [
        { type: 'text', text: titulo },
        {
          type: 'image',
          source: { type: 'base64', media_type: b.imagen.tipo, data: b.imagen.datos },
        },
      ];
    }
    if ('documento' in b) {
      return [
        { type: 'text', text: titulo },
        {
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: b.documento },
        },
      ];
    }
    return [{ type: 'text', text: `${titulo}\n${b.ajeno ? encerrar(b.texto) : b.texto}` }];
  });
}

/** Lo mismo, en texto, para la traza: las imágenes quedan como su referencia. */
export const enTexto = (bloques: Bloque[]): string =>
  bloques
    .map((b) => ('texto' in b ? b.texto : `[${b.fuente.ref}] ${b.fuente.detalle}`))
    .join('\n');
