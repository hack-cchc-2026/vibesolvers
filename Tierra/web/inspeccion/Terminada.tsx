import { CircleCheck, CloudUpload } from 'lucide-react';
import { NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import { Marca } from '../compartido/Marca.tsx';
import { encontrados, esReinspeccion, nombreRecinto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import type { Vista } from './visita-local.ts';

/** La visita ya se cerró. Queda subir lo que falte. */
export function Terminada({ vista }: { vista: Vista }) {
  const { estado } = useVisita();
  const { unidad, cobertura, hallazgos } = estado;
  const reinspeccion = esReinspeccion(estado);
  const faltan = vista.porSubir + vista.archivosPorSubir;
  const vigentes = encontrados(estado);
  return (
    <main className="inicio">
      <Marca />
      <header>
        <p className="sobre">Visita cerrada</p>
        <h1>{unidad.nombre}</h1>
      </header>
      {faltan > 0 ? (
        <div className="aviso media" role="status">
          <CloudUpload size={20} aria-hidden />
          <div>
            <strong>No cierres esta página.</strong>{' '}
            {faltan === 1 ? 'Falta subir un archivo' : `Faltan por subir ${faltan} archivos`}
            {vista.conexion === 'en_vivo' ? '.' : ': suben solos cuando vuelva la señal.'}
          </div>
        </div>
      ) : (
        <div className="aviso bien" role="status">
          <CircleCheck size={20} aria-hidden />
          <div>
            <strong>Todo quedó guardado.</strong>{' '}
            {reinspeccion
              ? 'Lo que quedó bien se cierra, y lo demás vuelve a quien lo reparó.'
              : 'El responsable ya puede revisar el expediente.'}{' '}
            Puedes cerrar esta página.
          </div>
        </div>
      )}
      <dl className="cifras">
        <div>
          <dt>{reinspeccion ? 'Quedaron bien' : 'Conformes'}</dt>
          <dd className="dato">{cobertura.conformes}</dd>
        </div>
        <div>
          <dt>{reinspeccion ? 'Siguen mal' : 'Con hallazgo'}</dt>
          <dd className="dato">{cobertura.hallazgos}</dd>
        </div>
        <div>
          <dt>Sin revisar</dt>
          <dd className="dato">{cobertura.noRevisados + cobertura.pendientes}</dd>
        </div>
      </dl>
      {vigentes.length > 0 && (
        <section className="columna">
          <h2>{reinspeccion ? 'Problemas nuevos' : 'Hallazgos'}</h2>
          <ul className="lista-hallazgos">
            {vigentes.map((h) => (
              <li key={h.id}>
                <span className={`etiqueta ${h.severidad}`}>{NOMBRE_SEVERIDAD[h.severidad]}</span>
                <div>
                  <strong>{h.titulo}</strong>
                  <small>{nombreRecinto(estado, h.recinto)}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
