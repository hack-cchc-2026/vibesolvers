import { Maximize, Minus, Plus } from 'lucide-react';
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Elemento, Planta as DatosPlanta, Punto2D, Recinto, Severidad } from '../../src/dominio/tipos.ts';
import { giroHaciaMuro, hojaDe, lugarDelNombre, puntos, separar, vanoDe } from './dibujo.ts';

export interface Pin extends Punto2D {
  id: string;
  /** Lo que se lee dentro del pin. */
  marca: string | number;
  tono: Severidad | 'bien';
  /** Solo el borde: falta que alguien lo confirme. */
  hueco?: boolean;
  /** Para quien no ve el dibujo. */
  titulo: string;
}

interface Props {
  planta: DatosPlanta;
  pines?: Pin[];
  elegido?: string | null;
  alElegir?(id: string): void;
  recintoActual?: string | null;
  revisados?: ReadonlySet<string>;
  alTocarRecinto?(id: string): void;
  /** El punto que se está revisando. */
  aqui?: Punto2D | null;
  /** Con esto, tocar la planta entrega el lugar tocado: sirve para mover un pin. */
  alTocarLugar?(lugar: Punto2D): void;
  acercable?: boolean;
}

const BORDE = 320;
const ACERCAR_MAXIMO = 6;

const CON_DIBUJO = new Set<Elemento['tipo']>([
  'wc',
  'lavamanos',
  'ducha',
  'lavaplatos',
  'mueble',
  'enchufe',
  'extractor',
]);

function Artefacto({ e, recinto }: { e: Elemento; recinto: Recinto }) {
  const w = e.anchoMm ?? 400;
  const dibujo: Partial<Record<Elemento['tipo'], ReactNode>> = {
    wc: (
      <>
        <rect x={-190} y={-300} width={380} height={170} rx={40} />
        <ellipse cx={0} cy={80} rx={175} ry={230} />
      </>
    ),
    lavamanos: (
      <>
        <rect x={-w / 2} y={-220} width={w} height={420} rx={60} />
        <ellipse cx={0} cy={0} rx={w * 0.32} ry={130} />
      </>
    ),
    ducha: (
      <>
        <rect x={-w / 2} y={-w / 2} width={w} height={w} rx={30} />
        <path d={`M${-w / 2} ${-w / 2}L${w / 2} ${w / 2}M${w / 2} ${-w / 2}L${-w / 2} ${w / 2}`} />
        <circle r={60} />
      </>
    ),
    lavaplatos: (
      <>
        <rect x={-w / 2} y={-260} width={w} height={520} rx={30} />
        <rect x={-w * 0.38} y={-170} width={w * 0.5} height={340} rx={60} />
        <path d={`M${w * 0.22} -150V150M${w * 0.32} -150V150`} />
      </>
    ),
    mueble: <rect x={-w / 2} y={-260} width={w} height={520} rx={20} />,
    enchufe: (
      <>
        <path d="M-95 0A95 95 0 0 0 95 0Z" />
        <path d="M0 95V190M-95 0H95" />
      </>
    ),
    extractor: (
      <>
        <rect x={-130} y={-130} width={260} height={260} rx={30} />
        <path d="M-75 -75L75 75M75 -75L-75 75" />
      </>
    ),
  };
  const forma = dibujo[e.tipo];
  return forma ? <g transform={`translate(${e.x} ${e.y}) rotate(${giroHaciaMuro(e, recinto)})`}>{forma}</g> : null;
}

/** La planta de la vivienda, con sus muros, puertas, artefactos y pines. */
export function Planta(props: Props) {
  const { planta, pines = [], elegido, alElegir, recintoActual, revisados, aqui, acercable = false } = props;
  const { alTocarRecinto, alTocarLugar } = props;
  const svg = useRef<SVGSVGElement>(null);
  const total = { x: -BORDE, y: -BORDE, w: planta.anchoMm + 2 * BORDE, h: planta.altoMm + 2 * BORDE };
  const [vista, ponerVista] = useState(total);
  const [pixeles, ponerPixeles] = useState(360);
  const dedos = useRef(new Map<number, Punto2D>());
  const movido = useRef(false);

  useLayoutEffect(() => {
    const observador = new ResizeObserver(([e]) => ponerPixeles(Math.max(1, e!.contentRect.width)));
    observador.observe(svg.current!);
    return () => observador.disconnect();
  }, []);

  /** Milímetros por píxel: los pines miden lo mismo en pantalla con cualquier acercamiento. */
  const mm = vista.w / pixeles;
  const abiertos = useMemo(() => separar(pines, 30 * mm), [pines, mm]);
  const recintos = useMemo(() => new Map(planta.recintos.map((r) => [r.id, r])), [planta]);
  const artefactos = planta.elementos.filter((e) => CON_DIBUJO.has(e.tipo));
  const letra = Math.max(12 * mm, 200);

  const lugarDe = (e: { clientX: number; clientY: number }): Punto2D => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: Math.round(p.x), y: Math.round(p.y) };
  };

  function acercar(factor: number, centro: Punto2D) {
    ponerVista((v) => {
      const w = Math.min(total.w, Math.max(total.w / ACERCAR_MAXIMO, v.w / factor));
      const k = w / v.w;
      return encuadrar({ x: centro.x - (centro.x - v.x) * k, y: centro.y - (centro.y - v.y) * k, w, h: v.h * k });
    });
  }

  /** No deja perder la vivienda de vista al arrastrar. */
  function encuadrar(v: typeof vista) {
    return {
      ...v,
      x: Math.min(Math.max(v.x, total.x), total.x + total.w - v.w),
      y: Math.min(Math.max(v.y, total.y), total.y + total.h - v.h),
    };
  }

  // Con Ctrl, que es lo que manda el gesto de pellizcar de un trackpad. La rueda sola mueve la página.
  useEffect(() => {
    const dibujo = svg.current!;
    const alRodar = (e: WheelEvent) => {
      if (!acercable || !e.ctrlKey) return;
      e.preventDefault();
      acercar(e.deltaY < 0 ? 1.18 : 1 / 1.18, lugarDe(e));
    };
    dibujo.addEventListener('wheel', alRodar, { passive: false });
    return () => dibujo.removeEventListener('wheel', alRodar);
  });

  function alBajar(e: PointerEvent) {
    movido.current = false;
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function alMover(e: PointerEvent) {
    const antes = dedos.current.get(e.pointerId);
    if (!acercable || !antes) return;
    const ahora = { x: e.clientX, y: e.clientY };
    if (dedos.current.size === 1) {
      if (!movido.current && Math.hypot(ahora.x - antes.x, ahora.y - antes.y) < 6) return;
      movido.current = true;
      svg.current!.setPointerCapture(e.pointerId);
      ponerVista((v) => encuadrar({ ...v, x: v.x - (ahora.x - antes.x) * mm, y: v.y - (ahora.y - antes.y) * mm }));
    } else {
      movido.current = true;
      const otro = [...dedos.current].find(([id]) => id !== e.pointerId)![1];
      const factor = Math.hypot(ahora.x - otro.x, ahora.y - otro.y) / Math.hypot(antes.x - otro.x, antes.y - otro.y);
      if (Number.isFinite(factor) && factor > 0) {
        acercar(factor, lugarDe({ clientX: (ahora.x + otro.x) / 2, clientY: (ahora.y + otro.y) / 2 }));
      }
    }
    dedos.current.set(e.pointerId, ahora);
  }

  const alSoltar = (e: PointerEvent) => dedos.current.delete(e.pointerId);

  /** Arrastrar no cuenta como tocar. */
  const siToco = (hacer: () => void) => () => {
    if (!movido.current) hacer();
  };

  const conTeclado = (hacer: () => void) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    hacer();
  };

  const centro = { x: vista.x + vista.w / 2, y: vista.y + vista.h / 2 };
  const entera = vista.w >= total.w;
  return (
    <div className={`planta${entera ? '' : ' acercada'}`}>
      <svg
        ref={svg}
        viewBox={`${vista.x} ${vista.y} ${vista.w} ${vista.h}`}
        role="group"
        aria-label={`Planta de ${planta.nombre}`}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onClick={alTocarLugar ? (e) => siToco(() => alTocarLugar(lugarDe(e)))() : undefined}
        style={alTocarLugar ? { cursor: 'crosshair' } : undefined}
      >
        {planta.recintos.map((r) => {
          const clase = ['recinto', r.id === recintoActual && 'actual', revisados?.has(r.id) && 'revisado'];
          const tocar = alTocarRecinto && (() => alTocarRecinto(r.id));
          return (
            <polygon
              key={r.id}
              points={puntos(r.poligono)}
              className={[...clase, tocar && 'tocable'].filter(Boolean).join(' ')}
              {...(tocar && {
                role: 'button',
                tabIndex: 0,
                'aria-label': r.nombre,
                onClick: siToco(tocar),
                onKeyDown: conTeclado(tocar),
              })}
            />
          );
        })}
        <g className="trazo" strokeWidth={26} pointerEvents="none">
          {artefactos.map((e) => (
            <Artefacto key={e.id} e={e} recinto={recintos.get(e.recinto)!} />
          ))}
        </g>
        <g className="muros" strokeWidth={130} pointerEvents="none">
          {planta.recintos.map((r) => (
            <polygon key={r.id} points={puntos(r.poligono)} />
          ))}
        </g>
        <g pointerEvents="none">
          {planta.elementos
            .filter((e) => e.tipo === 'puerta' || e.tipo === 'ventana')
            .map((e) => {
              const { a, b } = vanoDe(e);
              const linea = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
              return (
                <g key={e.id}>
                  <line {...linea} className="vano" strokeWidth={150} />
                  {e.tipo === 'puerta' ? (
                    <path d={hojaDe(e, recintos.get(e.recinto)!)} className="trazo" strokeWidth={30} />
                  ) : (
                    <>
                      <line {...linea} className="trazo" strokeWidth={130} opacity={0.25} />
                      <line {...linea} className="trazo" strokeWidth={26} />
                    </>
                  )}
                </g>
              );
            })}
        </g>
        {planta.recintos.map((r) => {
          const { x, y, ancla } = lugarDelNombre(r, artefactos, letra);
          return (
            <text key={r.id} x={x} y={y} textAnchor={ancla} fontSize={letra} className="nombre">
              {r.nombre}
            </text>
          );
        })}
        {aqui && (
          <g pointerEvents="none">
            <circle cx={aqui.x} cy={aqui.y} r={11 * mm} strokeWidth={2 * mm} className="onda" />
            <circle cx={aqui.x} cy={aqui.y} r={6 * mm} className="punto" />
          </g>
        )}
        {abiertos.map((p) => (
          <g
            key={p.id}
            className={`pin ${p.tono}${p.hueco ? ' hueco' : ''}`}
            transform={`translate(${p.x} ${p.y}) scale(${mm * (p.id === elegido ? 1.2 : 1)})`}
            {...(alElegir && {
              role: 'button',
              tabIndex: 0,
              'aria-label': p.titulo,
              'aria-pressed': p.id === elegido,
              onClick: siToco(() => alElegir(p.id)),
              onKeyDown: conTeclado(() => alElegir(p.id)),
            })}
          >
            <circle r={22} fill="transparent" />
            <circle r={20} className="halo" opacity={p.id === elegido ? 0.35 : 0} />
            <circle r={13} strokeWidth={2} className="cuerpo-pin" />
            <text fontSize={String(p.marca).length > 2 ? 10 : 13}>{p.marca}</text>
          </g>
        ))}
      </svg>
      {acercable && (
        <div className="zoom">
          <button type="button" aria-label="Acercar" onClick={() => acercar(1.5, centro)}>
            <Plus size={18} aria-hidden />
          </button>
          <button type="button" aria-label="Alejar" disabled={entera} onClick={() => acercar(1 / 1.5, centro)}>
            <Minus size={18} aria-hidden />
          </button>
          <button type="button" aria-label="Ver todo" disabled={entera} onClick={() => ponerVista(total)}>
            <Maximize size={16} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
