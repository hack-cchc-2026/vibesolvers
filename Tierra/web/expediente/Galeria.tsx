import { PlayCircle } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { minutoSegundo } from '../../src/dominio/tiempo.ts';
import type { Captura, Evidencia } from '../../src/dominio/tipos.ts';
import { diaCorto } from '../compartido/fechas.ts';
import { Foto } from '../compartido/Foto.tsx';
import { Hoja } from '../compartido/Hoja.tsx';
import { nombreDe, useExpediente } from './contexto.ts';

/** Una imagen que respalda un hallazgo: de la visita, o la que mandó quien lo reparó. */
interface Imagen {
  id: string;
  etapa: Evidencia['etapa'];
  /** En qué momento de la visita se tomó. Nulo si la mandaron después. */
  ms: number | null;
  pie: string;
  cuando: string;
  dibujar(entera: boolean): ReactNode;
}

/** Una foto de la visita en que se encontró, o de una en que se volvió a mirar. */
function deLaCaptura(c: Captura): Pick<Imagen, 'pie' | 'cuando'> & { titulo: string } {
  if (c.etapa === 'despues') {
    return { titulo: 'Cómo estaba al volver', pie: 'Al volver a revisarlo', cuando: diaCorto(c.cuando) };
  }
  const pie = c.areaM2 ? 'Foto con el daño medido' : c.marca ? 'Foto con el daño marcado' : 'Foto';
  return { titulo: 'Foto del daño', pie, cuando: minutoSegundo(c.ms) };
}

function useImagenes(evidencias: Evidencia[]): Imagen[] {
  const { capturas, cuadros, adjuntos, planta, archivo, adjunto } = useExpediente();
  return evidencias.flatMap((e): Imagen[] => {
    if (e.tipo === 'captura') {
      const c = capturas.find((x) => x.id === e.ref);
      if (!c) return [];
      const { titulo, ...resto } = deLaCaptura(c);
      return [
        {
          id: c.id,
          etapa: c.etapa,
          ms: c.ms,
          ...resto,
          dibujar: (entera) => <Foto captura={c} imagen={archivo(c.clave)} entera={entera} titulo={titulo} />,
        },
      ];
    }
    if (e.tipo === 'mensaje') {
      const a = adjuntos.find((x) => x.ref === e.ref);
      if (!a?.tipo.startsWith('image/')) return [];
      return [
        {
          id: a.ref,
          etapa: e.etapa,
          ms: null,
          cuando: diaCorto(a.cuando),
          pie: 'La mandó quien repara',
          dibujar: () => <img src={adjunto(a.ref)} alt="Cómo quedó, según quien lo reparó" loading="lazy" />,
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
        cuando: minutoSegundo(c.ms),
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
            {i.pie} <b className="dato">{i.cuando}</b>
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
            abierta.etapa === 'antes' &&
            abierta.ms !== null && (
              <button
                type="button"
                className="boton"
                onClick={() => {
                  alVerVideo(abierta.ms!);
                  ponerAbierta(null);
                }}
              >
                <PlayCircle size={18} aria-hidden /> Ver ese momento, minuto {abierta.cuando}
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
