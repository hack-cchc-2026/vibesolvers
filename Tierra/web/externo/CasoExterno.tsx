import { ArrowLeft, CalendarCheck, MessageCircleReply } from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import useSWR from 'swr';
import type { VistaExterna } from '../../src/casos/coordinacion/externo.ts';
import type { VistaHallazgo } from '../../src/casos/unidades.ts';
import { cuandoVa } from '../../src/dominio/calendario.ts';
import { lugarEn, NOMBRE_ESTADO } from '../../src/dominio/nombres.ts';
import { diaEnPalabras } from '../../src/dominio/tiempo.ts';
import { type ErrorApi, pedir } from '../compartido/api.ts';
import { Marca } from '../compartido/Marca.tsx';
import { ContextoExpediente, type Expuesto } from '../expediente/contexto.ts';
import { Ficha } from '../expediente/Ficha.tsx';
import { Mapa } from '../expediente/Mapa.tsx';
import './externo.css';

/** El código viaja después del «#»: así no llega a ningún registro de servidor. */
const codigoDelEnlace = () => decodeURIComponent(window.location.hash.slice(1));

/** Abrir otro enlace en la misma pestaña solo cambia lo que va después del «#»: la página no se recarga. */
function useCodigo(): string {
  return useSyncExternalStore((alCambiar) => {
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, codigoDelEnlace);
}

/** El punto abierto queda en el historial: en el celular se vuelve a la lista con el botón de atrás. */
function usePunto(): [string | null, abrir: (id: string) => void] {
  const [punto, ponerPunto] = useState<string | null>(() => window.history.state?.punto ?? null);
  useEffect(() => {
    const alVolver = (e: PopStateEvent) => ponerPunto(e.state?.punto ?? null);
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);
  return [
    punto,
    (id) => {
      window.history.pushState({ punto: id }, '');
      ponerPunto(id);
      window.scrollTo(0, 0);
    },
  ];
}

/** Lo que abre una empresa con el enlace de sus mensajes: sus puntos, con las fotos y las mediciones. */
export default function CasoExterno() {
  const codigo = useCodigo();
  const { data, error } = useSWR<VistaExterna, ErrorApi>(codigo && `/c/${codigo}/caso`, pedir);
  if (!codigo || error) {
    return (
      <main className="entrada">
        <Marca />
        <h1>No se pudo abrir</h1>
        <p role="alert">
          {error ? `${error.message}.` : 'El enlace está incompleto. Ábrelo de nuevo desde el mensaje que recibiste.'}
        </p>
      </main>
    );
  }
  return data ? <Abierto key={codigo} caso={data} codigo={codigo} /> : null;
}

function Abierto({ caso: c, codigo }: { caso: VistaExterna; codigo: string }) {
  const [elegido, abrir] = usePunto();
  const expuesto = useMemo((): Expuesto => {
    const base = `/api/c/${codigo}/caso`;
    return {
      ...c,
      // La clave empieza con el proyecto, que el servidor ya sabe por el código.
      archivo: (clave) => `${base}/archivos/${clave.split('/').slice(1).join('/')}`,
      adjunto: (ref) => `${base}/adjuntos/${ref}`,
    };
  }, [c, codigo]);
  const hallazgo = c.hallazgos.find((h) => h.id === elegido);

  return (
    <ContextoExpediente value={expuesto}>
      <main className="externo">
        <header>
          <Marca />
          <div>
            <h1>
              {c.unidad.nombre}, {c.proyecto.nombre}
            </h1>
            <p>
              {c.hallazgos.length === 1 ? 'Un punto' : `${c.hallazgos.length} puntos`} a cargo de{' '}
              <strong>{c.contraparte}</strong>
              {c.unidad.entregaEl && `. La vivienda se entrega el ${diaEnPalabras(c.unidad.entregaEl)}`}.
            </p>
          </div>
        </header>
        {hallazgo ? (
          <section className="tarjeta">
            <button type="button" className="boton plano chico" onClick={() => window.history.back()}>
              <ArrowLeft size={16} aria-hidden /> Todos los puntos
            </button>
            <Ficha key={hallazgo.id} hallazgo={hallazgo} conCosto={c.conCostos} />
          </section>
        ) : (
          <>
            <section className="tarjeta plano">
              <Mapa planta={c.planta} hallazgos={c.hallazgos} elegido={null} alElegir={abrir} />
            </section>
            {c.hallazgos.length === 0 && <p className="vacio">Ya no queda ningún punto a cargo de ustedes.</p>}
            <ul className="puntos">
              {c.hallazgos.map((h) => (
                <Punto key={h.id} hallazgo={h} lugar={lugarEn(c.planta, h)} alAbrir={() => abrir(h.id)} />
              ))}
            </ul>
          </>
        )}
        <p className="aviso">
          <MessageCircleReply size={18} aria-hidden />
          <span>
            Para dar una fecha, preguntar algo o mandar una foto, respondan el mensaje que les llegó de{' '}
            {c.proyecto.organizacion}. Caso <span className="dato">{c.codigo}</span>.
          </span>
        </p>
      </main>
    </ContextoExpediente>
  );
}

interface PropsPunto {
  hallazgo: VistaHallazgo;
  lugar: string;
  alAbrir(): void;
}

function Punto({ hallazgo: h, lugar, alAbrir }: PropsPunto) {
  return (
    <li>
      <button type="button" className={`tarjeta ${h.estado === 'cerrado' ? 'bien' : h.severidad}`} onClick={alAbrir}>
        <span className="numero-pin">{h.numero}</span>
        <span>
          <strong>{h.titulo}</strong>
          <small>{lugar}</small>
          {h.compromiso ? (
            <small className="cuando">
              <CalendarCheck size={15} aria-hidden /> {cuandoVa(h.compromiso)}
            </small>
          ) : (
            <small>{h.estado === 'enviado' ? 'Falta que digan qué día van' : NOMBRE_ESTADO[h.estado]}</small>
          )}
        </span>
      </button>
    </li>
  );
}
