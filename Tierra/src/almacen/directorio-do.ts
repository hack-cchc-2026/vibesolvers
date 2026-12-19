import { DurableObject } from 'cloudflare:workers';
import type { Entorno } from '../entorno.ts';
import { type Destino, Directorio, type DirectorioRemoto } from './directorio.ts';
import { sqlDurable } from './sql-durable.ts';

/** Hay uno solo para toda la aplicación. */
export class DirectorioDO extends DurableObject<Entorno> {
  readonly #directorio: Directorio;

  constructor(ctx: DurableObjectState, entorno: Entorno) {
    super(ctx, entorno);
    this.#directorio = new Directorio(sqlDurable(ctx.storage));
  }

  anotarContraparte(proyecto: string, contraparte: string, direcciones: string[]): void {
    this.#directorio.anotarContraparte(proyecto, contraparte, direcciones);
  }
  destinosDe(direccion: string): Destino[] {
    return this.#directorio.destinosDe(direccion);
  }
  anotarCodigo(codigo: string, proyecto: string): boolean {
    return this.#directorio.anotarCodigo(codigo, proyecto);
  }
  proyectoDeCodigo(codigo: string): string | null {
    return this.#directorio.proyectoDeCodigo(codigo);
  }
  anotarPersonas(proyecto: string, correos: string[]): void {
    this.#directorio.anotarPersonas(proyecto, correos);
  }
  proyectosDe(correo: string): string[] {
    return this.#directorio.proyectosDe(correo);
  }
  usar(id: string, vence: string): boolean {
    return this.#directorio.usar(id, vence);
  }
}

export function directorioDe(entorno: Entorno): DirectorioRemoto {
  const objeto = entorno.DIRECTORIO.get(entorno.DIRECTORIO.idFromName('unico'));
  return {
    anotarContraparte: async (...a) => objeto.anotarContraparte(...a),
    destinosDe: async (...a) => objeto.destinosDe(...a),
    anotarCodigo: async (...a) => objeto.anotarCodigo(...a),
    proyectoDeCodigo: async (...a) => objeto.proyectoDeCodigo(...a),
    anotarPersonas: async (...a) => objeto.anotarPersonas(...a),
    proyectosDe: async (...a) => objeto.proyectosDe(...a),
    usar: async (...a) => objeto.usar(...a),
  };
}
