import { CircleCheck, Clock, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'wouter';
import type { Gestion as DatosGestion } from '../../src/casos/gestion.ts';
import { enPesos } from '../../src/dominio/costos.ts';
import { NOMBRE_PARTIDA } from '../../src/dominio/nombres.ts';
import { diaEnPalabras } from '../../src/dominio/tiempo.ts';
import { useDatos } from './datos.ts';
import type { Configuracion } from './palabras.ts';
import { Cabecera, Cargando } from './piezas.tsx';

const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

function Llega({ llega }: { llega: boolean | null }) {
  const [tono, Icono, texto] =
    llega === null
      ? (['leve', Clock, 'Falta saberlo'] as const)
      : llega
        ? (['bien', CircleCheck, 'A tiempo'] as const)
        : (['grave', TriangleAlert, 'No llega'] as const);
  return (
    <span className={`etiqueta ${tono}`}>
      <Icono size={14} aria-hidden /> {texto}
    </span>
  );
}

/** Lo que se ve al mirar todas las unidades juntas. Cada gráfico es su propia tabla. */
export function Gestion() {
  const { data, error } = useDatos<DatosGestion>('/gestion');
  const { data: configuracion } = useDatos<Configuracion>('/configuracion');
  if (!data) return <Cargando error={error} />;
  const quien = (id: string | null) => configuracion?.contrapartes.find((c) => c.id === id)?.nombre ?? 'Sin definir';
  const masHallazgos = Math.max(...data.repetidas.map((r) => r.hallazgos));
  const masCosto = Math.max(...data.costos.map((c) => c.estimado));
  return (
    <div className="pagina">
      <Cabecera
        titulo="Gestión"
        bajada={
          data.hallazgos === 0
            ? 'Todavía no hay hallazgos confirmados'
            : `${cuantas(data.hallazgos, 'hallazgo confirmado', 'hallazgos confirmados')} en ${cuantas(data.unidades, 'unidad', 'unidades')}`
        }
      />

      <Vista titulo="Qué unidades llegan a su entrega" vacia={data.entregas.length === 0 && 'Ninguna unidad tiene fecha de entrega.'}>
        <thead>
          <tr>
            <th>Unidad</th>
            <th>Entrega</th>
            <th>Llega</th>
            <th className="ancha">Por qué</th>
          </tr>
        </thead>
        <tbody>
          {data.entregas.map((e) => (
            <tr key={e.unidad}>
              <td>
                <Link href={`/unidad/${e.unidad}`} className="toda-la-fila">
                  <strong>{e.nombre}</strong>
                </Link>
              </td>
              <td>{diaEnPalabras(e.entregaEl)}</td>
              <td>
                <Llega llega={e.llega} />
              </td>
              <td>{e.motivo}</td>
            </tr>
          ))}
        </tbody>
      </Vista>

      <Vista titulo="Qué falla más" vacia={data.repetidas.length === 0 && 'Aparece con el primer hallazgo confirmado.'}>
        <thead>
          <tr>
            <th>Partida</th>
            <th>Quién repara</th>
            <th className="ancha">Hallazgos</th>
            <th className="numero">Unidades</th>
            <th className="numero">Graves</th>
          </tr>
        </thead>
        <tbody>
          {data.repetidas.map((r) => (
            <tr key={`${r.partida}${r.contraparte}`}>
              <td>{NOMBRE_PARTIDA[r.partida]}</td>
              <td>{quien(r.contraparte)}</td>
              <td>
                <Barra parte={r.hallazgos / masHallazgos}>{r.hallazgos}</Barra>
              </td>
              <td className="numero dato">{r.unidades}</td>
              <td className="numero dato">{r.graves}</td>
            </tr>
          ))}
        </tbody>
      </Vista>

      <Vista
        titulo="Qué conviene corregir en la obra"
        bajada="El mismo punto fallando en más de una unidad: arreglarlo casa por casa sale más caro."
        vacia={data.puntos.length === 0 && 'Ningún punto ha fallado en más de una unidad.'}
      >
        <thead>
          <tr>
            <th>Punto</th>
            <th className="ancha">Unidades en que falló</th>
            <th className="numero">Hallazgos</th>
          </tr>
        </thead>
        <tbody>
          {data.puntos.map((x) => (
            <tr key={x.punto}>
              <td>{x.titulo}</td>
              <td>
                <Barra parte={x.unidades / data.unidades}>
                  {x.unidades} de {data.unidades}
                </Barra>
              </td>
              <td className="numero dato">{x.hallazgos}</td>
            </tr>
          ))}
        </tbody>
      </Vista>

      <Vista titulo="Cómo responde cada contraparte" vacia={data.respuestas.length === 0 && 'No hay contrapartes.'}>
        <thead>
          <tr>
            <th>Contraparte</th>
            <th className="numero">Se le enviaron</th>
            <th className="numero">Reparó</th>
            <th className="numero">Días hábiles en reparar</th>
            <th className="numero">Atrasos</th>
            <th className="numero">No quedaron bien</th>
          </tr>
        </thead>
        <tbody>
          {data.respuestas.map((r) => (
            <tr key={r.contraparte}>
              <td>{r.nombre}</td>
              <td className="numero dato">{r.enviados}</td>
              <td className="numero dato">{r.reparados}</td>
              <td className="numero dato">
                {r.dias === null ? '' : r.dias.toLocaleString('es-CL', { maximumFractionDigits: 1 })}
              </td>
              <td className={`numero dato${r.atrasados > 0 ? ' grave' : ''}`}>{r.atrasados}</td>
              <td className={`numero dato${r.reincidencias > 0 ? ' grave' : ''}`}>{r.reincidencias}</td>
            </tr>
          ))}
        </tbody>
      </Vista>

      {data.pagaReparaciones && (
        <Vista
          titulo="Cuánto cuesta reparar"
          bajada="Costo directo estimado, en pesos. Los que no tienen una reparación comparable en la base no suman."
          vacia={data.costos.length === 0 && 'Aparece con el primer hallazgo confirmado.'}
        >
          <thead>
            <tr>
              <th>Partida</th>
              <th className="ancha">Estimado</th>
              <th className="numero">Sin precio</th>
              <th className="numero">Lo que ya se pagó</th>
              <th className="numero">Se había estimado</th>
            </tr>
          </thead>
          <tbody>
            {data.costos.map((c) => (
              <tr key={c.partida}>
                <td>{NOMBRE_PARTIDA[c.partida]}</td>
                <td>
                  <Barra parte={masCosto > 0 ? c.estimado / masCosto : 0}>{enPesos(c.estimado)}</Barra>
                </td>
                <td className="numero dato">{c.sinPrecio}</td>
                <td className="numero dato">{c.conocidos ? enPesos(c.conocidos.real) : ''}</td>
                <td className="numero dato">{c.conocidos ? enPesos(c.conocidos.estimado) : ''}</td>
              </tr>
            ))}
          </tbody>
        </Vista>
      )}
    </div>
  );
}

interface PropsVista {
  titulo: string;
  bajada?: string;
  /** Qué decir si no hay filas. */
  vacia: string | false;
  children: ReactNode;
}

function Vista({ titulo, bajada, vacia, children }: PropsVista) {
  return (
    <section>
      <h2>{titulo}</h2>
      {bajada && !vacia && <p className="ayuda">{bajada}</p>}
      {vacia ? (
        <p className="vacio">{vacia}</p>
      ) : (
        <div className="tabla">
          <table>{children}</table>
        </div>
      )}
    </section>
  );
}

/** Una barra con su valor en la punta, todas desde el mismo borde para poder compararlas. */
function Barra({ parte, children }: { parte: number; children: ReactNode }) {
  return (
    <div className="barra-valor">
      <i style={{ width: `${Math.max(0, Math.min(1, parte)) * 70}%` }} />
      <span className="dato">{children}</span>
    </div>
  );
}
