import { PenLine } from 'lucide-react';
import { useState } from 'react';
import type { VistaUnidad } from '../../../src/casos/unidades.ts';
import { bloqueos } from '../../../src/dominio/cierre.ts';
import { enPesos } from '../../../src/dominio/costos.ts';
import { estaAbierto } from '../../../src/dominio/hallazgos.ts';
import { haceCuanto } from '../../compartido/fechas.ts';
import { useHacer } from '../datos.ts';

/** Lo que el responsable lee primero: en qué quedó la casa, en tres números y un párrafo. */
export function Resumen({ unidad: u, puedeCorregir }: { unidad: VistaUnidad; puedeCorregir: boolean }) {
  const { hacer, ocupado } = useHacer();
  const [texto, ponerTexto] = useState<string | null>(null);
  const e = u.expediente;
  if (!e) return null;
  const abiertos = u.hallazgos.filter(estaAbierto);
  const total = abiertos.reduce((suma, h) => suma + (h.estimacion?.total ?? 0), 0);
  const sinPrecio = abiertos.filter((h) => h.estimacion?.estado === 'sin_precio').length;
  const hace = (cuando: string) => haceCuanto(cuando, new Date(u.ahora));

  async function guardar() {
    if (await hacer('PATCH', `/expedientes/${e!.id}`, { resumen: texto }, 'Resumen guardado')) ponerTexto(null);
  }

  return (
    <section className="tarjeta resumen">
      <dl className="cifras">
        <div>
          <dt>Abiertos</dt>
          <dd className="dato">{abiertos.length}</dd>
        </div>
        <div>
          <dt>Bloquean la entrega</dt>
          <dd className="dato">{bloqueos(u.hallazgos).length}</dd>
        </div>
        {u.proyecto.pagaReparaciones && (
          <div>
            <dt>Costo estimado</dt>
            <dd className="dato">
              {enPesos(total)}
              {sinPrecio > 0 && <small>y {sinPrecio} sin precio</small>}
            </dd>
          </div>
        )}
      </dl>
      {texto === null ? (
        <>
          <p>{e.resumen}</p>
          <footer>
            <small>
              {e.redactadoPor === 'agente' ? 'Lo escribió el Redactor' : 'Se armó con las reglas, sin agentes'}{' '}
              {hace(e.creado)}
              {e.aprobado && `. Aprobado ${hace(e.aprobado.cuando)}`}
            </small>
            {puedeCorregir && (
              <button type="button" className="boton plano chico" onClick={() => ponerTexto(e.resumen)}>
                <PenLine size={15} aria-hidden /> Corregir
              </button>
            )}
          </footer>
        </>
      ) : (
        <div className="campo">
          <textarea
            autoFocus
            rows={7}
            maxLength={3000}
            aria-label="Resumen"
            value={texto}
            onChange={(ev) => ponerTexto(ev.target.value)}
          />
          <span className="acciones">
            <button type="button" className="boton plano chico" onClick={() => ponerTexto(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="boton principal chico"
              disabled={ocupado || !texto.trim()}
              onClick={guardar}
            >
              Guardar
            </button>
          </span>
        </div>
      )}
      {e.observaciones.length > 0 && (
        <ul className="observaciones">
          {e.observaciones.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
