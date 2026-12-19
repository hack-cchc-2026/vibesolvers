import { ArrowLeft, ArrowRight, Check, LoaderCircle, VideoOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import type { Marcha } from '../../src/casos/marcha.ts';
import { numerar } from '../../src/dominio/hallazgos.ts';
import { NOMBRE_PARTIDA } from '../../src/dominio/nombres.ts';
import { minutoSegundo } from '../../src/dominio/tiempo.ts';
import type { Turno } from '../../src/dominio/tipos.ts';
import { type Pin, Planta } from '../compartido/Planta.tsx';
import { useDatos, usePanel, useUltimoCuadro } from './datos.ts';
import { Avance, Cabecera, Cargando, EtiquetaSeveridad } from './piezas.tsx';

/** Una visita mientras ocurre: lo que ve la cámara, lo que se conversa y los pines que van apareciendo. */
export function EnVivo({ id }: { id: string }) {
  const { data, error } = useDatos<Marcha>(`/inspecciones/${id}/marcha`);
  if (!data) return <Cargando error={error} />;
  const { visita, expediente } = data;
  const { inspeccion, unidad, planta, plan, base, cobertura } = visita;
  const enCurso = inspeccion.estado === 'en_curso';
  const actual = enCurso ? plan.find((p) => p.id === inspeccion.puntoActual) : undefined;
  const punto = base.find((b) => b.id === actual?.punto);
  const recinto = planta.recintos.find((r) => r.id === inspeccion.recintoActual);
  return (
    <div className="pagina ancha en-vivo">
      <Cabecera
        titulo={unidad.nombre}
        bajada={
          <>
            {inspeccion.inspector.nombre}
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
        {expediente && inspeccion.estado === 'consolidada' && (
          <Link href={`/unidad/${unidad.id}`} className="boton principal">
            Abrir el expediente <ArrowRight size={18} aria-hidden />
          </Link>
        )}
      </Cabecera>

      <div className="escena">
        <section className="tarjeta mapa">
          <header>
            <div>
              <h2>{enCurso ? (recinto?.nombre ?? 'Por empezar') : 'Recorrido terminado'}</h2>
              {punto && <p>{punto.titulo}</p>}
            </div>
            <Avance cobertura={cobertura} />
          </header>
          <MapaEnVivo marcha={data} />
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
          <Encontrados marcha={data} />
        </div>
      </div>
    </div>
  );
}

const visibles = ({ visita }: Marcha) => visita.hallazgos.filter((h) => h.estado !== 'descartado');

function MapaEnVivo({ marcha }: { marcha: Marcha }) {
  const { planta, inspeccion, plan, cobertura } = marcha.visita;
  const hallazgos = visibles(marcha);
  const numeros = useMemo(() => numerar(hallazgos), [hallazgos]);
  const pines = hallazgos.map(
    (h): Pin => ({
      id: h.id,
      x: h.x,
      y: h.y,
      marca: numeros.get(h.id) ?? '?',
      tono: h.severidad,
      hueco: h.estado === 'propuesto' || h.estado === 'por_confirmar',
      titulo: h.titulo,
    }),
  );
  const enCurso = inspeccion.estado === 'en_curso';
  const aqui = enCurso ? plan.find((p) => p.id === inspeccion.puntoActual) : null;
  const revisados = new Set(cobertura.porRecinto.filter((r) => r.revisado).map((r) => r.recinto));
  return (
    <Planta
      planta={planta}
      pines={pines}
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

function Encontrados({ marcha }: { marcha: Marcha }) {
  const hallazgos = visibles(marcha).toSorted((a, b) => b.creado.localeCompare(a.creado));
  if (hallazgos.length === 0) return null;
  return (
    <section>
      <h2>
        Hallazgos <span className="cuenta">{hallazgos.length}</span>
      </h2>
      <ul className="encontrados">
        {hallazgos.map((h) => (
          <li key={h.id} className={h.severidad}>
            <div>
              <strong>{h.titulo}</strong>
              <small>
                {marcha.visita.planta.recintos.find((r) => r.id === h.recinto)?.nombre}, {NOMBRE_PARTIDA[h.partida].toLowerCase()}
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

/** Qué falta para tener el expediente, con lo que se sabe de cada paso. */
function Armado({ marcha: { visita, armado, expediente } }: { marcha: Marcha }) {
  const listo = visita.inspeccion.estado === 'consolidada' && expediente;
  const { tramos = null, revisados = 0 } = armado ?? {};
  const conVideo = tramos !== null && tramos > 0;
  const pasadaLista = listo || (tramos !== null && revisados >= tramos);
  const pasos = [
    { nombre: 'Llega el resto del video y las fotos', listo: listo || tramos !== null },
    {
      nombre: conVideo ? `El Revisor mira el video completo, ${revisados} de ${tramos} partes` : 'El Revisor mira el video completo',
      listo: pasadaLista,
    },
    { nombre: 'El Redactor escribe cada ficha, y la regla calcula su costo', listo },
    { nombre: 'Se escribe el resumen para el responsable', listo },
  ];
  const enEsto = pasos.findIndex((p) => !p.listo);
  return (
    <section className="tarjeta armado">
      <h2>{listo ? 'El expediente está listo' : 'Armando el expediente'}</h2>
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
