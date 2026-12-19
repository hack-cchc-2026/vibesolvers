import type { ReactNode } from 'react';
import type { EstadoUnidad } from '../../src/dominio/cierre.ts';
import { NOMBRE_ESTADO_UNIDAD, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import type { Cobertura } from '../../src/dominio/plan.ts';
import type { Severidad } from '../../src/dominio/tipos.ts';
import type { ErrorApi } from '../compartido/api.ts';

const TONO_UNIDAD: Record<EstadoUnidad, string> = {
  por_inspeccionar: '',
  en_inspeccion: 'ia',
  en_revision: 'leve',
  en_reparacion: 'media',
  por_reinspeccionar: 'leve',
  por_decidir: 'leve',
  apta: 'bien',
};

export const EtiquetaUnidad = ({ estado }: { estado: EstadoUnidad }) => (
  <span className={`etiqueta ${TONO_UNIDAD[estado]}`}>{NOMBRE_ESTADO_UNIDAD[estado]}</span>
);

export const EtiquetaSeveridad = ({ severidad }: { severidad: Severidad }) => (
  <span className={`etiqueta ${severidad}`}>{NOMBRE_SEVERIDAD[severidad]}</span>
);

/** El título de una pantalla, con lo que se puede hacer desde ella. */
export function Cabecera({ titulo, bajada, children }: { titulo: ReactNode; bajada?: ReactNode; children?: ReactNode }) {
  return (
    <header className="cabecera">
      <div>
        <h1>{titulo}</h1>
        {bajada && <p>{bajada}</p>}
      </div>
      {children && <div className="acciones">{children}</div>}
    </header>
  );
}

/** Mientras llega algo, o si no llegó. */
export function Cargando({ error }: { error?: ErrorApi | undefined }) {
  if (!error) return <p className="cargando" aria-busy="true" aria-label="Cargando" />;
  return (
    <p className="aviso grave" role="alert">
      {error.message}.
    </p>
  );
}

/** Cuánto del plan se revisó: lo conforme, lo que tiene un hallazgo y lo que falta. */
export function Avance({ cobertura: c }: { cobertura: Cobertura }) {
  const hechos = c.conformes + c.hallazgos;
  return (
    <div className="avance">
      <div
        role="progressbar"
        aria-label="Puntos revisados"
        aria-valuemin={0}
        aria-valuemax={c.total}
        aria-valuenow={hechos}
      >
        <i className="bien" style={{ flexGrow: c.conformes }} />
        <i className="media" style={{ flexGrow: c.hallazgos }} />
        <i className="nada" style={{ flexGrow: c.noRevisados }} />
        <i style={{ flexGrow: c.pendientes }} />
      </div>
      <small>
        <b className="dato">
          {hechos}/{c.total}
        </b>{' '}
        puntos revisados
        {c.hallazgos > 0 && `, ${c.hallazgos} con hallazgo`}
        {c.noRevisados > 0 && `, ${c.noRevisados} quedaron sin revisar`}
      </small>
    </div>
  );
}
