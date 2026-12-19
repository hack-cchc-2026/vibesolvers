import { type RefObject, useEffect, useRef, useState } from 'react';
import { Camara, type EstadoCamara } from './camara.ts';
import type { VisitaLocal } from './visita-local.ts';

/** Enciende la cámara mientras se ve el recorrido, y manda a la cola lo que va viendo. */
export function useCamara(video: RefObject<HTMLVideoElement | null>, visita: VisitaLocal) {
  const [estado, ponerEstado] = useState<EstadoCamara>('apagada');
  const camara = useRef<Camara | null>(null);

  useEffect(() => {
    // Sin espacio en el celular se pierden cuadros, no la visita.
    const sinEspacio = (e: unknown) => console.warn('no se guardó:', e);
    const c = new Camara(video.current!, {
      estado: ponerEstado,
      cuadro: (bytes, cambio) => void visita.subirCuadro(bytes, cambio).catch(sinEspacio),
      tramo: (bytes, tipo, duracion) => {
        const hasta = visita.ms;
        void visita.subirTramo(bytes, tipo, Math.max(0, hasta - duracion), hasta).catch(sinEspacio);
      },
    });
    camara.current = c;
    void c.encender();
    const alVolver = () => {
      if (document.visibilityState === 'visible' && c.estado === 'apagada') void c.encender();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      c.apagar();
    };
  }, [video, visita]);

  return { camara, estado };
}

/** Evita que la pantalla se apague sola y corte la cámara. */
export function useDespierta() {
  useEffect(() => {
    let candado: WakeLockSentinel | null = null;
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return;
      candado = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null;
    };
    void pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      document.removeEventListener('visibilitychange', pedir);
      void candado?.release();
    };
  }, []);
}
