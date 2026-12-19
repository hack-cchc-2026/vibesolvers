import { type FormEvent, useState } from 'react';
import { NOMBRE_SEVERIDAD, SEVERIDADES } from '../../../src/dominio/nombres.ts';
import type { Proyecto } from '../../../src/dominio/tipos.ts';
import { useHacer } from '../datos.ts';

/** Con qué ritmo se insiste, en cuánto hay que reparar, y si la organización paga. */
export function Plazos({ proyecto, editable }: { proyecto: Proyecto; editable: boolean }) {
  const { hacer, ocupado } = useHacer();
  const [plazos, poner] = useState(proyecto.plazos);
  const [paga, ponerPaga] = useState(proyecto.pagaReparaciones);
  const igual = JSON.stringify([plazos, paga]) === JSON.stringify([proyecto.plazos, proyecto.pagaReparaciones]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    await hacer('PATCH', '/proyecto', { plazos, pagaReparaciones: paga }, 'Guardado');
  }

  return (
    <form className="tarjeta columna" onSubmit={guardar}>
      <fieldset className="sin-borde columna" disabled={!editable}>
        <div className="dos">
          <label className="campo">
            <span>Horas que se espera una respuesta</span>
            <input
              type="number"
              required
              min="0.01"
              max="240"
              step="any"
              value={plazos.respuestaHoras}
              onChange={(e) => poner({ ...plazos, respuestaHoras: Number(e.target.value) })}
            />
            <small>Acepta decimales: 0,5 es media hora.</small>
          </label>
          <label className="campo">
            <span>Cuántas veces se insiste</span>
            <input
              type="number"
              required
              min="0"
              max="5"
              value={plazos.maximoInsistencias}
              onChange={(e) => poner({ ...plazos, maximoInsistencias: Number(e.target.value) })}
            />
            <small>Después decide el responsable.</small>
          </label>
        </div>
        <div className="tres">
          {SEVERIDADES.toReversed().map((s) => (
            <label key={s} className="campo">
              <span>Días hábiles para reparar: {NOMBRE_SEVERIDAD[s].toLowerCase()}</span>
              <input
                type="number"
                required
                min="0"
                max="90"
                value={plazos.reparacionDias[s]}
                onChange={(e) =>
                  poner({ ...plazos, reparacionDias: { ...plazos.reparacionDias, [s]: Number(e.target.value) } })
                }
              />
            </label>
          ))}
        </div>
        <label className="casilla">
          <input
            type="checkbox"
            checked={plazos.soloHorarioHabil}
            onChange={(e) => poner({ ...plazos, soloHorarioHabil: e.target.checked })}
          />
          <span>
            Contar solo el horario hábil
            <small>De lunes a viernes, de 9 a 18, sin feriados.</small>
          </span>
        </label>
        <label className="casilla">
          <input type="checkbox" checked={paga} onChange={(e) => ponerPaga(e.target.checked)} />
          <span>
            La organización paga las reparaciones
            <small>Solo entonces se estima cuánto cuestan.</small>
          </span>
        </label>
      </fieldset>
      {editable && (
        <button type="submit" className="boton principal" disabled={ocupado || igual}>
          Guardar
        </button>
      )}
    </form>
  );
}
