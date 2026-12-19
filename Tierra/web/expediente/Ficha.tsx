import { Ban, CalendarCheck, CalendarClock, Hammer, PlayCircle } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { VistaHallazgo } from '../../src/casos/unidades.ts';
import { NOMBRE_ESTADO, NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import { diaEnPalabras, minutoSegundo } from '../../src/dominio/tiempo.ts';
import { nombreDe, useExpediente } from './contexto.ts';
import { Costo } from './Costo.tsx';
import { Galeria } from './Galeria.tsx';
import { Medida } from './Medida.tsx';
import { type Marca, Video } from './Video.tsx';
import './expediente.css';

const BLOQUE = { manana: 'en la mañana', tarde: 'en la tarde', dia: '' };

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
  const medidas = h.evidencias.flatMap((e) => (e.tipo === 'medicion' ? (mediciones.find((m) => m.id === e.ref) ?? []) : []));
  const notas = h.evidencias.filter((e) => e.tipo === 'nota');
  const enVideo = h.evidencias.find((e) => e.tipo === 'tramo' && e.etapa === 'antes');
  const elemento = planta.elementos.find((e) => e.id === h.elemento);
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
          <p>
            {nombreDe(planta.recintos, h.recinto)}
            {elemento && `, ${elemento.nombre.toLowerCase()}`}
          </p>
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

      {medidas.map((m) => (
        <Medida key={m.id} medicion={m} punto={puntos.find((p) => p.id === h.punto)} />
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
              {diaEnPalabras(h.compromiso.fecha)} {BLOQUE[h.compromiso.bloque]}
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
