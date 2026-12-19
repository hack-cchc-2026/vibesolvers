import { ChevronRight, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Redirect } from 'wouter';
import { navigate } from 'wouter/use-browser-location';
import { NOMBRE_ROL } from '../../src/dominio/nombres.ts';
import type { Rol } from '../../src/dominio/tipos.ts';
import { pedir } from '../compartido/api.ts';
import { Marca } from '../compartido/Marca.tsx';

export interface Yo {
  correo: string | null;
  proyectos: { proyecto: string; nombre: string; organizacion: string; quien: string; rol: Rol }[];
  celular: { proyecto: string; inspeccion: string } | null;
}

export async function salir(): Promise<void> {
  await pedir('/salir', { metodo: 'POST' }).catch(() => null);
  navigate('/entrar');
}

/** Lleva a cada persona a lo suyo: su proyecto, la visita de su enlace, o la puerta de entrada. */
export function Portada() {
  const [yo, ponerYo] = useState<Yo | null>(null);
  const [problema, ponerProblema] = useState<string | null>(null);
  useEffect(() => {
    pedir<Yo>('/yo').then(ponerYo, (e: Error) => ponerProblema(e.message));
  }, []);

  if (problema) {
    return (
      <main className="entrada">
        <Marca />
        <h1>No se pudo abrir</h1>
        <p>{problema}.</p>
        <button type="button" className="boton principal" onClick={() => window.location.reload()}>
          Intentar de nuevo
        </button>
      </main>
    );
  }
  if (!yo) return null;
  if (!yo.correo) {
    const { celular } = yo;
    return <Redirect to={celular ? `/p/${celular.proyecto}/visita/${celular.inspeccion}` : '/entrar'} replace />;
  }
  if (yo.proyectos.length === 1) return <Redirect to={`/p/${yo.proyectos[0]!.proyecto}`} replace />;
  return (
    <main className="entrada">
      <Marca />
      <h1>{yo.proyectos.length > 0 ? 'Tus proyectos' : 'Todavía no tienes un proyecto'}</h1>
      {yo.proyectos.length === 0 && <p>Pide a quien administra el proyecto que agregue {yo.correo}.</p>}
      {yo.proyectos.map((p) => (
        <Link key={p.proyecto} href={`/p/${p.proyecto}`} className="boton entre">
          <span>
            <strong>{p.nombre}</strong>
            <small>{NOMBRE_ROL[p.rol]}</small>
          </span>
          <ChevronRight size={20} aria-hidden />
        </Link>
      ))}
      <button type="button" className="boton plano" onClick={salir}>
        <LogOut size={18} aria-hidden /> Salir
      </button>
    </main>
  );
}
