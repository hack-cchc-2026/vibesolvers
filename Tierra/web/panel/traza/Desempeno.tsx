import type { ResumenCampo, ResumenTraza } from '../../../src/casos/traza.ts';
import { NOMBRE_AGENTE } from '../../../src/dominio/nombres.ts';
import { duracion, enDolares } from '../../compartido/fechas.ts';
import { useDatos } from '../datos.ts';
import { NOMBRE_CAMPO } from '../palabras.ts';
import { Cargando } from '../piezas.tsx';
import { RESULTADOS } from './Etiquetas.tsx';

/** Cuánto tarda y cuesta cada agente, y qué se le corrige: lo que hay que mirar para mejorarlos. */
export function Desempeno() {
  const { data, error } = useDatos<ResumenTraza>('/traza/resumen');
  if (!data) return <Cargando error={error} />;
  if (data.decisiones === 0) return <p className="vacio">Los agentes todavía no toman ninguna decisión.</p>;
  return (
    <div className="columna separada">
      <p>
        <b className="dato">{data.decisiones.toLocaleString('es-CL')}</b> decisiones, que costaron{' '}
        <b className="dato">{enDolares(data.costo)}</b> en total.
      </p>

      <section>
        <h2>Lo que se acepta y lo que se corrige</h2>
        <ul className="leyenda">
          {RESULTADOS.map((r) => (
            <li key={r.id}>
              <i className={r.id} /> {r.nombre}
            </li>
          ))}
        </ul>
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Agente</th>
                <th>Qué propuso</th>
                <th className="ancha">Qué pasó después</th>
                {RESULTADOS.map((r) => (
                  <th key={r.id} className="numero">
                    {r.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.campos.map((c) => (
                <tr key={`${c.agente}${c.campo}`}>
                  <td>{NOMBRE_AGENTE[c.agente]}</td>
                  <td>{NOMBRE_CAMPO[c.campo] ?? c.campo}</td>
                  <td>
                    <Reparto cuenta={c} />
                  </td>
                  {RESULTADOS.map((r) => (
                    <td key={r.id} className="numero dato">
                      {c[r.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Cuánto tarda y cuesta cada paso</h2>
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Agente</th>
                <th>Paso</th>
                <th className="numero">Decisiones</th>
                <th className="numero">Primera palabra</th>
                <th className="numero">Duración</th>
                <th className="numero">Costo</th>
                <th className="numero">Sin terminar</th>
              </tr>
            </thead>
            <tbody>
              {data.pasos.map((p) => (
                <tr key={`${p.agente}${p.paso}`}>
                  <td>{NOMBRE_AGENTE[p.agente]}</td>
                  <td>{p.paso}</td>
                  <td className="numero dato">{p.decisiones}</td>
                  <td className="numero dato">{p.primeraPalabraMs === null ? '' : duracion(p.primeraPalabraMs)}</td>
                  <td className="numero dato">{duracion(p.duracionMs)}</td>
                  <td className="numero dato">{enDolares(p.costo)}</td>
                  <td className={`numero dato${p.fallidas > 0 ? ' grave' : ''}`}>{p.fallidas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="ayuda">Duración y costo son el promedio de cada decisión.</p>
      </section>

      {data.puntos.length > 0 && (
        <section>
          <h2>Qué puntos de la base dan falsas alarmas</h2>
          <div className="tabla">
            <table>
              <thead>
                <tr>
                  <th>Punto</th>
                  <th className="numero">Hallazgos</th>
                  <th className="numero">Se descartaron</th>
                </tr>
              </thead>
              <tbody>
                {data.puntos.map((p) => (
                  <tr key={p.punto}>
                    <td>{p.titulo}</td>
                    <td className="numero dato">{p.hallazgos}</td>
                    <td className="numero dato">{p.descartados}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/** De cada diez propuestas, cuántas se aceptaron. Las cifras están en la misma fila. */
function Reparto({ cuenta }: { cuenta: ResumenCampo }) {
  const partes = RESULTADOS.filter((r) => cuenta[r.id] > 0);
  const dicho = partes.map((r) => `${r.nombre.toLowerCase()} ${cuenta[r.id]}`).join(', ');
  return (
    <div className="reparto-barra" role="img" aria-label={dicho} title={dicho}>
      {partes.map((r) => (
        <i key={r.id} className={r.id} style={{ flexGrow: cuenta[r.id] }} />
      ))}
    </div>
  );
}
