import { textoMedicion } from '../../src/dominio/medicion.ts';
import { NOMBRE_MEDICION } from '../../src/dominio/nombres.ts';
import type { Medicion, PuntoRevision } from '../../src/dominio/tipos.ts';

const TONO = { dentro: 'bien', fuera: 'grave', no_concluyente: 'leve', sin_tolerancia: '' } as const;

interface Props {
  medicion: Medicion;
  punto: PuntoRevision | undefined;
  /** Si hay más de una: cuál es esta. */
  titulo?: string | undefined;
}

/** Una medición contra lo que admite la base, con su margen de error a la vista. */
export function Medida({ medicion: m, punto, titulo }: Props) {
  const tope = Math.max(m.valor + m.margen, (m.tolerancia ?? 0) * 2) * 1.12;
  const en = (mm: number) => `${(100 * Math.max(0, Math.min(tope, mm))) / tope}%`;
  return (
    <figure className={`medida ${TONO[m.resultado]}`}>
      {titulo && <h4>{titulo}</h4>}
      <div className="regla" aria-hidden>
        {m.tolerancia !== null && (
          <>
            <span className="admite" style={{ width: en(m.tolerancia) }} />
            <span className="limite" style={{ left: en(m.tolerancia) }}>
              <small>máximo {m.tolerancia.toLocaleString('es-CL')}</small>
            </span>
          </>
        )}
        <span className="margen" style={{ left: en(m.valor - m.margen), right: `calc(100% - ${en(m.valor + m.margen)})` }} />
        <span className="valor" style={{ left: en(m.valor) }}>
          <b className="dato">{m.valor.toLocaleString('es-CL', { maximumFractionDigits: 1 })}</b>
        </span>
      </div>
      <figcaption>
        {textoMedicion(m)}
        <small>
          {NOMBRE_MEDICION[m.tipo]}, en milímetros por metro. Dos lecturas con media vuelta, que cancelan{' '}
          {Math.abs(m.sesgo).toLocaleString('es-CL', { maximumFractionDigits: 1 })} mm/m de error propio del celular.
          {punto?.medicion?.tolerancia && ` Tolerancia: ${punto.medicion.tolerancia.fuente}.`}
        </small>
      </figcaption>
    </figure>
  );
}
