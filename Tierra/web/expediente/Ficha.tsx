import {
  Ban,
  CalendarCheck,
  CalendarClock,
  CircleCheck,
  CircleHelp,
  CircleX,
  Hammer,
  type LucideIcon,
  PlayCircle,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { VistaHallazgo } from '../../src/casos/unidades.ts';
import { cuandoVa } from '../../src/dominio/calendario.ts';
import { lugarEn, NOMBRE_ESTADO, NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import type { Comprobacion } from '../../src/dominio/reinspeccion.ts';
import { diaDe, diaEnPalabras, minutoSegundo } from '../../src/dominio/tiempo.ts';
import { nombreDe, useExpediente } from './contexto.ts';
import { Costo } from './Costo.tsx';
import { Galeria } from './Galeria.tsx';
import { Medida } from './Medida.tsx';
import { type Marca, Video } from './Video.tsx';
import './expediente.css';

const AL_VOLVER: Record<Comprobacion['resultado'], { Icono: LucideIcon; tono: string; texto: string }> = {
  quedo_bien: { Icono: CircleCheck, tono: 'bien', texto: 'Quedó bien' },
  sigue_mal: { Icono: CircleX, tono: 'grave', texto: 'No quedó bien' },
  sin_revisar: { Icono: CircleHelp, tono: 'leve', texto: 'No se alcanzó a revisar' },
};

/** Lo que se vio cada vez que se volvió a mirar la reparación. */
const Comprobaciones = ({ lista }: { lista: Comprobacion[] }) => (
  <ol className="comprobaciones">
    {lista.map(({ inspeccion, resultado, motivo, cuando, inspector }) => {
      const { Icono, tono, texto } = AL_VOLVER[resultado];
      return (
        <li key={inspeccion} className={tono}>
          <Icono size={19} aria-hidden />
          <div>
            <strong>{texto}</strong>
            {motivo && <p>{motivo}</p>}
            <small>
              Reinspección del {diaEnPalabras(diaDe(new Date(cuando)))}
              {inspector && `, ${inspector}`}
            </small>
          </div>
        </li>
      );
    })}
  </ol>
);

const MEDIDO = { antes: 'Antes de repararlo', despues: 'Al volver a revisarlo' } as const;

interface Props {
  hallazgo: VistaHallazgo;
  /** Los demás, para verlos en la línea del video. */
  todos?: VistaHallazgo[];
  conCosto?: boolean;
  /** Lo que se puede hacer con él. */
  children?: ReactNode;
}

/** Un hallazgo con todo su respaldo. La ven igual el responsable, el auditor y la contraparte. */
export function Ficha({ hallazgo: h, todos = [], conCosto = false, children }: Props) {
  const { planta, mediciones, puntos, contrapartes, tramos, archivo } = useExpediente();
  const [momento, ponerMomento] = useState<number | null>(null);
  const deLaVisita = tramos.filter((t) => t.inspeccion === h.inspeccion);
  const medidas = h.evidencias.flatMap(({ tipo, ref, etapa }) => {
    const medicion = tipo === 'medicion' && mediciones.find((m) => m.id === ref);
    return medicion ? [{ medicion, etapa }] : [];
  });
  const notas = h.evidencias.filter((e) => e.tipo === 'nota');
  const enVideo = h.evidencias.find((e) => e.tipo === 'tramo' && e.etapa === 'antes');
  const marcas = todos.flatMap((x): Marca[] =>
    x.ms !== null && x.inspeccion === h.inspeccion && x.estado !== 'descartado'
      ? [{ ms: x.ms, titulo: x.titulo, tono: x.severidad }]
      : [],
  );
  return (
    <article className="ficha">
      <header className={h.estado === 'cerrado' ? 'bien' : h.severidad}>
        <span className="numero-pin">{h.numero ?? '×'}</span>
        <div>
          <h2>{h.titulo}</h2>
          <p>{lugarEn(planta, h)}</p>
        </div>
      </header>

      <p className="etiquetas">
        <span className={`etiqueta ${h.severidad}`}>{NOMBRE_SEVERIDAD[h.severidad]}</span>
        <span className="etiqueta">{NOMBRE_ESTADO[h.estado]}</span>
        {h.bloqueaEntrega && (
          <span className="etiqueta grave">
            <Ban size={13} aria-hidden /> Bloquea la entrega
          </span>
        )}
      </p>

      {h.motivoDescarte && <p className="aviso">Descartado: {h.motivoDescarte}</p>}
      <p>{h.descripcion}</p>
      {h.justificacion && <p className="por-que">{h.justificacion}</p>}

      {h.comprobaciones.length > 0 && <Comprobaciones lista={h.comprobaciones} />}

      <Galeria evidencias={h.evidencias} alVerVideo={deLaVisita.length > 0 ? ponerMomento : undefined} />

      {momento !== null ? (
        <Video tramos={deLaVisita} desdeMs={momento} archivo={archivo} marcas={marcas} />
      ) : (
        enVideo &&
        deLaVisita.length > 0 && (
          <button type="button" className="boton" onClick={() => ponerMomento(enVideo.desdeMs ?? 0)}>
            <PlayCircle size={18} aria-hidden /> Ver el momento en el video, minuto {minutoSegundo(h.ms ?? enVideo.desdeMs ?? 0)}
          </button>
        )
      )}

      {medidas.map(({ medicion, etapa }) => (
        <Medida
          key={medicion.id}
          medicion={medicion}
          punto={puntos.find((p) => p.id === h.punto)}
          titulo={medidas.length > 1 ? MEDIDO[etapa] : undefined}
        />
      ))}

      {notas.length > 0 && (
        <div className="notas">
          <h3>Lo que anotó el inspector</h3>
          {notas.map((n) => (
            <p key={n.id}>{n.ref}</p>
          ))}
        </div>
      )}

      <dl className="datos">
        <div>
          <dt>
            <Hammer size={16} aria-hidden /> Quién repara
          </dt>
          <dd>
            {nombreDe(contrapartes, h.contraparte) ?? 'Sin definir'} <small>{NOMBRE_PARTIDA[h.partida]}</small>
          </dd>
        </div>
        {h.compromiso ? (
          <div className={h.compromiso.estado === 'atrasado' ? 'grave' : ''}>
            <dt>
              <CalendarCheck size={16} aria-hidden /> Fecha comprometida
            </dt>
            <dd>
              {cuandoVa(h.compromiso)}
              {h.compromiso.estado === 'atrasado' && <small>atrasada</small>}
            </dd>
          </div>
        ) : (
          h.plazoObjetivo && (
            <div>
              <dt>
                <CalendarClock size={16} aria-hidden /> Debería estar reparado
              </dt>
              <dd>{diaEnPalabras(h.plazoObjetivo)}</dd>
            </div>
          )
        )}
      </dl>

      {conCosto && h.estimacion && (
        <section>
          <h3>Cuánto cuesta repararlo</h3>
          <Costo estimacion={h.estimacion} hallazgo={h} />
        </section>
      )}
      {children}
    </article>
  );
}
