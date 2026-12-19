import type { VistaHallazgo } from '../../src/casos/unidades.ts';
import type { Planta as DatosPlanta, Punto2D } from '../../src/dominio/tipos.ts';
import { type Pin, Planta } from '../compartido/Planta.tsx';

interface Props {
  planta: DatosPlanta;
  hallazgos: VistaHallazgo[];
  elegido: string | null;
  alElegir(id: string): void;
  alTocarLugar?: ((lugar: Punto2D) => void) | undefined;
}

/** La planta con un pin por hallazgo: el número es el de los documentos y el color, la severidad. */
export function Mapa({ planta, hallazgos, elegido, alElegir, alTocarLugar }: Props) {
  const pines = hallazgos.map(
    (h): Pin => ({
      id: h.id,
      x: h.x,
      y: h.y,
      marca: h.estado === 'cerrado' ? '✓' : (h.numero ?? '×'),
      tono: h.estado === 'cerrado' ? 'bien' : h.severidad,
      hueco: h.estado === 'propuesto' || h.estado === 'por_confirmar' || h.estado === 'descartado',
      titulo: `${h.numero ? `${h.numero}. ` : ''}${h.titulo}`,
    }),
  );
  const { recinto } = hallazgos.find((h) => h.id === elegido) ?? {};
  return (
    <Planta
      planta={planta}
      pines={pines}
      elegido={elegido}
      // Mientras se elige un lugar, los pines no atajan el toque.
      {...(alTocarLugar ? { alTocarLugar } : { alElegir })}
      recintoActual={recinto ?? null}
      acercable
    />
  );
}
