import { useState } from 'react';
import { useSearchParams } from 'wouter';
import type { ResumenCaso } from '../../../src/casos/coordinacion/vista.ts';
import { NOMBRE_CANAL } from '../../../src/dominio/nombres.ts';
import type { Mensaje } from '../../../src/dominio/tipos.ts';
import { haceCuanto } from '../../compartido/fechas.ts';
import { useHacer, usePanel } from '../datos.ts';
import { Escrito } from './Escrito.tsx';

/** Un mensaje que no se sabe de qué caso es. Hasta que alguien lo diga, no cambia nada. */
export function Suelto({ mensaje: m, casos, ahora }: { mensaje: Mensaje; casos: ResumenCaso[]; ahora: string }) {
  const { puede } = usePanel();
  const { hacer, ocupado } = useHacer();
  const [, buscar] = useSearchParams();
  const [envio, ponerEnvio] = useState(m.envio ?? '');

  async function asignar() {
    if (await hacer('POST', `/mensajes/${m.id}/asignar`, { envio }, 'Asignado. El Coordinador lo va a leer')) {
      buscar({ caso: envio });
    }
  }

  return (
    <article className="tarjeta caso">
      <header>
        <div>
          <h2>{m.de}</h2>
          <p>
            Llegó por {NOMBRE_CANAL[m.canal]}, {haceCuanto(m.cuando, new Date(ahora))}
            {m.asunto && `. Asunto: ${m.asunto}`}
          </p>
        </div>
      </header>
      <p className="aviso media">{m.entendido}.</p>
      <div className="globo">
        <Escrito mensaje={m} />
      </div>
      {puede('gestionar') && (
        <div className="asignar">
          <label className="campo">
            <span>De qué caso es</span>
            <select value={envio} onChange={(e) => ponerEnvio(e.target.value)}>
              <option value="">Elige un caso</option>
              {casos.map((c) => (
                <option key={c.envio.id} value={c.envio.id}>
                  {c.contraparte.nombre}, {c.unidad.nombre}
                </option>
              ))}
            </select>
            <small>Antes de asignarlo, asegúrate de que lo mandó esa empresa.</small>
          </label>
          <div className="acciones">
            <button type="button" className="boton principal" disabled={ocupado || !envio} onClick={asignar}>
              Asignar
            </button>
            <button
              type="button"
              className="boton"
              disabled={ocupado}
              onClick={() => hacer('POST', `/mensajes/${m.id}/cerrar`, undefined, 'Mensaje cerrado')}
            >
              No es para esto
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
