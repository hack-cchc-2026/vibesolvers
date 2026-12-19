import { Bot, Calculator, HardHat, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'wouter';
import type { PasoTraza, Quien } from '../../src/casos/traza.ts';
import { NOMBRE_AGENTE } from '../../src/dominio/nombres.ts';
import type { Desenlace } from '../../src/dominio/tipos.ts';
import { alSegundo, duracion } from '../compartido/fechas.ts';
import { useDatos } from './datos.ts';
import { NOMBRE_CAMPO, quePaso, useValores } from './palabras.ts';
import { Cargando } from './piezas.tsx';
import { EtiquetaConfianza, EtiquetaResultado } from './traza/Etiquetas.tsx';

const ICONO = { agente: Bot, regla: Calculator, persona: UserRound, contraparte: HardHat };

/** Todo lo que pasó con un hallazgo: qué propuso cada agente, qué calculó la regla y qué decidió una persona. */
export function Historia({ hallazgo }: { hallazgo: string }) {
  const { data, error } = useDatos<PasoTraza[]>(`/hallazgos/${hallazgo}/traza`);
  const decir = useValores();
  if (!data) return <Cargando error={error} />;
  return (
    <ol className="historia">
      {data.map((paso) =>
        paso.tipo === 'decision' ? (
          <Paso key={paso.decision.id} clase="agente" cuando={paso.cuando}>
            <p>
              <strong>{NOMBRE_AGENTE[paso.decision.agente]}</strong>: {paso.decision.conclusion || 'no llegó a una conclusión'}
            </p>
            <Propuestas desenlaces={paso.desenlaces} decir={decir} />
            <p className="etiquetas">
              <EtiquetaConfianza confianza={paso.decision.confianza} />
              <small className="dato">{duracion(paso.decision.duracionMs)}</small>
              <Link href={`/traza?decision=${paso.decision.id}`}>Qué miró y por qué</Link>
            </p>
          </Paso>
        ) : (
          <Cambio key={paso.n} paso={paso} decir={decir} />
        ),
      )}
    </ol>
  );
}

function Paso({ clase, cuando, children }: { clase: Quien['clase']; cuando: string; children: ReactNode }) {
  const Icono = ICONO[clase];
  return (
    <li className={clase}>
      <span className="quien">
        <Icono size={15} aria-hidden />
      </span>
      <div>
        {children}
        <time dateTime={cuando}>{alSegundo(cuando)}</time>
      </div>
    </li>
  );
}

type Decir = ReturnType<typeof useValores>;

function Cambio({ paso, decir }: { paso: Extract<PasoTraza, { tipo: 'cambio' }>; decir: Decir }) {
  const cambios = paso.cambios.filter((c) => c.campo in NOMBRE_CAMPO);
  return (
    <Paso clase={paso.quien.clase} cuando={paso.cuando}>
      <p>
        <strong>{paso.quien.nombre}</strong> {quePaso(paso.tabla, paso.que)}
      </p>
      {cambios.length > 0 && (
        <dl>
          {cambios.map((c) => (
            <div key={c.campo}>
              <dt>{NOMBRE_CAMPO[c.campo]}</dt>
              <dd>
                {!esVacio(c.antes) && <del>{decir(c.campo, c.antes)}</del>} <ins>{decir(c.campo, c.despues)}</ins>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Paso>
  );
}

const esVacio = (v: unknown) => v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** Lo que propuso el agente, campo por campo, y en qué quedó. */
export function Propuestas({ desenlaces, decir }: { desenlaces: Desenlace[]; decir: Decir }) {
  if (desenlaces.length === 0) return null;
  return (
    <dl>
      {desenlaces.map((d) => (
        <div key={d.id}>
          <dt>{NOMBRE_CAMPO[d.campo] ?? d.campo}</dt>
          <dd>
            {d.resultado === 'corregido' ? (
              <>
                <del>{decir(d.campo, d.propuesto)}</del> <ins>{decir(d.campo, d.final)}</ins>
              </>
            ) : (
              decir(d.campo, d.propuesto)
            )}{' '}
            <EtiquetaResultado resultado={d.resultado} />
            {d.motivo && <small>{d.motivo}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
