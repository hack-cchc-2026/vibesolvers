import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  KeyRound,
  Plus,
  RefreshCw,
  Send,
  Undo2,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'wouter';
import type { VistaHallazgo, VistaUnidad } from '../../src/casos/unidades.ts';
import { estaAbierto, estaEnviado } from '../../src/dominio/hallazgos.ts';
import { NOMBRE_ESTADO } from '../../src/dominio/nombres.ts';
import { diaDe, diaEnPalabras } from '../../src/dominio/tiempo.ts';
import type { Punto2D } from '../../src/dominio/tipos.ts';
import { cuantoFalta, haceCuanto } from '../compartido/fechas.ts';
import { ContextoExpediente, type Expuesto, nombreDe } from '../expediente/contexto.ts';
import { Filtros, useFiltro } from '../expediente/Filtros.tsx';
import { Mapa } from '../expediente/Mapa.tsx';
import { useDatos, useHacer, usePanel } from './datos.ts';
import { Avance, Cabecera, Cargando, EtiquetaSeveridad, EtiquetaUnidad } from './piezas.tsx';
import { Programar } from './Programar.tsx';
import { Agregar } from './unidad/Agregar.tsx';
import { Aprobar } from './unidad/Aprobar.tsx';
import { Apta } from './unidad/Apta.tsx';
import { FichaPanel } from './unidad/FichaPanel.tsx';
import { Resumen } from './unidad/Resumen.tsx';

/** Para qué se está esperando que toquen un lugar de la planta. */
type Apuntando = { que: 'mover'; hallazgo: VistaHallazgo } | { que: 'agregar' } | null;

/** El expediente de una unidad: la planta con sus hallazgos y, al lado, la ficha del que se elija. */
export function Unidad({ id }: { id: string }) {
  const { data, error } = useDatos<VistaUnidad>(`/unidades/${id}`);
  if (!data) return <Cargando error={error} />;
  return <Abierta unidad={data} />;
}

function Abierta({ unidad: u }: { unidad: VistaUnidad }) {
  const { archivo, adjunto, puede } = usePanel();
  const { hacer } = useHacer();
  const [busqueda, buscar] = useSearchParams();
  const [apuntando, apuntar] = useState<Apuntando>(null);
  const [nuevo, ponerNuevo] = useState<Punto2D | null>(null);
  const [abierto, abrir] = useState<'aprobar' | 'apta' | 'programar' | null>(null);
  const { filtro, filtrar, visibles } = useFiltro(u.hallazgos);
  const elegido = u.hallazgos.find((h) => h.id === busqueda.get('hallazgo')) ?? null;
  const elegir = (id: string | null) => buscar(id ? { hallazgo: id } : {}, { replace: elegido !== null });

  const expuesto = useMemo((): Expuesto => ({ ...u, archivo, adjunto }), [u, archivo, adjunto]);

  useEffect(() => {
    if (!apuntando) return;
    const soltar = (e: KeyboardEvent) => e.key === 'Escape' && apuntar(null);
    window.addEventListener('keydown', soltar);
    return () => window.removeEventListener('keydown', soltar);
  }, [apuntando]);

  async function tocarLugar(lugar: Punto2D) {
    if (apuntando?.que === 'agregar') ponerNuevo(lugar);
    else if (apuntando) await hacer('PATCH', `/hallazgos/${apuntando.hallazgo.id}`, { lugar }, 'Pin movido');
    apuntar(null);
  }

  const { expediente, unidad } = u;
  const ultima = u.inspecciones.findLast((i) => i.estado !== 'programada');
  const armando = ultima?.estado === 'cerrada';
  const reinspeccion = ultima?.tipo === 'reinspeccion';
  const puedeCorregir = puede('gestionar') && expediente?.estado === 'en_revision' && !armando;
  return (
    <ContextoExpediente value={expuesto}>
      <div className="pagina ancha">
        <Cabecera
          titulo={
            <>
              {unidad.nombre} <EtiquetaUnidad estado={u.estado} />
            </>
          }
          bajada={<Entrega unidad={u} />}
        >
          {puedeCorregir && (
            <button type="button" className="boton principal" onClick={() => abrir('aprobar')}>
              <Send size={17} aria-hidden /> Aprobar el expediente
            </button>
          )}
          {puede('gestionar') && u.toca.tipo === 'reinspeccion' && (
            <button type="button" className="boton principal" onClick={() => abrir('programar')}>
              <ClipboardList size={17} aria-hidden /> Programar la reinspección
            </button>
          )}
          {puede('gestionar') && u.apta.puede && !unidad.apta && (
            <button type="button" className="boton principal" onClick={() => abrir('apta')}>
              <KeyRound size={17} aria-hidden /> Dar por apta
            </button>
          )}
          {puede('gestionar') && unidad.apta && (
            <button
              type="button"
              className="boton"
              onClick={() => hacer('DELETE', `/unidades/${unidad.id}/apta`, undefined, 'La unidad ya no está marcada como apta')}
            >
              <Undo2 size={17} aria-hidden /> Quitar apta
            </button>
          )}
        </Cabecera>

        {ultima && (ultima.estado === 'en_curso' || armando) && (
          <p className={`aviso ${armando ? 'leve' : 'ia'}`}>
            <span>
              {!armando && `${ultima.inspector.nombre} está ${reinspeccion ? 'comprobando las reparaciones' : 'inspeccionando'} ahora.`}
              {armando && (reinspeccion ? 'Se está anotando lo que se vio en la reinspección.' : 'Se está armando el expediente.')}{' '}
              <Link href={`/vivo/${ultima.id}`}>{armando ? 'Ver en qué va' : 'Seguir en vivo'}</Link>
            </span>
          </p>
        )}

        <div className="escena">
          <section className="tarjeta mapa">
            <header>
              {apuntando ? (
                <p className="apuntando" role="status">
                  {apuntando.que === 'mover' ? `Toca dónde va «${apuntando.hallazgo.titulo}»` : 'Toca dónde está el daño'}
                  <button type="button" className="boton plano chico" onClick={() => apuntar(null)}>
                    Cancelar
                  </button>
                </p>
              ) : (
                <Filtros hallazgos={u.hallazgos} filtro={filtro} filtrar={filtrar} />
              )}
            </header>
            <Mapa
              planta={u.planta}
              hallazgos={visibles}
              elegido={elegido?.id ?? null}
              alElegir={elegir}
              alTocarLugar={apuntando ? tocarLugar : undefined}
            />
            {ultima && <Avance cobertura={ultima.cobertura} tipo={ultima.tipo} />}
          </section>

          <div className="lado">
            {elegido ? (
              <>
                <Pasar visibles={visibles} elegido={elegido} elegir={elegir} />
                <FichaPanel
                  key={elegido.id}
                  unidad={u}
                  hallazgo={elegido}
                  puedeCorregir={puedeCorregir && elegido.inspeccion === expediente.inspeccion}
                  alMover={() => apuntar({ que: 'mover', hallazgo: elegido })}
                />
              </>
            ) : (
              <>
                {expediente && <Resumen unidad={u} puedeCorregir={puedeCorregir} />}
                {(visibles.length > 0 || puedeCorregir) && (
                  <Lista hallazgos={visibles} contrapartes={u.contrapartes} elegir={elegir}>
                    {puedeCorregir && (
                      <>
                        <button
                          type="button"
                          className="boton plano chico"
                          title="Los agentes vuelven a revisar el video. Lo que ya corregiste no cambia."
                          onClick={() => hacer('POST', `/inspecciones/${expediente.inspeccion}/consolidar`)}
                        >
                          <RefreshCw size={15} aria-hidden /> Volver a armar
                        </button>
                        <button type="button" className="boton chico" onClick={() => apuntar({ que: 'agregar' })}>
                          <Plus size={16} aria-hidden /> Agregar
                        </button>
                      </>
                    )}
                  </Lista>
                )}
                {u.inspecciones.length === 0 && (
                  <p className="vacio">
                    Todavía no se inspecciona.{' '}
                    {puede('gestionar') && (
                      <button type="button" className="enlace" onClick={() => abrir('programar')}>
                        Programar la visita
                      </button>
                    )}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {nuevo && expediente && (
          <Agregar expediente={expediente.id} lugar={nuevo} alCerrar={() => ponerNuevo(null)} alAgregar={elegir} />
        )}
        {abierto === 'aprobar' && expediente && (
          <Aprobar unidad={u} expediente={expediente} elegir={elegir} alCerrar={() => abrir(null)} />
        )}
        {abierto === 'apta' && <Apta unidad={u} alCerrar={() => abrir(null)} />}
        {abierto === 'programar' && <Programar unidad={unidad.id} alCerrar={() => abrir(null)} />}
      </div>
    </ContextoExpediente>
  );
}

function Entrega({ unidad: { unidad, ahora } }: { unidad: VistaUnidad }) {
  const { puede } = usePanel();
  const { hacer } = useHacer();
  const [cambiando, ponerCambiando] = useState(false);
  if (unidad.apta) {
    return (
      <>
        Apta {haceCuanto(unidad.apta.cuando, new Date(ahora))}
        {unidad.apta.nota && `. ${unidad.apta.nota}`}
      </>
    );
  }
  if (cambiando) {
    return (
      <input
        type="date"
        autoFocus
        aria-label="Fecha de entrega"
        defaultValue={unidad.entregaEl ?? ''}
        onBlur={async (e) => {
          const entregaEl = e.target.value || null;
          ponerCambiando(false);
          if (entregaEl !== unidad.entregaEl) {
            await hacer('PATCH', `/unidades/${unidad.id}`, { entregaEl }, 'Fecha de entrega guardada');
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    );
  }
  return (
    <>
      {unidad.entregaEl
        ? `Se entrega el ${diaEnPalabras(unidad.entregaEl)}, ${cuantoFalta(unidad.entregaEl, diaDe(new Date(ahora)))}`
        : 'Sin fecha de entrega'}
      {puede('gestionar') && (
        <button type="button" className="enlace" onClick={() => ponerCambiando(true)}>
          Cambiar
        </button>
      )}
    </>
  );
}

interface PropsPasar {
  visibles: VistaHallazgo[];
  elegido: VistaHallazgo;
  elegir(id: string | null): void;
}

/** Para recorrer los hallazgos sin volver a la lista. */
function Pasar({ visibles, elegido, elegir }: PropsPasar) {
  const lugar = visibles.findIndex((h) => h.id === elegido.id);
  const vecino = (paso: number) => (lugar < 0 ? undefined : visibles[lugar + paso]);
  return (
    <nav className="pasar" aria-label="Hallazgos">
      <button type="button" className="boton plano chico" onClick={() => elegir(null)}>
        <ArrowLeft size={16} aria-hidden /> Todos
      </button>
      {lugar >= 0 && (
        <span>
          <button
            type="button"
            className="boton plano chico"
            aria-label="Anterior"
            disabled={!vecino(-1)}
            onClick={() => elegir(vecino(-1)!.id)}
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <small className="dato">
            {lugar + 1} de {visibles.length}
          </small>
          <button
            type="button"
            className="boton plano chico"
            aria-label="Siguiente"
            disabled={!vecino(1)}
            onClick={() => elegir(vecino(1)!.id)}
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </span>
      )}
    </nav>
  );
}

interface PropsLista {
  hallazgos: VistaHallazgo[];
  contrapartes: VistaUnidad['contrapartes'];
  elegir(id: string): void;
  children: ReactNode;
}

function Lista({ hallazgos, contrapartes, elegir, children }: PropsLista) {
  return (
    <section>
      <header className="con-acciones">
        <h2>
          Hallazgos <span className="cuenta">{hallazgos.length}</span>
        </h2>
        <span className="acciones">{children}</span>
      </header>
      <ul className="hallazgos">
        {hallazgos.map((h) => (
          <li key={h.id}>
            <button type="button" onClick={() => elegir(h.id)} className={estaAbierto(h) ? h.severidad : 'bien'}>
              <span className="numero-pin">{h.numero ?? '×'}</span>
              <span>
                <strong>{h.titulo}</strong>
                <small>
                  {nombreDe(contrapartes, h.contraparte) ?? 'Falta decir quién repara'}
                  {h.estado === 'por_confirmar' && ', falta confirmarlo'}
                  {h.estado === 'confirmado' && h.motivos.length > 0 && ', conviene mirarlo'}
                  {estaEnviado(h) && `, ${NOMBRE_ESTADO[h.estado].toLowerCase()}`}
                </small>
              </span>
              <EtiquetaSeveridad severidad={h.severidad} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
