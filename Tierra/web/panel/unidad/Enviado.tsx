import { BellRing, CircleAlert, MessagesSquare, Trash2, UserRoundCog } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'wouter';
import type { VistaHallazgo, VistaUnidad } from '../../../src/casos/unidades.ts';
import { cambiarEstado } from '../../../src/dominio/hallazgos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { nombreDe } from '../../expediente/contexto.ts';
import { useHacer, usePanel } from '../datos.ts';
import { Descartar } from './Descartar.tsx';

interface Props {
  unidad: VistaUnidad;
  hallazgo: VistaHallazgo;
}

/** Por qué no lo quiere reparar. Va antes de la ficha: se decide mirando el respaldo. */
export function Rechazo({ unidad: u, hallazgo: h }: Props) {
  const aviso = u.avisos.find((a) => a.tipo === 'rechazo' && a.caso.hallazgo === h.id);
  return (
    <div className="aviso media">
      <CircleAlert size={18} aria-hidden />
      <div>
        <strong>{nombreDe(u.contrapartes, h.contraparte)} no lo quiere reparar</strong>
        {aviso && <p>{aviso.detalle.replace(`${h.titulo}. `, '')}</p>}
      </div>
    </div>
  );
}

/** Lo que se puede decidir de un hallazgo que ya tiene quien lo repara. */
export function Enviado({ unidad: u, hallazgo: h }: Props) {
  const { puede } = usePanel();
  const [abierto, abrir] = useState<'insistir' | 'reasignar' | 'descartar' | null>(null);
  const cerrar = () => abrir(null);
  return (
    <>
      <div className="acciones">
        {puede('gestionar') && (
          <>
            {cambiarEstado(h.estado, 'insistir') && (
              <button type="button" className="boton principal" onClick={() => abrir('insistir')}>
                <BellRing size={17} aria-hidden /> Mantenerlo
              </button>
            )}
            {cambiarEstado(h.estado, 'reasignar') && (
              <button type="button" className="boton" onClick={() => abrir('reasignar')}>
                <UserRoundCog size={17} aria-hidden /> Pasarlo a otra empresa
              </button>
            )}
            {cambiarEstado(h.estado, 'descartar') && (
              <button type="button" className="boton peligro" onClick={() => abrir('descartar')}>
                <Trash2 size={17} aria-hidden /> Descartar
              </button>
            )}
          </>
        )}
        {h.envio && (
          <Link href={`/mensajes?caso=${h.envio}`} className="boton">
            <MessagesSquare size={17} aria-hidden /> Ver la conversación
          </Link>
        )}
      </div>
      {abierto === 'insistir' && <Mantener unidad={u} hallazgo={h} alCerrar={cerrar} />}
      {abierto === 'reasignar' && <Reasignar unidad={u} hallazgo={h} alCerrar={cerrar} />}
      {abierto === 'descartar' && <Descartar hallazgo={h} alCerrar={cerrar} />}
    </>
  );
}

function Mantener({ unidad: u, hallazgo: h, alCerrar }: Props & { alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  const [nota, ponerNota] = useState('');

  async function mantener(e: FormEvent) {
    e.preventDefault();
    const decision = { accion: 'insistir', nota: nota.trim() || null };
    if (await hacer('POST', `/hallazgos/${h.id}/decision`, decision, 'Se le va a escribir con el respaldo')) alCerrar();
  }

  return (
    <Hoja
      titulo={`Mantener «${h.titulo}»`}
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="mantener" className="boton principal" disabled={ocupado}>
          Mantenerlo
        </button>
      }
    >
      <form id="mantener" className="columna" onSubmit={mantener}>
        <p>
          El Coordinador le vuelve a escribir a {nombreDe(u.contrapartes, h.contraparte)} con las fotos y las mediciones
          que lo respaldan.
        </p>
        <label className="campo">
          <span>Qué quieres que le diga (opcional)</span>
          <textarea rows={3} maxLength={300} value={nota} onChange={(e) => ponerNota(e.target.value)} />
        </label>
      </form>
    </Hoja>
  );
}

function Reasignar({ unidad: u, hallazgo: h, alCerrar }: Props & { alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  // Primero las de su partida: casi siempre es una de esas.
  const otras = u.contrapartes
    .filter((c) => c.id !== h.contraparte)
    .sort((a, b) => Number(b.partidas.includes(h.partida)) - Number(a.partidas.includes(h.partida)));
  const [contraparte, ponerContraparte] = useState(otras[0]?.id ?? '');
  const [motivo, ponerMotivo] = useState('');

  async function reasignar(e: FormEvent) {
    e.preventDefault();
    const decision = { accion: 'reasignar', contraparte, motivo };
    const listo = `Ahora lo tiene ${nombreDe(u.contrapartes, contraparte)}`;
    if (await hacer('POST', `/hallazgos/${h.id}/decision`, decision, listo)) alCerrar();
  }

  return (
    <Hoja
      titulo={`Pasar «${h.titulo}» a otra empresa`}
      alCerrar={alCerrar}
      pie={
        <button
          type="submit"
          form="reasignar"
          className="boton principal"
          disabled={ocupado || !contraparte || !motivo.trim()}
        >
          Pasarlo
        </button>
      }
    >
      <form id="reasignar" className="columna" onSubmit={reasignar}>
        <label className="campo">
          <span>Quién lo repara</span>
          <select value={contraparte} onChange={(e) => ponerContraparte(e.target.value)}>
            {otras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <small>A las dos empresas se les avisa por su canal.</small>
        </label>
        <label className="campo">
          <span>Por qué</span>
          <input required maxLength={300} value={motivo} onChange={(e) => ponerMotivo(e.target.value)} />
          <small>Queda en la historia del hallazgo.</small>
        </label>
      </form>
    </Hoja>
  );
}
