import { enCantidad, enPesos, UNIDADES } from '../../src/dominio/costos.ts';
import { NOMBRE_CANTIDAD } from '../../src/dominio/nombres.ts';
import type { Estimacion, Hallazgo } from '../../src/dominio/tipos.ts';
import { useExpediente } from './contexto.ts';

const ELEGIDA: Record<NonNullable<Estimacion['elegidaPor']>, string> = {
  agente: 'La reparación la eligió el Redactor entre las de la base.',
  base: 'Es la reparación habitual de ese punto en la base.',
  responsable: 'La reparación la eligió el responsable.',
};

/** De dónde sale el monto: qué reparación, cuánto hay que hacer, quién lo midió y la fuente del precio. */
export function Costo({ estimacion: e, hallazgo: h }: { estimacion: Estimacion; hallazgo: Hallazgo }) {
  const { costos } = useExpediente();
  const fila = costos.find((c) => c.id === e.fila);
  if (e.estado === 'no_corresponde') return null;
  if (e.total === null || !fila) {
    return (
      <div className="costo">
        <strong>{e.total === null ? 'Sin precio' : enPesos(e.total)}</strong>
        <small>{e.detalle}.</small>
        {e.costoReal !== null && <small>Costó {enPesos(e.costoReal)}.</small>}
      </div>
    );
  }
  return (
    <div className="costo">
      <strong className="dato">{enPesos(e.total)}</strong>
      {e.minimo !== e.maximo && (
        <span className="rango">
          entre {enPesos(e.minimo!)} y {enPesos(e.maximo!)}
        </span>
      )}
      <p>
        {fila.reparacion}:{' '}
        <span className="dato">
          {enCantidad(e.cantidad!)} {UNIDADES[fila.unidad]} × {enPesos(e.unitario!)}
        </span>
      </p>
      <small>
        Cantidad: {h.origenCantidad ? NOMBRE_CANTIDAD[h.origenCantidad] : 'sin medir'}. {e.elegidaPor && ELEGIDA[e.elegidaPor]}{' '}
        Precio: {fila.fuente.nombre}, {fila.fuente.region}. Es costo directo, sin gastos generales ni IVA.
      </small>
      {e.costoReal !== null && (
        <p>
          Costó <strong className="dato">{enPesos(e.costoReal)}</strong>
        </p>
      )}
    </div>
  );
}
