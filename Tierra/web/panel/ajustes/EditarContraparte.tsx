import { type FormEvent, useState } from 'react';
import { conMayuscula, NOMBRE_CANAL, NOMBRE_PARTIDA, PARTIDAS } from '../../../src/dominio/nombres.ts';
import type { Contraparte, NombreCanal } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

const NUEVA: Omit<Contraparte, 'id'> = {
  nombre: '',
  contacto: '',
  partidas: [],
  canalPreferido: 'correo',
  correo: null,
  whatsapp: null,
};

export function EditarContraparte({ contraparte, alCerrar }: { contraparte: Contraparte | null; alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  const [datos, poner] = useState<Omit<Contraparte, 'id'>>(contraparte ?? NUEVA);
  const cambiar = (cambios: Partial<typeof datos>) => poner({ ...datos, ...cambios });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const { nombre, contacto, partidas, canalPreferido, correo, whatsapp } = datos;
    const cuerpo = { nombre, contacto, partidas, canalPreferido, correo: correo || null, whatsapp: whatsapp || null };
    const r = contraparte
      ? await hacer('PUT', `/contrapartes/${contraparte.id}`, cuerpo, 'Guardado')
      : await hacer('POST', '/contrapartes', cuerpo, 'Contraparte agregada');
    if (r) alCerrar();
  }

  return (
    <Hoja
      titulo={contraparte ? contraparte.nombre : 'Agregar a quien repara'}
      alCerrar={alCerrar}
      pie={
        <button
          type="submit"
          form="contraparte"
          className="boton principal"
          disabled={ocupado || datos.partidas.length === 0}
        >
          Guardar
        </button>
      }
    >
      <form id="contraparte" className="columna" onSubmit={guardar}>
        <div className="dos">
          <label className="campo">
            <span>Empresa</span>
            <input required maxLength={80} value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
          </label>
          <label className="campo">
            <span>Con quién se habla</span>
            <input
              required
              maxLength={80}
              value={datos.contacto}
              onChange={(e) => cambiar({ contacto: e.target.value })}
            />
          </label>
        </div>
        <div className="dos">
          <label className="campo">
            <span>Correo</span>
            <input
              type="email"
              maxLength={200}
              value={datos.correo ?? ''}
              onChange={(e) => cambiar({ correo: e.target.value })}
            />
          </label>
          <label className="campo">
            <span>WhatsApp</span>
            <input
              type="tel"
              maxLength={40}
              placeholder="+56 9 1234 5678"
              value={datos.whatsapp ?? ''}
              onChange={(e) => cambiar({ whatsapp: e.target.value })}
            />
          </label>
        </div>
        <fieldset className="campo sin-borde">
          <span>Por dónde se le escribe primero</span>
          <div className="opciones">
            {(Object.keys(NOMBRE_CANAL) as NombreCanal[]).map((c) => (
              <label key={c}>
                <input
                  type="radio"
                  name="canal"
                  checked={datos.canalPreferido === c}
                  onChange={() => cambiar({ canalPreferido: c })}
                />
                <span>{conMayuscula(NOMBRE_CANAL[c])}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="campo sin-borde">
          <span>Qué repara</span>
          <div className="casillas">
            {PARTIDAS.map((p) => (
              <label key={p} className="casilla">
                <input
                  type="checkbox"
                  checked={datos.partidas.includes(p)}
                  onChange={(e) =>
                    cambiar({
                      partidas: e.target.checked ? [...datos.partidas, p] : datos.partidas.filter((x) => x !== p),
                    })
                  }
                />
                <span>{NOMBRE_PARTIDA[p]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Hoja>
  );
}
