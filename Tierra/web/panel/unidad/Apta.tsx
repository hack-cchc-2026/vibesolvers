import { useState } from 'react';
import type { VistaUnidad } from '../../../src/casos/unidades.ts';
import { estaAbierto } from '../../../src/dominio/hallazgos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

/** La última palabra sobre una unidad la tiene el responsable. */
export function Apta({ unidad: u, alCerrar }: { unidad: VistaUnidad; alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  const [nota, ponerNota] = useState('');
  const menores = u.hallazgos.filter(estaAbierto);

  async function dar() {
    const { id, nombre } = u.unidad;
    if (await hacer('POST', `/unidades/${id}/apta`, { nota }, `${nombre} quedó apta para entregar`)) alCerrar();
  }

  return (
    <Hoja
      titulo={`Dar ${u.unidad.nombre} por apta`}
      alCerrar={alCerrar}
      pie={
        <button type="button" className="boton principal" disabled={ocupado} onClick={dar}>
          Dar por apta
        </button>
      }
    >
      <div className="columna">
        {menores.length === 0 ? (
          <p>No queda ningún hallazgo abierto.</p>
        ) : (
          <>
            <p>Quedan abiertos, y no bloquean la entrega:</p>
            <ul>
              {menores.map((h) => (
                <li key={h.id}>
                  {h.numero}. {h.titulo}
                </li>
              ))}
            </ul>
          </>
        )}
        <label className="campo">
          <span>Nota (opcional)</span>
          <textarea maxLength={1000} value={nota} onChange={(e) => ponerNota(e.target.value)} />
        </label>
      </div>
    </Hoja>
  );
}
