import {
  Check,
  CheckCheck,
  ChevronDown,
  Circle,
  Images,
  Minus,
  Navigation,
  Plus,
  Ruler,
  TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import type { Resolucion } from '../../src/casos/visita.ts';
import { NOMBRE_ESTADO_PUNTO, NOMBRE_ESTADO_REPARACION, NOMBRE_METODO } from '../../src/dominio/nombres.ts';
import { restoConforme } from '../../src/dominio/plan.ts';
import type { EstadoPunto, PuntoPlan } from '../../src/dominio/tipos.ts';
import { Hoja } from '../compartido/Hoja.tsx';
import { verPunto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

const ICONO: Record<EstadoPunto, typeof Check> = {
  pendiente: Circle,
  conforme: Check,
  hallazgo: TriangleAlert,
  no_revisado: Minus,
};

/** Todos los puntos, por recinto. Con esto se hace la visita completa aunque no haya voz ni señal. */
export function HojaLista({ abrir, alCerrar }: { abrir(que: Abierto): void; alCerrar(): void }) {
  const { estado, hacer } = useVisita();
  const { planta, plan, base, inspeccion, cobertura } = estado;
  const [recinto, ponerRecinto] = useState(inspeccion.recintoActual ?? planta.recorrido[0] ?? '');
  const [elegido, ponerElegido] = useState<string | null>(inspeccion.puntoActual);
  return (
    <Hoja
      titulo={`Lista · faltan ${cobertura.pendientes}`}
      alCerrar={alCerrar}
      pie={
        <button type="button" className="boton" onClick={() => abrir({ que: 'hallazgo', puntoPlan: null })}>
          <Plus size={18} aria-hidden /> Registrar otro problema
        </button>
      }
    >
      <div className="lista">
        {cobertura.porRecinto
          .filter((r) => r.total > 0)
          .map((r) => {
            const datos = planta.recintos.find((x) => x.id === r.recinto)!;
            const abierto = recinto === r.recinto;
            const conformes = restoConforme(plan, r.recinto, base).length;
            return (
              <section key={r.recinto}>
                <button
                  type="button"
                  className="titulo-recinto"
                  aria-expanded={abierto}
                  onClick={() => ponerRecinto(abierto ? '' : r.recinto)}
                >
                  <ChevronDown size={18} aria-hidden />
                  <span>{datos.nombre}</span>
                  <small className="dato">
                    {r.total - r.pendientes}/{r.total}
                  </small>
                </button>
                {abierto && (
                  <>
                    {conformes > 1 && (
                      <button
                        type="button"
                        className="boton chico"
                        onClick={() => hacer({ tipo: 'resto_conforme', recinto: r.recinto }, '(marcado en la pantalla)')}
                      >
                        <CheckCheck size={16} aria-hidden /> Lo demás está bien ({conformes})
                      </button>
                    )}
                    <ul>
                      {plan
                        .filter((x) => x.recinto === r.recinto)
                        .map((x) => (
                          <Punto
                            key={x.id}
                            punto={x}
                            elegido={elegido === x.id}
                            alElegir={() => ponerElegido(elegido === x.id ? null : x.id)}
                            abrir={abrir}
                            alCerrar={alCerrar}
                          />
                        ))}
                    </ul>
                  </>
                )}
              </section>
            );
          })}
      </div>
    </Hoja>
  );
}

interface PropsPunto {
  punto: PuntoPlan;
  elegido: boolean;
  alElegir(): void;
  abrir(que: Abierto): void;
  alCerrar(): void;
}

function Punto({ punto: x, elegido, alElegir, abrir, alCerrar }: PropsPunto) {
  const { estado, hacer } = useVisita();
  const visto = verPunto(estado, x.id);
  if (!visto) return null;
  const { indicacion, reparacion, lugar } = visto;
  const Icono = ICONO[x.estado];
  const nombre = (reparacion ? NOMBRE_ESTADO_REPARACION : NOMBRE_ESTADO_PUNTO)[x.estado];
  const hallazgo = estado.hallazgos.find((h) => h.puntoPlan === x.id && h.estado !== 'descartado');
  const seMide = indicacion.metodo === 'medicion';
  const resolver = (resolucion: Resolucion) =>
    hacer({ tipo: 'resultado', puntoPlan: x.id, resolucion }, '(marcado en la pantalla)');
  return (
    <li className={`punto-lista ${x.estado}${estado.inspeccion.puntoActual === x.id ? ' actual' : ''}`}>
      <button type="button" aria-expanded={elegido} onClick={alElegir}>
        <span className="marca-estado" title={nombre}>
          <Icono size={16} aria-hidden />
          <span className="solo-lector">{nombre}</span>
        </span>
        <span className="texto">
          {indicacion.titulo}
          <small>
            {reparacion && reparacion.numero !== null && `Punto ${reparacion.numero} · `}
            {lugar}
            {x.aplazado && ' · para después'}
          </small>
        </span>
        {seMide && <Ruler size={16} aria-label={NOMBRE_METODO.medicion} />}
      </button>
      {elegido && (
        <div className="detalle">
          <p>{indicacion.instruccion}</p>
          {x.motivo && <p className="ayuda">{x.motivo}</p>}
          <div className="botones">
            {hallazgo ? (
              <button type="button" className="boton chico" onClick={() => abrir({ que: 'ficha', hallazgo: hallazgo.id })}>
                Ver el hallazgo
              </button>
            ) : (
              <>
                {!seMide && x.estado !== 'conforme' && (
                  <button
                    type="button"
                    className="boton chico principal"
                    onClick={() => resolver({ estado: 'conforme' })}
                  >
                    <Check size={16} aria-hidden /> {reparacion ? 'Quedó bien' : 'Conforme'}
                  </button>
                )}
                {!(reparacion && x.estado === 'hallazgo') && (
                  <button
                    type="button"
                    className="boton chico"
                    onClick={() => abrir({ que: reparacion ? 'sigue_mal' : 'hallazgo', puntoPlan: x.id })}
                  >
                    <TriangleAlert size={16} aria-hidden /> {reparacion ? 'Sigue mal' : 'Hallazgo'}
                  </button>
                )}
                {x.estado !== 'no_revisado' && (
                  <NoSePuede alConfirmar={(motivo) => resolver({ estado: 'no_revisado', motivo })} />
                )}
              </>
            )}
            {reparacion && (
              <button
                type="button"
                className="boton chico"
                onClick={() => abrir({ que: 'comparar', hallazgo: reparacion.hallazgo.id })}
              >
                <Images size={16} aria-hidden /> Cómo estaba
              </button>
            )}
            {(seMide || estado.inspeccion.puntoActual !== x.id) && (
              <button
                type="button"
                className="boton chico"
                onClick={async () => {
                  const op = seMide
                    ? ({ tipo: 'pedir_medicion', puntoPlan: x.id } as const)
                    : ({ tipo: 'ir_a', puntoPlan: x.id, recinto: null } as const);
                  if (await hacer(op, seMide ? undefined : '(marcado en la pantalla)')) alCerrar();
                }}
              >
                {seMide ? <Ruler size={16} aria-hidden /> : <Navigation size={16} aria-hidden />}
                {seMide ? 'Medir' : 'Ir aquí'}
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

const MOTIVOS = ['No hay acceso', 'No hay agua o luz para probarlo', 'Todavía no está instalado'];

/** Dejar algo sin revisar siempre lleva un motivo: el responsable tiene que saber por qué. */
function NoSePuede({ alConfirmar }: { alConfirmar(motivo: string): void }) {
  const [abierto, ponerAbierto] = useState(false);
  if (!abierto) {
    return (
      <button type="button" className="boton chico" onClick={() => ponerAbierto(true)}>
        <Minus size={16} aria-hidden /> No se puede revisar
      </button>
    );
  }
  return (
    <div className="motivos" role="group" aria-label="Por qué no se puede revisar">
      {MOTIVOS.map((m) => (
        <button key={m} type="button" className="boton chico" onClick={() => alConfirmar(m)}>
          {m}
        </button>
      ))}
    </div>
  );
}
