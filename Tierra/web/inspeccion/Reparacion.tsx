import { Check, CornerUpRight, Ruler, TriangleAlert } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type { FotoParaComparar, ReparacionVista } from '../../src/casos/estado-visita.ts';
import { textoMedicion } from '../../src/dominio/medicion.ts';
import { Foto } from '../compartido/Foto.tsx';
import { Hoja } from '../compartido/Hoja.tsx';
import { type PuntoVisto, verPunto } from '../compartido/visita.ts';
import { useVisita } from './contexto.ts';
import type { Abierto } from './Recorrido.tsx';

/** Lo propio de una reinspección: ver cómo estaba cada problema y decir si quedó bien o qué le falta. */

const MOMENTO: Record<FotoParaComparar['momento'], string> = {
  antes: 'Así estaba',
  regreso: 'Así se vio la última vez que se volvió',
  empresa: 'Así quedó, según quien lo reparó',
};

/** Con cuál se compara en terreno: la que tomó el inspector, no la de quien reparó. */
export const fotoOriginal = (r: ReparacionVista | null | undefined): FotoParaComparar | null =>
  r?.fotos.find((f) => f.momento !== 'empresa') ?? null;

function Imagen({ foto: { clave, momento, captura }, entera = false }: { foto: FotoParaComparar; entera?: boolean }) {
  const { visita } = useVisita();
  const [direccion, ponerDireccion] = useState<string>();
  useEffect(() => {
    let vigente = true;
    visita.fotoParaComparar(clave).then(
      (d) => vigente && ponerDireccion(d),
      () => vigente && ponerDireccion(undefined),
    );
    return () => {
      vigente = false;
    };
  }, [visita, clave]);
  if (captura) return <Foto captura={captura} imagen={direccion} entera={entera} titulo={MOMENTO[momento]} />;
  return direccion ? <img src={direccion} alt={MOMENTO[momento]} /> : null;
}

/** La foto original sobre lo que ve la cámara: sirve para pararse en el mismo lugar. */
export const Encima = ({ foto }: { foto: FotoParaComparar }) => (
  <div className="encima" aria-hidden="true">
    <Imagen foto={foto} />
  </div>
);

interface PropsTarjeta {
  punto: PuntoVisto;
  reparacion: ReparacionVista;
  abrir(que: Abierto): void;
  alMedir(puntoPlan: string): void;
}

/** La reparación que toca comprobar. */
export function TarjetaReparacion({ punto, reparacion: r, abrir, alMedir }: PropsTarjeta) {
  const { estado, hacer } = useVisita();
  const { plan, indicacion, lugar } = punto;
  const seMide = indicacion.metodo === 'medicion';
  const medida = estado.mediciones.findLast((m) => m.puntoPlan === plan.id);
  const fuera = medida?.resultado === 'fuera';
  const foto = fotoOriginal(r);
  const resolver = (resolucion: { estado: 'conforme' } | { estado: 'pendiente'; motivo: null }) =>
    hacer({ tipo: 'resultado', puntoPlan: plan.id, resolucion }, '(marcado en la pantalla)');
  return (
    <article className="tarjeta">
      <header>
        <p className="sobre">
          {r.numero !== null && `Punto ${r.numero} · `}
          {lugar}
        </p>
        <button
          type="button"
          className="boton plano chico"
          onClick={() => resolver({ estado: 'pendiente', motivo: null })}
        >
          Después <CornerUpRight size={16} aria-hidden />
        </button>
      </header>
      <div className="con-foto">
        <div>
          <h2>{indicacion.titulo}</h2>
          {medida ? (
            <p className={`etiqueta ${fuera ? 'grave' : 'media'}`}>{textoMedicion(medida)}</p>
          ) : (
            <p className="instruccion">
              {indicacion.instruccion}
              {r.medicion && ` La primera vez dio ${textoMedicion(r.medicion)}.`}
            </p>
          )}
        </div>
        <button type="button" className="asi-estaba" onClick={() => abrir({ que: 'comparar', hallazgo: r.hallazgo.id })}>
          {foto && <Imagen foto={foto} />}
          <span>{foto ? 'Así estaba' : 'Qué era'}</span>
        </button>
      </div>
      <div className="botones">
        <button
          type="button"
          className={`boton${fuera ? ' principal' : ''}`}
          onClick={() => abrir({ que: 'sigue_mal', puntoPlan: plan.id })}
        >
          <TriangleAlert size={18} aria-hidden /> Sigue mal
        </button>
        {seMide ? (
          <button type="button" className={`boton${fuera ? '' : ' principal'}`} onClick={() => alMedir(plan.id)}>
            <Ruler size={18} aria-hidden /> {medida ? 'Repetir' : 'Medir'}
          </button>
        ) : (
          <button type="button" className="boton principal" onClick={() => resolver({ estado: 'conforme' })}>
            <Check size={18} aria-hidden /> Quedó bien
          </button>
        )}
      </div>
    </article>
  );
}

/** Qué era el problema, con todas sus fotos en grande. */
export function HojaComparar({ hallazgo, alCerrar }: { hallazgo: string; alCerrar(): void }) {
  const { estado } = useVisita();
  const r = estado.reparaciones.find((x) => x.hallazgo.id === hallazgo);
  if (!r) return null;
  return (
    <Hoja titulo={r.hallazgo.titulo} alCerrar={alCerrar}>
      <div className="columna">
        <p>{r.hallazgo.descripcion}</p>
        {r.medicion && <p className="ayuda">Se midió: {textoMedicion(r.medicion)}.</p>}
        {r.hallazgo.reincidencias > 0 && (
          <p className="aviso media">
            {r.hallazgo.reincidencias === 1
              ? 'Ya se volvió una vez y no había quedado bien.'
              : `Ya se volvió ${r.hallazgo.reincidencias} veces y no había quedado bien.`}
          </p>
        )}
        {r.fotos.map((f) => (
          <figure key={f.clave} className="para-comparar">
            <Imagen foto={f} entera />
            <figcaption>{f.momento === 'empresa' && r.contraparte ? `Así quedó, según ${r.contraparte}` : MOMENTO[f.momento]}</figcaption>
          </figure>
        ))}
        {r.fotos.length === 0 && <p className="ayuda">No quedó ninguna foto de cómo estaba.</p>}
      </div>
    </Hoja>
  );
}

const LO_HABITUAL = ['Sigue igual que antes', 'Quedó a medias', 'Se repitió el problema'];

/** Por qué no quedó bien. Es lo que va a leer quien tiene que volver. */
export function HojaSigueMal({ puntoPlan, alCerrar }: { puntoPlan: string; alCerrar(): void }) {
  const { estado, hacer } = useVisita();
  const punto = verPunto(estado, puntoPlan);
  const medida = estado.mediciones.findLast((m) => m.puntoPlan === puntoPlan && m.resultado === 'fuera');
  const [motivo, ponerMotivo] = useState(medida ? `Al medir de nuevo dio ${textoMedicion(medida)}` : '');
  if (!punto?.reparacion) return null;
  const { hallazgo, contraparte } = punto.reparacion;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const resolucion = { estado: 'hallazgo', motivo: motivo.trim() } as const;
    if (await hacer({ tipo: 'resultado', puntoPlan, resolucion }, '(marcado en la pantalla)')) alCerrar();
  }

  return (
    <Hoja
      titulo="¿Qué le falta?"
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="sigue-mal" className="boton principal" disabled={!motivo.trim()}>
          Anotar que sigue mal
        </button>
      }
    >
      <form id="sigue-mal" className="columna" onSubmit={guardar}>
        <p>
          {hallazgo.titulo} <span className="ayuda">· {punto.lugar}</span>
        </p>
        {!medida && (
          <div className="motivos" role="group" aria-label="Lo más habitual">
            {LO_HABITUAL.map((m) => (
              <button key={m} type="button" className="boton chico" aria-pressed={motivo === m} onClick={() => ponerMotivo(m)}>
                {m}
              </button>
            ))}
          </div>
        )}
        <label className="campo">
          <span>Explícalo con tus palabras</span>
          <textarea
            required
            maxLength={300}
            value={motivo}
            placeholder="Por ejemplo: pintaron encima, pero la raya todavía se siente"
            onChange={(e) => ponerMotivo(e.target.value)}
          />
          <small>
            Al cerrar la visita le llega a {contraparte ?? 'quien lo reparó'}, con la foto que tomes ahora.
          </small>
        </label>
      </form>
    </Hoja>
  );
}
