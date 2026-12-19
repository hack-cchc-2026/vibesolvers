import { Navigation } from 'lucide-react';
import { useState } from 'react';
import { Hoja } from '../compartido/Hoja.tsx';
import { Planta } from '../compartido/Planta.tsx';
import { esReinspeccion, nombreRecinto, pinesDe, verPunto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

/** Dónde estoy, qué falta y qué se ha encontrado, sobre la planta. */
export function HojaPlanta({ abrir, alCerrar }: { abrir(que: Abierto): void; alCerrar(): void }) {
  const { estado, hacer } = useVisita();
  const { planta, inspeccion, cobertura, hallazgos } = estado;
  const enReparacion = esReinspeccion(estado);
  const [recinto, ponerRecinto] = useState(inspeccion.recintoActual);
  const actual = verPunto(estado, inspeccion.puntoActual);
  const datos = cobertura.porRecinto.find((r) => r.recinto === recinto);
  return (
    <Hoja titulo="Planta" alCerrar={alCerrar}>
      <div className="columna">
        <Planta
          planta={planta}
          pines={pinesDe(estado)}
          alElegir={(id) => abrir({ que: hallazgos.some((h) => h.id === id) ? 'ficha' : 'comparar', hallazgo: id })}
          recintoActual={recinto}
          revisados={new Set(cobertura.porRecinto.filter((r) => r.revisado).map((r) => r.recinto))}
          alTocarRecinto={ponerRecinto}
          aqui={actual?.plan ?? null}
        />
        {datos && (
          <div className="pie-planta">
            <div>
              <strong>{nombreRecinto(estado, datos.recinto)}</strong>
              <small>
                {datos.pendientes === 0 ? 'Revisado' : `Faltan ${datos.pendientes} de ${datos.total}`}
                {datos.hallazgos > 0 && ` · ${datos.hallazgos} ${enReparacion ? 'sin quedar bien' : 'con hallazgo'}`}
              </small>
            </div>
            {datos.recinto !== inspeccion.recintoActual && (
              <button
                type="button"
                className="boton principal"
                onClick={async () => {
                  const op = { tipo: 'ir_a', recinto: datos.recinto, puntoPlan: null } as const;
                  if (await hacer(op, '(marcado en la pantalla)')) alCerrar();
                }}
              >
                <Navigation size={18} aria-hidden /> Ir ahí
              </button>
            )}
          </div>
        )}
      </div>
    </Hoja>
  );
}
