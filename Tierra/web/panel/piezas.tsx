import type { ReactNode } from 'react';
import type { EstadoUnidad } from '../../src/dominio/cierre.ts';
import { conMayuscula, NOMBRE_ESTADO_UNIDAD, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import type { Cobertura } from '../../src/dominio/plan.ts';
import type { Inspeccion, Severidad } from '../../src/dominio/tipos.ts';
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

const DEL_PLAN: Record<Inspeccion['tipo'], { hechos: string; mal(n: number): string }> = {
  inicial: { hechos: 'puntos revisados', mal: (n) => `${n} con hallazgo` },
  reinspeccion: {
    hechos: 'reparaciones comprobadas',
    mal: (n) => (n === 1 ? '1 no quedó bien' : `${n} no quedaron bien`),
  },
};

/** Cuánto del plan se revisó: lo que está bien, lo que no y lo que falta. */
export function Avance({ cobertura: c, tipo }: { cobertura: Cobertura; tipo: Inspeccion['tipo'] }) {
  const hechos = c.conformes + c.hallazgos;
  const nombre = DEL_PLAN[tipo];
  return (
    <div className="avance">
      <div
        role="progressbar"
        aria-label={conMayuscula(nombre.hechos)}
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
        {nombre.hechos}
        {c.hallazgos > 0 && `, ${nombre.mal(c.hallazgos)}`}
        {c.noRevisados > 0 && `, ${c.noRevisados} sin revisar`}
      </small>
    </div>
  );
}
