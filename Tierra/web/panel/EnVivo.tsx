import { ArrowLeft, ArrowRight, Check, LoaderCircle, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { Marcha } from '../../src/casos/marcha.ts';
import { NOMBRE_ESTADO_REPARACION, NOMBRE_PARTIDA } from '../../src/dominio/nombres.ts';
import { minutoSegundo } from '../../src/dominio/tiempo.ts';
import type { EstadoPunto, Turno } from '../../src/dominio/tipos.ts';
import { Planta } from '../compartido/Planta.tsx';
import { encontrados, esReinspeccion, nombreRecinto, pinesDe, verPunto } from '../compartido/visita.ts';
import { useDatos, usePanel, useUltimoCuadro } from './datos.ts';
import { Avance, Cabecera, Cargando, EtiquetaSeveridad } from './piezas.tsx';

/** Una visita mientras ocurre: lo que ve la cámara, lo que se conversa y los pines que van apareciendo. */
export function EnVivo({ id }: { id: string }) {
  const { data, error } = useDatos<Marcha>(`/inspecciones/${id}/marcha`);
  if (!data) return <Cargando error={error} />;
  const { visita, expediente } = data;
  const { inspeccion, unidad, cobertura } = visita;
  const enCurso = inspeccion.estado === 'en_curso';
  const actual = enCurso ? verPunto(visita, inspeccion.puntoActual) : null;
  return (
    <div className="pagina ancha en-vivo">
      <Cabecera
        titulo={unidad.nombre}
        bajada={
          <>
            {inspeccion.inspector.nombre}
            {esReinspeccion(visita) && ', reinspección'}
            {enCurso && (
              <>
                , <Reloj inicio={inspeccion.inicio!} ahora={visita.ahora} />
              </>
            )}
          </>
        }
      >
        <Link href="/" className="boton plano">
          <ArrowLeft size={18} aria-hidden /> Inicio
        </Link>
        {inspeccion.estado === 'consolidada' && (
          <Link href={`/unidad/${unidad.id}`} className="boton principal">
            {expediente ? 'Abrir el expediente' : 'Abrir la unidad'} <ArrowRight size={18} aria-hidden />
          </Link>
        )}
      </Cabecera>

      <div className="escena">
        <section className="tarjeta mapa">
          <header>
            <div>
              <h2>{enCurso ? nombreRecinto(visita, inspeccion.recintoActual) || 'Por empezar' : 'Recorrido terminado'}</h2>
              {actual && <p>{actual.reparacion?.hallazgo.titulo ?? actual.indicacion.titulo}</p>}
            </div>
            <Avance cobertura={cobertura} tipo={inspeccion.tipo} />
          </header>
          <MapaEnVivo visita={visita} />
        </section>

        <div className="lado">
          {enCurso || inspeccion.estado === 'programada' ? (
            <>
              <Camara inspeccion={id} viva={enCurso} />
              <Conversacion turnos={visita.turnos} />
            </>
          ) : (
            <Armado marcha={data} />
          )}
          {esReinspeccion(visita) && <Reparaciones visita={visita} />}
          <Encontrados visita={visita} />
        </div>
      </div>
    </div>
  );
}

function MapaEnVivo({ visita }: { visita: EstadoVisita }) {
  const { planta, inspeccion, plan, cobertura } = visita;
  const enCurso = inspeccion.estado === 'en_curso';
  const aqui = enCurso ? plan.find((p) => p.id === inspeccion.puntoActual) : null;
  const revisados = new Set(cobertura.porRecinto.filter((r) => r.revisado).map((r) => r.recinto));
  return (
    <Planta
      planta={planta}
      pines={pinesDe(visita)}
      recintoActual={enCurso ? inspeccion.recintoActual : null}
      revisados={revisados}
      aqui={aqui ?? null}
    />
  );
}

function Camara({ inspeccion, viva }: { inspeccion: string; viva: boolean }) {
  const { direccion } = usePanel();
  const cuadro = useUltimoCuadro(inspeccion);
  const [vacia, ponerVacia] = useState(false);
  useEffect(() => ponerVacia(false), [cuadro]);
  return (
    <figure className="camara">
      {vacia ? (
        <p>
          <VideoOff size={22} aria-hidden />
          {viva ? 'Todavía no llega imagen del celular' : 'La cámara aparece cuando empieza la visita'}
        </p>
      ) : (
        <img
          src={direccion(`/inspecciones/${inspeccion}/camara${cuadro ? `?n=${cuadro}` : ''}`)}
          alt="Lo último que mostró la cámara"
          onError={() => ponerVacia(true)}
        />
      )}
      {viva && !vacia && <figcaption className="etiqueta grave">En vivo</figcaption>}
    </figure>
  );
}

/** Cuántos turnos se leen de una mirada. */
const A_LA_VISTA = 30;

function Conversacion({ turnos }: { turnos: Turno[] }) {
  const lista = useRef<HTMLOListElement>(null);
  const ultimo = turnos.at(-1)?.id;
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' });
  }, [ultimo]);
  if (turnos.length === 0) return null;
  return (
    <ol className="conversacion" ref={lista} aria-label="Conversación" aria-live="polite">
      {turnos
        .filter((t) => t.quien !== 'sistema')
        .slice(-A_LA_VISTA)
        .map((t) => (
          <li key={t.id} className={t.quien}>
            <small>
              {t.quien === 'agente' ? 'Guía' : 'Inspector'} <span className="dato">{minutoSegundo(t.ms)}</span>
            </small>
            <p>{t.texto}</p>
          </li>
        ))}
    </ol>
  );
}

const TONO_REPARACION: Record<EstadoPunto, string> = {
  pendiente: '',
  conforme: 'bien',
  hallazgo: 'grave',
  no_revisado: 'leve',
};

/** Qué se ha visto de cada reparación. */
function Reparaciones({ visita }: { visita: EstadoVisita }) {
  return (
    <section>
      <h2>Reparaciones</h2>
      <ul className="encontrados">
        {visita.reparaciones.map(({ hallazgo, numero, contraparte }) => {
          const punto = visita.plan.find((x) => x.reparacion === hallazgo.id);
          if (!punto) return null;
          return (
            <li key={hallazgo.id}>
              <div>
                <strong>
                  {numero}. {hallazgo.titulo}
                </strong>
                <small>{punto.motivo ?? contraparte}</small>
              </div>
              <span className={`etiqueta ${TONO_REPARACION[punto.estado]}`}>{NOMBRE_ESTADO_REPARACION[punto.estado]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Encontrados({ visita }: { visita: EstadoVisita }) {
  const hallazgos = encontrados(visita).toSorted((a, b) => b.creado.localeCompare(a.creado));
  if (hallazgos.length === 0) return null;
  return (
    <section>
      <h2>
        {esReinspeccion(visita) ? 'Problemas nuevos' : 'Hallazgos'} <span className="cuenta">{hallazgos.length}</span>
      </h2>
      <ul className="encontrados">
        {hallazgos.map((h) => (
          <li key={h.id} className={h.severidad}>
            <div>
              <strong>{h.titulo}</strong>
              <small>
                {nombreRecinto(visita, h.recinto)}, {NOMBRE_PARTIDA[h.partida].toLowerCase()}
                {h.estado === 'propuesto' && ', esperando que el inspector confirme'}
                {h.estado === 'por_confirmar' && ', lo vio el Revisor en el video'}
              </small>
            </div>
            <EtiquetaSeveridad severidad={h.severidad} />
          </li>
        ))}
      </ul>
    </section>
  );
}

interface Paso {
  nombre: string;
  listo: boolean;
}

/** Lo que pasa al cerrar una reinspección. Solo se escribe algo si apareció un problema nuevo. */
function pasosDeReinspeccion(visita: EstadoVisita, listo: boolean): Paso[] {
  const resueltas = visita.plan.filter((x) => x.reparacion && (x.estado === 'conforme' || x.estado === 'hallazgo'));
  const aplicada = resueltas.every(
    (x) => visita.reparaciones.find((r) => r.hallazgo.id === x.reparacion)?.hallazgo.estado !== 'por_verificar',
  );
  return [
    { nombre: 'Llegan las últimas fotos', listo: listo || aplicada },
    { nombre: 'Se cierra lo que quedó bien y se pide que vuelvan por lo que no', listo: listo || aplicada },
    ...(encontrados(visita).length > 0
      ? [{ nombre: 'El Redactor escribe la ficha de cada problema nuevo, y la regla calcula su costo', listo }]
      : []),
  ];
}

function pasosDeInspeccion({ armado }: Marcha, listo: boolean): Paso[] {
  const { tramos = null, revisados = 0 } = armado ?? {};
  const conVideo = tramos !== null && tramos > 0;
  const pasadaLista = listo || (tramos !== null && revisados >= tramos);
  return [
    { nombre: 'Llega el resto del video y las fotos', listo: listo || tramos !== null },
    {
      nombre: conVideo ? `El Revisor mira el video completo, ${revisados} de ${tramos} partes` : 'El Revisor mira el video completo',
      listo: pasadaLista,
    },
    { nombre: 'El Redactor escribe cada ficha, y la regla calcula su costo', listo },
    { nombre: 'Se escribe el resumen para el responsable', listo },
  ];
}

/** Qué falta para que la visita quede procesada, con lo que se sabe de cada paso. */
function Armado({ marcha }: { marcha: Marcha }) {
  const { visita, armado } = marcha;
  const listo = visita.inspeccion.estado === 'consolidada';
  const reinspeccion = esReinspeccion(visita);
  const pasos = reinspeccion ? pasosDeReinspeccion(visita, listo) : pasosDeInspeccion(marcha, listo);
  const enEsto = pasos.findIndex((p) => !p.listo);
  const titulo = reinspeccion
    ? ['Anotando lo que se vio', 'La reinspección quedó anotada']
    : ['Armando el expediente', 'El expediente está listo'];
  return (
    <section className="tarjeta armado">
      <h2>{titulo[listo ? 1 : 0]}</h2>
      <ol>
        {pasos.map((p, i) => (
          <li key={p.nombre} className={p.listo ? 'bien' : i === enEsto ? 'ahora' : ''}>
            {p.listo ? <Check size={18} aria-hidden /> : i === enEsto ? <LoaderCircle size={18} className="gira" aria-hidden /> : <i />}
            {p.nombre}
          </li>
        ))}
      </ol>
      {armado?.estado === 'fallida' && <p className="aviso grave">No se pudo terminar. El aviso está en Inicio.</p>}
    </section>
  );
}

/** El minuto de la visita, con la hora del servidor: el reloj de este equipo puede estar corrido. */
function Reloj({ inicio, ahora }: { inicio: string; ahora: string }) {
  const [desfase] = useState(() => Date.parse(ahora) - Date.now());
  const [ms, ponerMs] = useState(0);
  useEffect(() => {
    const contar = () => ponerMs(Date.now() + desfase - Date.parse(inicio));
    contar();
    const reloj = setInterval(contar, 1000);
    return () => clearInterval(reloj);
  }, [desfase, inicio]);
  return <span className="dato">{minutoSegundo(ms)}</span>;
}
