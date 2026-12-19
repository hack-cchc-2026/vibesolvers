import { Check, RotateCw, Smartphone, TriangleAlert, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { evaluarMedicion, GIRO_MINIMO } from '../../src/dominio/medicion.ts';
import type { Medicion, Orden, TipoMedicion } from '../../src/dominio/tipos.ts';
import { verPunto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import { type EstadoMedidor, Medidor } from './medidor.ts';
import { senal } from './senales.ts';
import { leerSensor, permitirSensores } from './sensor.ts';

interface Props {
  puntoPlan: string;
  /** La orden que abrió el panel, mientras siga vigente. */
  orden: Orden | null;
  alCerrar(): void;
  alRegistrar(): void;
}

const decimal = (n: number) => n.toLocaleString('es-CL', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

const APOYO: Record<TipoMedicion, string> = {
  // Con la pantalla un poco inclinada el redondeo del navegador pesa diez veces menos (plan, I8).
  plomo: 'Apoya el canto largo del celular en el marco, con la pantalla un poco inclinada hacia ti.',
  nivel: 'Apoya el canto largo del celular en la superficie, de lado.',
};
const VUELTA = 'Dale media vuelta: la pantalla queda mirando al otro lado.';
const SEGUNDA: Record<TipoMedicion, string> = {
  plomo: 'Apoya ahora el otro canto, en el mismo lugar. Suena cuando termina.',
  nivel: 'Apoya el mismo canto, en el mismo lugar. Suena cuando termina.',
};

/** El celular como nivel: dos lecturas con media vuelta entre medio, y el resultado contra su tolerancia. */
export function PanelMedir({ puntoPlan, orden, alCerrar, alRegistrar }: Props) {
  const { estado, voz, hacer } = useVisita();
  const punto = verPunto(estado, puntoPlan);
  const tipo = punto?.indicacion.medicion?.tipo ?? 'plomo';
  const [intento, ponerIntento] = useState(0);
  const [previas] = useState(() => new Set(estado.mediciones.map((m) => m.id)));
  const hecha = estado.mediciones.findLast((m) => m.puntoPlan === puntoPlan && !previas.has(m.id));

  function cancelar() {
    if (orden) void hacer({ tipo: 'cancelar_orden', orden: orden.id, motivo: null });
    alCerrar();
  }

  if (!punto) return null;
  return (
    <section className="medir" role="dialog" aria-modal="true" aria-label={`Medir: ${punto.indicacion.titulo}`}>
      <header>
        <div>
          <p className="sobre">{punto.lugar}</p>
          <h2>{punto.indicacion.titulo}</h2>
        </div>
        <button type="button" className="redondo" aria-label="Cerrar" onClick={hecha ? alCerrar : cancelar}>
          <X size={20} aria-hidden />
        </button>
      </header>
      {hecha ? (
        <Resultado
          medicion={hecha}
          tolerancia={punto.indicacion.medicion?.tolerancia?.maximo ?? null}
          antes={punto.reparacion?.medicion ?? null}
          alRepetir={() => {
            previas.add(hecha.id);
            ponerIntento(intento + 1);
          }}
          alSeguir={alCerrar}
          alRegistrar={alRegistrar}
        />
      ) : (
        <Midiendo
          key={intento}
          tipo={tipo}
          alTerminar={(m) =>
            hacer(
              { tipo: 'medicion', puntoPlan, lecturas: [m.lecturas[0]!, m.lecturas[1]!], giro: m.giro },
              '(medición lista)',
            ).then((clave) => {
              if (!clave) ponerIntento(intento + 1);
            })
          }
          alEmpezar={() => voz.callar()}
          alSaltar={async () => {
            await hacer(
              {
                tipo: 'resultado',
                puntoPlan,
                resolucion: { estado: 'no_revisado', motivo: 'El celular no entregó datos para medir' },
              },
              '(marcado en la pantalla)',
            );
            cancelar();
          }}
        />
      )}
    </section>
  );
}

interface PropsMidiendo {
  tipo: TipoMedicion;
  alEmpezar(): void;
  alTerminar(m: EstadoMedidor): void;
  alSaltar(): void;
}

function Midiendo({ tipo, alEmpezar, alTerminar, alSaltar }: PropsMidiendo) {
  const medidor = useRef<Medidor>(null);
  medidor.current ??= new Medidor(tipo);
  const [m, ponerM] = useState(medidor.current.estado);
  const [sinSensor, ponerSinSensor] = useState(false);
  const [lectura, ponerLectura] = useState(0);
  const terminar = useRef(alTerminar);
  terminar.current = alTerminar;
  const empezar = useRef(alEmpezar);
  const recibio = useRef(false);

  function alCambiarDePaso() {
    const { paso } = medidor.current!.estado;
    if (paso === 'girar') senal.lectura();
    if (paso === 'segunda') senal.giro();
    if (paso === 'lista') {
      senal.listo();
      terminar.current(medidor.current!.estado);
    }
  }

  // biome-ignore lint: `lectura` vuelve a pedir el sensor después de dar el permiso
  useEffect(() => {
    let ultimo = 0;
    return leerSensor(
      tipo,
      (muestra) => {
        ponerSinSensor(false);
        if (!recibio.current) {
          recibio.current = true;
          empezar.current();
        }
        const cambio = medidor.current!.recibir(muestra);
        if (cambio) alCambiarDePaso();
        // El sensor entrega sesenta muestras por segundo: a la pantalla le bastan unas quince.
        if (!cambio && muestra.t - ultimo < 66) return;
        ultimo = muestra.t;
        ponerM(medidor.current!.estado);
      },
      () => ponerSinSensor(true),
    );
  }, [tipo, lectura]);

  if (sinSensor) {
    return (
      <div className="cuerpo">
        <Smartphone size={44} aria-hidden />
        <p className="paso">Este celular todavía no entrega datos para medir.</p>
        <p className="ayuda">En un iPhone hay que permitirlo. Otros equipos no tienen el sensor.</p>
        <div className="botones">
          <button type="button" className="boton" onClick={alSaltar}>
            Dejar sin medir
          </button>
          <button
            type="button"
            className="boton principal"
            onClick={async () => {
              if (await permitirSensores()) ponerLectura(lectura + 1);
            }}
          >
            Permitir el sensor
          </button>
        </div>
      </div>
    );
  }

  const girando = m.paso === 'girar';
  const avance = girando ? Math.min(1, (m.giro ?? 0) / 180) : m.quieto;
  return (
    <div className="cuerpo">
      <ol className="pasos" aria-label="Pasos">
        {(['primera', 'girar', 'segunda'] as const).map((paso, i) => {
          const actual = ['primera', 'girar', 'segunda', 'lista'].indexOf(m.paso);
          return (
            <li key={paso} className={i < actual ? 'hecho' : i === actual ? 'actual' : ''}>
              {['Primera', 'Media vuelta', 'Segunda'][i]}
            </li>
          );
        })}
      </ol>
      <Dibujo tipo={tipo} paso={m.paso} avance={avance} inclinacion={m.ahora ?? 0} />
      <p className="paso" role="status">
        {girando ? VUELTA : m.paso === 'segunda' ? SEGUNDA[tipo] : APOYO[tipo]}
      </p>
      <p className="ayuda">
        {girando
          ? m.giro === null
            ? 'Este celular no sabe cuánto giró: avísale tú.'
            : `Va en ${Math.round(m.giro)}° de 180°.`
          : m.aviso === 'mal_apoyado'
            ? 'Todavía no está apoyado en esa posición.'
            : m.aviso === 'se_movio'
              ? 'Se está moviendo. Déjalo quieto un segundo.'
              : m.quieto > 0
                ? 'Quieto…'
                : 'Espera el sonido.'}
      </p>
      <div className="botones">
        {girando ? (
          (m.giro === null || m.giro < GIRO_MINIMO) && (
            <button
              type="button"
              className="boton"
              disabled={m.giro !== null}
              onClick={() => {
                medidor.current!.yaGiro();
                alCambiarDePaso();
                ponerM(medidor.current!.estado);
              }}
            >
              <RotateCw size={18} aria-hidden /> Ya lo giré
            </button>
          )
        ) : (
          <button
            type="button"
            className="boton"
            disabled={m.ahora === null}
            onClick={() => {
              if (medidor.current!.tomar()) alCambiarDePaso();
              else senal.error();
              ponerM(medidor.current!.estado);
            }}
          >
            Tomar la lectura igual
          </button>
        )}
      </div>
    </div>
  );
}

/** El celular contra el marco o sobre la superficie, con el aro que se llena mientras está quieto. */
function Dibujo({
  tipo,
  paso,
  avance,
  inclinacion,
}: {
  tipo: TipoMedicion;
  paso: EstadoMedidor['paso'];
  avance: number;
  inclinacion: number;
}) {
  const vuelta = 2 * Math.PI * 88;
  const burbuja = Math.max(-26, Math.min(26, inclinacion * 1.4));
  const deEspaldas = paso === 'segunda' || paso === 'lista';
  return (
    <svg viewBox="0 0 220 220" className={`dibujo ${paso}`} aria-hidden="true">
      <circle cx="110" cy="110" r="88" className="aro" />
      <circle
        cx="110"
        cy="110"
        r="88"
        className="aro lleno"
        strokeDasharray={`${vuelta * avance} ${vuelta}`}
        transform="rotate(-90 110 110)"
      />
      {tipo === 'plomo' ? (
        <path d={deEspaldas ? 'M142 42V178' : 'M78 42V178'} className="apoyo" />
      ) : (
        <path d="M42 150H178" className="apoyo" />
      )}
      <g
        className="celular"
        transform={
          tipo === 'plomo' ? `translate(${deEspaldas ? 112 : 108} 110)` : 'translate(110 118) rotate(90)'
        }
      >
        <g className="gira">
          <rect x="-26" y="-52" width="52" height="104" rx="10" />
          {deEspaldas ? (
            <circle cx="-13" cy="-38" r="5" className="lente" />
          ) : (
            <rect x="-20" y="-43" width="40" height="86" rx="4" className="pantalla" />
          )}
        </g>
      </g>
      <g transform="translate(110 200)">
        <rect x="-38" y="-8" width="76" height="16" rx="8" className="tubo" />
        <circle cx={burbuja} r="6" className="burbuja" />
      </g>
    </svg>
  );
}

const TITULO: Record<Medicion['resultado'], string> = {
  dentro: 'Dentro de tolerancia',
  fuera: 'Fuera de tolerancia',
  no_concluyente: 'No alcanza para decidir',
  sin_tolerancia: 'Medido',
};

interface PropsResultado {
  medicion: Medicion;
  tolerancia: number | null;
  /** Lo que dio antes de la reparación, si se está comprobando una. */
  antes: Medicion | null;
  alRepetir(): void;
  alSeguir(): void;
  alRegistrar(): void;
}

function Resultado({ medicion: m, tolerancia, antes, alRepetir, alSeguir, alRegistrar }: PropsResultado) {
  const { vozVista } = useVisita();
  const { texto } = evaluarMedicion(m.valor, m.margen, tolerancia === null ? null : { maximo: tolerancia });
  const tono = m.resultado === 'dentro' ? 'bien' : m.resultado === 'fuera' ? 'grave' : 'media';
  // La escala llega bastante más allá del límite, para que se vea cuánto se pasa.
  const tope = Math.max(tolerancia ? tolerancia * 2.5 : 0, m.valor + m.margen, antes?.valor ?? 0, 5) * 1.05;
  const en = (v: number) => `${Math.max(0, Math.min(100, (v / tope) * 100))}%`;
  // Con el agente conversando, él pregunta si se registra: aquí no hay que decidir dos veces.
  const conversa = vozVista.estado !== 'apagada';
  return (
    <div className={`cuerpo resultado ${tono}`}>
      <p className="paso">{TITULO[m.resultado]}</p>
      <p className="valor dato">
        {decimal(m.valor)}
        <small>mm por metro</small>
      </p>
      <div className="escala" role="img" aria-label={texto}>
        {tolerancia !== null && <i className="permitido" style={{ width: en(tolerancia) }} />}
        <i
          className="banda"
          style={{ left: en(m.valor - m.margen), right: `calc(100% - ${en(m.valor + m.margen)})` }}
        />
        {antes && <i className="marca antes" style={{ left: en(antes.valor) }} />}
        <i className="marca" style={{ left: en(m.valor) }} />
        {tolerancia !== null && (
          <span className="dato" style={{ left: en(tolerancia) }}>
            máx. {decimal(tolerancia)}
          </span>
        )}
      </div>
      <p className="ayuda">
        {antes && <strong>Antes de repararlo daba {decimal(antes.valor)}. </strong>}
        Se midió con ± {decimal(m.margen)} de margen. El error del sensor, {decimal(Math.abs(m.sesgo))}, ya está
        descontado.
      </p>
      <div className="botones">
        <button type="button" className="boton" onClick={alRepetir}>
          <RotateCw size={18} aria-hidden /> Repetir
        </button>
        {m.resultado === 'fuera' && !conversa ? (
          <button type="button" className="boton principal" onClick={alRegistrar}>
            <TriangleAlert size={18} aria-hidden /> {antes ? 'Sigue mal' : 'Registrar'}
          </button>
        ) : (
          <button type="button" className="boton principal" onClick={alSeguir}>
            <Check size={18} aria-hidden /> Seguir
          </button>
        )}
      </div>
    </div>
  );
}
