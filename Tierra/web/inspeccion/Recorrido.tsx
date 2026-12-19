import { Camera, Flashlight, FlashlightOff, Layers, List, LogOut, Map as Mapa, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { minutoSegundo } from '../../src/dominio/tiempo.ts';
import type { Orden } from '../../src/dominio/tipos.ts';
import { nombreRecinto } from '../compartido/visita.ts';
import { type Foto, fotoDeArchivo } from './camara.ts';
import { useCamara, useDespierta } from './camara-react.ts';
import { useVisita } from './contexto.ts';
import { Ficha } from './Ficha.tsx';
import { Hablar } from './Hablar.tsx';
import { HojaCierre } from './HojaCierre.tsx';
import { HojaHallazgo } from './HojaHallazgo.tsx';
import { HojaLista } from './HojaLista.tsx';
import { HojaPlanta } from './HojaPlanta.tsx';
import { PanelFoto } from './PanelFoto.tsx';
import { PanelMedir } from './PanelMedir.tsx';
import { Encima, fotoOriginal, HojaComparar, HojaSigueMal } from './Reparacion.tsx';
import { senal } from './senales.ts';
import { Subtitulos } from './Subtitulos.tsx';
import { type PorTomar, Tarjeta } from './Tarjeta.tsx';
import type { VisitaLocal, Vista } from './visita-local.ts';

export type Abierto =
  | { que: 'lista' | 'planta' | 'cierre' }
  | { que: 'hallazgo'; puntoPlan: string | null }
  | { que: 'ficha' | 'comparar'; hallazgo: string }
  | { que: 'sigue_mal'; puntoPlan: string }
  | { que: 'foto'; captura: string };

/** A qué queda asociada una foto. */
type Destino = { puntoPlan: string | null; hallazgo: string | null; orden: string | null };

const DEL_DANO = { pide: 'Apunta la cámara al daño', ayuda: 'De cerca y con luz. Después puedes marcarlo con el dedo.' };
const DE_LA_REPARACION = { pide: 'Muestra cómo quedó', ayuda: 'De cerca y desde el mismo lado que antes.' };

/** La pantalla con que se recorre la vivienda: la cámara, el punto actual y el botón para hablar. */
export function Recorrido({ vista }: { vista: Vista }) {
  const { visita, estado, hacer, mostrar } = useVisita();
  const { inspeccion, unidad, cobertura } = estado;
  const video = useRef<HTMLVideoElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const { camara, estado: verCamara } = useCamara(video, visita);
  const [abierto, ponerAbierto] = useState<Abierto | null>(null);
  const [luz, ponerLuz] = useState(false);
  const [destello, ponerDestello] = useState(0);
  const [ultimaFoto, ponerUltimaFoto] = useState<string | null>(null);
  useDespierta();

  const cerrar = () => ponerAbierto(null);
  /** Lo abierto se recuerda por un nombre que no cambie cuando el servidor lo reciba. */
  function abrir(que: Abierto) {
    if (que.que === 'ficha') ponerAbierto({ ...que, hallazgo: visita.referencia(que.hallazgo) });
    else if (que.que === 'foto') ponerAbierto({ ...que, captura: visita.referencia(que.captura) });
    else ponerAbierto(que);
  }

  // ─── Fotos: las que pide el agente se toman solas; las demás, con el botón

  const deOrden = (o: Orden): Destino => ({
    puntoPlan: o.puntoPlan,
    hallazgo: o.hallazgo && visita.referencia(o.hallazgo),
    orden: o.id,
  });
  /** Para quién es la foto que se está eligiendo, cuando no hay cámara en vivo. */
  const destinoArchivo = useRef<Destino | null>(null);

  async function guardar(tomar: () => Promise<Foto>, destino: Destino) {
    try {
      const { bytes, ancho, alto } = await tomar();
      const clave = await visita.fotografiar(bytes, { ...destino, ancho, alto });
      senal.foto();
      ponerUltimaFoto(clave);
    } catch (e) {
      senal.error();
      mostrar(`No se pudo guardar la foto: ${(e as Error).message}`, 'grave');
    }
  }

  function fotografiar(destino: Destino) {
    if (camara.current?.estado !== 'encendida') {
      destinoArchivo.current = destino;
      return archivo.current?.click();
    }
    ponerDestello((n) => n + 1);
    void guardar(() => camara.current!.fotografiar(), destino);
  }

  const pedidas = inspeccion.ordenes.filter((o) => o.tipo === 'capturar' && o.de === 'agente');
  const tomando = useRef(new Set<string>());
  useEffect(() => {
    const orden = pedidas.find((o) => !tomando.current.has(o.id));
    if (!orden || verCamara !== 'encendida') return;
    tomando.current.add(orden.id);
    fotografiar(deOrden(orden));
  });

  /** Una foto que hay que apuntar primero: la de un hallazgo registrado a mano, u otra desde su ficha. */
  const [otraFoto, ponerOtraFoto] = useState<{ destino: Destino; titulo: string } | null>(null);
  const aMano = inspeccion.ordenes.find((o) => o.tipo === 'capturar' && o.de === 'celular');
  const reparacionDe = (hallazgo: string | null | undefined) =>
    estado.reparaciones.find((r) => r.hallazgo.id === hallazgo) ?? null;
  const porTomar: PorTomar | null = otraFoto
    ? {
        ...DEL_DANO,
        titulo: otraFoto.titulo,
        tomar() {
          fotografiar(otraFoto.destino);
          ponerOtraFoto(null);
        },
        dejar: () => ponerOtraFoto(null),
      }
    : aMano
      ? {
          ...(reparacionDe(aMano.hallazgo) ? DE_LA_REPARACION : DEL_DANO),
          titulo: aMano.texto,
          tomar: () => fotografiar(deOrden(aMano)),
          dejar: () => void hacer({ tipo: 'cancelar_orden', orden: aMano.id, motivo: null }),
        }
      : null;

  // ─── Comparar: la foto original se pone encima sola al ir a mostrar cómo quedó

  const puntoActual = inspeccion.puntoActual;
  const planActual = estado.plan.find((x) => x.id === puntoActual);
  const comparando = otraFoto ? null : reparacionDe(aMano ? aMano.hallazgo : planActual?.reparacion);
  const original = fotoOriginal(comparando);
  const [eligio, ponerEligio] = useState<{ hallazgo: string; encima: boolean } | null>(null);
  const encima = eligio && eligio.hallazgo === comparando?.hallazgo.id ? eligio.encima : porTomar !== null;

  // ─── Medir: la pide el agente o la persona, y el panel se abre solo

  const porMedir = inspeccion.ordenes.find((o) => o.tipo === 'medir') ?? null;
  const [midiendo, ponerMidiendo] = useState<string | null>(null);
  useEffect(() => {
    if (porMedir?.puntoPlan) ponerMidiendo(porMedir.puntoPlan);
  }, [porMedir?.id, porMedir?.puntoPlan]);

  const recinto = nombreRecinto(estado, inspeccion.recintoActual);
  const foto = ultimaFoto && estado.capturas.find((c) => c.id === estado.hechas[ultimaFoto]);

  return (
    <main className="recorrido">
      <section className="escena" aria-label="Cámara">
        <video ref={video} playsInline muted autoPlay />
        {original && encima && <Encima foto={original} />}
        {destello > 0 && <div key={destello} className="destello" />}
        {verCamara !== 'encendida' && verCamara !== 'pidiendo' && (
          <div className="sin-camara">
            <p>
              {verCamara === 'sin_permiso'
                ? 'La cámara no tiene permiso. Actívala en los ajustes del navegador para este sitio.'
                : verCamara === 'no_hay'
                  ? 'Este equipo no entregó una cámara. Puedes seguir y agregar fotos guardadas.'
                  : 'La cámara está apagada.'}
            </p>
            <button type="button" className="boton chico" onClick={() => camara.current?.encender()}>
              <RefreshCw size={16} aria-hidden /> Encender la cámara
            </button>
          </div>
        )}

        <header className="barra">
          <div className="lugar">
            <strong>{recinto || unidad.nombre}</strong>
            <small>
              {unidad.nombre} · <Reloj visita={visita} />
            </small>
          </div>
          <Conexion vista={vista} />
          <button
            type="button"
            className="redondo"
            aria-label="Terminar la visita"
            onClick={() => abrir({ que: 'cierre' })}
          >
            <LogOut size={20} aria-hidden />
          </button>
        </header>
        <Avance cobertura={cobertura} actual={inspeccion.recintoActual} estado={estado} />

        <div className="costado">
          {verCamara === 'encendida' && camara.current?.tieneLuz && (
            <button
              type="button"
              className="redondo"
              aria-label="Linterna"
              aria-pressed={luz}
              onClick={() => {
                void camara.current?.alumbrar(!luz);
                ponerLuz(!luz);
              }}
            >
              {luz ? <FlashlightOff size={20} aria-hidden /> : <Flashlight size={20} aria-hidden />}
            </button>
          )}
          {comparando && original && (
            <button
              type="button"
              className="redondo"
              aria-label="Poner encima la foto de cómo estaba"
              aria-pressed={encima}
              onClick={() => ponerEligio({ hallazgo: comparando.hallazgo.id, encima: !encima })}
            >
              <Layers size={20} aria-hidden />
            </button>
          )}
          <button
            type="button"
            className="redondo"
            aria-label="Tomar una foto"
            onClick={() => fotografiar({ puntoPlan: puntoActual, hallazgo: null, orden: null })}
          >
            <Camera size={20} aria-hidden />
          </button>
        </div>

        {foto && (
          <button type="button" className="ultima-foto" onClick={() => abrir({ que: 'foto', captura: foto.id })}>
            <Camera size={16} aria-hidden /> Foto guardada ·{' '}
            {foto.hallazgo && foto.etapa === 'antes' ? 'marcar el daño' : 'ver'}
          </button>
        )}
        <Subtitulos />
      </section>

      <section className="abajo">
        {verCamara !== 'encendida' && pedidas.length > 0 && (
          <button type="button" className="boton ancho" onClick={() => fotografiar(deOrden(pedidas[0]!))}>
            <Camera size={18} aria-hidden /> Agregar la foto de: {pedidas[0]!.texto}
          </button>
        )}
        <Tarjeta
          abrir={abrir}
          porTomar={porTomar}
          alMedir={(puntoPlan) => {
            ponerMidiendo(puntoPlan);
            void hacer({ tipo: 'pedir_medicion', puntoPlan });
          }}
        />
        <nav className="mandos" aria-label="Visita">
          <button type="button" onClick={() => abrir({ que: 'planta' })}>
            <Mapa size={22} aria-hidden /> Planta
          </button>
          <Hablar />
          <button type="button" onClick={() => abrir({ que: 'lista' })}>
            <List size={22} aria-hidden /> Lista
          </button>
        </nav>
      </section>

      <input
        ref={archivo}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const elegido = e.target.files?.[0];
          e.target.value = '';
          if (elegido) void guardar(() => fotoDeArchivo(elegido), destinoArchivo.current!);
        }}
      />

      {midiendo && (
        <PanelMedir
          key={midiendo}
          puntoPlan={midiendo}
          orden={porMedir}
          alCerrar={() => ponerMidiendo(null)}
          alRegistrar={() => {
            const esReparacion = estado.plan.some((x) => x.id === midiendo && x.reparacion);
            abrir({ que: esReparacion ? 'sigue_mal' : 'hallazgo', puntoPlan: midiendo });
            ponerMidiendo(null);
          }}
        />
      )}
      {abierto?.que === 'lista' && <HojaLista abrir={abrir} alCerrar={cerrar} />}
      {abierto?.que === 'planta' && <HojaPlanta abrir={abrir} alCerrar={cerrar} />}
      {abierto?.que === 'cierre' && <HojaCierre abrir={abrir} alCerrar={cerrar} />}
      {abierto?.que === 'hallazgo' && <HojaHallazgo puntoPlan={abierto.puntoPlan} alCerrar={cerrar} />}
      {abierto?.que === 'comparar' && <HojaComparar hallazgo={abierto.hallazgo} alCerrar={cerrar} />}
      {abierto?.que === 'sigue_mal' && <HojaSigueMal puntoPlan={abierto.puntoPlan} alCerrar={cerrar} />}
      {abierto?.que === 'ficha' && (
        <Ficha
          hallazgo={abierto.hallazgo}
          abrir={abrir}
          alCerrar={cerrar}
          alFotografiar={(h) => {
            cerrar();
            const destino = { puntoPlan: h.puntoPlan, hallazgo: visita.referencia(h.id), orden: null };
            ponerOtraFoto({ destino, titulo: h.titulo });
          }}
        />
      )}
      {abierto?.que === 'foto' && <PanelFoto captura={abierto.captura} alCerrar={cerrar} />}
    </main>
  );
}

function Reloj({ visita }: { visita: VisitaLocal }) {
  const [ms, ponerMs] = useState(visita.ms);
  useEffect(() => {
    const reloj = setInterval(() => ponerMs(visita.ms), 1000);
    return () => clearInterval(reloj);
  }, [visita]);
  return <span className="dato">{minutoSegundo(ms)}</span>;
}

function Conexion({ vista }: { vista: Vista }) {
  const { conexion, porSubir, archivosPorSubir } = vista;
  const faltan = porSubir + archivosPorSubir;
  if (conexion === 'sin_senal') {
    return <span className="conexion sin">Sin señal{porSubir > 0 && ` · ${porSubir} por subir`}</span>;
  }
  if (conexion === 'conectando') return <span className="conexion sin">Conectando…</span>;
  // Siempre hay un cuadro subiendo: solo se cuenta cuando se está atrasando.
  return <span className="conexion">{faltan > 4 ? `Subiendo ${faltan}` : 'En línea'}</span>;
}

/** Una barra por recinto: se ve cuánto queda y dónde. */
function Avance({
  cobertura,
  actual,
  estado,
}: {
  cobertura: ReturnType<typeof useVisita>['estado']['cobertura'];
  actual: string | null;
  estado: ReturnType<typeof useVisita>['estado'];
}) {
  const hechos = cobertura.total - cobertura.pendientes;
  return (
    <div
      className="avance"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={cobertura.total}
      aria-valuenow={hechos}
      aria-label={`${hechos} de ${cobertura.total} puntos revisados`}
    >
      <div className="tramos">
        {cobertura.porRecinto
          .filter((r) => r.total > 0)
          .map((r) => (
            <i
              key={r.recinto}
              className={r.recinto === actual ? 'actual' : ''}
              style={{ flexGrow: r.total }}
              title={nombreRecinto(estado, r.recinto)}
            >
              <b style={{ width: `${((r.total - r.pendientes) / r.total) * 100}%` }} />
            </i>
          ))}
      </div>
      <span className="dato">
        {hechos}/{cobertura.total}
      </span>
    </div>
  );
}
