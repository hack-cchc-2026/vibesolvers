import { BellRing, CircleAlert, Keyboard, PenLine, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'wouter';
import type { PuntoDeCaso } from '../../../src/casos/coordinacion/caso.ts';
import type { VistaCaso } from '../../../src/casos/coordinacion/vista.ts';
import { cuandoVa } from '../../../src/dominio/calendario.ts';
import { estaAbierto } from '../../../src/dominio/hallazgos.ts';
import { esperaRespuesta } from '../../../src/dominio/mensajes.ts';
import { NOMBRE_CANAL, NOMBRE_ESTADO, NOMBRE_MOTIVO } from '../../../src/dominio/nombres.ts';
import { diaEnPalabras } from '../../../src/dominio/tiempo.ts';
import type { Aviso, Mensaje } from '../../../src/dominio/tipos.ts';
import { aLas, haceCuanto } from '../../compartido/fechas.ts';
import { useDatos, useHacer, usePanel } from '../datos.ts';
import { Cargando } from '../piezas.tsx';
import { Anotar, Escribir } from './Dialogos.tsx';
import { Escrito } from './Escrito.tsx';

/** Qué se está haciendo: escribirle, o anotar lo que dijo en un mensaje o de otra forma. */
type Haciendo = { que: 'escribir' } | { que: 'anotar'; mensaje: string | null } | null;

/** Una conversación: lo que se le encargó, en qué va cada punto y lo que se han dicho. */
export function CasoAbierto({ id }: { id: string }) {
  const { data: caso, error } = useDatos<VistaCaso>(`/envios/${id}`);
  const { puede } = usePanel();
  const { hacer, ocupado } = useHacer();
  const [haciendo, ponerHaciendo] = useState<Haciendo>(null);
  if (!caso) return <Cargando error={error} />;
  const { envio, unidad, contraparte, puntos, mensajes, avisos } = caso;
  const falta = esperaRespuesta(envio, puntos);
  const anotar = (mensaje: string | null) => ponerHaciendo({ que: 'anotar', mensaje });
  return (
    <article className="tarjeta caso">
      <header>
        <div>
          <h2>{contraparte.nombre}</h2>
          <p>
            <Link href={`/unidad/${unidad.id}`}>{unidad.nombre}</Link>, por {NOMBRE_CANAL[envio.canal]}, caso{' '}
            <span className="dato">{envio.codigo}</span>
          </p>
          <EnQueVa caso={caso} falta={falta} />
        </div>
        {puede('gestionar') && (
          <div className="acciones">
            {falta && (
              <button
                type="button"
                className="boton chico"
                disabled={ocupado}
                onClick={() => hacer('POST', `/envios/${id}/insistir`, undefined, 'Se le va a escribir ahora')}
              >
                <BellRing size={16} aria-hidden /> Insistir ahora
              </button>
            )}
            <button type="button" className="boton chico" onClick={() => ponerHaciendo({ que: 'escribir' })}>
              <PenLine size={16} aria-hidden /> Escribirle
            </button>
            {puntos.length > 0 && (
              <button type="button" className="boton chico" onClick={() => anotar(null)}>
                <Keyboard size={16} aria-hidden /> Anotar lo que dijo
              </button>
            )}
          </div>
        )}
      </header>

      {avisos.map((a) => (
        <Espera key={a.id} aviso={a} unidad={unidad.id} />
      ))}

      {puntos.length > 0 && (
        <ul className="hallazgos">
          {puntos.map((x) => (
            <Punto key={x.hallazgo.id} punto={x} unidad={unidad.id} />
          ))}
        </ul>
      )}

      <ol className="hilo">
        {mensajes.map((m) =>
          m.direccion === 'entrante' ? (
            <Recibido key={m.id} mensaje={m} de={contraparte.nombre} ahora={caso.ahora} alAnotar={() => anotar(m.id)} />
          ) : (
            <Enviado key={m.id} mensaje={m} ahora={caso.ahora} />
          ),
        )}
      </ol>
      {mensajes.length === 0 && <p className="vacio">El Coordinador está escribiendo el primer mensaje.</p>}

      {haciendo?.que === 'escribir' && <Escribir caso={caso} alCerrar={() => ponerHaciendo(null)} />}
      {haciendo?.que === 'anotar' && (
        <Anotar caso={caso} mensaje={haciendo.mensaje} alCerrar={() => ponerHaciendo(null)} />
      )}
    </article>
  );
}

function EnQueVa({ caso: { envio, abierto, insistirEl, ahora }, falta }: { caso: VistaCaso; falta: boolean }) {
  const hoy = new Date(ahora);
  const partes = [
    envio.propuesta && `Se le propuso ir el ${diaEnPalabras(envio.propuesta.fecha)}`,
    abierto ? `Abrió su enlace ${haceCuanto(abierto, hoy)}` : envio.ultimoContacto && 'Todavía no abre su enlace',
    falta && insistirEl && `Si no responde, se le escribe de nuevo ${aLas(insistirEl, hoy)}`,
  ].filter(Boolean);
  return partes.length > 0 && <small>{partes.join('. ')}.</small>;
}

/** Algo de este caso que espera a una persona. */
function Espera({ aviso: a, unidad }: { aviso: Aviso; unidad: string }) {
  return (
    <div className="aviso media">
      <CircleAlert size={18} aria-hidden />
      <div>
        <strong>{a.titulo}</strong>
        <p>{a.detalle}</p>
        {a.tipo === 'rechazo' && a.caso.hallazgo && (
          <Link href={`/unidad/${unidad}?hallazgo=${a.caso.hallazgo}`}>Ver el respaldo y decidir</Link>
        )}
      </div>
    </div>
  );
}

function Punto({ punto: { numero, hallazgo: h, lugar, compromiso }, unidad }: { punto: PuntoDeCaso; unidad: string }) {
  const atrasado = compromiso?.estado === 'atrasado';
  return (
    <li>
      <Link href={`/unidad/${unidad}?hallazgo=${h.id}`} className={estaAbierto(h) ? h.severidad : 'bien'}>
        <span className="numero-pin">{numero}</span>
        <span>
          <strong>{h.titulo}</strong>
          <small>{lugar}</small>
        </span>
        {h.estado === 'comprometido' && compromiso ? (
          <span className={`etiqueta ${atrasado ? 'grave' : 'bien'}`}>
            {atrasado ? `Iba el ${diaEnPalabras(compromiso.fecha)}` : cuandoVa(compromiso)}
          </span>
        ) : (
          <span className={`etiqueta ${h.estado === 'rechazado' ? 'grave' : ''}`}>
            {h.estado === 'enviado' ? 'Sin fecha' : NOMBRE_ESTADO[h.estado]}
          </span>
        )}
      </Link>
    </li>
  );
}

const PorQue = ({ decision }: { decision: string | null }) =>
  decision && <Link href={`/traza?decision=${decision}`}>Cómo lo decidió</Link>;

interface PropsRecibido {
  mensaje: Mensaje;
  de: string;
  ahora: string;
  alAnotar(): void;
}

/** A un lado lo que escribió; al otro, lo que el agente entendió. */
function Recibido({ mensaje: m, de, ahora, alAnotar }: PropsRecibido) {
  const { puede } = usePanel();
  const { hacer, ocupado } = useHacer();
  const dudoso = m.estado === 'ambiguo';
  return (
    <li className="recibido">
      <header>
        <strong>{de}</strong>
        <small>
          {NOMBRE_CANAL[m.canal]}, {haceCuanto(m.cuando, new Date(ahora))}
        </small>
      </header>
      <div className="lados">
        <div className="globo">
          <Escrito mensaje={m} />
        </div>
        <div className={`entendido ${dudoso ? 'media' : 'ia'}`}>
          <h4>{dudoso ? 'No quedó claro' : 'Lo que se entendió'}</h4>
          <p>{m.estado === 'por_leer' ? 'El Coordinador lo está leyendo.' : m.entendido}</p>
          {dudoso && puede('gestionar') && (
            <div className="acciones">
              <button type="button" className="boton principal chico" onClick={alAnotar}>
                Anotar lo que respondió
              </button>
              <button
                type="button"
                className="boton plano chico"
                disabled={ocupado}
                onClick={() => hacer('POST', `/mensajes/${m.id}/cerrar`, undefined, 'Mensaje cerrado')}
              >
                No cambia nada
              </button>
            </div>
          )}
          <PorQue decision={m.decision} />
        </div>
      </div>
    </li>
  );
}

const AUTOR: Record<Mensaje['redactadoPor'], string> = {
  agente: 'lo escribió el Coordinador',
  plantilla: 'texto de las reglas, sin agente',
  persona: 'lo escribió alguien del equipo',
  contraparte: '',
};

function Enviado({ mensaje: m, ahora }: { mensaje: Mensaje; ahora: string }) {
  const { puede } = usePanel();
  const { hacer, ocupado } = useHacer();
  return (
    <li className="enviado">
      <header>
        <strong>{m.motivo && NOMBRE_MOTIVO[m.motivo]}</strong>
        <small>
          {AUTOR[m.redactadoPor]}, {NOMBRE_CANAL[m.canal]}, {haceCuanto(m.cuando, new Date(ahora))}
        </small>
      </header>
      <div className="globo">
        <Escrito mensaje={m} />
        {m.estado === 'por_enviar' && <small>Por salir</small>}
        {m.estado === 'fallido' && (
          <div className="aviso grave">
            <CircleAlert size={18} aria-hidden />
            <div>
              <strong>No salió</strong>
              <p>{m.error}</p>
              {puede('gestionar') && (
                <button
                  type="button"
                  className="boton chico"
                  disabled={ocupado}
                  onClick={() => hacer('POST', `/mensajes/${m.id}/reintentar`, undefined, 'Se está enviando de nuevo')}
                >
                  <RotateCw size={15} aria-hidden /> Intentar de nuevo
                </button>
              )}
            </div>
          </div>
        )}
        <PorQue decision={m.decision} />
      </div>
    </li>
  );
}
