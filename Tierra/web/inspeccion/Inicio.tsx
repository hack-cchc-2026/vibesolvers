import { AudioLines, CloudOff, Layers, Ruler, Video } from 'lucide-react';
import { useState } from 'react';
import { Marca } from '../compartido/Marca.tsx';
import { esReinspeccion } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import { permitirSonido } from './senales.ts';
import { permitirSensores } from './sensor.ts';

/** Antes de empezar, o al volver a abrir una visita: qué se va a usar y por qué. */
export function Inicio({ alEntrar }: { alEntrar(): void }) {
  const { visita, estado, voz, hacer, mostrar } = useVisita();
  const { inspeccion, unidad, proyecto, cobertura, guia } = estado;
  const [entrando, ponerEntrando] = useState(false);
  const sigue = inspeccion.estado === 'en_curso';
  const reinspeccion = esReinspeccion(estado);
  const recintos = cobertura.porRecinto.filter((r) => r.total > 0).length;

  async function entrar(conversando: boolean) {
    ponerEntrando(true);
    // Estos dos permisos solo se pueden pedir dentro del toque.
    permitirSonido();
    void permitirSensores();
    const clave = sigue ? null : await hacer({ tipo: 'iniciar' });
    if (!sigue && !clave) return ponerEntrando(false);
    alEntrar();
    if (!conversando) return;
    if (!clave || (await visita.subida(clave))) void voz.conectar();
    else mostrar('Sin señal no hay agente. Sigue con la lista; todo se guarda.', 'grave');
  }

  return (
    <main className="inicio">
      <Marca />
      <header>
        <p className="sobre">
          {reinspeccion ? 'Reinspección' : 'Inspección'} · {proyecto.nombre}
        </p>
        <h1>{unidad.nombre}</h1>
        <p className="ayuda">
          {inspeccion.inspector.nombre} ·{' '}
          {sigue
            ? `quedan ${cobertura.pendientes} de ${cobertura.total} puntos`
            : `${cobertura.total} ${
                reinspeccion
                  ? cobertura.total === 1
                    ? 'reparación por comprobar'
                    : 'reparaciones por comprobar'
                  : 'puntos'
              } en ${recintos} ${recintos === 1 ? 'recinto' : 'recintos'}`}
        </p>
      </header>

      <ul className="que-usa">
        {guia.disponible && (
          <li>
            <AudioLines size={22} aria-hidden />
            <div>
              <strong>Un agente de IA te guía por voz.</strong>{' '}
              {reinspeccion
                ? 'Te lleva a cada reparación y anota si quedó bien. Eso lo decides tú.'
                : 'Te dice qué mirar y anota lo que encuentres. Nada queda registrado sin que tú lo aceptes.'}
            </div>
          </li>
        )}
        {reinspeccion && (
          <li>
            <Layers size={22} aria-hidden />
            <div>
              <strong>Comparas con la foto original.</strong> Puedes ponerla encima de la cámara para mirar desde el
              mismo lugar.
            </div>
          </li>
        )}
        <li>
          <Video size={22} aria-hidden />
          <div>
            <strong>Se graba video, sin sonido.</strong> Sirve de respaldo. Evita que aparezcan personas o documentos.
          </div>
        </li>
        <li>
          <Ruler size={22} aria-hidden />
          <div>
            <strong>El celular mide.</strong> Apoyado en un marco o en el piso, dice cuánto está fuera de plomo o de
            nivel.
          </div>
        </li>
        <li>
          <CloudOff size={22} aria-hidden />
          <div>
            <strong>Funciona sin señal.</strong> Sigues con la lista y todo sube solo cuando vuelve.
          </div>
        </li>
      </ul>

      {!guia.disponible && (
        <p className="aviso media">
          <span>El agente no está disponible: {guia.motivo}. La visita se hace con la lista.</span>
        </p>
      )}

      <div className="acciones">
        <button
          type="button"
          className="boton principal ancho"
          disabled={entrando}
          onClick={() => entrar(guia.disponible)}
        >
          {sigue ? 'Seguir la visita' : 'Empezar la visita'}
        </button>
        {guia.disponible && (
          <button type="button" className="boton plano ancho" disabled={entrando} onClick={() => entrar(false)}>
            Sin voz, con la lista
          </button>
        )}
      </div>
    </main>
  );
}
