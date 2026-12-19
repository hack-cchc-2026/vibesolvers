import { Check, Clock, PenLine, X } from 'lucide-react';
import type { Resultado } from '../../../src/casos/traza.ts';
import type { Decision } from '../../../src/dominio/tipos.ts';

/** En qué quedó lo que propuso un agente. */
export const RESULTADOS = [
  { id: 'confirmado', nombre: 'Se aceptó', tono: 'bien', Icono: Check },
  { id: 'corregido', nombre: 'Se corrigió', tono: 'leve', Icono: PenLine },
  { id: 'descartado', nombre: 'Se descartó', tono: 'grave', Icono: X },
  { id: 'pendiente', nombre: 'Por confirmar', tono: '', Icono: Clock },
] as const satisfies { id: Resultado; nombre: string; tono: string; Icono: typeof Check }[];

export function EtiquetaResultado({ resultado }: { resultado: Resultado | null }) {
  const r = RESULTADOS.find((x) => x.id === resultado);
  if (!r) return null;
  return (
    <span className={`etiqueta ${r.tono}`}>
      <r.Icono size={13} aria-hidden /> {r.nombre}
    </span>
  );
}

export const EtiquetaConfianza = ({ confianza }: { confianza: Decision['confianza'] }) =>
  confianza && <span className="etiqueta">Confianza {confianza}</span>;

const FIN: Partial<Record<Decision['fin'], string>> = {
  en_curso: 'Sin terminar',
  limite: 'Llegó al límite',
  error: 'Falló',
  negativa: 'El modelo no quiso responder',
};

/** Solo si no terminó bien. */
export const EtiquetaFin = ({ fin }: { fin: Decision['fin'] }) =>
  FIN[fin] ? <span className="etiqueta grave">{FIN[fin]}</span> : null;
