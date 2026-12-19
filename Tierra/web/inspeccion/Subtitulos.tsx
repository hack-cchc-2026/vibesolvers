import { useVisita } from './contexto.ts';

/** Lo que se dijo, en texto: en una obra con ruido a veces es la única forma de seguir la conversación. */
export function Subtitulos() {
  const { estado, vozVista } = useVisita();
  const { agente, persona, problema, estado: voz } = vozVista;
  const ultimo = agente || (estado.turnos.findLast((t) => t.quien === 'agente')?.texto ?? '');
  const habla = voz !== 'apagada' && persona;
  if (!habla && !ultimo && !problema) return null;
  return (
    <div className="subtitulos">
      {habla && <p className="persona">{persona}</p>}
      {voz === 'pensando' ? (
        <p className="agente pensando" aria-label="El agente está pensando">
          <i />
          <i />
          <i />
        </p>
      ) : (
        ultimo && (
          <p className="agente" aria-live="polite">
            {ultimo}
          </p>
        )
      )}
      {problema && <p className="problema">{problema}</p>}
    </div>
  );
}
