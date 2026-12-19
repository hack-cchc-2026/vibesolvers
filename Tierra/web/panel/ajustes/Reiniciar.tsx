import { type FormEvent, useState } from 'react';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

/** Deja el proyecto como recién creado. */
export function Reiniciar({ proyecto }: { proyecto: string }) {
  const { hacer, ocupado } = useHacer();
  const [abierto, abrir] = useState(false);
  const [nombre, ponerNombre] = useState('');

  async function reiniciar(e: FormEvent) {
    e.preventDefault();
    if (!(await hacer('POST', '/reiniciar', { proyecto: nombre }, 'El proyecto quedó como nuevo'))) return;
    ponerNombre('');
    abrir(false);
  }

  return (
    <section>
      <h2>Empezar de nuevo</h2>
      <p>
        Borra las visitas, los expedientes, los mensajes y la traza. El equipo, quienes reparan y los plazos se quedan.
      </p>
      <p>
        <button type="button" className="boton peligro" onClick={() => abrir(true)}>
          Reiniciar el proyecto
        </button>
      </p>
      {abierto && (
        <Hoja
          titulo="Reiniciar el proyecto"
          alCerrar={() => abrir(false)}
          pie={
            <button type="submit" form="reiniciar" className="boton peligro" disabled={ocupado || nombre !== proyecto}>
              Borrar todo y reiniciar
            </button>
          }
        >
          <form id="reiniciar" className="columna" onSubmit={reiniciar}>
            <p className="aviso grave">No se puede deshacer. Si quieres guardar la traza, descárgala antes.</p>
            <label className="campo">
              <span>Escribe «{proyecto}» para confirmar</span>
              <input autoFocus autoComplete="off" value={nombre} onChange={(e) => ponerNombre(e.target.value)} />
            </label>
          </form>
        </Hoja>
      )}
    </section>
  );
}
