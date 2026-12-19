import { Camera, MapPin, PenLine, StickyNote } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { evaluarMedicion } from '../../src/dominio/medicion.ts';
import { NOMBRE_ESTADO, NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import type { Captura, Hallazgo } from '../../src/dominio/tipos.ts';
import { puntos } from '../compartido/dibujo.ts';
import { Hoja } from '../compartido/Hoja.tsx';
import { Planta } from '../compartido/Planta.tsx';
import { nombreRecinto, useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

interface Props {
  hallazgo: string;
  abrir(que: Abierto): void;
  alCerrar(): void;
  alFotografiar(h: Hallazgo): void;
}

/** Un hallazgo en la visita: sus fotos, dónde está en la planta y las notas que se le agreguen. */
export function Ficha({ hallazgo: id, abrir, alCerrar, alFotografiar }: Props) {
  const { estado, visita, hacer, mostrar } = useVisita();
  const [moviendo, ponerMoviendo] = useState(false);
  const [nota, ponerNota] = useState<string | null>(null);
  const h = estado.hallazgos.find((x) => x.id === id || x.id === estado.hechas[id]);
  if (!h) return null;
  const fotos = estado.capturas.filter((c) => c.hallazgo === h.id);
  const m = estado.mediciones.findLast((x) => x.puntoPlan !== null && x.puntoPlan === h.puntoPlan);
  const tolerancia = m && m.tolerancia !== null ? { maximo: m.tolerancia, fuente: '' } : null;
  const medida = m && evaluarMedicion(m.valor, m.margen, tolerancia).texto;
  const ref = visita.referencia(h.id);

  async function anotar(e: FormEvent) {
    e.preventDefault();
    if (!nota?.trim() || !(await hacer({ tipo: 'nota', texto: nota.trim(), hallazgo: ref }))) return;
    mostrar('Nota guardada');
    ponerNota(null);
  }

  return (
    <Hoja titulo={h.titulo} alCerrar={alCerrar}>
      <div className="columna">
        <p className="etiquetas">
          <span className={`etiqueta ${h.severidad}`}>{NOMBRE_SEVERIDAD[h.severidad]}</span>
          <span className="etiqueta">{NOMBRE_PARTIDA[h.partida]}</span>
          <span className="etiqueta">{NOMBRE_ESTADO[h.estado]}</span>
        </p>
        <p>{h.descripcion}</p>
        {medida && !h.descripcion.includes(medida) && <p className="ayuda">{medida}</p>}

        <div className="fotos">
          {fotos.map((c) => (
            <Miniatura key={c.id} captura={c} alTocar={() => abrir({ que: 'foto', captura: c.id })} />
          ))}
          <button type="button" className="agregar" onClick={() => alFotografiar(h)}>
            <Camera size={22} aria-hidden />
            {fotos.length > 0 ? 'Otra foto' : 'Tomar una foto'}
          </button>
        </div>

        {moviendo ? (
          <>
            <p className="ayuda">Toca el lugar exacto en la planta.</p>
            <Planta
              planta={estado.planta}
              pines={[{ id: h.id, x: h.x, y: h.y, marca: '•', tono: h.severidad, titulo: h.titulo }]}
              recintoActual={h.recinto}
              acercable
              alTocarLugar={async (lugar) => {
                if (!(await hacer({ tipo: 'pin', hallazgo: ref, lugar }))) return;
                mostrar('Pin movido');
                ponerMoviendo(false);
              }}
            />
          </>
        ) : (
          <button type="button" className="boton" onClick={() => ponerMoviendo(true)}>
            <MapPin size={18} aria-hidden /> {nombreRecinto(estado, h.recinto)} · mover en la planta
          </button>
        )}

        {nota === null ? (
          <button type="button" className="boton" onClick={() => ponerNota('')}>
            <StickyNote size={18} aria-hidden /> Agregar una nota
          </button>
        ) : (
          <form className="columna" onSubmit={anotar}>
            <div className="campo">
              <textarea
                autoFocus
                aria-label="Nota"
                maxLength={1000}
                value={nota}
                onChange={(e) => ponerNota(e.target.value)}
              />
            </div>
            <button type="submit" className="boton principal" disabled={!nota.trim()}>
              Guardar la nota
            </button>
          </form>
        )}
      </div>
    </Hoja>
  );
}

function Miniatura({ captura: c, alTocar }: { captura: Captura; alTocar(): void }) {
  const { visita } = useVisita();
  const [imagen, ponerImagen] = useState<string>();
  useEffect(() => {
    void visita.imagen(c).then(ponerImagen);
  }, [visita, c]);
  return (
    <button type="button" className="miniatura" onClick={alTocar} aria-label="Abrir la foto y marcar el daño">
      <svg viewBox={`0 0 ${c.ancho} ${c.alto}`} preserveAspectRatio="xMidYMid slice">
        {imagen && <image href={imagen} width={c.ancho} height={c.alto} />}
        {c.marca && <polygon points={puntos(c.marca)} className="dano" strokeWidth={c.ancho / 90} />}
      </svg>
      <span>
        <PenLine size={13} aria-hidden /> {c.marca ? 'Marcada' : 'Marcar'}
      </span>
    </button>
  );
}
