import { type FormEvent, useState } from 'react';
import { NOMBRE_ROL } from '../../../src/dominio/nombres.ts';
import type { Persona } from '../../../src/dominio/tipos.ts';
import { Hoja } from '../../compartido/Hoja.tsx';
import { useHacer } from '../datos.ts';

const ROLES: Record<Persona['rol'], string> = {
  administrador: 'Configura el proyecto y hace todo lo demás',
  responsable: 'Revisa, aprueba y decide la entrega',
  inspector: 'Solo hace las visitas que le asignen',
  auditor: 'Mira todo, no cambia nada',
};

export function EditarPersona({ persona, alCerrar }: { persona: Persona | null; alCerrar(): void }) {
  const { hacer, ocupado } = useHacer();
  const [datos, poner] = useState<Omit<Persona, 'id'>>(persona ?? { nombre: '', correo: '', rol: 'responsable' });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const { nombre, correo, rol } = datos;
    const r = persona
      ? await hacer('PUT', `/personas/${persona.id}`, { nombre, correo, rol }, 'Guardado')
      : await hacer('POST', '/personas', { nombre, correo, rol }, `${nombre} ya puede entrar con su correo`);
    if (r) alCerrar();
  }

  async function quitar() {
    if (await hacer('DELETE', `/personas/${persona!.id}`, undefined, `${persona!.nombre} ya no tiene acceso`)) alCerrar();
  }

  return (
    <Hoja
      titulo={persona ? persona.nombre : 'Agregar a alguien'}
      alCerrar={alCerrar}
      pie={
        <>
          {persona && (
            <button type="button" className="boton peligro" disabled={ocupado} onClick={quitar}>
              Quitar del proyecto
            </button>
          )}
          <button type="submit" form="persona" className="boton principal" disabled={ocupado}>
            Guardar
          </button>
        </>
      }
    >
      <form id="persona" className="columna" onSubmit={guardar}>
        <label className="campo">
          <span>Nombre</span>
          <input
            required
            maxLength={80}
            value={datos.nombre}
            onChange={(e) => poner({ ...datos, nombre: e.target.value })}
          />
        </label>
        <label className="campo">
          <span>Correo</span>
          <input
            type="email"
            required
            maxLength={200}
            value={datos.correo}
            onChange={(e) => poner({ ...datos, correo: e.target.value })}
          />
        </label>
        <label className="campo">
          <span>Rol</span>
          <select value={datos.rol} onChange={(e) => poner({ ...datos, rol: e.target.value as Persona['rol'] })}>
            {Object.keys(ROLES).map((r) => (
              <option key={r} value={r}>
                {NOMBRE_ROL[r as Persona['rol']]}
              </option>
            ))}
          </select>
          <small>{ROLES[datos.rol]}.</small>
        </label>
      </form>
    </Hoja>
  );
}
