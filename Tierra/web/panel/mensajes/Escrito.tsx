import { FileDown, Paperclip } from 'lucide-react';
import { useState } from 'react';
import { soloLoNuevo } from '../../../src/dominio/mensajes.ts';
import type { Mensaje } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { usePanel } from '../datos.ts';

/** Desde cuánto se muestra solo el comienzo de algo que escribimos: los encargos listan cada punto. */
const LARGO = 420;

/** El enlace de la empresa es largo y solo le sirve a ella. */
const sinEnlace = (texto: string) => texto.replace(/https?:\/\/\S+\/c#\S+/g, '(su enlace)');

/** Lo que dice un mensaje, con sus archivos y el original tal como llegó. */
export function Escrito({ mensaje: m }: { mensaje: Mensaje }) {
  const { direccion } = usePanel();
  const [completo, verCompleto] = useState(false);
  const propio = m.direccion === 'saliente';
  const texto = propio ? sinEnlace(m.texto) : soloLoNuevo(m.texto);
  const cortado = propio && texto.length > LARGO && !completo;
  return (
    <>
      {texto && <p className={`texto${cortado ? ' cortado' : ''}`}>{texto}</p>}
      {propio && texto.length > LARGO && (
        <button type="button" className="enlace" onClick={() => verCompleto(!completo)}>
          {completo ? 'Ver menos' : 'Ver el mensaje completo'}
        </button>
      )}
      {m.adjuntos.length > 0 && <Adjuntos mensaje={m} />}
      {m.original && (
        <a className="enlace original" href={direccion(`/mensajes/${m.id}/original`)} download>
          <FileDown size={14} aria-hidden /> Como llegó
        </a>
      )}
    </>
  );
}

const SE_VEN = /^image\/(jpeg|png|webp)$/;

function Adjuntos({ mensaje: m }: { mensaje: Mensaje }) {
  const { adjunto } = usePanel();
  const [grande, ponerGrande] = useState<string | null>(null);
  return (
    <ul className="adjuntos">
      {m.adjuntos.map((a, i) => {
        const url = adjunto(`${m.id}/${i + 1}`);
        return (
          <li key={i}>
            {!a.clave ? (
              <small>{m.estado === 'por_leer' ? `Trayendo ${a.nombre}…` : `${a.nombre}: no se pudo traer`}</small>
            ) : SE_VEN.test(a.tipo) ? (
              <button type="button" onClick={() => ponerGrande(url)} aria-label={`Ampliar ${a.nombre}`}>
                <img src={url} alt="" loading="lazy" />
              </button>
            ) : a.tipo.startsWith('audio/') ? (
              <>
                <audio controls preload="none" src={url} />
                {a.transcripcion && <p>«{a.transcripcion}»</p>}
              </>
            ) : a.tipo.startsWith('video/') ? (
              <video controls preload="metadata" src={url} />
            ) : (
              <a className="boton chico" href={url} download>
                <Paperclip size={15} aria-hidden /> {a.nombre}
              </a>
            )}
          </li>
        );
      })}
      {grande && (
        <Hoja titulo="La foto que mandó" ancha alCerrar={() => ponerGrande(null)}>
          <div className="ampliada">
            <img src={grande} alt="" />
          </div>
        </Hoja>
      )}
    </ul>
  );
}
