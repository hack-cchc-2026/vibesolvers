import { Check, Copy } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import type { Inicio } from '../../src/casos/inicio.ts';
import { diaDe, diaEnPalabras } from '../../src/dominio/tiempo.ts';
import type { Inspeccion } from '../../src/dominio/tipos.ts';
import { Hoja } from '../compartido/Hoja.tsx';
import { useHacer } from './datos.ts';

/** Elige la unidad y quién la inspecciona; después muestra cómo abrirla en el celular. */
export function Programar({ inicio, alCerrar }: { inicio: Inicio; alCerrar(): void }) {
  const ocupadas = new Set(inicio.visitas.map((v) => v.unidad));
  const libres = inicio.unidades.filter((u) => !ocupadas.has(u.id) && u.estado !== 'apta');
  const [unidad, ponerUnidad] = useState(libres[0]?.id ?? '');
  const [persona, ponerPersona] = useState(inicio.inspectores[0]?.id ?? '');
  const [nombre, ponerNombre] = useState('');
  const [modo, ponerModo] = useState<'guiada' | 'lista'>('guiada');
  const [programadaPara, ponerDia] = useState('');
  const [creada, ponerCreada] = useState<string | null>(null);
  const { hacer, ocupado } = useHacer();

  if (creada) return <EnlaceCelular inspeccion={creada} alCerrar={alCerrar} />;

  async function programar(e: FormEvent) {
    e.preventDefault();
    const inspector = persona ? { persona } : { nombre };
    const i = await hacer<Inspeccion>('POST', '/inspecciones', {
      unidad,
      modo,
      inspector,
      programadaPara: programadaPara || null,
    });
    if (i) ponerCreada(i.id);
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
          {libres.length === 0 && <small>Todas tienen una inspección en marcha o ya están aptas.</small>}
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
