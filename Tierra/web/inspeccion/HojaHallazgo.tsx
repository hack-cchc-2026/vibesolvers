import { type FormEvent, useState } from 'react';
import { evaluarMedicion } from '../../src/dominio/medicion.ts';
import { NOMBRE_PARTIDA, NOMBRE_SEVERIDAD, PARTIDAS, SEVERIDADES } from '../../src/dominio/nombres.ts';
import type { Partida, Severidad } from '../../src/dominio/tipos.ts';
import { Hoja } from '../compartido/Hoja.tsx';
import { useVisita, verPunto } from './contexto.ts';

/** Registrar un problema a mano. Lo que ya se sabe del punto viene puesto. */
export function HojaHallazgo({ puntoPlan, alCerrar }: { puntoPlan: string | null; alCerrar(): void }) {
  const { estado, hacer, mostrar } = useVisita();
  const punto = verPunto(estado, puntoPlan);
  const medida = estado.mediciones.findLast((m) => m.puntoPlan === puntoPlan && m.resultado === 'fuera');
  const cerca = estado.planta.elementos.filter((e) => e.recinto === estado.inspeccion.recintoActual);
  const [elemento, ponerElemento] = useState(punto?.elemento.id ?? cerca[0]?.id ?? '');
  const [titulo, ponerTitulo] = useState(medida ? `${punto!.revision.titulo}: fuera de tolerancia` : '');
  const [detalle, ponerDetalle] = useState(
    medida ? evaluarMedicion(medida.valor, medida.margen, punto!.revision.medicion?.tolerancia).texto : '',
  );
  const [severidad, ponerSeveridad] = useState<Severidad>(punto?.revision.severidad ?? 'media');
  const [partida, ponerPartida] = useState<Partida>(punto?.revision.partida ?? 'pintura');

  async function registrar(e: FormEvent) {
    e.preventDefault();
    const hecho = await hacer(
      {
        tipo: 'hallazgo',
        puntoPlan,
        elemento,
        titulo: titulo.trim(),
        descripcion: detalle.trim() || titulo.trim(),
        partida,
        severidad,
      },
      '(marcado en la pantalla)',
    );
    if (!hecho) return;
    mostrar('Hallazgo registrado');
    alCerrar();
  }

  return (
    <Hoja
      titulo="Registrar un hallazgo"
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="hallazgo" className="boton principal" disabled={!titulo.trim() || !elemento}>
          Registrar
        </button>
      }
    >
      <form id="hallazgo" className="columna" onSubmit={registrar}>
        {punto ? (
          <p className="ayuda">
            {punto.revision.titulo} · {punto.elemento.nombre}
          </p>
        ) : (
          <label className="campo">
            <span>Dónde está</span>
            <select value={elemento} onChange={(e) => ponerElemento(e.target.value)}>
              {estado.planta.recintos.map((r) => (
                <optgroup key={r.id} label={r.nombre}>
                  {estado.planta.elementos
                    .filter((x) => x.recinto === r.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
        <label className="campo">
          <span>Qué problema tiene</span>
          <input
            required
            autoFocus
            maxLength={120}
            value={titulo}
            placeholder="Por ejemplo: el sello tiene un corte"
            onChange={(e) => ponerTitulo(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Detalle (opcional)</span>
          <textarea maxLength={1000} value={detalle} onChange={(e) => ponerDetalle(e.target.value)} />
        </label>
        <fieldset className="campo sin-borde">
          <legend>Gravedad</legend>
          <div className="opciones">
            {SEVERIDADES.map((s) => (
              <label key={s} className={s}>
                <input type="radio" name="severidad" checked={severidad === s} onChange={() => ponerSeveridad(s)} />
                <span>{NOMBRE_SEVERIDAD[s]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="campo">
          <span>Quién lo repara</span>
          <select value={partida} onChange={(e) => ponerPartida(e.target.value as Partida)}>
            {PARTIDAS.map((p) => (
              <option key={p} value={p}>
                {NOMBRE_PARTIDA[p]}
              </option>
            ))}
          </select>
        </label>
      </form>
    </Hoja>
  );
}
