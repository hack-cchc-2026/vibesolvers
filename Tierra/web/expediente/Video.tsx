import { Pause, Play, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { minutoSegundo } from '../../src/dominio/tiempo.ts';
import type { Severidad, Tramo } from '../../src/dominio/tipos.ts';
import './expediente.css';

export interface Marca {
  ms: number;
  titulo: string;
  tono: Severidad;
}

interface Props {
  /** Partes de una misma visita. Se reproducen una tras otra como un solo video. */
  tramos: Tramo[];
  desdeMs: number;
  archivo(clave: string): string;
  marcas?: Marca[];
}

/** Cuánto se retrocede con el botón. */
const REPETIR_MS = 10_000;

/** El video de la visita, abierto en el segundo exacto que cita un hallazgo. */
export function Video({ tramos, desdeMs, archivo, marcas = [] }: Props) {
  const orden = tramos.toSorted((a, b) => a.desdeMs - b.desdeMs);
  const total = orden.at(-1)?.hastaMs ?? 0;
  const video = useRef<HTMLVideoElement>(null);
  const [ms, ponerMs] = useState(desdeMs);
  const [andando, ponerAndando] = useState(true);
  const [falla, ponerFalla] = useState(false);
  /** Dónde partir cuando el tramo termine de abrirse. */
  const salto = useRef(desdeMs);

  // Si justo ahí no hay video, sigue en el tramo que viene.
  const tramoEn = useCallback((cuando: number) => orden.find((t) => t.hastaMs > cuando) ?? orden.at(-1), [orden]);
  const [actual, ponerActual] = useState(() => tramoEn(desdeMs)?.id);
  const tramo = orden.find((t) => t.id === actual);

  const irA = useCallback(
    (cuando: number) => {
      const t = tramoEn(cuando);
      if (!t) return;
      const destino = Math.max(cuando, t.desdeMs);
      salto.current = destino;
      ponerMs(destino);
      if (t.id === actual && video.current?.readyState) video.current.currentTime = (destino - t.desdeMs) / 1000;
      else ponerActual(t.id);
    },
    [actual, tramoEn],
  );

  useEffect(() => irA(desdeMs), [desdeMs]);

  if (!tramo) return <p className="ayuda">El video de ese momento no llegó al servidor.</p>;

  function alAbrir() {
    const v = video.current!;
    ponerFalla(false);
    v.currentTime = Math.max(0, (salto.current - tramo!.desdeMs) / 1000);
    if (andando) void v.play().catch(() => ponerAndando(false));
  }

  function alTerminar() {
    const siguiente = orden[orden.indexOf(tramo!) + 1];
    if (!siguiente) return ponerAndando(false);
    salto.current = siguiente.desdeMs;
    ponerActual(siguiente.id);
  }

  function alternar() {
    const v = video.current!;
    if (andando) v.pause();
    else void v.play();
    ponerAndando(!andando);
  }

  return (
    <div className="reproductor">
      <video
        key={tramo.id}
        ref={video}
        src={archivo(tramo.clave)}
        playsInline
        preload="auto"
        onLoadedMetadata={alAbrir}
        onTimeUpdate={(e) => ponerMs(tramo.desdeMs + e.currentTarget.currentTime * 1000)}
        onEnded={alTerminar}
        onError={() => ponerFalla(true)}
        onClick={alternar}
      />
      {falla && <p className="aviso grave">No se pudo abrir esta parte del video.</p>}
      <div className="mandos">
        <button type="button" onClick={alternar} aria-label={andando ? 'Pausar' : 'Reproducir'}>
          {andando ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
        <button type="button" onClick={() => irA(Math.max(0, ms - REPETIR_MS))} aria-label="Retroceder 10 segundos">
          <RotateCcw size={17} aria-hidden />
        </button>
        <div className="linea">
          {marcas.map((m) => (
            <i key={`${m.ms}${m.titulo}`} className={m.tono} style={{ left: `${(100 * m.ms) / total}%` }} title={m.titulo} />
          ))}
          <input
            type="range"
            min={0}
            max={total}
            step={500}
            value={Math.min(ms, total)}
            aria-label="Momento de la visita"
            aria-valuetext={minutoSegundo(ms)}
            onChange={(e) => irA(Number(e.target.value))}
          />
        </div>
        <span className="dato">
          {minutoSegundo(ms)} / {minutoSegundo(total)}
        </span>
      </div>
    </div>
  );
}
