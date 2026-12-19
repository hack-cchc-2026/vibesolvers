import { PlayCircle } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { minutoSegundo } from '../../src/dominio/tiempo.ts';
import type { Evidencia } from '../../src/dominio/tipos.ts';
import { Foto } from '../compartido/Foto.tsx';
import { Hoja } from '../compartido/Hoja.tsx';
import { nombreDe, useExpediente } from './contexto.ts';

/** Una imagen que respalda un hallazgo: una foto que tomó el inspector, o un cuadro del video. */
interface Imagen {
  id: string;
  etapa: Evidencia['etapa'];
  ms: number;
  pie: string;
  dibujar(entera: boolean): ReactNode;
}

function useImagenes(evidencias: Evidencia[]): Imagen[] {
  const { capturas, cuadros, planta, archivo } = useExpediente();
  return evidencias.flatMap((e): Imagen[] => {
    if (e.tipo === 'captura') {
      const c = capturas.find((x) => x.id === e.ref);
      if (!c) return [];
      return [
        {
          id: c.id,
          etapa: c.etapa,
          ms: c.ms,
          pie: c.areaM2 ? 'Foto con el daño medido' : c.marca ? 'Foto con el daño marcado' : 'Foto',
          dibujar: (entera) => <Foto captura={c} imagen={archivo(c.clave)} entera={entera} titulo="Foto del daño" />,
        },
      ];
    }
    if (e.tipo !== 'cuadro') return [];
    const c = cuadros.find((x) => x.id === e.ref);
    if (!c) return [];
    const donde = nombreDe(planta.recintos, c.recinto);
    return [
      {
        id: c.id,
        etapa: e.etapa,
        ms: c.ms,
        pie: donde ? `Video, ${donde}` : 'Video',
        dibujar: () => <img src={archivo(c.clave)} alt={`Cuadro del video${donde ? ` en ${donde}` : ''}`} loading="lazy" />,
      },
    ];
  });
}

interface Props {
  evidencias: Evidencia[];
  alVerVideo?: ((ms: number) => void) | undefined;
}

/** Las imágenes de un hallazgo. Si ya se reparó, el antes y el después quedan lado a lado. */
export function Galeria({ evidencias, alVerVideo }: Props) {
  const imagenes = useImagenes(evidencias);
  const [abierta, ponerAbierta] = useState<Imagen | null>(null);
  const despues = imagenes.filter((i) => i.etapa === 'despues');
  if (imagenes.length === 0) return null;
  const grupo = (lista: Imagen[]) => (
    <div className="galeria">
      {lista.map((i) => (
        <button key={i.id} type="button" onClick={() => ponerAbierta(i)} aria-label={`Ampliar: ${i.pie}`}>
          {i.dibujar(false)}
          <span>
            {i.pie} <b className="dato">{minutoSegundo(i.ms)}</b>
          </span>
        </button>
      ))}
    </div>
  );
  return (
    <>
      {despues.length === 0 ? (
        grupo(imagenes)
      ) : (
        <div className="antes-despues">
          <div>
            <h4>Antes</h4>
            {grupo(imagenes.filter((i) => i.etapa === 'antes'))}
          </div>
          <div>
            <h4>Después</h4>
            {grupo(despues)}
          </div>
        </div>
      )}
      {abierta && (
        <Hoja
          titulo={abierta.pie}
          ancha
          alCerrar={() => ponerAbierta(null)}
          pie={
            alVerVideo &&
            abierta.etapa === 'antes' && (
              <button
                type="button"
                className="boton"
                onClick={() => {
                  alVerVideo(abierta.ms);
                  ponerAbierta(null);
                }}
              >
                <PlayCircle size={18} aria-hidden /> Ver ese momento, minuto {minutoSegundo(abierta.ms)}
              </button>
            )
          }
        >
          <div className="ampliada">{abierta.dibujar(true)}</div>
        </Hoja>
      )}
    </>
  );
}
