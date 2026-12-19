import { useState } from 'react';
import { Hoja } from '../compartido/Hoja.tsx';
import { nombreRecinto, useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

/** Cerrar la visita. Si falta algo se puede igual, pero queda escrito por qué. */
export function HojaCierre({ abrir, alCerrar }: { abrir(que: Abierto): void; alCerrar(): void }) {
  const { estado, voz, hacer } = useVisita();
  const { cobertura, hallazgos } = estado;
  const sinResponder = hallazgos.filter((h) => h.estado === 'propuesto').length;
  const [motivo, ponerMotivo] = useState('');
  const faltan = cobertura.pendientes;

  async function cerrarVisita() {
    const hecho = await hacer({ tipo: 'cerrar', aunqueFalte: faltan > 0, motivo: faltan > 0 ? motivo.trim() : null });
    if (hecho) voz.cerrar();
  }

  return (
    <Hoja
      titulo={faltan > 0 ? `Faltan ${faltan} puntos` : 'Cerrar la visita'}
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
              <small>Lo que falta queda como «sin revisar», con este motivo a la vista del responsable.</small>
            </label>
          </>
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
