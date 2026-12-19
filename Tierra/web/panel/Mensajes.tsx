import { ArrowLeft, CornerUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'wouter';
import type { ResumenCaso, VistaMensajes } from '../../src/casos/coordinacion/vista.ts';
import { soloLoNuevo } from '../../src/dominio/mensajes.ts';
import { NOMBRE_CANAL } from '../../src/dominio/nombres.ts';
import type { Mensaje } from '../../src/dominio/tipos.ts';
import { haceCuanto } from '../compartido/fechas.ts';
import { useDatos } from './datos.ts';
import { CasoAbierto } from './mensajes/CasoAbierto.tsx';
import { Suelto } from './mensajes/Suelto.tsx';
import { Cabecera, Cargando } from './piezas.tsx';

function comoVa({ envio, puntos, sinFecha, avisos }: ResumenCaso): [texto: string, tono: string] {
  if (avisos.length > 0) return ['Espera por ti', 'media'];
  if (envio.estado === 'pendiente') return ['Por enviar', ''];
  if (envio.estado === 'fallido') return ['No salió', 'grave'];
  if (puntos === 0) return ['Sin puntos a su cargo', ''];
  if (envio.propuesta) return ['Se le propuso otro día', 'leve'];
  if (sinFecha > 0) return [sinFecha === puntos ? 'Falta que responda' : `Falta fecha en ${sinFecha} de ${puntos}`, 'leve'];
  return [envio.estado === 'completo' ? 'Todo respondido' : 'Respondió', 'bien'];
}

/** Lo conversado con quienes reparan: una conversación por empresa y vivienda. */
export function Mensajes() {
  const { data, error } = useDatos<VistaMensajes>('/mensajes');
  const [busqueda, buscar] = useSearchParams();
  if (!data) return <Cargando error={error} />;
  const { casos, sueltos, ahora } = data;
  const suelto = sueltos.find((m) => m.id === busqueda.get('mensaje'));
  const elegido = casos.find((c) => c.envio.id === busqueda.get('caso'));
  const hayElegido = Boolean(suelto ?? elegido);
  // Con espacio para las dos partes, la primera conversación se abre sola.
  const caso = suelto ? undefined : (elegido ?? casos[0]);
  return (
    <div className="pagina ancha">
      <Cabecera titulo="Mensajes" bajada="Lo conversado con quienes reparan, en el canal que usa cada uno" />
      {casos.length + sueltos.length === 0 ? (
        <p className="vacio">Al aprobar un expediente, el Coordinador le escribe a cada empresa y aquí queda la conversación.</p>
      ) : (
        <div className={`escena traza buzon${hayElegido ? ' abierta' : ''}`}>
          <section className="columna">
            {sueltos.length > 0 && (
              <div>
                <h2>Sin asignar</h2>
                <ul className="decisiones">
                  {sueltos.map((m) => (
                    <Fila
                      key={m.id}
                      abierta={m === suelto}
                      alAbrir={() => buscar({ mensaje: m.id })}
                      quien={m.de}
                      donde={NOMBRE_CANAL[m.canal]}
                      ultimo={m}
                      ahora={ahora}
                    />
                  ))}
                </ul>
              </div>
            )}
            {casos.length > 0 && (
              <ul className="decisiones">
                {casos.map((c) => {
                  const [texto, tono] = comoVa(c);
                  return (
                    <Fila
                      key={c.envio.id}
                      abierta={c === caso}
                      alAbrir={() => buscar({ caso: c.envio.id })}
                      quien={c.contraparte.nombre}
                      donde={c.unidad.nombre}
                      ultimo={c.ultimo}
                      ahora={ahora}
                    >
                      <span className="etiquetas">
                        <span className={`etiqueta ${tono}`}>{texto}</span>
                      </span>
                    </Fila>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="lado">
            <button type="button" className="boton plano chico volver" onClick={() => buscar({})}>
              <ArrowLeft size={16} aria-hidden /> Todas
            </button>
            {suelto && <Suelto key={suelto.id} mensaje={suelto} casos={casos} ahora={ahora} />}
            {caso && <CasoAbierto key={caso.envio.id} id={caso.envio.id} />}
            {!suelto && !caso && <p className="vacio">Elige un mensaje para decir de qué caso es.</p>}
          </section>
        </div>
      )}
    </div>
  );
}

interface PropsFila {
  abierta: boolean;
  alAbrir(): void;
  quien: string;
  donde: string;
  ultimo: Mensaje | null;
  ahora: string;
  children?: ReactNode;
}

function Fila({ abierta, alAbrir, quien, donde, ultimo, ahora, children }: PropsFila) {
  return (
    <li>
      <button type="button" aria-current={abierta} onClick={alAbrir}>
        <span className="titulo">
          <strong>{quien}</strong>
          <small>{donde}</small>
          {ultimo && <time dateTime={ultimo.cuando}>{haceCuanto(ultimo.cuando, new Date(ahora))}</time>}
        </span>
        {ultimo && (
          <span className="adelanto">
            {ultimo.direccion === 'saliente' && <CornerUpRight size={14} aria-label="Le escribimos" />}
            {soloLoNuevo(ultimo.texto) || 'Mandó un archivo'}
          </span>
        )}
        {children}
      </button>
    </li>
  );
}
