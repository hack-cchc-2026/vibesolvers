import type { Captura } from '../../src/dominio/tipos.ts';
import { puntos } from './dibujo.ts';

interface Props {
  captura: Pick<Captura, 'ancho' | 'alto' | 'marca'>;
  /** Dirección de la imagen. Vacía mientras no se sabe. */
  imagen: string | undefined;
  /** La foto completa. Si no, la recorta para llenar su espacio. */
  entera?: boolean;
  titulo?: string;
}

/** Una foto de la visita con el contorno del daño que dibujó el inspector. */
export function Foto({ captura: c, imagen, entera = false, titulo }: Props) {
  return (
    <svg
      viewBox={`0 0 ${c.ancho} ${c.alto}`}
      preserveAspectRatio={`xMidYMid ${entera ? 'meet' : 'slice'}`}
      className="foto-marcada"
      {...(titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true })}
    >
      {imagen && <image href={imagen} width={c.ancho} height={c.alto} />}
      {c.marca && <polygon points={puntos(c.marca)} className="dano" strokeWidth={c.ancho / 90} />}
    </svg>
  );
}
