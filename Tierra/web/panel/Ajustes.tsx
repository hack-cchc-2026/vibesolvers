import { CircleCheck, Pencil, Plug, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Requisito } from '../../src/casos/requisitos.ts';
import { enPesos, UNIDADES, unitarioVigente } from '../../src/dominio/costos.ts';
import {
  conMayuscula,
  NOMBRE_CANAL,
  NOMBRE_METODO,
  NOMBRE_PARTIDA,
  NOMBRE_ROL,
  NOMBRE_SEVERIDAD,
} from '../../src/dominio/nombres.ts';
import { diaEnPalabras } from '../../src/dominio/tiempo.ts';
import type { Contraparte, Persona } from '../../src/dominio/tipos.ts';
import { EditarContraparte } from './ajustes/EditarContraparte.tsx';
import { EditarPersona } from './ajustes/EditarPersona.tsx';
import { Plazos } from './ajustes/Plazos.tsx';
import { Reiniciar } from './ajustes/Reiniciar.tsx';
import { useDatos, usePanel } from './datos.ts';
import type { Configuracion } from './palabras.ts';
import { Cabecera, Cargando, EtiquetaSeveridad } from './piezas.tsx';

/** Con qué trabaja el sistema: lo conectado, la gente, los plazos y las dos bases. */
export function Ajustes() {
  const { data, error } = useDatos<Configuracion>('/configuracion');
  const { data: requisitos } = useDatos<Requisito[]>('/requisitos');
  const { puede } = usePanel();
  const [persona, editarPersona] = useState<Persona | 'nueva' | null>(null);
  const [contraparte, editarContraparte] = useState<Contraparte | 'nueva' | null>(null);
  if (!data) return <Cargando error={error} />;
  const manda = puede('configurar');
  return (
    <div className="pagina">
      <Cabecera titulo="Ajustes" bajada={`${data.proyecto.nombre}, ${data.proyecto.organizacion}`} />

      <section>
        <h2>Qué está conectado</h2>
        <ul className="requisitos">
          {requisitos?.map((r) => (
            <li key={r.nombre} className={r.listo ? 'bien' : 'leve'}>
              {r.listo ? <CircleCheck size={20} aria-hidden /> : <Plug size={20} aria-hidden />}
              <div>
                <strong>{r.nombre}</strong>
                <p>{r.detalle}.</p>
              </div>
              {!r.listo && <span className="etiqueta leve">Punto {r.falta} de FALTA.md</span>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Plazos y costos</h2>
        <Plazos key={JSON.stringify(data.proyecto)} proyecto={data.proyecto} editable={manda} />
      </section>

      <section>
        <header className="con-acciones">
          <h2>Equipo</h2>
          {manda && (
            <button type="button" className="boton chico" onClick={() => editarPersona('nueva')}>
              <Plus size={16} aria-hidden /> Agregar
            </button>
          )}
        </header>
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                {manda && <th aria-label="Editar" />}
              </tr>
            </thead>
            <tbody>
              {data.personas.map((x) => (
                <tr key={x.id}>
                  <td>
                    <strong>{x.nombre}</strong>
                  </td>
                  <td>{x.correo}</td>
                  <td>{NOMBRE_ROL[x.rol]}</td>
                  {manda && <Editar de={x.nombre} alTocar={() => editarPersona(x)} />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <header className="con-acciones">
          <h2>Quienes reparan</h2>
          {manda && (
            <button type="button" className="boton chico" onClick={() => editarContraparte('nueva')}>
              <Plus size={16} aria-hidden /> Agregar
            </button>
          )}
        </header>
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Contraparte</th>
                <th>Partidas</th>
                <th>Correo</th>
                <th>WhatsApp</th>
                <th>Prefiere</th>
                {manda && <th aria-label="Editar" />}
              </tr>
            </thead>
            <tbody>
              {data.contrapartes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.nombre}</strong>
                    <small>{c.contacto}</small>
                  </td>
                  <td>{c.partidas.map((x) => NOMBRE_PARTIDA[x]).join(', ')}</td>
                  <td>{c.correo ?? <small>Falta</small>}</td>
                  <td>{c.whatsapp ?? <small>Falta</small>}</td>
                  <td>{conMayuscula(NOMBRE_CANAL[c.canalPreferido])}</td>
                  {manda && <Editar de={c.nombre} alTocar={() => editarContraparte(c)} />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <BaseConocimiento puntos={data.puntos} version={data.proyecto.versionBase} />
      <BaseCostos costos={data.costos} />
      {manda && <Reiniciar proyecto={data.proyecto.nombre} />}

      {persona && (
        <EditarPersona persona={persona === 'nueva' ? null : persona} alCerrar={() => editarPersona(null)} />
      )}
      {contraparte && (
        <EditarContraparte
          contraparte={contraparte === 'nueva' ? null : contraparte}
          alCerrar={() => editarContraparte(null)}
        />
      )}
    </div>
  );
}

const Editar = ({ de, alTocar }: { de: string; alTocar(): void }) => (
  <td className="numero">
    <button type="button" className="boton plano chico" aria-label={`Editar ${de}`} onClick={alTocar}>
      <Pencil size={16} aria-hidden />
    </button>
  </td>
);

function BaseConocimiento({ puntos, version }: { puntos: Configuracion['puntos']; version: string }) {
  return (
    <details className="desplegable">
      <summary>
        <h2>Qué se revisa</h2>
        <small>
          {puntos.length} puntos, versión {version}
        </small>
      </summary>
      <div className="tabla">
        <table>
          <thead>
            <tr>
              <th>Punto</th>
              <th>Qué se revisa</th>
              <th>Cómo</th>
              <th>Tolerancia</th>
              <th>Si falla</th>
            </tr>
          </thead>
          <tbody>
            {puntos.map((x) => {
              const tolerancia = x.medicion?.tolerancia;
              return (
                <tr key={x.id}>
                  <td>
                    <strong>{x.titulo}</strong>
                    <small className="dato">{x.id}</small>
                  </td>
                  <td>{x.queRevisar}</td>
                  <td>{NOMBRE_METODO[x.metodo]}</td>
                  <td>
                    {tolerancia && (
                      <>
                        <span className="dato">{tolerancia.maximo.toLocaleString('es-CL')} mm/m</span>
                        <small>{tolerancia.fuente}</small>
                      </>
                    )}
                  </td>
                  <td>
                    <EtiquetaSeveridad severidad={x.severidad} />
                    <small>
                      {NOMBRE_PARTIDA[x.partida]}
                      {x.bloqueaEntrega && ', bloquea la entrega'}
                    </small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function BaseCostos({ costos }: { costos: Configuracion['costos'] }) {
  const fuente = costos[0]?.fuente;
  return (
    <details className="desplegable">
      <summary>
        <h2>Cuánto cuesta cada reparación</h2>
        <small>{costos.length} reparaciones</small>
      </summary>
      {fuente && (
        <p className="ayuda">
          {fuente.nombre}, {fuente.region}. UF del {diaEnPalabras(fuente.ufFecha)}:{' '}
          {enPesos(fuente.ufValor)}. Es costo directo, sin gastos generales ni IVA.
        </p>
      )}
      <div className="tabla">
        <table>
          <thead>
            <tr>
              <th>Reparación</th>
              <th>Partida</th>
              <th className="numero">Costo</th>
              <th className="numero">Entre</th>
              <th>Partidas de la fuente</th>
            </tr>
          </thead>
          <tbody>
            {costos.map((c) => {
              const { unitario, minimo, maximo } = unitarioVigente(c);
              return (
                <tr key={c.id}>
                  <td>
                    <strong>{c.reparacion}</strong>
                    {c.nota && <small>{c.nota}</small>}
                  </td>
                  <td>{NOMBRE_PARTIDA[c.partida]}</td>
                  <td className="numero dato">
                    {enPesos(unitario)} por {UNIDADES[c.unidad]}
                  </td>
                  <td className="numero dato">
                    {enPesos(minimo)} y {enPesos(maximo)}
                  </td>
                  <td className="dato">{c.fuente.codigos.join(', ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
