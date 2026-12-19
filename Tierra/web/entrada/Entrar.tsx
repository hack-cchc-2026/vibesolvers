import { type FormEvent, useState } from 'react';
import { navigate } from 'wouter/use-browser-location';
import { ErrorApi, pedir } from '../compartido/api.ts';
import { Marca } from '../compartido/Marca.tsx';

/** El código del enlace viaja después del «#»: así no llega a ningún registro de servidor. */
const codigoDelEnlace = () => decodeURIComponent(window.location.hash.slice(1));

const mensajeDe = (e: unknown) => (e instanceof ErrorApi ? e.message : 'Algo falló. Inténtalo de nuevo.');

/** Entrar con el correo. El enlace recibido pide un toque: los correos abren los enlaces por su cuenta. */
export function Entrar() {
  const [codigo, ponerCodigo] = useState(codigoDelEnlace);
  return codigo ? (
    <Confirmar
      codigo={codigo}
      alPedirOtro={() => {
        navigate('/entrar', { replace: true });
        ponerCodigo('');
      }}
    />
  ) : (
    <PedirEnlace />
  );
}

function Confirmar({ codigo, alPedirOtro }: { codigo: string; alPedirOtro(): void }) {
  const [problema, ponerProblema] = useState<string | null>(null);
  const [entrando, ponerEntrando] = useState(false);

  async function entrar() {
    ponerEntrando(true);
    try {
      await pedir('/entrar/confirmar', { datos: { codigo } });
      navigate('/', { replace: true });
    } catch (e) {
      ponerProblema(mensajeDe(e));
      ponerEntrando(false);
    }
  }

  return (
    <main className="entrada">
      <Marca />
      <h1>{problema ? 'No se pudo entrar' : 'Ya casi estás'}</h1>
      {problema ? (
        <>
          <p role="alert">{problema}</p>
          <button type="button" className="boton principal" onClick={alPedirOtro}>
            Pedir otro enlace
          </button>
        </>
      ) : (
        <button type="button" className="boton principal" disabled={entrando} onClick={entrar}>
          Entrar a Tierra
        </button>
      )}
    </main>
  );
}

function PedirEnlace() {
  const [correo, ponerCorreo] = useState('');
  const [enviando, ponerEnviando] = useState(false);
  const [problema, ponerProblema] = useState<string | null>(null);
  const [enviado, ponerEnviado] = useState<{ enlace?: string } | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    ponerEnviando(true);
    ponerProblema(null);
    try {
      ponerEnviado(await pedir<{ enlace?: string }>('/entrar', { datos: { correo } }));
    } catch (error) {
      ponerProblema(mensajeDe(error));
    } finally {
      ponerEnviando(false);
    }
  }

  if (enviado) {
    return (
      <main className="entrada">
        <Marca />
        <h1>Revisa tu correo</h1>
        <p>
          Si {correo} tiene acceso, en un momento le llega un enlace para entrar. Sirve una vez y vence en 15 minutos.
        </p>
        {enviado.enlace && (
          <p className="aviso">
            <span>
              Modo local: <a href={enviado.enlace}>abrir el enlace</a>
            </span>
          </p>
        )}
        <button type="button" className="boton" onClick={() => ponerEnviado(null)}>
          Usar otro correo
        </button>
      </main>
    );
  }
  return (
    <main className="entrada">
      <Marca />
      <form onSubmit={enviar}>
        <h1>Entrar</h1>
        <label className="campo">
          <span>Tu correo</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={correo}
            onChange={(e) => ponerCorreo(e.target.value.trim())}
          />
          <small>Te enviamos un enlace. No hay contraseña.</small>
        </label>
        {problema && (
          <p className="aviso grave" role="alert">
            <span>{problema}</span>
          </p>
        )}
        <button type="submit" className="boton principal" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar el enlace'}
        </button>
      </form>
    </main>
  );
}

/** El enlace que recibe un inspector para una sola visita. No necesita cuenta. */
export function Invitacion() {
  const [codigo] = useState(codigoDelEnlace);
  const [problema, ponerProblema] = useState<string | null>(
    codigo ? null : 'El enlace está incompleto. Ábrelo de nuevo desde el mensaje que recibiste.',
  );
  const [abriendo, ponerAbriendo] = useState(false);

  async function abrir() {
    ponerAbriendo(true);
    try {
      const enlace = await pedir<{ proyecto: string; inspeccion: string }>('/celular', { datos: { codigo } });
      navigate(`/p/${enlace.proyecto}/visita/${enlace.inspeccion}`, { replace: true });
    } catch (e) {
      ponerProblema(mensajeDe(e));
    }
  }

  return (
    <main className="entrada">
      <Marca />
      <h1>{problema ? 'No se pudo abrir la inspección' : 'Tienes una inspección'}</h1>
      {problema ? (
        <p role="alert">{problema}</p>
      ) : (
        <>
          <p>Este enlace abre una sola visita, en este celular.</p>
          <button type="button" className="boton principal" disabled={abriendo} onClick={abrir}>
            Abrir la inspección
          </button>
        </>
      )}
    </main>
  );
}
