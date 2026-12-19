import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

interface Props {
  titulo: ReactNode;
  alCerrar(): void;
  children: ReactNode;
  /** Botones que quedan siempre a la vista. */
  pie?: ReactNode;
  ancha?: boolean;
}

/** Una hoja sobre la pantalla. Se monta abierta; quien la usa la quita al cerrarse. */
export function Hoja({ titulo, alCerrar, children, pie, ancha = false }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogo.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialogo}
      className={`hoja${ancha ? ' ancha' : ''}`}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
    >
      <header>
        <h2>{titulo}</h2>
        <button type="button" className="boton plano" onClick={alCerrar} aria-label="Cerrar">
          <X size={22} aria-hidden />
        </button>
      </header>
      <div className="cuerpo">{children}</div>
      {pie && <footer>{pie}</footer>}
    </dialog>
  );
}
