import type { Arnes } from '../agentes/arnes.ts';
import type { Almacen } from '../almacen/almacen.ts';
import type { Archivos } from '../almacen/archivos.ts';
import type { DirectorioRemoto } from '../almacen/directorio.ts';
import type { ServicioVoz } from '../canales/voz.ts';

export interface Ajustes {
  /** Dirección con que se arman los enlaces que salen por correo o WhatsApp. */
  urlPublica: string;
  secreto: string;
}

/**
 * Todo lo que un caso de uso necesita de afuera. En producción lo arma el Durable Object; en las
 * pruebas, Node (plan, I5).
 */
export interface Puertos {
  almacen: Almacen;
  archivos: Archivos;
  directorio: DirectorioRemoto;
  arnes: Arnes;
  voz: ServicioVoz;
  ajustes: Ajustes;
  /** Deja algo terminando aunque quien lo pidió ya se haya ido. */
  enFondo(trabajo: Promise<unknown>): void;
}

/** El proyecto de este almacén. Cada uno guarda uno solo. */
export function proyectoDe(p: Pick<Puertos, 'almacen'>) {
  const proyecto = p.almacen.uno('proyecto', {});
  if (!proyecto) throw new Error('El almacén está vacío');
  return proyecto;
}
