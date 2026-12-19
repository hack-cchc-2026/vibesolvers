import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import type { VistaHallazgo, VistaUnidad } from '../../../src/casos/unidades.ts';
import { faltaParaAprobar } from '../../../src/dominio/hallazgos.ts';
import type { Expediente } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

interface Props {
  unidad: VistaUnidad;
  expediente: Expediente;
  elegir(id: string): void;
  alCerrar(): void;
}

/** Lo último antes de que el expediente salga: a quién le toca cada cosa, o qué falta decidir. */
export function Aprobar({ unidad: u, expediente, elegir, alCerrar }: Props) {
  const { hacer, ocupado } = useHacer();
  const [incluirCostos, ponerIncluir] = useState(expediente.incluirCostos);
  const van = u.hallazgos.filter((h) => h.inspeccion === expediente.inspeccion && h.estado !== 'descartado');
  const { porConfirmar, sinContraparte } = faltaParaAprobar(van);
  const listo = porConfirmar.length + sinContraparte.length === 0;

  const pendientes = (titulo: string, ids: string[]) =>
    ids.length > 0 && (
      <div className="aviso leve">
        <CircleAlert size={18} aria-hidden />
        <div>
          <strong>{titulo}</strong>
          <ul>
            {van
              .filter((h) => ids.includes(h.id))
              .map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    className="enlace"
                    onClick={() => {
                      alCerrar();
                      elegir(h.id);
                    }}
                  >
                    {h.titulo}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
    );

  async function aprobar() {
    const hecho = van.length > 0 ? 'Aprobado. El Coordinador les está escribiendo' : 'Expediente aprobado';
    const aprobado = await hacer('POST', `/expedientes/${expediente.id}/aprobar`, { incluirCostos }, hecho);
    if (aprobado) alCerrar();
  }

  return (
    <Hoja
      titulo={`Aprobar el expediente de ${u.unidad.nombre}`}
      alCerrar={alCerrar}
      pie={
        <button type="button" className="boton principal" disabled={ocupado || !listo} onClick={aprobar}>
          {van.length > 0 ? 'Aprobar y enviar' : 'Aprobar'}
        </button>
      }
    >
      <div className="columna">
        {pendientes('Falta confirmar o descartar', porConfirmar.map(idDe))}
        {pendientes('Falta decir quién repara', sinContraparte.map(idDe))}
        {van.length === 0 && <p>No hay nada que reparar.</p>}
        {listo && van.length > 0 && (
          <>
            <p>A cada empresa se le escribe por su canal, solo con lo que le toca:</p>
            <ul className="reparto">
              {u.contrapartes.map((c) => {
                const suyos = van.filter((h) => h.contraparte === c.id);
                if (suyos.length === 0) return null;
                return (
                  <li key={c.id}>
                    <strong>{c.nombre}</strong>
                    <small>
                      {suyos.length === 1 ? '1 hallazgo' : `${suyos.length} hallazgos`}:{' '}
                      {suyos.map((h) => h.numero).join(', ')}
                    </small>
                  </li>
                );
              })}
            </ul>
            {u.proyecto.pagaReparaciones && (
              <label className="casilla">
                <input type="checkbox" checked={incluirCostos} onChange={(e) => ponerIncluir(e.target.checked)} />
                <span>
                  Incluir el costo estimado
                  <small>Si no, la estimación queda solo para la organización.</small>
                </span>
              </label>
            )}
            <p className="ayuda">Después de aprobar, la numeración y el texto de los hallazgos ya no cambian.</p>
          </>
        )}
      </div>
    </Hoja>
  );
}

const idDe = (h: Pick<VistaHallazgo, 'id'>) => h.id;
