import { useState } from 'react';
import type { Cobertura } from '../../src/dominio/plan.ts';
import { Hoja } from '../compartido/Hoja.tsx';
import { esReinspeccion, nombreRecinto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

/** Qué pasa al cerrar una reinspección: no hay nada más que aprobar, lo visto en terreno decide. */
function Comprobadas({ conformes, hallazgos }: Cobertura) {
  return (
    <p>
      {conformes > 0 && `${cuantas(conformes, 'reparación quedó bien y se cierra', 'reparaciones quedaron bien y se cierran')}. `}
      {hallazgos > 0 &&
        `${cuantas(hallazgos, 'sigue mal: se le pide a quien la hizo que vuelva', 'siguen mal: se les pide a quienes las hicieron que vuelvan')}, con la foto y lo que anotaste. `}
      Después de cerrar no se puede seguir agregando.
    </p>
  );
}

/** Cerrar la visita. Si falta algo se puede igual, pero queda escrito por qué. */
export function HojaCierre({ abrir, alCerrar }: { abrir(que: Abierto): void; alCerrar(): void }) {
  const { estado, voz, hacer } = useVisita();
  const { cobertura, hallazgos } = estado;
  const reinspeccion = esReinspeccion(estado);
  const sinResponder = hallazgos.filter((h) => h.estado === 'propuesto').length;
  const [motivo, ponerMotivo] = useState('');
  const faltan = cobertura.pendientes;

  async function cerrarVisita() {
    const hecho = await hacer({ tipo: 'cerrar', aunqueFalte: faltan > 0, motivo: faltan > 0 ? motivo.trim() : null });
    if (hecho) voz.cerrar();
  }

  return (
    <Hoja
      titulo={faltan > 0 ? `Faltan ${cuantas(faltan, 'punto', 'puntos')}` : 'Cerrar la visita'}
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="boton" onClick={alCerrar}>
            Seguir revisando
          </button>
          <button
            type="button"
            className={`boton ${faltan > 0 ? 'peligro' : 'principal'}`}
            disabled={faltan > 0 && !motivo.trim()}
            onClick={cerrarVisita}
          >
            {faltan > 0 ? 'Cerrar igual' : 'Cerrar la visita'}
          </button>
        </>
      }
    >
      <div className="columna">
        {faltan > 0 ? (
          <>
            <ul className="faltan">
              {cobertura.porRecinto
                .filter((r) => r.pendientes > 0)
                .map((r) => (
                  <li key={r.recinto}>
                    {nombreRecinto(estado, r.recinto)}
                    <span className="dato">{r.pendientes}</span>
                  </li>
                ))}
            </ul>
            <button type="button" className="boton" onClick={() => abrir({ que: 'lista' })}>
              Ver la lista
            </button>
            <label className="campo">
              <span>Por qué se cierra así</span>
              <textarea
                value={motivo}
                maxLength={300}
                placeholder="Por ejemplo: el segundo dormitorio está con llave"
                onChange={(e) => ponerMotivo(e.target.value)}
              />
              <small>
                {reinspeccion
                  ? 'Lo que falta queda esperando otra visita, con este motivo a la vista del responsable.'
                  : 'Lo que falta queda como «sin revisar», con este motivo a la vista del responsable.'}
              </small>
            </label>
          </>
        ) : reinspeccion ? (
          <Comprobadas {...cobertura} />
        ) : (
          <p>
            Se revisaron los {cobertura.total} puntos: {cobertura.conformes} conformes y {cobertura.hallazgos} con
            hallazgo. Después de cerrar no se puede seguir agregando.
          </p>
        )}
        {sinResponder > 0 && (
          <p className="aviso media">
            <span>
              {sinResponder === 1 ? 'Hay un hallazgo' : `Hay ${sinResponder} hallazgos`} sin responder. Lo decidirá el
              responsable.
            </span>
          </p>
        )}
      </div>
    </Hoja>
  );
}
