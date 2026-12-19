import { X } from 'lucide-react';
import { useState } from 'react';
import type { VistaHallazgo } from '../../src/casos/unidades.ts';
import { ORDEN_SEVERIDAD } from '../../src/dominio/hallazgos.ts';
import { NOMBRE_ESTADO, NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../src/dominio/nombres.ts';
import { nombreDe, useExpediente } from './contexto.ts';

const CAMPOS = ['recinto', 'partida', 'contraparte', 'severidad', 'estado'] as const;
type Campo = (typeof CAMPOS)[number];
export type Filtro = Partial<Record<Campo, string>>;

const TITULO: Record<Campo, string> = {
  recinto: 'Recinto',
  partida: 'Partida',
  contraparte: 'Quién repara',
  severidad: 'Severidad',
  estado: 'Estado',
};

/** Deja a la vista solo los hallazgos que calzan. Los descartados salen si se los pide. */
export function useFiltro(hallazgos: VistaHallazgo[]) {
  const [filtro, filtrar] = useState<Filtro>({});
  const visibles = hallazgos.filter(
    (h) =>
      (h.estado !== 'descartado' || filtro.estado === 'descartado') &&
      CAMPOS.every((c) => filtro[c] === undefined || (h[c] ?? '') === filtro[c]),
  );
  return { filtro, filtrar, visibles };
}

interface Props {
  hallazgos: VistaHallazgo[];
  filtro: Filtro;
  filtrar(f: Filtro): void;
}

export function Filtros({ hallazgos, filtro, filtrar }: Props) {
  const { planta, contrapartes } = useExpediente();
  const nombrar: Record<Campo, (valor: string) => string> = {
    recinto: (v) => nombreDe(planta.recintos, v) ?? v,
    partida: (v) => NOMBRE_PARTIDA[v as keyof typeof NOMBRE_PARTIDA],
    contraparte: (v) => nombreDe(contrapartes, v) ?? 'Sin definir',
    severidad: (v) => NOMBRE_SEVERIDAD[v as keyof typeof NOMBRE_SEVERIDAD],
    estado: (v) => NOMBRE_ESTADO[v as keyof typeof NOMBRE_ESTADO],
  };
  return (
    <div className="filtros" role="group" aria-label="Filtrar hallazgos">
      {CAMPOS.map((campo) => {
        const valores = [...new Set(hallazgos.map((h) => h[campo] ?? ''))];
        // Con un solo valor no hay nada que elegir.
        if (valores.length < 2) return null;
        valores.sort((a, b) =>
          campo === 'severidad'
            ? ORDEN_SEVERIDAD[a as keyof typeof ORDEN_SEVERIDAD] - ORDEN_SEVERIDAD[b as keyof typeof ORDEN_SEVERIDAD]
            : nombrar[campo](a).localeCompare(nombrar[campo](b), 'es'),
        );
        return (
          <select
            key={campo}
            aria-label={TITULO[campo]}
            className={filtro[campo] === undefined ? '' : 'puesto'}
            value={filtro[campo] === undefined ? '*' : filtro[campo]}
            onChange={(e) => {
              const { [campo]: _, ...resto } = filtro;
              filtrar(e.target.value === '*' ? resto : { ...resto, [campo]: e.target.value });
            }}
          >
            <option value="*">{TITULO[campo]}</option>
            {valores.map((v) => (
              <option key={v} value={v}>
                {nombrar[campo](v)}
              </option>
            ))}
          </select>
        );
      })}
      {Object.keys(filtro).length > 0 && (
        <button type="button" className="boton plano chico" onClick={() => filtrar({})}>
          <X size={15} aria-hidden /> Quitar
        </button>
      )}
    </div>
  );
}
