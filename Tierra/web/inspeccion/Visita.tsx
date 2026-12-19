import { CircleAlert, CircleCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Rechazo } from '../../src/casos/errores.ts';
import type { Operacion } from '../../src/casos/operaciones.ts';
import { Marca } from '../compartido/Marca.tsx';
import { ContextoVisita, type Mundo } from './contexto.ts';
import { type Aviso, Conversacion } from './conversacion.ts';
import { Inicio } from './Inicio.tsx';
import './inspeccion.css';
import { Recorrido } from './Recorrido.tsx';
import { senal } from './senales.ts';
import { Terminada } from './Terminada.tsx';
import { VisitaLocal } from './visita-local.ts';

/** La inspección en el celular. Abre la copia local y, desde ahí, todo sigue con o sin señal. */
export default function Visita({ proyecto, inspeccion }: { proyecto: string; inspeccion: string }) {
  const [visita, ponerVisita] = useState<VisitaLocal | null>(null);
  const [falla, ponerFalla] = useState<string | null>(null);

  useEffect(() => {
    let abierta: VisitaLocal | null = null;
    let cancelado = false;
    VisitaLocal.abrir(proyecto, inspeccion).then(
      (v) => {
        if (cancelado) return v.cerrar();
        abierta = v;
        ponerVisita(v);
      },
      (e: Error) => ponerFalla(`Este navegador no deja guardar la visita: ${e.message}`),
    );
    return () => {
      cancelado = true;
      abierta?.cerrar();
    };
  }, [proyecto, inspeccion]);

  return (
    <div className="noche visita">
      {falla ? <Corte motivo={falla} /> : visita ? <Abierta visita={visita} /> : <Abriendo />}
    </div>
  );
}

const Abriendo = () => (
  <main className="inicio centrado">
    <Marca />
    <p role="status">Abriendo la visita…</p>
  </main>
);

function Corte({ motivo, pendientes = 0 }: { motivo: string; pendientes?: number }) {
  return (
    <main className="inicio centrado">
      <Marca />
      <h1>No se puede seguir</h1>
      <p>{motivo}</p>
      {pendientes > 0 && (
        <p className="ayuda">
          Quedan {pendientes} cambios guardados en este celular. Suben solos cuando vuelvas a entrar a esta visita.
        </p>
      )}
      <p className="ayuda">Si eres inspector externo, pide un enlace nuevo a quien te invitó.</p>
      <a className="boton principal" href="/">
        Volver a entrar
      </a>
    </main>
  );
}

function Abierta({ visita }: { visita: VisitaLocal }) {
  const vista = useSyncExternalStore(visita.suscribir, visita.leer);
  const voz = useMemo(() => new Conversacion(visita), [visita]);
  const vozVista = useSyncExternalStore(voz.suscribir, voz.leer);
  useEffect(() => () => voz.cerrar(), [voz]);
  /** En cada carga hay que tocar un botón antes de poder usar el sonido y la cámara. */
  const [entro, ponerEntro] = useState(false);
  const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);

  const mostrar = useCallback<Mundo['mostrar']>((texto, tono = 'bien') => {
    clearTimeout(reloj.current);
    ponerMensaje({ texto, tono });
    reloj.current = setTimeout(() => ponerMensaje(null), tono === 'grave' ? 6000 : 3000);
  }, []);

  const hacer = useCallback(
    async (operacion: Operacion, aviso?: Aviso) => {
      try {
        const clave = await visita.hacer(operacion);
        // El Guía mira el estado del servidor: se le avisa cuando ya llegó.
        if (aviso) void visita.subida(clave).then((subio) => subio && voz.avisar(aviso));
        return clave;
      } catch (e) {
        if (!(e instanceof Rechazo)) console.error(e);
        senal.error();
        mostrar(e instanceof Rechazo ? e.message : 'No se pudo guardar. Inténtalo de nuevo.', 'grave');
        return null;
      }
    },
    [visita, voz, mostrar],
  );

  const { rechazo } = vista;
  useEffect(() => {
    if (!rechazo) return;
    mostrar(`El servidor no lo aceptó: ${rechazo.motivo}`, 'grave');
    visita.olvidarRechazo();
  }, [rechazo, mostrar, visita]);

  const estado = vista.visita;
  const mundo = useMemo<Mundo | null>(
    () => estado && { visita, estado, voz, vozVista, hacer, mostrar },
    [visita, estado, voz, vozVista, hacer, mostrar],
  );

  if (vista.corte) return <Corte motivo={vista.corte} pendientes={vista.porSubir} />;
  if (!mundo || !estado) {
    return vista.conexion === 'sin_senal' ? (
      <Corte motivo="No hay señal, y esta visita nunca se abrió en este celular. Ábrela una vez con señal." />
    ) : (
      <Abriendo />
    );
  }
  const abierta = estado.inspeccion.estado === 'programada' || estado.inspeccion.estado === 'en_curso';
  return (
    <ContextoVisita value={mundo}>
      {!abierta ? (
        <Terminada vista={vista} />
      ) : entro && estado.inspeccion.estado === 'en_curso' ? (
        <Recorrido vista={vista} />
      ) : (
        <Inicio alEntrar={() => ponerEntro(true)} />
      )}
      <Mensajes mensaje={mensaje} />
    </ContextoVisita>
  );
}

type Mensaje = { texto: string; tono: 'bien' | 'grave' };

/** Va en la capa superior, para que también se vea con una hoja abierta. */
function Mensajes({ mensaje }: { mensaje: Mensaje | null }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Lo último que se abre queda encima: hay que volver a abrirla con cada mensaje.
    caja.current?.hidePopover?.();
    if (mensaje) caja.current?.showPopover?.();
  }, [mensaje]);
  return (
    <div ref={caja} popover="manual" className="mensajes" role="status" aria-live="polite">
      {mensaje && (
        <p key={mensaje.texto} className={`mensaje ${mensaje.tono}`}>
          {mensaje.tono === 'grave' ? <CircleAlert size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />}
          {mensaje.texto}
        </p>
      )}
    </div>
  );
}
