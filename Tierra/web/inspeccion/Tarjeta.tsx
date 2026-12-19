import { Camera, Check, CornerUpRight, Ruler, TriangleAlert, X } from 'lucide-react';
import { textoMedicion } from '../../src/dominio/medicion.ts';
import { NOMBRE_METODO, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import type { Hallazgo } from '../../src/dominio/tipos.ts';
import { nombreRecinto, type PuntoVisto, verPunto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';
import { TarjetaReparacion } from './Reparacion.tsx';

/** Una foto que espera a que la persona apunte la cámara. */
export interface PorTomar {
  titulo: string;
  pide: string;
  ayuda: string;
  tomar(): void;
  dejar(): void;
}

interface Props {
  abrir(que: Abierto): void;
  alMedir(puntoPlan: string): void;
  porTomar: PorTomar | null;
}

/** Lo que toca ahora: responder lo que propuso el agente, tomar una foto, o revisar el punto actual. */
export function Tarjeta({ abrir, alMedir, porTomar }: Props) {
  const { estado } = useVisita();
  const propuesto = estado.hallazgos.find((h) => h.estado === 'propuesto');
  if (propuesto) return <Propuesta hallazgo={propuesto} />;
  if (porTomar) return <Foto {...porTomar} />;
  const punto = verPunto(estado, estado.inspeccion.puntoActual);
  if (!punto) return <Listo abrir={abrir} />;
  const { reparacion } = punto;
  return reparacion ? (
    <TarjetaReparacion punto={punto} reparacion={reparacion} abrir={abrir} alMedir={alMedir} />
  ) : (
    <Punto punto={punto} abrir={abrir} alMedir={alMedir} />
  );
}

function Foto({ titulo, pide, ayuda, tomar, dejar }: PorTomar) {
  return (
    <article className="tarjeta propuesta">
      <p className="sobre">{titulo}</p>
      <h2>{pide}</h2>
      <p className="instruccion">{ayuda}</p>
      <div className="botones">
        <button type="button" className="boton" onClick={dejar}>
          Sin foto
        </button>
        <button type="button" className="boton principal" onClick={tomar}>
          <Camera size={18} aria-hidden /> Tomar la foto
        </button>
      </div>
    </article>
  );
}

function Propuesta({ hallazgo: h }: { hallazgo: Hallazgo }) {
  const { visita, estado, hacer } = useVisita();
  const responder = (acepta: boolean) =>
    hacer(
      { tipo: 'responder', hallazgo: visita.referencia(h.id), acepta, motivo: acepta ? null : 'No es un hallazgo' },
      '(marcado en la pantalla)',
    );
  return (
    <article className="tarjeta propuesta">
      <p className="sobre">¿Lo registramos? · {nombreRecinto(estado, h.recinto)}</p>
      <h2>{h.titulo}</h2>
      <p className="instruccion">{h.descripcion}</p>
      <p>
        <span className={`etiqueta ${h.severidad}`}>{NOMBRE_SEVERIDAD[h.severidad]}</span>
        {h.bloqueaEntrega && <span className="etiqueta grave">Bloquea la entrega</span>}
      </p>
      <div className="botones">
        <button type="button" className="boton" onClick={() => responder(false)}>
          <X size={18} aria-hidden /> No
        </button>
        <button type="button" className="boton principal" onClick={() => responder(true)}>
          <Check size={18} aria-hidden /> Registrar
        </button>
      </div>
    </article>
  );
}

function Punto({ punto, abrir, alMedir }: Omit<Props, 'porTomar'> & { punto: PuntoVisto }) {
  const { estado, hacer } = useVisita();
  const { plan, indicacion, lugar } = punto;
  const seMide = indicacion.metodo === 'medicion';
  const medida = estado.mediciones.findLast((m) => m.puntoPlan === plan.id);
  const fuera = medida?.resultado === 'fuera';
  const resolver = (resolucion: Parameters<typeof hacer>[0] & { tipo: 'resultado' }) =>
    hacer(resolucion, '(marcado en la pantalla)');
  return (
    <article className="tarjeta">
      <header>
        <p className="sobre">
          {lugar} · {NOMBRE_METODO[indicacion.metodo]}
        </p>
        <button
          type="button"
          className="boton plano chico"
          onClick={() =>
            resolver({ tipo: 'resultado', puntoPlan: plan.id, resolucion: { estado: 'pendiente', motivo: null } })
          }
        >
          Después <CornerUpRight size={16} aria-hidden />
        </button>
      </header>
      <h2>{indicacion.titulo}</h2>
      {medida ? (
        <p className={`etiqueta ${fuera ? 'grave' : 'media'}`}>{textoMedicion(medida)}</p>
      ) : (
        <p className="instruccion">{indicacion.instruccion}</p>
      )}
      <div className="botones">
        {seMide ? (
          <button type="button" className={`boton${fuera ? '' : ' principal'}`} onClick={() => alMedir(plan.id)}>
            <Ruler size={18} aria-hidden /> {medida ? 'Repetir' : 'Medir'}
          </button>
        ) : (
          <button
            type="button"
            className="boton principal"
            onClick={() => resolver({ tipo: 'resultado', puntoPlan: plan.id, resolucion: { estado: 'conforme' } })}
          >
            <Check size={18} aria-hidden /> Conforme
          </button>
        )}
        <button
          type="button"
          className={`boton${fuera ? ' principal' : ''}`}
          onClick={() => abrir({ que: 'hallazgo', puntoPlan: plan.id })}
        >
          <TriangleAlert size={18} aria-hidden /> Hallazgo
        </button>
      </div>
    </article>
  );
}

function Listo({ abrir }: Pick<Props, 'abrir'>) {
  return (
    <article className="tarjeta">
      <p className="sobre">Recorrido completo</p>
      <h2>No quedan puntos por revisar</h2>
      <p className="instruccion">Puedes mirar la lista una última vez, o cerrar la visita.</p>
      <div className="botones">
        <button type="button" className="boton" onClick={() => abrir({ que: 'lista' })}>
          Ver la lista
        </button>
        <button type="button" className="boton principal" onClick={() => abrir({ que: 'cierre' })}>
          <Check size={18} aria-hidden /> Cerrar la visita
        </button>
      </div>
    </article>
  );
}
