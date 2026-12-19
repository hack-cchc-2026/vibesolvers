import { CreditCard, Eraser, PenLine, X } from 'lucide-react';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { areaRealM2, ordenarEsquinas } from '../../src/dominio/geometria.ts';
import type { Captura, Punto2D } from '../../src/dominio/tipos.ts';
import { puntos } from '../compartido/dibujo.ts';
import { useVisita } from './contexto.ts';

/** Puntos que se guardan de un contorno: los suficientes para que se vea igual. */
const MAXIMO_PUNTOS = 120;

/** La foto a pantalla completa, para dibujar encima el contorno del daño y la tarjeta de referencia. */
export function PanelFoto({ captura: id, alCerrar }: { captura: string; alCerrar(): void }) {
  const { estado, visita, hacer, mostrar } = useVisita();
  const captura = estado.capturas.find((c) => c.id === id || c.id === estado.hechas[id]);
  const [imagen, ponerImagen] = useState<string | null>(null);
  useEffect(() => {
    if (captura) void visita.imagen(captura).then(ponerImagen);
  }, [captura, visita]);

  if (!captura) return null;
  return (
    <Marcador
      captura={captura}
      imagen={imagen}
      alCerrar={alCerrar}
      alGuardar={async (marca, tarjeta) => {
        const hecho = await hacer({ tipo: 'marca', captura: visita.referencia(captura.id), marca, tarjeta });
        if (!hecho) return;
        mostrar('Daño marcado');
        alCerrar();
      }}
    />
  );
}

interface Props {
  captura: Captura;
  imagen: string | null;
  alCerrar(): void;
  alGuardar(marca: Punto2D[] | null, tarjeta: Punto2D[] | null): void;
}

function Marcador({ captura, imagen, alCerrar, alGuardar }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [modo, ponerModo] = useState<'dano' | 'tarjeta'>('dano');
  const [marca, ponerMarca] = useState<Punto2D[]>(captura.marca ?? []);
  const [esquinas, ponerEsquinas] = useState<Punto2D[]>(captura.tarjeta ?? []);
  const dibujando = useRef(false);
  const arrastrando = useRef<number | null>(null);
  const { ancho, alto } = captura;
  const grosor = Math.max(ancho, alto) / 220;

  const donde = (e: PointerEvent): Punto2D => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    const entre = (v: number, tope: number) => Math.round(Math.max(0, Math.min(tope, v)));
    return { x: entre(p.x, ancho), y: entre(p.y, alto) };
  };

  function bajar(e: PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = donde(e);
    if (modo === 'dano') {
      dibujando.current = true;
      ponerMarca([p]);
      return;
    }
    const cerca = esquinas.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < grosor * 9);
    if (cerca >= 0) arrastrando.current = cerca;
    else if (esquinas.length < 4) ponerEsquinas([...esquinas, p]);
  }

  function mover(e: PointerEvent) {
    const p = donde(e);
    if (dibujando.current) {
      ponerMarca((m) => (Math.hypot(m.at(-1)!.x - p.x, m.at(-1)!.y - p.y) < grosor * 2 ? m : [...m, p]));
    } else if (arrastrando.current !== null) {
      const cual = arrastrando.current;
      ponerEsquinas((todas) => todas.map((q, i) => (i === cual ? p : q)));
    }
  }

  function soltar() {
    dibujando.current = false;
    arrastrando.current = null;
  }

  const cada = Math.ceil(marca.length / MAXIMO_PUNTOS);
  const contorno = marca.length >= 3 ? marca.filter((_, i) => i % cada === 0) : null;
  const tarjeta = esquinas.length === 4 ? ordenarEsquinas(esquinas) : null;
  const area = contorno && tarjeta ? areaRealM2(contorno, tarjeta) : null;

  return (
    <section className="foto" role="dialog" aria-modal="true" aria-label="Marcar el daño en la foto">
      <header>
        <div className="opciones" role="radiogroup" aria-label="Qué se marca">
          <button type="button" role="radio" aria-checked={modo === 'dano'} onClick={() => ponerModo('dano')}>
            <PenLine size={17} aria-hidden /> Daño
          </button>
          <button type="button" role="radio" aria-checked={modo === 'tarjeta'} onClick={() => ponerModo('tarjeta')}>
            <CreditCard size={17} aria-hidden /> Tarjeta
          </button>
        </div>
        <button type="button" className="redondo" aria-label="Cerrar" onClick={alCerrar}>
          <X size={20} aria-hidden />
        </button>
      </header>
      <svg
        ref={svg}
        viewBox={`0 0 ${ancho} ${alto}`}
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        {imagen && <image href={imagen} width={ancho} height={alto} />}
        {marca.length > 1 && <polygon points={puntos(marca)} className="dano" strokeWidth={grosor} />}
        {tarjeta && <polygon points={puntos(tarjeta)} className="referencia" strokeWidth={grosor * 0.8} />}
        {esquinas.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={grosor * 3} className="esquina" strokeWidth={grosor} />
        ))}
      </svg>
      <footer>
        <p>
          {modo === 'dano'
            ? marca.length > 2
              ? 'Si no quedó bien, dibuja de nuevo.'
              : 'Rodea el daño con el dedo.'
            : esquinas.length < 4
              ? `Pon una tarjeta junto al daño, sácale la foto y toca sus cuatro esquinas (${esquinas.length} de 4).`
              : 'Arrastra las esquinas para ajustarlas.'}
          {area !== null && (
            <strong className="dato"> {area.toLocaleString('es-CL', { maximumFractionDigits: 3 })} m²</strong>
          )}
        </p>
        <div className="botones">
          <button
            type="button"
            className="boton"
            disabled={modo === 'dano' ? marca.length === 0 : esquinas.length === 0}
            onClick={() => (modo === 'dano' ? ponerMarca([]) : ponerEsquinas([]))}
          >
            <Eraser size={18} aria-hidden /> Borrar
          </button>
          <button
            type="button"
            className="boton principal"
            disabled={!contorno}
            onClick={() => alGuardar(contorno, tarjeta)}
          >
            Guardar
          </button>
        </div>
      </footer>
    </section>
  );
}
