import { CalendarX, KeyRound } from 'lucide-react';
import { Link } from 'wouter';
import type {
  CalendarioDeUnidad,
  DiaDeReparacion,
  SinDia,
  VistaCalendario,
} from '../../src/casos/coordinacion/vista.ts';
import { NOMBRE_BLOQUE, NOMBRE_ESTADO, NOMBRE_PARTIDA } from '../../src/dominio/nombres.ts';
import { diaDe, diaEnPalabras } from '../../src/dominio/tiempo.ts';
import { cuantoFalta } from '../compartido/fechas.ts';
import { useDatos } from './datos.ts';
import { Cabecera, Cargando } from './piezas.tsx';

/** Qué día va cada empresa a cada vivienda, y qué fechas no calzan entre sí o con la entrega. */
export function Calendario() {
  const { data, error } = useDatos<VistaCalendario>('/calendario');
  if (!data) return <Cargando error={error} />;
  const hoy = diaDe(new Date(data.ahora));
  return (
    <div className="pagina">
      <Cabecera titulo="Calendario" bajada="Los días que comprometió cada empresa, por vivienda" />
      {data.unidades.length === 0 ? (
        <p className="vacio">Aparece aquí lo que se envía a reparar, con el día que dé cada empresa.</p>
      ) : (
        data.unidades.map((u) => <DeUnidad key={u.unidad.id} calendario={u} hoy={hoy} />)
      )}
    </div>
  );
}

interface Dia {
  fecha: string;
  visitas: DiaDeReparacion[];
  esEntrega: boolean;
}

/** Los días con algo, en orden. El de la entrega va entre ellos, para ver qué queda después. */
function diasDe({ dias, unidad: { entregaEl } }: CalendarioDeUnidad): Dia[] {
  const fechas = new Set([...dias.map((d) => d.compromiso.fecha), ...(entregaEl ? [entregaEl] : [])]);
  return [...fechas].sort().map((fecha) => ({
    fecha,
    visitas: dias.filter((d) => d.compromiso.fecha === fecha),
    esEntrega: fecha === entregaEl,
  }));
}

function DeUnidad({ calendario: c, hoy }: { calendario: CalendarioDeUnidad; hoy: string }) {
  const { unidad, topes, sinDia } = c;
  const enTope = new Set(topes.flatMap((t) => t.mover));
  return (
    <section className="tarjeta">
      <header className="con-acciones">
        <h2>
          <Link href={`/unidad/${unidad.id}`}>{unidad.nombre}</Link>
        </h2>
      </header>
      <div className="calendario">
        {topes.map((t) => (
          <p key={t.texto} className="aviso grave">
            <CalendarX size={18} aria-hidden />
            <span>{t.texto}.</span>
          </p>
        ))}
        <ol>
          {diasDe(c).map((d) => (
            <li key={d.fecha} className={d.fecha < hoy ? 'pasado' : ''}>
              <time dateTime={d.fecha}>
                <strong>{diaEnPalabras(d.fecha)}</strong>
                <small>{cuantoFalta(d.fecha, hoy)}</small>
              </time>
              <div>
                {d.visitas.map((v) => (
                  <Visita key={v.compromiso.id} visita={v} choca={enTope.has(v.compromiso.id)} unidad={unidad.id} />
                ))}
                {d.esEntrega && (
                  <p className="entrega">
                    <KeyRound size={17} aria-hidden /> Entrega de la vivienda
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
        {sinDia.length > 0 && (
          <div>
            <h3>Sin día todavía</h3>
            {sinDia.map((x) => (
              <Pendiente key={x.hallazgo.id} punto={x} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** En qué quedó la visita de ese día. */
function comoFue({ compromiso, hallazgo }: DiaDeReparacion): [texto: string, tono: string] {
  if (compromiso.estado === 'atrasado') return ['No avisó si fue', 'grave'];
  if (compromiso.estado === 'cumplido') return [NOMBRE_ESTADO[hallazgo.estado], hallazgo.estado === 'cerrado' ? 'bien' : 'leve'];
  return [NOMBRE_BLOQUE[compromiso.bloque], ''];
}

function Visita({ visita: v, choca, unidad }: { visita: DiaDeReparacion; choca: boolean; unidad: string }) {
  const [texto, tono] = comoFue(v);
  return (
    <Link href={`/unidad/${unidad}?hallazgo=${v.hallazgo.id}`} className={`cita${choca ? ' choca' : ''}`}>
      <span className="numero-pin">{v.numero}</span>
      <span>
        <strong>{v.contraparte}</strong>
        <small>
          {NOMBRE_PARTIDA[v.hallazgo.partida]}: {v.hallazgo.titulo}. {v.lugar}
        </small>
      </span>
      <span className={`etiqueta ${tono}`}>{texto}</span>
    </Link>
  );
}

function Pendiente({ punto: x }: { punto: SinDia }) {
  return (
    <Link href={`/mensajes?caso=${x.envio}`} className="cita">
      <span className="numero-pin">{x.numero}</span>
      <span>
        <strong>{x.contraparte}</strong>
        <small>
          {NOMBRE_PARTIDA[x.hallazgo.partida]}: {x.hallazgo.titulo}. {x.lugar}
        </small>
      </span>
      <span className={`etiqueta ${x.hallazgo.estado === 'rechazado' ? 'grave' : 'leve'}`}>
        {x.hallazgo.estado === 'rechazado' ? 'Lo rechazó' : 'Falta que responda'}
      </span>
    </Link>
  );
}
