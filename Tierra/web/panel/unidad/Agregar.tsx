import { type FormEvent, useState } from 'react';
import { NOMBRE_PARTIDA, PARTIDAS } from '../../../src/dominio/nombres.ts';
import type { Hallazgo, Partida, Punto2D, Severidad } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';
import { ElegirSeveridad } from './Corregir.tsx';

interface Props {
  expediente: string;
  lugar: Punto2D;
  alCerrar(): void;
  alAgregar(id: string): void;
}

/** Algo que no quedó en la visita y que el responsable sabe. */
export function Agregar({ expediente, lugar, alCerrar, alAgregar }: Props) {
  const { hacer, ocupado } = useHacer();
  const [titulo, ponerTitulo] = useState('');
  const [descripcion, ponerDescripcion] = useState('');
  const [partida, ponerPartida] = useState<Partida>('pintura');
  const [severidad, ponerSeveridad] = useState<Severidad>('leve');

  async function agregar(e: FormEvent) {
    e.preventDefault();
    const datos = { lugar, titulo, descripcion, partida, severidad };
    const h = await hacer<Hallazgo>('POST', `/expedientes/${expediente}/hallazgos`, datos, 'Hallazgo agregado');
    if (!h) return;
    alCerrar();
    alAgregar(h.id);
  }

  return (
    <Hoja
      titulo="Agregar un hallazgo"
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="agregar" className="boton principal" disabled={ocupado}>
          Agregar
        </button>
      }
    >
      <form id="agregar" className="columna" onSubmit={agregar}>
        <label className="campo">
          <span>Qué es</span>
          <input
            autoFocus
            required
            maxLength={120}
            placeholder="Enchufe suelto"
            value={titulo}
            onChange={(e) => ponerTitulo(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Descripción</span>
          <textarea
            required
            maxLength={2000}
            value={descripcion}
            onChange={(e) => ponerDescripcion(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Partida</span>
          <select value={partida} onChange={(e) => ponerPartida(e.target.value as Partida)}>
            {PARTIDAS.map((p) => (
              <option key={p} value={p}>
                {NOMBRE_PARTIDA[p]}
              </option>
            ))}
          </select>
        </label>
        <ElegirSeveridad severidad={severidad} alElegir={ponerSeveridad} />
      </form>
    </Hoja>
  );
}
