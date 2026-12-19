import { type FormEvent, useState } from 'react';
import type { VistaHallazgo } from '../../../src/casos/unidades.ts';
import { enPesos, UNIDADES, unitarioVigente } from '../../../src/dominio/costos.ts';
import { NOMBRE_PARTIDA, NOMBRE_SEVERIDAD, PARTIDAS, SEVERIDADES } from '../../../src/dominio/nombres.ts';
import type { Partida, Severidad } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useExpediente } from '../../expediente/contexto.ts';
import { useHacer } from '../datos.ts';

interface Props {
  hallazgo: VistaHallazgo;
  alCerrar(): void;
}

const EDITABLES = ['titulo', 'descripcion', 'justificacion', 'partida', 'severidad', 'contraparte'] as const;

export function CorregirHallazgo({ hallazgo: h, alCerrar }: Props) {
  const { contrapartes } = useExpediente();
  const { hacer, ocupado } = useHacer();
  const [c, poner] = useState({
    titulo: h.titulo,
    descripcion: h.descripcion,
    justificacion: h.justificacion,
    partida: h.partida,
    severidad: h.severidad,
    contraparte: h.contraparte ?? '',
  });
  const cambiar = (cambios: Partial<typeof c>) => poner({ ...c, ...cambios });

  function cambiarPartida(partida: Partida) {
    // Quien repara sigue a la partida; si el responsable quiere a otro, lo elige después.
    const suya = contrapartes.find((x) => x.partidas.includes(partida));
    cambiar({ partida, contraparte: suya?.id ?? c.contraparte });
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const cambios = Object.fromEntries(EDITABLES.filter((k) => c[k] !== (h[k] ?? '')).map((k) => [k, c[k]]));
    if (Object.keys(cambios).length === 0) return alCerrar();
    if (await hacer('PATCH', `/hallazgos/${h.id}`, cambios, 'Corrección guardada')) alCerrar();
  }

  return (
    <Hoja
      titulo="Corregir el hallazgo"
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="corregir" className="boton principal" disabled={ocupado}>
          Guardar
        </button>
      }
    >
      <form id="corregir" className="columna" onSubmit={guardar}>
        <label className="campo">
          <span>Título</span>
          <input required maxLength={120} value={c.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} />
        </label>
        <ElegirSeveridad severidad={c.severidad} alElegir={(severidad) => cambiar({ severidad })} />
        <div className="dos">
          <label className="campo">
            <span>Partida</span>
            <select value={c.partida} onChange={(e) => cambiarPartida(e.target.value as Partida)}>
              {PARTIDAS.map((p) => (
                <option key={p} value={p}>
                  {NOMBRE_PARTIDA[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Quién repara</span>
            <select required value={c.contraparte} onChange={(e) => cambiar({ contraparte: e.target.value })}>
              {!c.contraparte && <option value="">Sin definir</option>}
              {contrapartes.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="campo">
          <span>Descripción</span>
          <textarea
            required
            rows={4}
            maxLength={2000}
            value={c.descripcion}
            onChange={(e) => cambiar({ descripcion: e.target.value })}
          />
        </label>
        <label className="campo">
          <span>Por qué es un problema</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={c.justificacion}
            onChange={(e) => cambiar({ justificacion: e.target.value })}
          />
        </label>
      </form>
    </Hoja>
  );
}

export function ElegirSeveridad({ severidad, alElegir }: { severidad: Severidad; alElegir(s: Severidad): void }) {
  return (
    <fieldset className="campo sin-borde">
      <span>Severidad</span>
      <div className="opciones">
        {SEVERIDADES.map((s) => (
          <label key={s} className={s}>
            <input type="radio" name="severidad" checked={severidad === s} onChange={() => alElegir(s)} />
            <span>{NOMBRE_SEVERIDAD[s]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const A_MANO = 'a-mano';

/** La cuenta sale de la reparación y la cantidad. El monto a mano es para lo que no está en la base. */
export function CorregirCosto({ hallazgo: h, alCerrar }: Props) {
  const { costos } = useExpediente();
  const { hacer, ocupado } = useHacer();
  const e = h.estimacion;
  const [fila, ponerFila] = useState(e?.fila ?? (e?.total ? A_MANO : ''));
  const [cantidad, ponerCantidad] = useState(String(e?.cantidad ?? ''));
  const [total, ponerTotal] = useState(String(e?.total ?? ''));
  const elegida = costos.find((c) => c.id === fila);
  const n = Number(cantidad);

  function elegir(id: string) {
    ponerFila(id);
    const nueva = costos.find((c) => c.id === id);
    // Con otra unidad de medida, la cantidad anterior ya no significa nada.
    if (nueva && nueva.unidad !== elegida?.unidad) ponerCantidad(String(nueva.cantidadTipica));
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const costo =
      fila === A_MANO ? { total: Math.round(Number(total)) } : { fila: elegida?.id ?? null, cantidad: elegida ? n : null };
    if (await hacer('PATCH', `/hallazgos/${h.id}`, { costo }, 'Costo guardado')) alCerrar();
  }

  // Primero las de su partida.
  const partidas = [h.partida, ...PARTIDAS.filter((p) => p !== h.partida)];
  return (
    <Hoja
      titulo="Corregir el costo"
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="costo" className="boton principal" disabled={ocupado}>
          Guardar
        </button>
      }
    >
      <form id="costo" className="columna" onSubmit={guardar}>
        <label className="campo">
          <span>Reparación</span>
          <select value={fila} onChange={(ev) => elegir(ev.target.value)}>
            <option value="">Ninguna de la base se parece: queda sin precio</option>
            <option value={A_MANO}>Escribir el monto a mano</option>
            {partidas.map((partida) => (
              <optgroup key={partida} label={NOMBRE_PARTIDA[partida]}>
                {costos
                  .filter((c) => c.partida === partida)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.reparacion}, {enPesos(unitarioVigente(c).unitario)} por {UNIDADES[c.unidad]}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {elegida && (
          <>
            <label className="campo">
              <span>Cantidad, en {UNIDADES[elegida.unidad]}</span>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={cantidad}
                onChange={(ev) => ponerCantidad(ev.target.value)}
              />
              {elegida.nota && <small>{elegida.nota}</small>}
            </label>
            {n > 0 && (
              <p className="costo">
                <strong className="dato">{enPesos(Math.round(n * unitarioVigente(elegida).unitario))}</strong>
                <small>Costo directo, según {elegida.fuente.nombre}.</small>
              </p>
            )}
          </>
        )}
        {fila === A_MANO && (
          <label className="campo">
            <span>Monto, en pesos</span>
            <input
              type="number"
              required
              min="1"
              step="1"
              value={total}
              onChange={(ev) => ponerTotal(ev.target.value)}
            />
            <small>Queda anotado que lo fijaste tú.</small>
          </label>
        )}
      </form>
    </Hoja>
  );
}
