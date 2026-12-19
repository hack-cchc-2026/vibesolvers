import { type FormEvent, useState } from 'react';
import type { VistaHallazgo } from '../../../src/casos/unidades.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

const HABITUALES = ['No es un daño', 'Está repetido', 'Ya se reparó', 'La imagen no lo muestra'];

/** El motivo importa: es lo que dice en qué se equivoca el agente. */
export function Descartar({ hallazgo: h, alCerrar }: { hallazgo: VistaHallazgo; alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  const [motivo, ponerMotivo] = useState('');

  async function descartar(e: FormEvent) {
    e.preventDefault();
    const decision = { accion: 'descartar', motivo };
    if (await hacer('POST', `/hallazgos/${h.id}/decision`, decision, 'Hallazgo descartado')) alCerrar();
  }

  return (
    <Hoja
      titulo={`Descartar «${h.titulo}»`}
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="descartar" className="boton peligro" disabled={ocupado || !motivo.trim()}>
          Descartar
        </button>
      }
    >
      <form id="descartar" className="columna" onSubmit={descartar}>
        <label className="campo">
          <span>Por qué</span>
          <input autoFocus required maxLength={300} value={motivo} onChange={(e) => ponerMotivo(e.target.value)} />
          <small>
            Queda en la traza junto a lo que había propuesto el agente.
            {h.envio && ' A la empresa se le avisa que ya no tiene que repararlo.'}
          </small>
        </label>
        <p className="etiquetas">
          {HABITUALES.map((x) => (
            <button key={x} type="button" className="boton chico" onClick={() => ponerMotivo(x)}>
              {x}
            </button>
          ))}
        </p>
      </form>
    </Hoja>
  );
}
