import { Check, Copy } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import type { FilaUnidad, Inicio } from '../../src/casos/inicio.ts';
import { diaDe, diaEnPalabras } from '../../src/dominio/tiempo.ts';
import type { Inspeccion } from '../../src/dominio/tipos.ts';
import { Hoja } from '../compartido/Hoja.tsx';
import { useDatos, useHacer } from './datos.ts';

interface Props {
  /** La que viene elegida. */
  unidad?: string | undefined;
  alCerrar(): void;
}

/** Elige la unidad y quién va. Después muestra cómo abrir la visita en el celular. */
export function Programar({ unidad, alCerrar }: Props) {
  const { data } = useDatos<Inicio>('/inicio');
  const [creada, ponerCreada] = useState<string | null>(null);
  if (creada) return <EnlaceCelular inspeccion={creada} alCerrar={alCerrar} />;
  return data ? <Formulario inicio={data} unidad={unidad} alCerrar={alCerrar} alCrear={ponerCreada} /> : null;
}

/** Qué visita le corresponde a la unidad. Lo dice la regla, no se elige. */
function Corresponde({ toca }: Pick<FilaUnidad, 'toca'>) {
  if (toca.tipo === 'inicial') return <small>Recorre la vivienda completa, partiendo por lo que más falla.</small>;
  if (toca.tipo === null) return null;
  const { listas, faltan } = toca;
  return (
    <small>
      Es una reinspección: {listas === 1 ? 'se comprueba 1 reparación' : `se comprueban ${listas} reparaciones`} que ya
      avisaron. {faltan > 0 && `${faltan === 1 ? 'Otro hallazgo sigue' : `Otros ${faltan} hallazgos siguen`} en reparación.`}
    </small>
  );
}

function Formulario({ inicio, unidad: elegida, alCerrar, alCrear }: Props & { inicio: Inicio; alCrear(id: string): void }) {
  const libres = inicio.unidades.filter((u) => u.toca.tipo !== null);
  const [unidad, ponerUnidad] = useState((libres.find((u) => u.id === elegida) ?? libres[0])?.id ?? '');
  const [persona, ponerPersona] = useState(inicio.inspectores[0]?.id ?? '');
  const [nombre, ponerNombre] = useState('');
  const [modo, ponerModo] = useState<'guiada' | 'lista'>('guiada');
  const [programadaPara, ponerDia] = useState('');
  const { hacer, ocupado } = useHacer();
  const fila = libres.find((u) => u.id === unidad);

  async function programar(e: FormEvent) {
    e.preventDefault();
    const inspector = persona ? { persona } : { nombre };
    const i = await hacer<Inspeccion>('POST', '/inspecciones', {
      unidad,
      modo,
      inspector,
      programadaPara: programadaPara || null,
    });
    if (i) alCrear(i.id);
  }

  return (
    <Hoja
      titulo="Programar inspección"
      alCerrar={alCerrar}
      pie={
        <button type="submit" form="programar" className="boton principal" disabled={ocupado || !unidad}>
          Programar y abrir en el celular
        </button>
      }
    >
      <form id="programar" className="columna" onSubmit={programar}>
        <label className="campo">
          <span>Unidad</span>
          <select value={unidad} onChange={(e) => ponerUnidad(e.target.value)}>
            {libres.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
          {fila ? (
            <Corresponde toca={fila.toca} />
          ) : (
            <small>Ninguna unidad necesita una visita ahora: están en reparación, en marcha o ya son aptas.</small>
          )}
        </label>
        <label className="campo">
          <span>Quién la hace</span>
          <select value={persona} onChange={(e) => ponerPersona(e.target.value)}>
            {inicio.inspectores.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
            <option value="">Alguien de afuera</option>
          </select>
        </label>
        {!persona && (
          <label className="campo">
            <span>Su nombre</span>
            <input required maxLength={80} value={nombre} onChange={(e) => ponerNombre(e.target.value)} />
            <small>No necesita cuenta: entra con el enlace que aparece al final.</small>
          </label>
        )}
        <fieldset className="campo sin-borde">
          <span>Cómo</span>
          <div className="opciones">
            {(['guiada', 'lista'] as const).map((m) => (
              <label key={m}>
                <input type="radio" name="modo" checked={modo === m} onChange={() => ponerModo(m)} />
                <span>{m === 'guiada' ? 'Conversando con el Guía' : 'Solo la lista'}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="campo">
          <span>Día (opcional)</span>
          <input type="date" value={programadaPara} onChange={(e) => ponerDia(e.target.value)} />
        </label>
      </form>
    </Hoja>
  );
}

/** El enlace de un solo uso, para escanearlo con el celular o mandarlo. */
export function EnlaceCelular({ inspeccion, alCerrar }: { inspeccion: string; alCerrar(): void }) {
  const { hacer } = useHacer();
  const [enlace, ponerEnlace] = useState<{ url: string; para: string; vence: string } | null>(null);
  const [copiado, ponerCopiado] = useState(false);
  useEffect(() => {
    let vigente = true;
    void hacer<{ url: string; para: string; vence: string }>('POST', `/inspecciones/${inspeccion}/enlace`).then((e) => {
      if (!vigente) return;
      if (e) ponerEnlace(e);
      else alCerrar();
    });
    return () => {
      vigente = false;
    };
    // Cada enlace sirve una vez: se pide uno al abrir, no cada vez que se redibuja.
  }, [inspeccion]);

  return (
    <Hoja titulo="Abrir en el celular" alCerrar={alCerrar}>
      <div className="enlace-celular">
        {enlace ? <Qr texto={enlace.url} /> : <div className="qr" aria-busy="true" />}
        <div className="columna">
          <p>
            Escanea el código con la cámara del celular de <strong>{enlace?.para ?? '…'}</strong>. Sirve una sola vez y
            queda atado a ese celular.
          </p>
          <button
            type="button"
            className="boton"
            disabled={!enlace}
            onClick={async () => {
              await navigator.clipboard.writeText(enlace!.url);
              ponerCopiado(true);
            }}
          >
            {copiado ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
            {copiado ? 'Copiado' : 'Copiar el enlace'}
          </button>
          {enlace && <p className="ayuda">Vence el {diaEnPalabras(diaDe(new Date(enlace.vence)))}.</p>}
        </div>
      </div>
    </Hoja>
  );
}

function Qr({ texto }: { texto: string }) {
  const { lado, trazo } = useMemo(() => {
    const { data, size } = encode(texto, { ecc: 'M', border: 2 });
    const trazo = data.flatMap((fila, y) => fila.map((negro, x) => (negro ? `M${x} ${y}h1v1h-1z` : ''))).join('');
    return { lado: size, trazo };
  }, [texto]);
  return (
    <svg className="qr" viewBox={`0 0 ${lado} ${lado}`} role="img" aria-label="Código QR del enlace" shapeRendering="crispEdges">
      <rect width={lado} height={lado} fill="#fff" />
      <path d={trazo} fill="#14211f" />
    </svg>
  );
}
