import { ArrowLeft, Download } from 'lucide-react';
import { useSearchParams } from 'wouter';
import type { AccesoVisto, DecisionEnLista } from '../../src/casos/traza.ts';
import type { Inicio } from '../../src/casos/inicio.ts';
import { NOMBRE_AGENTE, NOMBRE_ROL } from '../../src/dominio/nombres.ts';
import { alSegundo, duracion, enDolares } from '../compartido/fechas.ts';
import { useDatos, usePanel } from './datos.ts';
import { Cabecera, Cargando } from './piezas.tsx';
import { Abierta } from './traza/Abierta.tsx';
import { Desempeno } from './traza/Desempeno.tsx';
import { EtiquetaFin, EtiquetaResultado, RESULTADOS } from './traza/Etiquetas.tsx';

const VISTAS = { decisiones: 'Decisiones', desempeno: 'Cómo le va a cada agente', accesos: 'Quién abrió qué' };
type Vista = keyof typeof VISTAS;

const FILTROS = ['agente', 'unidad', 'resultado'] as const;

/** Cada decisión de un agente, con lo que miró y lo que hizo después una persona. */
export function Traza() {
  const { direccion } = usePanel();
  const [busqueda, buscar] = useSearchParams();
  const vista = (busqueda.get('ver') ?? 'decisiones') as Vista;
  const unidad = busqueda.get('unidad');
  const exportar = (formato: 'json' | 'csv') =>
    direccion(`/traza/exportar?formato=${formato}${unidad ? `&unidad=${unidad}` : ''}`);
  return (
    <div className="pagina ancha">
      <Cabecera titulo="Traza" bajada="Qué decidió cada agente, con qué datos, y qué pasó después">
        <a className="boton" href={exportar('csv')} download>
          <Download size={17} aria-hidden /> Planilla
        </a>
        <a className="boton" href={exportar('json')} download>
          <Download size={17} aria-hidden /> JSON
        </a>
      </Cabecera>
      <div className="pestanas" role="tablist">
        {Object.entries(VISTAS).map(([id, nombre]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={vista === id}
            onClick={() => buscar(id === 'decisiones' ? {} : { ver: id })}
          >
            {nombre}
          </button>
        ))}
      </div>
      {vista === 'desempeno' ? <Desempeno /> : vista === 'accesos' ? <Accesos /> : <Decisiones />}
    </div>
  );
}

function Decisiones() {
  const [busqueda, buscar] = useSearchParams();
  const puestos = Object.fromEntries(FILTROS.flatMap((f) => (busqueda.get(f) ? [[f, busqueda.get(f)!]] : [])));
  const { data, error } = useDatos<DecisionEnLista[]>(`/traza/decisiones?${new URLSearchParams(puestos)}`);
  const { data: inicio } = useDatos<Inicio>('/inicio');
  const abierta = busqueda.get('decision');
  const unidades = inicio?.unidades ?? [];

  const opciones: Record<(typeof FILTROS)[number], { titulo: string; valores: [string, string][] }> = {
    agente: { titulo: 'Agente', valores: Object.entries(NOMBRE_AGENTE) },
    unidad: { titulo: 'Unidad', valores: unidades.map((u) => [u.id, u.nombre]) },
    resultado: { titulo: 'Qué pasó después', valores: RESULTADOS.map((r) => [r.id, r.nombre]) },
  };
  const nombreUnidad = (id: string | undefined) => unidades.find((u) => u.id === id)?.nombre;

  return (
    <div className={`escena traza${abierta ? ' abierta' : ''}`}>
      <section>
        <div className="filtros">
          {FILTROS.map((f) => (
            <select
              key={f}
              aria-label={opciones[f].titulo}
              className={puestos[f] ? 'puesto' : ''}
              value={puestos[f] ?? ''}
              onChange={(e) => {
                const { [f]: _, ...resto } = puestos;
                buscar(e.target.value ? { ...resto, [f]: e.target.value } : resto);
              }}
            >
              <option value="">{opciones[f].titulo}</option>
              {opciones[f].valores.map(([id, nombre]) => (
                <option key={id} value={id}>
                  {nombre}
                </option>
              ))}
            </select>
          ))}
        </div>
        {!data ? (
          <Cargando error={error} />
        ) : data.length === 0 ? (
          <p className="vacio">No hay decisiones con esos filtros.</p>
        ) : (
          <ul className="decisiones">
            {data.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  aria-current={abierta === d.id}
                  onClick={() => buscar({ ...puestos, decision: d.id })}
                >
                  <span className="titulo">
                    <strong>{NOMBRE_AGENTE[d.agente]}</strong>
                    <small>
                      {d.paso}
                      {d.caso.unidad && `, ${nombreUnidad(d.caso.unidad) ?? d.caso.unidad}`}
                    </small>
                    <time dateTime={d.cuando}>{alSegundo(d.cuando)}</time>
                  </span>
                  <span className="conclusion">{d.conclusion || d.error || 'Sin conclusión'}</span>
                  <span className="etiquetas">
                    <EtiquetaFin fin={d.fin} />
                    <EtiquetaResultado resultado={d.resultado} />
                    <small className="dato">{duracion(d.duracionMs)}</small>
                    <small className="dato">{enDolares(d.costo)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="lado">
        {abierta ? (
          <>
            <button type="button" className="boton plano chico volver" onClick={() => buscar(puestos)}>
              <ArrowLeft size={16} aria-hidden /> Todas
            </button>
            <Abierta key={abierta} id={abierta} />
          </>
        ) : (
          <p className="vacio">Elige una decisión para verla por dentro.</p>
        )}
      </section>
    </div>
  );
}

function Accesos() {
  const { data, error } = useDatos<AccesoVisto[]>('/traza/accesos');
  if (!data) return <Cargando error={error} />;
  if (data.length === 0) return <p className="vacio">Todavía nadie ha abierto un expediente ni una grabación.</p>;
  return (
    <div className="tabla">
      <table>
        <thead>
          <tr>
            <th>Cuándo</th>
            <th>Quién</th>
            <th>Rol</th>
            <th>Qué abrió</th>
          </tr>
        </thead>
        <tbody>
          {data.map((a) => (
            <tr key={a.id}>
              <td className="dato">{alSegundo(a.cuando)}</td>
              <td>{a.quien.nombre}</td>
              <td>{NOMBRE_ROL[a.rol]}</td>
              <td className="dato">{a.recurso}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
