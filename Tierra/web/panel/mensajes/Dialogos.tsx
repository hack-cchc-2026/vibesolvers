import { type FormEvent, useState } from 'react';
import type { PuntoDeCaso } from '../../../src/casos/coordinacion/caso.ts';
import type { VistaCaso } from '../../../src/casos/coordinacion/vista.ts';
import { soloLoNuevo } from '../../../src/dominio/mensajes.ts';
import { NOMBRE_BLOQUE, NOMBRE_CANAL } from '../../../src/dominio/nombres.ts';
import { diaDe } from '../../../src/dominio/tiempo.ts';
import type { Compromiso } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

/** El responsable le escribe con sus palabras, en el mismo canal y la misma conversación. */
export function Escribir({ caso: { envio, contraparte, puntos }, alCerrar }: { caso: VistaCaso; alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  const [texto, ponerTexto] = useState('');
  const [fotosDe, ponerFotosDe] = useState<string[]>([]);

  async function mandar(e: FormEvent) {
    e.preventDefault();
    if (await hacer('POST', `/envios/${envio.id}/mensajes`, { texto, fotosDe }, 'Mensaje en camino')) alCerrar();
  }

  return (
    <Hoja
      titulo={`Escribirle a ${contraparte.nombre}`}
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="escribir" className="boton principal" disabled={ocupado || !texto.trim()}>
          Enviar por {NOMBRE_CANAL[envio.canal]}
        </button>
      }
    >
      <form id="escribir" className="columna" onSubmit={mandar}>
        <label className="campo">
          <span>Mensaje</span>
          <textarea
            autoFocus
            required
            rows={6}
            maxLength={2000}
            value={texto}
            onChange={(e) => ponerTexto(e.target.value)}
          />
        </label>
        {puntos.length > 0 && (
          <fieldset className="sin-borde">
            <legend>Mandar también las fotos de</legend>
            <div className="columna ajustada">
              {puntos.map(({ numero, hallazgo: h }) => (
                <label key={h.id} className="casilla">
                  <input
                    type="checkbox"
                    checked={fotosDe.includes(h.id)}
                    onChange={(e) =>
                      ponerFotosDe(e.target.checked ? [...fotosDe, h.id] : fotosDe.filter((x) => x !== h.id))
                    }
                  />
                  <span>
                    {numero}. {h.titulo}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </form>
    </Hoja>
  );
}

// ─── Anotar una respuesta

type Que = '' | 'acepta' | 'rechaza' | 'reparado';

interface Dicho {
  que: Que;
  fecha: string;
  bloque: Compromiso['bloque'];
  motivo: string;
}

const NADA: Dicho = { que: '', fecha: '', bloque: 'dia', motivo: '' };

const OPCIONES: Record<Que, string> = {
  '': 'No dijo nada de este punto',
  acepta: 'Va a repararlo',
  rechaza: 'Dice que no le corresponde',
  reparado: 'Ya lo reparó',
};

/** Los que todavía dependen de lo que diga: uno ya reparado se revisa en terreno. */
const porResponder = ({ hallazgo: h }: PuntoDeCaso) => ['enviado', 'comprometido', 'rechazado'].includes(h.estado);

interface PropsAnotar {
  caso: VistaCaso;
  /** El mensaje en que lo dijo. Nulo si fue por teléfono o en persona. */
  mensaje: string | null;
  alCerrar(): void;
}

export function Anotar({ caso, mensaje, alCerrar }: PropsAnotar) {
  const { hacer, ocupado } = useHacer();
  const [dichos, ponerDichos] = useState<Record<string, Dicho>>({});
  const puntos = caso.puntos.filter(porResponder);
  const m = caso.mensajes.find((x) => x.id === mensaje);
  const hoy = diaDe(new Date(caso.ahora));

  function decir(id: string, cambios: Partial<Dicho>) {
    // Casi siempre van por todo el mismo día: el siguiente punto parte con la fecha del anterior.
    const { fecha, bloque } = Object.values(dichos).findLast((d) => d.que === 'acepta' && d.fecha) ?? NADA;
    ponerDichos({ ...dichos, [id]: { ...(dichos[id] ?? { ...NADA, fecha, bloque }), ...cambios } });
  }

  // De cada una, el servidor toma solo lo que corresponde a lo que dijo.
  const respuestas = puntos.flatMap(({ hallazgo: h }) => {
    const { que, ...resto } = dichos[h.id] ?? NADA;
    return que ? [{ hallazgo: h.id, respuesta: que, ...resto }] : [];
  });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (await hacer('POST', `/envios/${caso.envio.id}/respuestas`, { mensaje, respuestas }, 'Respuesta anotada')) alCerrar();
  }

  return (
    <Hoja
      titulo={`Lo que dijo ${caso.contraparte.nombre}`}
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="anotar" className="boton principal" disabled={ocupado || respuestas.length === 0}>
          Anotar
        </button>
      }
    >
      <form id="anotar" className="columna separada" onSubmit={guardar}>
        {m ? (
          <blockquote>{soloLoNuevo(m.texto) || 'Mandó un archivo, sin texto.'}</blockquote>
        ) : (
          <p className="ayuda">Para lo que te dijeron por teléfono o en persona.</p>
        )}
        {puntos.length === 0 && <p>Todos sus puntos ya están reparados: falta comprobarlos en la vivienda.</p>}
        {puntos.map(({ numero, hallazgo: h }) => {
          const d = dichos[h.id];
          return (
            <div key={h.id} className="columna ajustada">
              <label className="campo">
                <span>
                  {numero}. {h.titulo}
                </span>
                <select value={d?.que ?? ''} onChange={(e) => decir(h.id, { que: e.target.value as Que })}>
                  {Object.entries(OPCIONES).map(([que, nombre]) => (
                    <option key={que} value={que}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
              {d?.que === 'acepta' && (
                <div className="dos">
                  <label className="campo">
                    <span>Qué día</span>
                    <input
                      type="date"
                      required
                      min={hoy}
                      value={d.fecha}
                      onChange={(e) => decir(h.id, { fecha: e.target.value })}
                    />
                  </label>
                  <label className="campo">
                    <span>Horario</span>
                    <select
                      value={d.bloque}
                      onChange={(e) => decir(h.id, { bloque: e.target.value as Compromiso['bloque'] })}
                    >
                      {Object.entries(NOMBRE_BLOQUE).map(([id, nombre]) => (
                        <option key={id} value={id}>
                          {nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              {d?.que === 'rechaza' && (
                <label className="campo">
                  <span>Qué argumenta</span>
                  <input
                    required
                    maxLength={300}
                    value={d.motivo}
                    onChange={(e) => decir(h.id, { motivo: e.target.value })}
                  />
                </label>
              )}
            </div>
          );
        })}
      </form>
    </Hoja>
  );
}
