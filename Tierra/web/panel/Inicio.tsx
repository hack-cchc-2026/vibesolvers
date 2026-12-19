import {
  BellRing,
  Bot,
  CalendarClock,
  CalendarX,
  ChevronRight,
  ClipboardCheck,
  DoorOpen,
  Hand,
  KeyRound,
  type LucideIcon,
  MailQuestionMark,
  MailX,
  MessageCircleQuestionMark,
  Plug,
  Plus,
  Radio,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import type { Inicio as DatosInicio, Pendiente, VisitaEnMarcha } from '../../src/casos/inicio.ts';
import { cuandoVa } from '../../src/dominio/calendario.ts';
import { diaDe, diaEnPalabras } from '../../src/dominio/tiempo.ts';
import { cuantoFalta, haceCuanto } from '../compartido/fechas.ts';
import { useDatos, useHacer, usePanel } from './datos.ts';
import { Avance, Cabecera, Cargando, EtiquetaUnidad } from './piezas.tsx';
import { EnlaceCelular, Programar } from './Programar.tsx';

const CASO: Record<Pendiente['tipo'], { Icono: LucideIcon; tono: string; boton: string }> = {
  aprobar: { Icono: ClipboardCheck, tono: 'leve', boton: 'Revisar' },
  apta: { Icono: KeyRound, tono: 'bien', boton: 'Decidir' },
  rechazo: { Icono: Hand, tono: 'grave', boton: 'Decidir' },
  ambiguo: { Icono: MessageCircleQuestionMark, tono: 'media', boton: 'Leer' },
  sin_asignar: { Icono: MailQuestionMark, tono: 'media', boton: 'Asignar' },
  sin_respuesta: { Icono: BellRing, tono: 'media', boton: 'Ver' },
  atraso: { Icono: CalendarX, tono: 'grave', boton: 'Ver' },
  tope: { Icono: CalendarClock, tono: 'media', boton: 'Ver' },
  reincidencia: { Icono: RotateCcw, tono: 'grave', boton: 'Ver' },
  envio_fallido: { Icono: MailX, tono: 'grave', boton: 'Ver' },
  agente_fallo: { Icono: Bot, tono: 'media', boton: 'Ver' },
  falta_acceso: { Icono: Plug, tono: 'leve', boton: 'Qué falta' },
};

/** Dónde se resuelve cada cosa. */
function destinoDe({ tipo, caso }: Pendiente): string | null {
  if (tipo === 'falta_acceso') return '/ajustes';
  if (tipo === 'sin_asignar') return `/mensajes?mensaje=${caso.mensaje}`;
  if (tipo === 'tope') return '/calendario';
  if (caso.hallazgo) return `/unidad/${caso.unidad}?hallazgo=${caso.hallazgo}`;
  if (caso.envio) return `/mensajes?caso=${caso.envio}`;
  return caso.unidad ? `/unidad/${caso.unidad}` : null;
}

export function Inicio() {
  const { data, error } = useDatos<DatosInicio>('/inicio');
  const { puede } = usePanel();
  const [programando, ponerProgramando] = useState(false);
  if (!data) return <Cargando error={error} />;
  const { bandeja, visitas, unidades, porAbrir, ahora } = data;
  const hoy = diaDe(new Date(ahora));
  return (
    <div className="pagina">
      <Cabecera titulo={data.proyecto.nombre} bajada={diaEnPalabras(hoy)}>
        {puede('gestionar') && (
          <button type="button" className="boton principal" onClick={() => ponerProgramando(true)}>
            <Plus size={18} aria-hidden /> Programar inspección
          </button>
        )}
      </Cabecera>

      <section>
        <h2>
          Espera por ti {bandeja.length > 0 && <span className="cuenta">{bandeja.length}</span>}
        </h2>
        {bandeja.length === 0 ? (
          <p className="vacio">Nada espera una decisión tuya.</p>
        ) : (
          <ul className="bandeja">
            {bandeja.map((x) => (
              <Espera key={x.id} pendiente={x} ahora={ahora} />
            ))}
          </ul>
        )}
      </section>

      {porAbrir.length > 0 && (
        <section>
          <h2>Hay que abrirles la vivienda</h2>
          <ul className="bandeja">
            {porAbrir.map((x) => (
              <li key={`${x.envio}${x.fecha}${x.bloque}`}>
                <DoorOpen size={20} aria-hidden />
                <div>
                  <strong>
                    {x.unidad.nombre}, {cuantoFalta(x.fecha, hoy)}
                  </strong>
                  <p>
                    {x.contraparte} va el {cuandoVa(x)} por {x.puntos.length === 1 ? 'el punto' : 'los puntos'}{' '}
                    {x.puntos.join(', ')}
                  </p>
                </div>
                <span className="acciones">
                  <Link href="/calendario" className="boton chico">
                    Calendario
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {visitas.length > 0 && (
        <section>
          <h2>En terreno</h2>
          <div className="visitas">
            {visitas.map((v) => (
              <EnTerreno key={v.id} visita={v} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>Unidades</h2>
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Unidad</th>
                <th>Estado</th>
                <th>Entrega</th>
                <th className="numero">Hallazgos abiertos</th>
                <th className="numero">Bloquean la entrega</th>
                <th aria-label="Abrir" />
              </tr>
            </thead>
            <tbody>
              {unidades.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link href={`/unidad/${u.id}`} className="toda-la-fila">
                      <strong>{u.nombre}</strong>
                    </Link>
                  </td>
                  <td>
                    <EtiquetaUnidad estado={u.estado} />
                  </td>
                  <td>
                    {u.entregaEl ? (
                      <>
                        {diaEnPalabras(u.entregaEl)} <small>{cuantoFalta(u.entregaEl, hoy)}</small>
                      </>
                    ) : (
                      <small>Sin fecha</small>
                    )}
                  </td>
                  <td className="numero dato">{u.abiertos}</td>
                  <td className={`numero dato${u.bloquean > 0 ? ' grave' : ''}`}>{u.bloquean}</td>
                  <td>
                    <ChevronRight size={18} aria-hidden />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {programando && <Programar inicio={data} alCerrar={() => ponerProgramando(false)} />}
    </div>
  );
}

function Espera({ pendiente: x, ahora }: { pendiente: Pendiente; ahora: string }) {
  const { Icono, tono, boton } = CASO[x.tipo];
  const { puede } = usePanel();
  const { hacer, ocupado } = useHacer();
  const destino = destinoDe(x);
  const esAviso = x.tipo !== 'aprobar' && x.tipo !== 'apta';
  return (
    <li className={tono}>
      <Icono size={20} aria-hidden />
      <div>
        <strong>{x.titulo}</strong>
        <p>{x.detalle}</p>
      </div>
      <small>{haceCuanto(x.desde, new Date(ahora))}</small>
      <span className="acciones">
        {esAviso && puede('gestionar') && (
          <button
            type="button"
            className="boton plano chico"
            disabled={ocupado}
            onClick={() => hacer('POST', `/avisos/${x.id}/resolver`)}
          >
            Listo
          </button>
        )}
        {destino && (
          <Link href={destino} className="boton chico">
            {boton}
          </Link>
        )}
      </span>
    </li>
  );
}

const QUE_PASA: Record<string, string> = {
  programada: 'Por empezar',
  en_curso: 'En curso',
  cerrada: 'Armando el expediente',
};

function EnTerreno({ visita: v }: { visita: VisitaEnMarcha }) {
  const { puede } = usePanel();
  const [, ir] = useLocation();
  const [enlace, ponerEnlace] = useState(false);
  const vivo = v.estado !== 'programada';
  return (
    <article className={`tarjeta${v.estado === 'en_curso' ? ' viva' : ''}`}>
      <header>
        <h3>{v.nombreUnidad}</h3>
        <span className={`etiqueta ${vivo ? 'ia' : ''}`}>
          {v.estado === 'en_curso' && <Radio size={13} aria-hidden />} {QUE_PASA[v.estado]}
        </span>
      </header>
      <p>
        {v.inspector.nombre}
        {v.programadaPara && !vivo && <small>, {diaEnPalabras(v.programadaPara)}</small>}
      </p>
      {vivo && <Avance cobertura={v.cobertura} />}
      <footer>
        {vivo ? (
          <button type="button" className="boton chico" onClick={() => ir(`/vivo/${v.id}`)}>
            {v.estado === 'en_curso' ? 'Seguir en vivo' : 'Ver el avance'}
          </button>
        ) : (
          <small>{v.cobertura.total} puntos por revisar</small>
        )}
        {v.estado !== 'cerrada' && puede('gestionar') && (
          <button type="button" className="boton plano chico" onClick={() => ponerEnlace(true)}>
            <Smartphone size={16} aria-hidden /> Abrir en el celular
          </button>
        )}
      </footer>
      {enlace && <EnlaceCelular inspeccion={v.id} alCerrar={() => ponerEnlace(false)} />}
    </article>
  );
}
