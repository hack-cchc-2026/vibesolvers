import { Check, Eye, History, MapPin, PenLine, Receipt, Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import type { VistaHallazgo, VistaUnidad } from '../../../src/casos/unidades.ts';
import { estaEnviado } from '../../../src/dominio/hallazgos.ts';
import { NOMBRE_ORIGEN } from '../../../src/dominio/nombres.ts';
import { Ficha } from '../../expediente/Ficha.tsx';
import { useHacer, usePanel } from '../datos.ts';
import { Historia } from '../Historia.tsx';
import { CorregirCosto, CorregirHallazgo } from './Corregir.tsx';
import { Descartar } from './Descartar.tsx';
import { Enviado, Rechazo } from './Enviado.tsx';

interface Props {
  unidad: VistaUnidad;
  hallazgo: VistaHallazgo;
  puedeCorregir: boolean;
  alMover(): void;
}

/** La ficha de un hallazgo con lo que el responsable puede hacer, y cómo se llegó a él. */
export function FichaPanel({ unidad: u, hallazgo: h, puedeCorregir, alMover }: Props) {
  const { puede } = usePanel();
  const { hacer, ocupado } = useHacer();
  const [abierto, abrir] = useState<'corregir' | 'costo' | 'descartar' | null>(null);
  const [conHistoria, verHistoria] = useState(false);
  const cerrar = () => abrir(null);
  const porConfirmar = h.estado === 'por_confirmar' || h.estado === 'propuesto';
  const decidir = (accion: 'confirmar' | 'recuperar', listo: string) =>
    hacer('POST', `/hallazgos/${h.id}/decision`, { accion }, listo);
  return (
    <>
      {h.motivos.length > 0 && (porConfirmar || h.estado === 'confirmado') && (
        <div className={`aviso ${porConfirmar ? 'leve' : ''}`}>
          <Eye size={18} aria-hidden />
          <div>
            <strong>{porConfirmar ? 'Antes de confirmarlo, mira esto' : 'Conviene mirar esto'}</strong>
            <ul>
              {h.motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {h.estado === 'rechazado' && <Rechazo unidad={u} hallazgo={h} />}
      <Ficha hallazgo={h} todos={u.hallazgos} conCosto={u.proyecto.pagaReparaciones}>
        {puedeCorregir && (
          <div className="acciones">
            {porConfirmar && (
              <button
                type="button"
                className="boton principal"
                disabled={ocupado}
                onClick={() => decidir('confirmar', 'Hallazgo confirmado')}
              >
                <Check size={17} aria-hidden /> Confirmar
              </button>
            )}
            {h.estado === 'descartado' ? (
              <button
                type="button"
                className="boton"
                disabled={ocupado}
                onClick={() => decidir('recuperar', 'Hallazgo recuperado')}
              >
                <Undo2 size={17} aria-hidden /> Recuperar
              </button>
            ) : (
              <>
                <button type="button" className="boton" onClick={() => abrir('corregir')}>
                  <PenLine size={17} aria-hidden /> Corregir
                </button>
                <button type="button" className="boton" onClick={alMover}>
                  <MapPin size={17} aria-hidden /> Mover
                </button>
                <button type="button" className="boton peligro" onClick={() => abrir('descartar')}>
                  <Trash2 size={17} aria-hidden /> Descartar
                </button>
              </>
            )}
          </div>
        )}
        {/* Si el mensaje no pudo salir, el hallazgo sigue registrado, pero ya es de un caso. */}
        {(estaEnviado(h) || h.envio) && <Enviado unidad={u} hallazgo={h} />}
        <div className="acciones">
          {puede('gestionar') && u.proyecto.pagaReparaciones && h.estado !== 'descartado' && (
            <button type="button" className="boton plano chico" onClick={() => abrir('costo')}>
              <Receipt size={16} aria-hidden /> Corregir el costo
            </button>
          )}
          <button
            type="button"
            className="boton plano chico"
            aria-expanded={conHistoria}
            onClick={() => verHistoria(!conHistoria)}
          >
            <History size={16} aria-hidden /> Cómo se llegó a esto
          </button>
          <small>{NOMBRE_ORIGEN[h.origen]}</small>
        </div>
        {conHistoria && <Historia hallazgo={h.id} />}
      </Ficha>
      {abierto === 'corregir' && <CorregirHallazgo hallazgo={h} alCerrar={cerrar} />}
      {abierto === 'costo' && <CorregirCosto hallazgo={h} alCerrar={cerrar} />}
      {abierto === 'descartar' && <Descartar hallazgo={h} alCerrar={cerrar} />}
    </>
  );
}
