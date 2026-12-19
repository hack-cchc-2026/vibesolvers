import { ChevronRight } from 'lucide-react';
import useSWR from 'swr';
import { Link } from 'wouter';
import type { Inspeccion } from '../../src/dominio/tipos.ts';
import { pedir } from '../compartido/api.ts';
import { Marca } from '../compartido/Marca.tsx';

const ESTADO: Record<Inspeccion['estado'], string> = {
  programada: 'Por hacer',
  en_curso: 'En curso',
  cerrada: 'Cerrada',
  consolidada: 'Cerrada',
};

/** Las visitas que le tocan a quien entró. */
export function MisInspecciones({ proyecto }: { proyecto: string }) {
  const { data, error } = useSWR<Inspeccion[], Error>(`/p/${proyecto}/mis-inspecciones`, pedir);
  return (
    <main className="entrada">
      <Marca />
      <h1>Mis inspecciones</h1>
      {error && <p role="alert">{error.message}</p>}
      {data?.length === 0 && <p>No tienes inspecciones asignadas.</p>}
      {data?.map((i) => (
        <Link key={i.id} href={`/p/${proyecto}/visita/${i.id}`} className="boton entre">
          <span>
            <strong>{i.unidad}</strong>
            <small>{ESTADO[i.estado]}</small>
          </span>
          <ChevronRight size={20} aria-hidden />
        </Link>
      ))}
    </main>
  );
}
