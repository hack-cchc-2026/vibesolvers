import { Keyboard, Mic, MicOff, Send } from 'lucide-react';
import { useRef, useState } from 'react';
import { Hoja } from '../compartido/Hoja.tsx';
import { useVisita } from './contexto.ts';

/** Un toque más corto que esto deja el micrófono abierto; uno más largo es «apretar para hablar». */
const TOQUE = 350;

/**
 * El botón para hablar. Apretado, escucha mientras dure; con un toque queda en manos libres. Sin
 * micrófono sirve para escribir, y sin agente dice por qué no está.
 */
export function Hablar() {
  const { voz, vozVista, estado } = useVisita();
  const { medio, estado: fase, oyendo, manosLibres } = vozVista;
  const [escribiendo, ponerEscribiendo] = useState(false);
  const bajo = useRef<number | null>(null);

  if (!estado.guia.disponible) {
    return (
      <div className="hablar apagado">
        <button type="button" disabled aria-label="El agente no está disponible">
          <MicOff size={28} aria-hidden />
        </button>
        <small>Sin agente</small>
      </div>
    );
  }

  const apagada = fase === 'apagada';
  const soloTexto = medio === 'texto';

  function bajar() {
    if (apagada || soloTexto || fase === 'conectando') return;
    bajo.current = performance.now();
    if (!manosLibres) voz.microfono(true);
  }

  function soltar() {
    const desde = bajo.current;
    bajo.current = null;
    if (desde === null) return;
    if (manosLibres) voz.manosLibres(false);
    else if (performance.now() - desde < TOQUE) voz.manosLibres(true);
    else voz.microfono(false);
  }

  function tocar() {
    if (apagada) void voz.conectar();
    else if (soloTexto) ponerEscribiendo(true);
  }

  const texto = apagada
    ? 'Toca para hablar con el agente'
    : fase === 'conectando'
      ? 'Conectando…'
      : soloTexto
        ? 'Toca para escribir'
        : manosLibres
          ? 'Te escucho · toca para cerrar'
          : oyendo
            ? 'Te escucho…'
            : 'Mantén apretado para hablar';

  return (
    <div className={`hablar ${fase}${oyendo ? ' oyendo' : ''}`}>
      <button
        type="button"
        aria-label={texto}
        aria-pressed={oyendo}
        onClick={tocar}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          bajar();
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onKeyDown={(e) => {
          if (e.key === ' ' && !e.repeat) bajar();
        }}
        onKeyUp={(e) => {
          if (e.key === ' ') soltar();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {soloTexto ? <Keyboard size={28} aria-hidden /> : <Mic size={28} aria-hidden />}
      </button>
      <small>{texto}</small>
      {!apagada && !soloTexto && (
        <button type="button" className="escribir" aria-label="Escribir al agente" onClick={() => ponerEscribiendo(true)}>
          <Keyboard size={17} aria-hidden />
        </button>
      )}
      {escribiendo && <Escribir alCerrar={() => ponerEscribiendo(false)} />}
    </div>
  );
}

function Escribir({ alCerrar }: { alCerrar(): void }) {
  const { voz } = useVisita();
  const [texto, ponerTexto] = useState('');
  return (
    <Hoja titulo="Escribir al agente" alCerrar={alCerrar}>
      <form
        className="columna"
        onSubmit={(e) => {
          e.preventDefault();
          if (!texto.trim()) return;
          voz.escribir(texto.trim());
          alCerrar();
        }}
      >
        <div className="campo">
          <textarea
            autoFocus
            aria-label="Mensaje"
            placeholder="Por ejemplo: la puerta cierra bien, sigamos"
            value={texto}
            maxLength={1000}
            onChange={(e) => ponerTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form!.requestSubmit();
              }
            }}
          />
        </div>
        <button type="submit" className="boton principal" disabled={!texto.trim()}>
          <Send size={18} aria-hidden /> Enviar
        </button>
      </form>
    </Hoja>
  );
}
