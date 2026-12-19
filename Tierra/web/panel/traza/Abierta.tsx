import { Play, Quote, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'wouter';
import type { DecisionAbierta, Fuente } from '../../../src/casos/traza.ts';
import { NOMBRE_AGENTE } from '../../../src/dominio/nombres.ts';
import { minutoSegundo } from '../../../src/dominio/tiempo.ts';
import type { Caso, Decision, LlamadaHerramienta } from '../../../src/dominio/tipos.ts';
import { alSegundo, duracion, enDolares } from '../../compartido/fechas.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { Video } from '../../expediente/Video.tsx';
import { useDatos, usePanel } from '../datos.ts';
import { Propuestas } from '../Historia.tsx';
import { useValores } from '../palabras.ts';
import { Cargando } from '../piezas.tsx';
import { EtiquetaConfianza, EtiquetaFin } from './Etiquetas.tsx';

/** Una decisión por dentro: qué concluyó, por qué, qué miró, qué hizo y en qué quedó. */
export function Abierta({ id }: { id: string }) {
  const { data, error } = useDatos<DecisionAbierta>(`/traza/decisiones/${id}`);
  const decir = useValores();
  const [momento, ponerMomento] = useState<number | null>(null);
  const { archivo, adjunto } = usePanel();
  if (!data) return <Cargando error={error} />;
  const { decision: d, fuentes, desenlaces, tramos } = data;
  const citadas = fuentes.filter((f) => f.citada);
  const otras = fuentes.filter((f) => !f.citada);
  const imagen = (f: Fuente) => (f.tipo === 'mensaje' ? adjunto(f.ref) : archivo(f.clave!));
  const alVer = tramos.length > 0 ? ponerMomento : undefined;
  return (
    <article className="tarjeta decision">
      <header>
        <h2>{NOMBRE_AGENTE[d.agente]}</h2>
        <p>
          {d.paso}, {alSegundo(d.cuando)}
        </p>
        <p className="etiquetas">
          <EtiquetaFin fin={d.fin} />
          <EtiquetaConfianza confianza={d.confianza} />
          <Sobre caso={d.caso} />
        </p>
      </header>

      {d.error && <p className="aviso grave">{d.error}</p>}
      {d.conclusion && <p className="conclusion">{d.conclusion}</p>}
      {d.fundamento && (
        <section>
          <h3>Por qué</h3>
          <p>{d.fundamento}</p>
        </section>
      )}

      {desenlaces.length > 0 && (
        <section>
          <h3>Qué propuso y en qué quedó</h3>
          <Propuestas desenlaces={desenlaces} decir={decir} />
        </section>
      )}

      {momento !== null && <Video tramos={tramos} desdeMs={momento} archivo={archivo} />}

      {citadas.length > 0 && (
        <section>
          <h3>En qué se basó</h3>
          <Fuentes fuentes={citadas} imagen={imagen} alVer={alVer} />
        </section>
      )}
      {d.citasRechazadas.length > 0 && (
        <p className="aviso leve">
          <TriangleAlert size={18} aria-hidden />
          <span>
            También citó {d.citasRechazadas.join(', ')}, que no estaba entre lo que recibió. No se tomó en cuenta.
          </span>
        </p>
      )}
      {otras.length > 0 && (
        <details>
          <summary>
            {citadas.length > 0 ? 'Lo demás que tenía a la vista' : 'Lo que tenía a la vista'} ({otras.length})
          </summary>
          <Fuentes fuentes={otras} imagen={imagen} alVer={alVer} />
        </details>
      )}
      {d.herramientas.length > 0 && (
        <details>
          <summary>Qué herramientas usó ({d.herramientas.length})</summary>
          <ul className="herramientas">
            {d.herramientas.map((h, i) => (
              <Herramienta key={i} llamada={h} />
            ))}
          </ul>
        </details>
      )}
      <Ejecucion decision={d} />
    </article>
  );
}

function Sobre({ caso }: { caso: Caso }) {
  if (caso.envio) return <Link href={`/mensajes?caso=${caso.envio}`}>Ver la conversación</Link>;
  if (!caso.unidad) return null;
  return (
    <Link href={`/unidad/${caso.unidad}${caso.hallazgo ? `?hallazgo=${caso.hallazgo}` : ''}`}>
      {caso.hallazgo ? 'Ver el hallazgo' : 'Ver la unidad'}
    </Link>
  );
}

interface PropsFuentes {
  fuentes: Fuente[];
  /** Dónde está la imagen de una fuente que la tiene. */
  imagen(f: Fuente): string;
  alVer: ((ms: number) => void) | undefined;
}

function Fuentes({ fuentes, imagen, alVer }: PropsFuentes) {
  const [grande, ponerGrande] = useState<Fuente | null>(null);
  return (
    <>
      <ul className="fuentes">
        {fuentes.map((f) => (
          <li key={f.ref} className={f.clave ? 'con-imagen' : ''}>
            {f.clave && (
              <button type="button" onClick={() => ponerGrande(f)} aria-label={`Ampliar ${f.detalle}`}>
                <img src={imagen(f)} alt="" loading="lazy" />
              </button>
            )}
            <div>
              <p>{f.detalle}</p>
              {f.texto && (
                <p className="cita">
                  <Quote size={13} aria-hidden /> {f.texto}
                </p>
              )}
              <small className="dato">
                {f.ref}
                {f.ms !== undefined && alVer && (
                  <button type="button" className="enlace" onClick={() => alVer(f.ms!)}>
                    <Play size={12} aria-hidden /> {minutoSegundo(f.ms)}
                  </button>
                )}
              </small>
            </div>
          </li>
        ))}
      </ul>
      {grande?.clave && (
        <Hoja titulo={grande.detalle} ancha alCerrar={() => ponerGrande(null)}>
          <div className="ampliada">
            <img src={imagen(grande)} alt={grande.detalle} />
          </div>
        </Hoja>
      )}
    </>
  );
}

function Herramienta({ llamada: h }: { llamada: LlamadaHerramienta }) {
  const ver = (x: unknown) => (typeof x === 'string' ? x : JSON.stringify(x, null, 2));
  return (
    <li>
      <details>
        <summary className={h.error ? 'grave' : ''}>
          <span className="dato">{h.nombre}</span>
          <small>
            {h.error ? 'la rechazó el servidor' : 'resultó'}, {duracion(h.ms)}
          </small>
        </summary>
        <h4>Con qué la llamó</h4>
        <pre>{ver(h.argumentos)}</pre>
        <h4>Qué le respondió</h4>
        <pre>{ver(h.resultado)}</pre>
      </details>
    </li>
  );
}

/** Con qué modelo e instrucciones corrió, cuánto tardó y cuánto costó. */
function Ejecucion({ decision: d }: { decision: Decision }) {
  const miles = (n: number) => n.toLocaleString('es-CL');
  const { entrada, salida, cacheLeida, cacheEscrita } = d.uso;
  const filas: [string, string][] = [
    ['Duración', duracion(d.duracionMs)],
    ...(d.primeraPalabraMs === null ? [] : ([['Primera palabra', duracion(d.primeraPalabraMs)]] as [string, string][])),
    ['Costo', enDolares(d.costoModelo + d.costoServicios)],
    ['Leyó', `${miles(entrada + cacheLeida + cacheEscrita)} tokens, ${miles(cacheLeida)} ya guardados`],
    ['Escribió', `${miles(salida)} tokens`],
    ['Modelo', d.modelo],
    ['Instrucciones', d.versionInstrucciones],
    ['Base de conocimiento', d.versionBase],
    ['Registro', d.id],
  ];
  return (
    <dl className="ejecucion">
      {filas.map(([que, valor]) => (
        <div key={que}>
          <dt>{que}</dt>
          <dd className="dato">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
