import { Navigation } from 'lucide-react';
import { useState } from 'react';
import { Hoja } from '../compartido/Hoja.tsx';
import { type Pin, Planta } from '../compartido/Planta.tsx';
import { nombreRecinto, useVisita, verPunto } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

/** Dónde estoy, qué falta y qué se ha encontrado, sobre la planta. */
export function HojaPlanta({ abrir, alCerrar }: { abrir(que: Abierto): void; alCerrar(): void }) {
  const { estado, hacer } = useVisita();
  const { planta, inspeccion, cobertura, hallazgos } = estado;
  const [recinto, ponerRecinto] = useState(inspeccion.recintoActual);
  const actual = verPunto(estado, inspeccion.puntoActual);
  const datos = cobertura.porRecinto.find((r) => r.recinto === recinto);
  const pines = hallazgos
    .filter((h) => h.estado !== 'descartado')
    .map<Pin>((h, i) => ({ id: h.id, x: h.x, y: h.y, marca: i + 1, tono: h.severidad, titulo: `${i + 1}: ${h.titulo}` }));
  return (
    <Hoja titulo="Planta" alCerrar={alCerrar}>
      <div className="columna">
        <Planta
          planta={planta}
          pines={pines}
          alElegir={(id) => abrir({ que: 'ficha', hallazgo: id })}
          recintoActual={recinto}
          revisados={new Set(cobertura.porRecinto.filter((r) => r.pendientes === 0 && r.total > 0).map((r) => r.recinto))}
          alTocarRecinto={ponerRecinto}
          aqui={actual?.plan ?? null}
        />
        {datos && (
          <div className="pie-planta">
            <div>
              <strong>{nombreRecinto(estado, datos.recinto)}</strong>
              <small>
                {datos.pendientes === 0 ? 'Revisado' : `Faltan ${datos.pendientes} de ${datos.total}`}
                {datos.hallazgos > 0 && ` · ${datos.hallazgos} con hallazgo`}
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
