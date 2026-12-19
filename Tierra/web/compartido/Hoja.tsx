import { X } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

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
  // Lo de adentro se monta con la hoja ya abierta: mientras está cerrada, ningún campo recibe el foco.
  const [abierta, ponerAbierta] = useState(false);
  useLayoutEffect(() => {
    const d = dialogo.current!;
    if (!d.open) d.showModal();
    ponerAbierta(true);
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
      <div className="cuerpo">{abierta && children}</div>
      {pie && <footer>{pie}</footer>}
    </dialog>
  );
}
